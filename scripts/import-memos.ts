/**
 * Replace patron Notes from Memos.csv.
 *
 * Every CSV column is stored. One CSV row becomes one Note on the patron.
 * Ticket, turnout, and scheduler notes are left alone.
 *
 *   acctnbr      → Patron.accountNumber → patronId
 *   DateofMemo   → timeReceived (date)
 *   Datereceived → timeReceived (clock time; 1899-12-30 is Excel time-only)
 *   headgate     → headgate
 *   Memo         → notes
 *   EorW         → eastOrWest
 *
 * Dry run:  npx tsx scripts/import-memos.ts --dry-run
 * Replace:  npx tsx scripts/import-memos.ts --confirm=REPLACE-PATRON-MEMOS
 */
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const CSV_PATH = path.join(__dirname, '../dataFiles/Patrons/Memos.csv')

const CSV_COLUMNS = [
  'acctnbr',
  'Datereceived',
  'DateofMemo',
  'headgate',
  'Memo',
  'EorW',
] as const

function str(value: unknown): string {
  return String(value ?? '').trim()
}

function emptyToNull(value: unknown): string | null {
  const text = str(value)
  return text ? text : null
}

function parseClock(value: unknown): Date | null {
  const text = str(value)
  if (!text) return null
  const date = new Date(text)
  return isNaN(date.getTime()) ? null : date
}

function isRealDate(date: Date): boolean {
  return date.getFullYear() >= 1950
}

function applyTime(target: Date, source: Date) {
  target.setHours(source.getHours(), source.getMinutes(), source.getSeconds(), source.getMilliseconds())
}

// DateofMemo is usually the calendar date; Datereceived is often Excel time-only (1899-12-30).
// One row has those swapped, so take the real date from either column and the clock from the sentinel.
function parseMemoDateTime(dateOfMemo: unknown, dateReceived: unknown): Date | null {
  const memo = parseClock(dateOfMemo)
  const received = parseClock(dateReceived)
  const memoIsDate = memo ? isRealDate(memo) : false
  const receivedIsDate = received ? isRealDate(received) : false

  const base = memoIsDate && memo ? new Date(memo.getTime())
    : receivedIsDate && received ? new Date(received.getTime())
    : null
  if (!base) return null

  const timeSource = memo && !isRealDate(memo) ? memo
    : received && !isRealDate(received) ? received
    : null
  if (timeSource) applyTime(base, timeSource)
  return base
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const confirmed = args.includes('--confirm=REPLACE-PATRON-MEMOS')
  if (!dryRun && !confirmed) {
    console.error('Refusing to replace patron memos. Use --dry-run or --confirm=REPLACE-PATRON-MEMOS')
    process.exit(1)
  }

  const dbName = (process.env.DATABASE_URL || '').split('/').pop()?.split('?')[0]
  console.log(`Database: ${dbName}`)

  const raw = fs.readFileSync(CSV_PATH, 'utf-8')
  const rows: Record<string, string>[] = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true,
  })
  console.log(`Parsed ${rows.length} rows from ${path.relative(process.cwd(), CSV_PATH)}`)

  const headers = Object.keys(rows[0] || {})
  const missing = CSV_COLUMNS.filter((col) => !headers.includes(col))
  const extra = headers.filter((col) => !(CSV_COLUMNS as readonly string[]).includes(col))
  if (missing.length || extra.length) {
    console.error('CSV columns do not match the expected mapping.')
    if (missing.length) console.error('  missing:', missing.join(', '))
    if (extra.length) console.error('  unmapped:', extra.join(', '))
    process.exit(1)
  }
  console.log(`Mapped all ${CSV_COLUMNS.length} CSV columns.`)

  const patrons = await prisma.patron.findMany({ select: { id: true, accountNumber: true } })
  const patronsByAccount = new Map(patrons.map((p) => [p.accountNumber, p.id]))

  const items: {
    patronId: string
    notes: string
    timeReceived: Date
    headgate: string | null
    eastOrWest: string | null
  }[] = []

  let skippedNoAccount = 0
  let skippedNoPatron = 0
  let skippedNoMemo = 0
  let skippedNoDate = 0

  for (const row of rows) {
    const accountNumber = str(row.acctnbr)
    if (!accountNumber) {
      skippedNoAccount++
      continue
    }

    const patronId = patronsByAccount.get(accountNumber)
    if (!patronId) {
      console.warn(`  WARN: account ${accountNumber} not in patrons — skipping`)
      skippedNoPatron++
      continue
    }

    const notes = str(row.Memo)
    if (!notes) {
      skippedNoMemo++
      continue
    }

    const timeReceived = parseMemoDateTime(row.DateofMemo, row.Datereceived)
    if (!timeReceived) {
      console.warn(`  WARN: no usable DateofMemo for account ${accountNumber} — skipping`)
      skippedNoDate++
      continue
    }

    items.push({
      patronId,
      notes,
      timeReceived,
      headgate: emptyToNull(row.headgate),
      eastOrWest: emptyToNull(row.EorW),
    })
  }

  console.log(`
Ready:
  ${items.length}  patron notes (1 per CSV row)
  ${skippedNoAccount}  skipped (no account number)
  ${skippedNoPatron}  skipped (patron not found)
  ${skippedNoMemo}  skipped (empty memo)
  ${skippedNoDate}  skipped (no DateofMemo)
`)

  if (dryRun) {
    console.log('Dry run only — no database changes.')
    return
  }

  console.log('Deleting existing patron notes (ticket/turnout/scheduler notes kept)...')
  const deleted = await prisma.note.deleteMany({
    where: {
      patronId: { not: null },
      turnoutId: null,
      ticketId: null,
      schedulerId: null,
    },
  })
  console.log(`  deleted ${deleted.count} patron notes`)

  const chunkSize = 500
  for (let i = 0; i < items.length; i += chunkSize) {
    await prisma.note.createMany({ data: items.slice(i, i + chunkSize) })
    console.log(`  inserted ${Math.min(i + chunkSize, items.length)} / ${items.length}`)
  }

  const finalCount = await prisma.note.count({
    where: { patronId: { not: null }, turnoutId: null, ticketId: null, schedulerId: null },
  })
  console.log(`
Done:
  ${finalCount}  patron notes
`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

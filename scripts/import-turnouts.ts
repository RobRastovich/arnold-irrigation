/**
 * Replace Turnout from Turnout.csv.
 *
 * Every CSV column is stored. One CSV row becomes one Turnout.
 *
 *   Acctnbr     → accountNumber
 *   Legaldesc   → legalDescription
 *   Clegal      → taxLotNumber
 *   Canal       → canal
 *   Weir        → gate
 *   Split       → split
 *   Use         → use
 *   Acres       → deliveredAcres + acresOwned (CSV has one acre column)
 *   Status      → status
 *   DelvAddress → deliveryAddress
 *   DelvName    → deliveryName
 *   DelvFone    → deliveryPhone
 *   Weirmemo    → weirMemo
 *   Riverlease  → riverLease
 *
 * Dry run:  npx tsx scripts/import-turnouts.ts --dry-run
 * Replace:  npx tsx scripts/import-turnouts.ts --confirm=REPLACE-TURNOUTS
 */
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const CSV_PATH = path.join(__dirname, '../dataFiles/TurnOuts/Turnout.csv')

const CSV_COLUMNS = [
  'Acctnbr',
  'Legaldesc',
  'Clegal',
  'Canal',
  'Weir',
  'Split',
  'Use',
  'Acres',
  'Status',
  'DelvAddress',
  'DelvName',
  'DelvFone',
  'Weirmemo',
  'Riverlease',
] as const

function str(value: unknown): string {
  return String(value ?? '').trim()
}

function emptyToNull(value: unknown): string | null {
  const text = str(value)
  return text ? text : null
}

function parseBool(raw: unknown): boolean | null {
  const text = str(raw).toLowerCase()
  if (!text) return null
  if (['true', 't', 'yes', 'y', '1'].includes(text)) return true
  if (['false', 'f', 'no', 'n', '0'].includes(text)) return false
  return null
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const confirmed = args.includes('--confirm=REPLACE-TURNOUTS')
  if (!dryRun && !confirmed) {
    console.error('Refusing to replace turnouts. Use --dry-run or --confirm=REPLACE-TURNOUTS')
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

  const patrons = await prisma.patron.findMany({ select: { accountNumber: true } })
  const knownAccounts = new Set(patrons.map((p) => p.accountNumber))

  const items: {
    accountNumber: string
    canal: string
    gate: string
    use: string | null
    split: string | null
    status: string | null
    deliveredAcres: number
    acresOwned: number
    taxLotNumber: string
    legalDescription: string
    deliveryAddress: string | null
    deliveryName: string | null
    deliveryPhone: string | null
    weirMemo: string | null
    riverLease: boolean | null
  }[] = []

  let skippedNoAccount = 0
  let skippedNoPatron = 0
  let skippedNoCanal = 0
  const useCounts: Record<string, number> = {}

  for (const row of rows) {
    const accountNumber = str(row.Acctnbr)
    if (!accountNumber) {
      skippedNoAccount++
      continue
    }
    if (!knownAccounts.has(accountNumber)) {
      console.warn(`  WARN: account ${accountNumber} not in patrons — skipping`)
      skippedNoPatron++
      continue
    }

    const canal = str(row.Canal)
    if (!canal) {
      skippedNoCanal++
      continue
    }

    const use = emptyToNull(row.Use)
    if (use) useCounts[use] = (useCounts[use] || 0) + 1

    const acres = parseFloat(str(row.Acres))
    const acresValue = Number.isFinite(acres) ? acres : 0

    items.push({
      accountNumber,
      canal,
      gate: str(row.Weir),
      use,
      split: emptyToNull(row.Split),
      status: emptyToNull(row.Status),
      deliveredAcres: acresValue,
      acresOwned: acresValue,
      taxLotNumber: str(row.Clegal),
      legalDescription: str(row.Legaldesc),
      deliveryAddress: emptyToNull(row.DelvAddress),
      deliveryName: emptyToNull(row.DelvName),
      deliveryPhone: emptyToNull(row.DelvFone),
      weirMemo: emptyToNull(row.Weirmemo),
      riverLease: parseBool(row.Riverlease),
    })
  }

  console.log(`
Ready:
  ${items.length}  turnouts (1 per CSV row)
  ${skippedNoAccount}  skipped (no account number)
  ${skippedNoPatron}  skipped (patron not found)
  ${skippedNoCanal}  skipped (no canal)
  Use counts: ${JSON.stringify(useCounts)}
`)

  if (dryRun) {
    console.log('Dry run only — no database changes.')
    return
  }

  const existingNotes = await prisma.note.count({ where: { turnoutId: { not: null } } })
  if (existingNotes > 0) {
    console.error(`Refusing to replace: ${existingNotes} turnout notes would be deleted.`)
    process.exit(1)
  }

  console.log('Deleting existing turnouts...')
  const deleted = await prisma.turnout.deleteMany({})
  console.log(`  deleted ${deleted.count} turnouts`)

  const chunkSize = 500
  for (let i = 0; i < items.length; i += chunkSize) {
    await prisma.turnout.createMany({ data: items.slice(i, i + chunkSize) })
    console.log(`  inserted ${Math.min(i + chunkSize, items.length)} / ${items.length}`)
  }

  const finalCount = await prisma.turnout.count()
  console.log(`
Done:
  ${finalCount}  turnouts
`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

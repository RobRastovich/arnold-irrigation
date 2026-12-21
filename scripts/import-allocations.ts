/**
 * Replace Transaction + TransactionItem from Allocation.csv.
 *
 * Every CSV column is stored. One CSV row becomes one TransactionItem (recno).
 * Toacct is kept in full on toAccountsRaw; toAccountNumber is the first other
 * known patron in that list (for the related-list link).
 *
 *   Ec: T → TRANSFER, C → CANCEL, A/I/G/B → ACTIVE (raw letter in sourceEc)
 *   Transno: T-{n}; blank or 0 uses R-{recno}
 *
 * Dry run:  npx tsx scripts/import-allocations.ts --dry-run
 * Replace:  npx tsx scripts/import-allocations.ts --confirm=REPLACE-TRANSACTIONS
 */
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { PrismaClient, TransactionType } from '@prisma/client'

const prisma = new PrismaClient()
const CSV_PATH = path.join(__dirname, '../dataFiles/Transactons/Allocation.csv')

const CSV_COLUMNS = [
  'recno',
  'Acctnbr',
  'Salesno',
  'Date',
  'Parcel',
  'Legaldesc',
  'Clegaldesc',
  'Taxlot',
  'Subdiv',
  'WRacres',
  'Ec',
  'Cert',
  'VDIST',
  'Oldacct',
  'Oldlegal',
  'Toacct',
  'ToLegal',
  'Memo',
  'Transflag',
  'Transno',
  'Transdate',
  'Domwater',
  'PrDate',
  'PetitionNo',
  'TransferNo',
] as const

function str(value: unknown): string {
  return String(value ?? '').trim()
}

function emptyToNull(value: unknown): string | null {
  const text = str(value)
  return text ? text : null
}

function parseDate(raw: unknown): Date | null {
  const text = str(raw)
  if (!text) return null
  const d = new Date(text)
  if (isNaN(d.getTime()) || d.getFullYear() < 1950) return null
  return d
}

function parseBool(raw: unknown): boolean | null {
  const text = str(raw).toLowerCase()
  if (!text) return null
  if (['true', 't', 'yes', 'y', '1'].includes(text)) return true
  if (['false', 'f', 'no', 'n', '0'].includes(text)) return false
  return null
}

function mapEc(ec: string): TransactionType {
  const val = ec.toUpperCase()
  if (val === 'T') return TransactionType.TRANSFER
  if (val === 'C') return TransactionType.CANCEL
  return TransactionType.ACTIVE
}

function transactionKey(row: Record<string, string>): string {
  const transno = str(row.Transno)
  if (transno && transno !== '0') return `T-${transno}`
  return `R-${str(row.recno)}`
}

function parseToAccounts(raw: string, sourceAccountNumber: string): string[] {
  if (!raw) return []
  return raw
    .split(/[\/,\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== sourceAccountNumber)
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const confirmed = args.includes('--confirm=REPLACE-TRANSACTIONS')
  if (!dryRun && !confirmed) {
    console.error('Refusing to replace transactions. Use --dry-run or --confirm=REPLACE-TRANSACTIONS')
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

  const txNumbers = new Set<string>()
  const items: {
    transactionNumber: string
    accountNumber: string
    type: TransactionType
    toAccountNumber: string | null
    parcelNumber: string | null
    legalDescription: string | null
    taxLot: string | null
    subdivision: string | null
    waterRightAcres: number | null
    transactionDate: Date | null
    memo: string | null
    sourceRecno: number
    salesNumber: string | null
    allocationDate: Date | null
    currentLegal: string | null
    certificate: string | null
    vdist: string | null
    oldAccountNumber: string | null
    oldLegalDescription: string | null
    toAccountsRaw: string | null
    toLegal: string | null
    transFlag: boolean | null
    domesticWater: boolean | null
    priorDate: Date | null
    petitionNumber: string | null
    transferNumber: string | null
    sourceEc: string | null
  }[] = []

  let skippedNoAccount = 0
  let skippedNoPatron = 0
  let unknownToAcct = 0
  const unknownToAccounts = new Set<string>()
  const sourceEcCounts: Record<string, number> = {}

  for (const row of rows) {
    const accountNumber = str(row.Acctnbr)
    if (!accountNumber) {
      skippedNoAccount++
      continue
    }
    if (!knownAccounts.has(accountNumber)) {
      console.warn(`  WARN: account ${accountNumber} not in patrons — skipping recno ${row.recno}`)
      skippedNoPatron++
      continue
    }

    const sourceEc = emptyToNull(row.Ec)?.toUpperCase() || null
    if (sourceEc) sourceEcCounts[sourceEc] = (sourceEcCounts[sourceEc] || 0) + 1

    const transactionNumber = transactionKey(row)
    txNumbers.add(transactionNumber)

    const toAccountsRaw = emptyToNull(row.Toacct)
    const toCandidates = parseToAccounts(toAccountsRaw || '', accountNumber)
    const knownTo = toCandidates.filter((a) => knownAccounts.has(a))
    for (const a of toCandidates) {
      if (!knownAccounts.has(a)) {
        unknownToAcct++
        unknownToAccounts.add(a)
      }
    }

    const acres = parseFloat(str(row.WRacres))
    items.push({
      transactionNumber,
      accountNumber,
      type: mapEc(sourceEc || ''),
      toAccountNumber: knownTo[0] || null,
      parcelNumber: emptyToNull(row.Parcel),
      legalDescription: emptyToNull(row.Legaldesc),
      taxLot: emptyToNull(row.Taxlot),
      subdivision: emptyToNull(row.Subdiv),
      waterRightAcres: Number.isFinite(acres) ? acres : null,
      transactionDate: parseDate(row.Transdate),
      memo: emptyToNull(row.Memo),
      sourceRecno: parseInt(str(row.recno), 10),
      salesNumber: emptyToNull(row.Salesno),
      allocationDate: parseDate(row.Date),
      currentLegal: emptyToNull(row.Clegaldesc),
      certificate: emptyToNull(row.Cert),
      vdist: emptyToNull(row.VDIST),
      oldAccountNumber: emptyToNull(row.Oldacct),
      oldLegalDescription: emptyToNull(row.Oldlegal),
      toAccountsRaw,
      toLegal: emptyToNull(row.ToLegal),
      transFlag: parseBool(row.Transflag),
      domesticWater: parseBool(row.Domwater),
      priorDate: parseDate(row.PrDate),
      petitionNumber: emptyToNull(row.PetitionNo),
      transferNumber: emptyToNull(row.TransferNo),
      sourceEc,
    })
  }

  console.log(`
Ready:
  ${txNumbers.size}  transactions
  ${items.length}  items (1 per CSV row)
  ${skippedNoAccount}  skipped (no account number)
  ${skippedNoPatron}  skipped (patron not found)
  ${unknownToAcct}  unknown Toacct values ignored for the FK (raw Toacct still stored)
  Ec counts: ${JSON.stringify(sourceEcCounts)}
`)
  if (unknownToAccounts.size) {
    console.log(`Unknown Toacct samples: ${[...unknownToAccounts].slice(0, 20).join(', ')}`)
  }

  if (dryRun) {
    console.log('Dry run only — no database changes.')
    return
  }

  console.log('Deleting existing transaction items and transactions...')
  const deletedItems = await prisma.transactionItem.deleteMany({})
  const deletedTxs = await prisma.transaction.deleteMany({})
  console.log(`  deleted ${deletedItems.count} items, ${deletedTxs.count} transactions`)

  await prisma.transaction.createMany({
    data: [...txNumbers].map((transactionNumber) => ({ transactionNumber })),
  })
  const createdTxs = await prisma.transaction.findMany({
    select: { id: true, transactionNumber: true },
  })
  const txIds = new Map(createdTxs.map((t) => [t.transactionNumber, t.id]))

  const payload = items.map(({ transactionNumber, ...item }) => {
    const transactionId = txIds.get(transactionNumber)
    if (!transactionId) throw new Error(`Missing transaction ${transactionNumber}`)
    return { transactionId, ...item }
  })

  const chunkSize = 500
  for (let i = 0; i < payload.length; i += chunkSize) {
    await prisma.transactionItem.createMany({ data: payload.slice(i, i + chunkSize) })
    console.log(`  inserted items ${Math.min(i + chunkSize, payload.length)} / ${payload.length}`)
  }

  const finalTx = await prisma.transaction.count()
  const finalItems = await prisma.transactionItem.count()
  console.log(`
Done:
  ${finalTx}  transactions
  ${finalItems}  items
`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

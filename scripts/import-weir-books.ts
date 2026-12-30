/**
 * Replace WeirBook + WeirBookItem from shawnsweirreport.csv.
 *
 * Every CSV column is stored. Unique (Canal, Weir) → one WeirBook.
 * Each CSV row → one WeirBookItem.
 *
 *   Canal             → canal / weirNumber prefix
 *   Weir              → weirLocation / weirNumber suffix
 *   Split             → split
 *   Acres             → acres
 *   PvtAcres          → privateAcres
 *   Location          → description
 *   Delivery Name     → deliveryName; trailing account # → accountNumber
 *   Delivery Address  → deliveryAddress
 *   Delivery Phone    → deliveryPhone
 *   Weirmemo          → notes
 *
 * Dry run:  npx tsx scripts/import-weir-books.ts --dry-run
 * Replace:  npx tsx scripts/import-weir-books.ts --confirm=REPLACE-WEIR-BOOKS
 */
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const CSV_PATH = path.join(__dirname, '../dataFiles/WeirBook/shawnsweirreport.csv')

const CSV_COLUMNS = [
  'Canal',
  'Weir',
  'Split',
  'Acres',
  'PvtAcres',
  'Location',
  'Delivery Name',
  'Delivery Address',
  'Delivery Phone',
  'Weirmemo',
] as const

function str(value: unknown): string {
  return String(value ?? '').trim()
}

function emptyToNull(value: unknown): string | null {
  const text = str(value)
  return text ? text : null
}

function parseAcres(raw: unknown): number {
  const value = parseFloat(str(raw))
  return Number.isFinite(value) ? value : 0
}

function extractAccountNumber(deliveryName: string): string | null {
  const trimmed = deliveryName.trim()
  if (!trimmed) return null
  const match = trimmed.match(/(\d{3,6})\s*$/)
  return match ? match[1] : null
}

function imageKey(parts: {
  weirNumber: string
  accountNumber: string | null
  acres: number
  privateAcres: number
}): string {
  return [parts.weirNumber, parts.accountNumber || '', parts.acres, parts.privateAcres].join('|')
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const confirmed = args.includes('--confirm=REPLACE-WEIR-BOOKS')
  if (!dryRun && !confirmed) {
    console.error('Refusing to replace weir books. Use --dry-run or --confirm=REPLACE-WEIR-BOOKS')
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

  const books = new Map<string, { weirNumber: string; canal: string; weirLocation: number }>()
  const items: {
    weirNumber: string
    accountNumber: string | null
    acres: number
    privateAcres: number
    split: string | null
    description: string | null
    notes: string | null
    deliveryName: string | null
    deliveryAddress: string | null
    deliveryPhone: string | null
  }[] = []

  let skippedNoWeir = 0
  let unresolvedAccounts = 0
  const unresolved = new Set<string>()

  for (const row of rows) {
    const canal = str(row.Canal)
    const weirRaw = str(row.Weir)
    const weirLocation = parseInt(weirRaw, 10)
    if (!canal || !weirRaw || Number.isNaN(weirLocation)) {
      skippedNoWeir++
      continue
    }

    const weirNumber = `${canal}-${weirLocation}`
    if (!books.has(weirNumber)) {
      books.set(weirNumber, { weirNumber, canal, weirLocation })
    }

    const deliveryName = emptyToNull(row['Delivery Name'])
    const extracted = extractAccountNumber(deliveryName || '')
    let accountNumber: string | null = null
    if (extracted) {
      if (knownAccounts.has(extracted)) {
        accountNumber = extracted
      } else {
        unresolvedAccounts++
        unresolved.add(extracted)
      }
    }

    items.push({
      weirNumber,
      accountNumber,
      acres: parseAcres(row.Acres),
      privateAcres: parseAcres(row.PvtAcres),
      split: emptyToNull(row.Split),
      description: emptyToNull(row.Location),
      notes: emptyToNull(row.Weirmemo),
      deliveryName,
      deliveryAddress: emptyToNull(row['Delivery Address']),
      deliveryPhone: emptyToNull(row['Delivery Phone']),
    })
  }

  console.log(`
Ready:
  ${books.size}  weir books
  ${items.length}  items (1 per CSV row)
  ${skippedNoWeir}  skipped (no canal/weir)
  ${unresolvedAccounts}  unknown Delivery Name accounts (raw name still stored)
`)
  if (unresolved.size) {
    console.log(`Unknown account samples: ${[...unresolved].slice(0, 20).join(', ')}`)
  }

  if (dryRun) {
    console.log('Dry run only — no database changes.')
    return
  }

  const existingImages = await prisma.weirBookItem.findMany({
    where: { imageUrl: { not: null } },
    select: {
      imageUrl: true,
      accountNumber: true,
      acres: true,
      privateAcres: true,
      weirBook: { select: { weirNumber: true } },
    },
  })
  const imagesByKey = new Map<string, string[]>()
  for (const item of existingImages) {
    if (!item.imageUrl) continue
    const key = imageKey({
      weirNumber: item.weirBook.weirNumber,
      accountNumber: item.accountNumber,
      acres: item.acres,
      privateAcres: item.privateAcres,
    })
    const list = imagesByKey.get(key) || []
    list.push(item.imageUrl)
    imagesByKey.set(key, list)
  }
  console.log(`  preserving ${existingImages.length} item photos`)

  console.log('Deleting existing weir book items and weir books...')
  const deletedItems = await prisma.weirBookItem.deleteMany({})
  const deletedBooks = await prisma.weirBook.deleteMany({})
  console.log(`  deleted ${deletedItems.count} items, ${deletedBooks.count} weir books`)

  await prisma.weirBook.createMany({
    data: [...books.values()],
  })
  const createdBooks = await prisma.weirBook.findMany({
    select: { id: true, weirNumber: true },
  })
  const bookIds = new Map(createdBooks.map((b) => [b.weirNumber, b.id]))

  const payload = items.map((item) => {
    const weirBookId = bookIds.get(item.weirNumber)
    if (!weirBookId) throw new Error(`Missing weir book ${item.weirNumber}`)
    const { weirNumber: _weirNumber, ...rest } = item
    const key = imageKey(item)
    const photos = imagesByKey.get(key)
    const imageUrl = photos?.shift() || null
    return { weirBookId, ...rest, imageUrl }
  })

  const chunkSize = 500
  for (let i = 0; i < payload.length; i += chunkSize) {
    await prisma.weirBookItem.createMany({ data: payload.slice(i, i + chunkSize) })
    console.log(`  inserted items ${Math.min(i + chunkSize, payload.length)} / ${payload.length}`)
  }

  const restoredPhotos = payload.filter((item) => item.imageUrl).length
  const finalBooks = await prisma.weirBook.count()
  const finalItems = await prisma.weirBookItem.count()
  console.log(`
Done:
  ${finalBooks}  weir books
  ${finalItems}  items
  ${restoredPhotos}  photos restored
`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

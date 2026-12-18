import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const CSV_PATH = path.join(__dirname, '../dataFiles/Patrons/User.csv')

interface CsvRow {
  Acctnbr: string
  lname: string
  fname: string
  lname2: string
  fname2: string
  street1: string
  street2: string
  city: string
  state: string
  zip: string
  phone: string
  email: string
  WRacres: string
  Ttlasacres: string
  [key: string]: string
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = (value || '').trim()
  return trimmed || null
}

function buildLegalName(row: CsvRow): string | null {
  const lname  = (row.lname  || '').trim()
  const fname  = (row.fname  || '').trim()
  const lname2 = (row.lname2 || '').trim()
  const fname2 = (row.fname2 || '').trim()
  if (!lname && !fname) return null
  const primary   = [fname, lname].filter(Boolean).join(' ')
  const secondary = fname2 || lname2 ? [fname2, lname2].filter(Boolean).join(' ') : ''
  return secondary ? `${primary} / ${secondary}` : primary
}

function buildStreet(row: CsvRow): string {
  const line1 = (row.street1 || '').trim()
  const line2 = (row.street2 || '').trim()
  const street = [line1, line2].filter(Boolean).join(', ')
  return street || '(Address unknown)'
}

async function main() {
  const raw = fs.readFileSync(CSV_PATH, 'utf-8')

  const rows: CsvRow[] = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true,
  })

  console.log(`Parsed ${rows.length} rows from CSV`)

  const csvAccounts = new Set<string>()
  let upserted = 0
  let skipped = 0
  let errors = 0

  for (const row of rows) {
    const accountNumber = String(row.Acctnbr || '').trim()
    if (!accountNumber) { skipped++; continue }
    csvAccounts.add(accountNumber)

    const firstName = blankToNull(row.fname)
    const lastName  = blankToNull(row.lname)
    const legalName = buildLegalName(row)
    const street    = buildStreet(row)
    const city      = (row.city  || 'Bend').trim() || 'Bend'
    const state     = (row.state || 'OR').trim() || 'OR'
    const zip       = (row.zip   || '').trim() || '00000'
    const phone     = blankToNull(row.phone)
    const email     = blankToNull(row.email)
    const wrAcres   = parseFloat(row.WRacres    || '0') || 0
    const asAcres   = parseFloat(row.Ttlasacres || '0') || 0

    const data = {
      firstName,
      lastName,
      legalName,
      serviceStreet: street,
      serviceCity:   city,
      serviceState:  state,
      serviceZip:    zip,
      primaryPhone:  phone,
      primaryEmail:  email,
      totalWaterRightAcres: wrAcres,
      assessedAcres: asAcres,
    }

    try {
      await prisma.patron.upsert({
        where: { accountNumber },
        update: data,
        create: {
          accountNumber,
          ...data,
          serviceCountry: 'US',
          isActive: true,
        },
      })
      upserted++
    } catch (err: any) {
      console.error(`  ERROR on account ${accountNumber}: ${err.message}`)
      errors++
    }
  }

  if (csvAccounts.size === 0) {
    throw new Error('CSV contained no account numbers — aborting so existing patrons are not deleted')
  }

  const extras = await prisma.patron.findMany({
    where: { accountNumber: { notIn: [...csvAccounts] } },
    select: { accountNumber: true },
  })
  const extraAccounts = extras.map((p) => p.accountNumber)

  let removed = 0
  if (extraAccounts.length > 0) {
    console.log(`Removing ${extraAccounts.length} patron(s) not in CSV: ${extraAccounts.join(', ')}`)

    const extraInvoices = await prisma.invoice.findMany({
      where: { accountNumber: { in: extraAccounts } },
      select: { id: true },
    })
    const extraInvoiceIds = extraInvoices.map((inv) => inv.id)
    if (extraInvoiceIds.length > 0) {
      await prisma.invoiceLineItem.deleteMany({ where: { invoiceId: { in: extraInvoiceIds } } })
      await prisma.invoice.deleteMany({ where: { id: { in: extraInvoiceIds } } })
    }

    const deleted = await prisma.patron.deleteMany({
      where: { accountNumber: { in: extraAccounts } },
    })
    removed = deleted.count
  }

  const remaining = await prisma.patron.count()
  console.log(`\nDone: ${upserted} upserted, ${removed} removed, ${skipped} skipped, ${errors} errors`)
  console.log(`Patrons in database: ${remaining}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())

import { prisma } from '../src/lib/db'
import { importHistoricalSnotel } from '../src/lib/snotel/ingest'

async function main() {
  const endDate = process.argv[2]
  console.log('Importing Upper Deschutes-Crooked SNOTEL history from the NRCS AWDB REST API...')
  const result = await importHistoricalSnotel(endDate)
  console.log(
    `Imported ${result.imported} daily values for ${result.stations} stations (${result.beginDate} to ${result.endDate}).`
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

import { Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import { fetchBasinStationMetadata, fetchDailyBasinData, type AwdbDailyPoint } from './awdb'
import { BASIN_KEY, BASIN_STATIONS, HISTORICAL_BEGIN_DATE, MAX_REFRESH_DAYS } from './constants'
import { daysInclusive, eachWaterYearRange, isIsoDate, todayIso, utcDate } from './dates'

export interface RefreshResult {
  beginDate: string
  endDate: string
  stations: number
  imported: number
  chunks: { beginDate: string; endDate: string; imported: number }[]
}

function parseBeginDate(value?: string | null): string | undefined {
  if (value && value.includes(' ')) return value.slice(0, 10)
  if (value && isIsoDate(value.slice(0, 10))) return value.slice(0, 10)
  return undefined
}

export async function syncBasinStations() {
  const metadata = await fetchBasinStationMetadata()
  const byTriplet = new Map(metadata.map((row) => [row.stationTriplet, row]))

  for (const catalog of BASIN_STATIONS) {
    const meta = byTriplet.get(catalog.stationTriplet)
    const [stationId, stateCode, networkCode] = catalog.stationTriplet.split(':')
    await prisma.snotelStation.upsert({
      where: { stationTriplet: catalog.stationTriplet },
      update: {
        name: meta?.name || catalog.name,
        huc: meta?.huc || null,
        countyName: meta?.countyName || null,
        elevationFt: meta?.elevation ?? null,
        latitude: meta?.latitude ?? null,
        longitude: meta?.longitude ?? null,
        shefId: meta?.shefId || null,
        beginDate: parseBeginDate(meta?.beginDate) ? utcDate(parseBeginDate(meta?.beginDate)!) : null,
        basinKey: BASIN_KEY,
        isActive: true,
        sortOrder: catalog.sortOrder,
      },
      create: {
        stationTriplet: catalog.stationTriplet,
        stationId,
        stateCode,
        networkCode,
        name: meta?.name || catalog.name,
        huc: meta?.huc || null,
        countyName: meta?.countyName || null,
        elevationFt: meta?.elevation ?? null,
        latitude: meta?.latitude ?? null,
        longitude: meta?.longitude ?? null,
        shefId: meta?.shefId || null,
        beginDate: parseBeginDate(meta?.beginDate) ? utcDate(parseBeginDate(meta?.beginDate)!) : null,
        basinKey: BASIN_KEY,
        sortOrder: catalog.sortOrder,
      },
    })
  }

  return prisma.snotelStation.findMany({
    where: { basinKey: BASIN_KEY, isActive: true },
    orderBy: { sortOrder: 'asc' },
  })
}

async function upsertDailyValues(
  stationIds: Map<string, string>,
  points: AwdbDailyPoint[]
): Promise<number> {
  const rows = points
    .map((point) => {
      const stationId = stationIds.get(point.stationTriplet)
      if (!stationId) return null
      return {
        id: randomUUID(),
        stationId,
        date: point.date,
        element: point.element,
        value: point.value,
        median: point.median ?? null,
        qcFlag: point.qcFlag ?? null,
        qaFlag: point.qaFlag ?? null,
      }
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))

  const chunkSize = 400
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize)
    const values = chunk.map(
      (row) => Prisma.sql`(
        ${row.id},
        ${row.stationId},
        ${row.date}::date,
        ${row.element}::"SnotelElement",
        ${row.value},
        ${row.median},
        ${row.qcFlag},
        ${row.qaFlag},
        NOW(),
        NOW()
      )`
    )
    await prisma.$executeRaw`
      INSERT INTO snotel_daily_values (
        id, "stationId", date, element, value, median, "qcFlag", "qaFlag", "createdAt", "updatedAt"
      )
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("stationId", date, element)
      DO UPDATE SET
        value = EXCLUDED.value,
        median = EXCLUDED.median,
        "qcFlag" = EXCLUDED."qcFlag",
        "qaFlag" = EXCLUDED."qaFlag",
        "updatedAt" = NOW()
    `
  }

  return rows.length
}

export async function refreshSnotelData(options: {
  beginDate: string
  endDate: string
  allowLongRange?: boolean
}): Promise<RefreshResult> {
  const beginDate = options.beginDate
  const endDate = options.endDate
  if (!isIsoDate(beginDate) || !isIsoDate(endDate)) {
    throw new Error('beginDate and endDate must be YYYY-MM-DD')
  }
  if (beginDate > endDate) {
    throw new Error('beginDate must be on or before endDate')
  }
  if (!options.allowLongRange && daysInclusive(beginDate, endDate) > MAX_REFRESH_DAYS) {
    throw new Error(`Refresh range cannot exceed ${MAX_REFRESH_DAYS} days. Use the historical import script for the full period of record.`)
  }

  const stations = await syncBasinStations()
  const stationIds = new Map(stations.map((station) => [station.stationTriplet, station.id]))
  const chunks: RefreshResult['chunks'] = []
  let imported = 0

  for (const range of eachWaterYearRange(beginDate, endDate)) {
    const points = await fetchDailyBasinData(range.beginDate, range.endDate)
    const count = await upsertDailyValues(stationIds, points)
    imported += count
    chunks.push({ ...range, imported: count })
    if (options.allowLongRange) {
      console.log(`Imported ${count} values for ${range.beginDate} to ${range.endDate}`)
    }
  }

  await prisma.snotelStation.updateMany({
    where: { id: { in: stations.map((station) => station.id) } },
    data: { lastSyncedAt: new Date() },
  })

  return {
    beginDate,
    endDate,
    stations: stations.length,
    imported,
    chunks,
  }
}

export async function importHistoricalSnotel(endDate = todayIso()) {
  return refreshSnotelData({
    beginDate: HISTORICAL_BEGIN_DATE,
    endDate,
    allowLongRange: true,
  })
}

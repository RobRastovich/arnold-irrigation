import { prisma } from '@/lib/db'
import { BASIN_KEY, BASIN_NAME, BASIN_PLOT_URL, ELEMENT_LABELS, type SnotelElementCode } from './constants'
import { addDays, toIsoDate, utcDate, waterYearForDate, waterYearStart } from './dates'
import { basinIndex, percentOfMedian, type StationReading } from './summary'

export const SNOTEL_DAILY_LIMIT = 50000

function iso(date: Date): string {
  return toIsoDate(date)
}

export async function listSnotelStations() {
  const stations = await prisma.snotelStation.findMany({
    where: { basinKey: BASIN_KEY },
    orderBy: { sortOrder: 'asc' },
    include: {
      _count: { select: { values: true } },
    },
  })
  return stations.map((station) => ({
    id: station.id,
    stationTriplet: station.stationTriplet,
    name: station.name,
    huc: station.huc,
    countyName: station.countyName,
    elevationFt: station.elevationFt,
    latitude: station.latitude,
    longitude: station.longitude,
    shefId: station.shefId,
    beginDate: station.beginDate ? iso(station.beginDate) : null,
    lastSyncedAt: station.lastSyncedAt?.toISOString() ?? null,
    valueCount: station._count.values,
  }))
}

async function latestDateWithData(): Promise<string | null> {
  const latest = await prisma.snotelDailyValue.findFirst({
    where: { element: 'WTEQ' },
    orderBy: { date: 'desc' },
    select: { date: true },
  })
  return latest ? iso(latest.date) : null
}

async function readingsForDate(date: string, element: SnotelElementCode): Promise<StationReading[]> {
  const stations = await prisma.snotelStation.findMany({
    where: { basinKey: BASIN_KEY, isActive: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      values: {
        where: { date: utcDate(date), element },
        take: 1,
      },
    },
  })

  return stations.map((station) => {
    const row = station.values[0]
    const value = row?.value ?? null
    const median = row?.median ?? null
    return {
      stationTriplet: station.stationTriplet,
      name: station.name,
      elevationFt: station.elevationFt,
      value,
      median,
      percentOfMedian: percentOfMedian(value, median),
    }
  })
}

export async function getSnowpackSummary(date?: string) {
  const asOf = date || (await latestDateWithData())
  if (!asOf) {
    return {
      basinKey: BASIN_KEY,
      basinName: BASIN_NAME,
      plotUrl: BASIN_PLOT_URL,
      asOf: null,
      waterYear: null,
      snowWater: null,
      precipitation: null,
      snowDepth: null,
      stations: [],
      note: 'No SNOTEL values are stored yet. Refresh from the AWDB REST API first.',
    }
  }

  const [wteq, prec, snwd] = await Promise.all([
    readingsForDate(asOf, 'WTEQ'),
    readingsForDate(asOf, 'PREC'),
    readingsForDate(asOf, 'SNWD'),
  ])

  const stations = wteq.map((snow, index) => ({
    stationTriplet: snow.stationTriplet,
    name: snow.name,
    elevationFt: snow.elevationFt,
    wteqIn: snow.value,
    wteqMedianIn: snow.median,
    wteqPercentOfMedian: snow.percentOfMedian,
    precIn: prec[index]?.value ?? null,
    precMedianIn: prec[index]?.median ?? null,
    precPercentOfMedian: prec[index]?.percentOfMedian ?? null,
    snwdIn: snwd[index]?.value ?? null,
  }))

  return {
    basinKey: BASIN_KEY,
    basinName: BASIN_NAME,
    plotUrl: BASIN_PLOT_URL,
    asOf,
    waterYear: waterYearForDate(asOf),
    units: 'inches',
    snowWater: {
      label: ELEMENT_LABELS.WTEQ,
      ...basinIndex(wteq),
    },
    precipitation: {
      label: ELEMENT_LABELS.PREC,
      ...basinIndex(prec),
    },
    snowDepth: {
      label: ELEMENT_LABELS.SNWD,
      ...basinIndex(snwd),
    },
    stations,
    source: 'USDA NRCS AWDB REST API',
  }
}

export async function getSnotelDaily(options: {
  beginDate: string
  endDate: string
  element?: SnotelElementCode
  stationTriplet?: string
}) {
  const values = await prisma.snotelDailyValue.findMany({
    where: {
      date: { gte: utcDate(options.beginDate), lte: utcDate(options.endDate) },
      ...(options.element ? { element: options.element } : {}),
      station: {
        basinKey: BASIN_KEY,
        ...(options.stationTriplet ? { stationTriplet: options.stationTriplet } : {}),
      },
    },
    include: { station: { select: { stationTriplet: true, name: true } } },
    orderBy: [{ date: 'asc' }, { station: { sortOrder: 'asc' } }, { element: 'asc' }],
    take: SNOTEL_DAILY_LIMIT,
  })

  return values.map((row) => ({
    date: iso(row.date),
    stationTriplet: row.station.stationTriplet,
    stationName: row.station.name,
    element: row.element,
    value: row.value,
    median: row.median,
    percentOfMedian: percentOfMedian(row.value, row.median),
    qcFlag: row.qcFlag,
    qaFlag: row.qaFlag,
    unit: 'in',
  }))
}

export async function getSnowpackHistory(options: { monthDay: string; element?: SnotelElementCode }) {
  const element = options.element || 'WTEQ'
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(options.monthDay)) {
    throw new Error('monthDay must be MM-DD')
  }

  const rows = await prisma.$queryRaw<
    { date: Date; stationTriplet: string; name: string; value: number; median: number | null }[]
  >`
    SELECT v.date, s."stationTriplet", s.name, v.value, v.median
    FROM snotel_daily_values v
    JOIN snotel_stations s ON s.id = v."stationId"
    WHERE s."basinKey" = ${BASIN_KEY}
      AND v.element = ${element}::"SnotelElement"
      AND to_char(v.date, 'MM-DD') = ${options.monthDay}
    ORDER BY v.date ASC, s."sortOrder" ASC
  `

  const byDate = new Map<string, StationReading[]>()
  for (const row of rows) {
    const date = iso(row.date)
    const list = byDate.get(date) ?? []
    list.push({
      stationTriplet: row.stationTriplet,
      name: row.name,
      value: row.value,
      median: row.median,
      percentOfMedian: percentOfMedian(row.value, row.median),
    })
    byDate.set(date, list)
  }

  return [...byDate.entries()].map(([date, readings]) => ({
    date,
    waterYear: waterYearForDate(date),
    element,
    ...basinIndex(readings),
  }))
}

export function defaultRefreshRange(today = new Date()) {
  const endDate = toIsoDate(today)
  const waterYear = waterYearForDate(endDate)
  const beginDate = waterYearStart(waterYear)
  const fallback = addDays(endDate, -21)
  return {
    beginDate: beginDate < fallback ? beginDate : fallback,
    endDate,
  }
}

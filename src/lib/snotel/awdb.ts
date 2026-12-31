import {
  AWDB_BASE_URL,
  BASIN_STATIONS,
  SNOTEL_ELEMENTS,
  type SnotelElementCode,
} from './constants'

export interface AwdbStationMetadata {
  stationTriplet: string
  stationId: string
  stateCode: string
  networkCode: string
  name: string
  huc?: string
  countyName?: string
  elevation?: number
  latitude?: number
  longitude?: number
  shefId?: string
  beginDate?: string
}

export interface AwdbDailyPoint {
  stationTriplet: string
  date: string
  element: SnotelElementCode
  value: number
  median?: number
  qcFlag?: string
  qaFlag?: string
}

interface AwdbDataValue {
  date?: string
  value?: number | null
  median?: number | null
  qcFlag?: string
  qaFlag?: string
}

interface AwdbStationData {
  stationTriplet?: string
  data?: {
    stationElement?: { elementCode?: string }
    values?: AwdbDataValue[]
  }[]
}

function isElement(value: string | undefined): value is SnotelElementCode {
  return Boolean(value && (SNOTEL_ELEMENTS as readonly string[]).includes(value))
}

async function awdbGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${AWDB_BASE_URL}${path}`)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`AWDB ${path} failed (${res.status}): ${body.slice(0, 300)}`)
  }
  return (await res.json()) as T
}

export async function fetchBasinStationMetadata(): Promise<AwdbStationMetadata[]> {
  const triplets = BASIN_STATIONS.map((station) => station.stationTriplet).join(',')
  const rows = await awdbGet<AwdbStationMetadata[]>('/stations', {
    stationTriplets: triplets,
    returnStationElements: 'false',
  })
  return Array.isArray(rows) ? rows : []
}

export function parseAwdbDailyData(payload: unknown): AwdbDailyPoint[] {
  if (!Array.isArray(payload)) return []
  const points: AwdbDailyPoint[] = []
  for (const station of payload as AwdbStationData[]) {
    const stationTriplet = station.stationTriplet
    if (!stationTriplet) continue
    for (const series of station.data ?? []) {
      const element = series.stationElement?.elementCode
      if (!isElement(element)) continue
      for (const row of series.values ?? []) {
        if (!row.date || row.value == null || Number.isNaN(Number(row.value))) continue
        const point: AwdbDailyPoint = {
          stationTriplet,
          date: String(row.date).slice(0, 10),
          element,
          value: Number(row.value),
        }
        if (row.median != null && !Number.isNaN(Number(row.median))) point.median = Number(row.median)
        if (row.qcFlag) point.qcFlag = row.qcFlag
        if (row.qaFlag) point.qaFlag = row.qaFlag
        points.push(point)
      }
    }
  }
  return points
}

export async function fetchDailyBasinData(beginDate: string, endDate: string): Promise<AwdbDailyPoint[]> {
  const payload = await awdbGet<unknown>('/data', {
    stationTriplets: BASIN_STATIONS.map((station) => station.stationTriplet).join(','),
    elements: SNOTEL_ELEMENTS.join(','),
    duration: 'DAILY',
    beginDate,
    endDate,
    centralTendencyType: 'MEDIAN',
    returnFlags: 'true',
  })
  return parseAwdbDailyData(payload)
}

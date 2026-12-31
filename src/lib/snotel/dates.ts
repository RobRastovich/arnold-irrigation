export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function utcDate(iso: string): Date {
  return parseIsoDate(iso)
}

export function todayIso(now = new Date()): string {
  return toIsoDate(now)
}

/** Water year is named for the calendar year of September 30. */
export function waterYearForDate(iso: string): number {
  const [year, month] = iso.split('-').map(Number)
  return month >= 10 ? year + 1 : year
}

export function waterYearStart(waterYear: number): string {
  return `${waterYear - 1}-10-01`
}

export function waterYearEnd(waterYear: number): string {
  return `${waterYear}-09-30`
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return toIsoDate(date)
}

export function daysInclusive(beginDate: string, endDate: string): number {
  const start = parseIsoDate(beginDate).getTime()
  const end = parseIsoDate(endDate).getTime()
  return Math.floor((end - start) / 86400000) + 1
}

export function eachWaterYearRange(beginDate: string, endDate: string): { beginDate: string; endDate: string }[] {
  const ranges: { beginDate: string; endDate: string }[] = []
  let cursor = beginDate
  while (cursor <= endDate) {
    const wy = waterYearForDate(cursor)
    const chunkEnd = waterYearEnd(wy) < endDate ? waterYearEnd(wy) : endDate
    ranges.push({ beginDate: cursor, endDate: chunkEnd })
    cursor = addDays(chunkEnd, 1)
  }
  return ranges
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseIsoDate(value).getTime())
}

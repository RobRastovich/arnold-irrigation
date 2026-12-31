export interface StationReading {
  stationTriplet: string
  name: string
  elevationFt?: number | null
  value: number | null
  median: number | null
  percentOfMedian: number | null
}

export interface BasinIndex {
  stationCount: number
  stationsWithMedian: number
  averageValue: number | null
  averageMedian: number | null
  percentOfMedian: number | null
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

export function percentOfMedian(value: number | null | undefined, median: number | null | undefined): number | null {
  if (value == null || median == null || median === 0) return null
  return round((value / median) * 100, 0)
}

/** NRCS basin index: sum of station values divided by sum of station medians. */
export function basinIndex(readings: StationReading[]): BasinIndex {
  const withValue = readings.filter((row) => row.value != null)
  const withMedian = readings.filter((row) => row.value != null && row.median != null && row.median !== 0)
  const valueSum = withMedian.reduce((sum, row) => sum + (row.value as number), 0)
  const medianSum = withMedian.reduce((sum, row) => sum + (row.median as number), 0)
  const averageValue = withValue.length
    ? round(withValue.reduce((sum, row) => sum + (row.value as number), 0) / withValue.length, 2)
    : null
  const averageMedian = withMedian.length
    ? round(withMedian.reduce((sum, row) => sum + (row.median as number), 0) / withMedian.length, 2)
    : null
  return {
    stationCount: withValue.length,
    stationsWithMedian: withMedian.length,
    averageValue,
    averageMedian,
    percentOfMedian: medianSum > 0 ? round((valueSum / medianSum) * 100, 0) : null,
  }
}

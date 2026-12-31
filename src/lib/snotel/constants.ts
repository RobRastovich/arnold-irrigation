export const AWDB_BASE_URL = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1'

export const BASIN_KEY = 'upper_deschutes-crooked'
export const BASIN_NAME = 'Upper Deschutes-Crooked'
export const BASIN_PLOT_URL =
  'https://nwcc-apps.sc.egov.usda.gov/awdb/basin-plots/POR/PREC/assocHUCor_8/upper_deschutes-crooked.html'

export const SNOTEL_ELEMENTS = ['WTEQ', 'PREC', 'SNWD'] as const
export type SnotelElementCode = (typeof SNOTEL_ELEMENTS)[number]

export const ELEMENT_LABELS: Record<SnotelElementCode, string> = {
  WTEQ: 'Snow water equivalent',
  PREC: 'Water-year precipitation accumulation',
  SNWD: 'Snow depth',
}

/** NRCS Oregon basin-plot stations for Upper Deschutes-Crooked (assoc HUC-8). */
export const BASIN_STATIONS: { stationTriplet: string; name: string; sortOrder: number }[] = [
  { stationTriplet: '767:OR:SNTL', name: 'Snow Mountain', sortOrder: 10 },
  { stationTriplet: '440:OR:SNTL', name: 'Derr.', sortOrder: 20 },
  { stationTriplet: '815:OR:SNTL', name: 'Three Creeks Meadow', sortOrder: 30 },
  { stationTriplet: '801:OR:SNTL', name: 'Summit Lake', sortOrder: 40 },
  { stationTriplet: '545:OR:SNTL', name: 'Irish Taylor', sortOrder: 50 },
  { stationTriplet: '671:OR:SNTL', name: 'Ochoco Meadows', sortOrder: 60 },
  { stationTriplet: '388:OR:SNTL', name: 'Cascade Summit', sortOrder: 70 },
  { stationTriplet: '719:OR:SNTL', name: 'Roaring River', sortOrder: 80 },
  { stationTriplet: '660:OR:SNTL', name: 'New Crescent Lake', sortOrder: 90 },
  { stationTriplet: '395:OR:SNTL', name: 'Chemult Alternate', sortOrder: 100 },
  { stationTriplet: '526:OR:SNTL', name: 'Hogg Pass', sortOrder: 110 },
  { stationTriplet: '619:OR:SNTL', name: 'Mckenzie', sortOrder: 120 },
  { stationTriplet: '729:OR:SNTL', name: 'Salt Creek Falls', sortOrder: 130 },
  { stationTriplet: '733:OR:SNTL', name: 'Santiam Jct.', sortOrder: 140 },
]

export const HISTORICAL_BEGIN_DATE = '1979-10-01'
export const MAX_REFRESH_DAYS = 800

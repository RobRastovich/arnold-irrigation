import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseAwdbDailyData } from './awdb'
import { eachWaterYearRange, waterYearForDate } from './dates'
import { basinIndex, percentOfMedian } from './summary'

describe('AWDB daily parser', () => {
  it('keeps snow water, precipitation, median, and flags', () => {
    const points = parseAwdbDailyData([
      {
        stationTriplet: '545:OR:SNTL',
        data: [
          {
            stationElement: { elementCode: 'WTEQ' },
            values: [{ date: '2026-12-30', value: 9.1, median: 13.1, qcFlag: 'V', qaFlag: 'R' }],
          },
          {
            stationElement: { elementCode: 'PREC' },
            values: [{ date: '2026-12-30', value: 19.0, median: 27.8 }],
          },
          {
            stationElement: { elementCode: 'TOBS' },
            values: [{ date: '2026-12-30', value: 28 }],
          },
        ],
      },
    ])

    assert.equal(points.length, 2)
    assert.deepEqual(points[0], {
      stationTriplet: '545:OR:SNTL',
      date: '2026-12-30',
      element: 'WTEQ',
      value: 9.1,
      median: 13.1,
      qcFlag: 'V',
      qaFlag: 'R',
    })
    assert.equal(points[1].element, 'PREC')
    assert.equal(points[1].value, 19)
  })
})

describe('basin index', () => {
  it('uses NRCS sum-of-stations percent of median', () => {
    const index = basinIndex([
      { stationTriplet: 'a', name: 'A', value: 8, median: 10, percentOfMedian: 80 },
      { stationTriplet: 'b', name: 'B', value: 4, median: 10, percentOfMedian: 40 },
    ])
    assert.equal(index.percentOfMedian, 60)
    assert.equal(index.averageValue, 6)
    assert.equal(percentOfMedian(8.4, 12.2), 69)
  })
})

describe('water year chunks', () => {
  it('splits a range on September 30', () => {
    assert.equal(waterYearForDate('2026-12-31'), 2027)
    assert.deepEqual(eachWaterYearRange('2026-09-29', '2026-10-02'), [
      { beginDate: '2026-09-29', endDate: '2026-09-30' },
      { beginDate: '2026-10-01', endDate: '2026-10-02' },
    ])
  })
})

describe('AWDB missing values', () => {
  it('skips null snowpack readings', () => {
    const points = parseAwdbDailyData([
      {
        stationTriplet: '545:OR:SNTL',
        data: [
          {
            stationElement: { elementCode: 'WTEQ' },
            values: [
              { date: '2026-12-30', value: 9.1, median: 13.1 },
              { date: '2026-12-31', value: null },
            ],
          },
        ],
      },
    ])
    assert.equal(points.length, 1)
    assert.equal(points[0].date, '2026-12-30')
  })
})

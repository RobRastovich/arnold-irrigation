import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { countHeadgates, isChargeType } from './charge-types'

describe('countHeadgates', () => {
  it('counts unique canal/gate pairs', () => {
    assert.equal(
      countHeadgates([
        { canal: 'MAIN', gate: '35478' },
        { canal: 'MAIN', gate: '35445' },
      ]),
      2
    )
  })

  it('counts the same headgate once when it appears on multiple tax lots', () => {
    assert.equal(
      countHeadgates([
        { canal: 'MAIN', gate: '22366' },
        { canal: 'MAIN', gate: '22366' },
        { canal: 'MAIN', gate: '22366' },
      ]),
      1
    )
  })

  it('ignores turnouts with no gate', () => {
    assert.equal(
      countHeadgates([
        { canal: 'Z NO DELIVERY', gate: '' },
        { canal: 'MAIN', gate: '  ' },
        { canal: 'MAIN', gate: '35478' },
      ]),
      1
    )
  })
})

describe('isChargeType', () => {
  it('accepts per headgate', () => {
    assert.equal(isChargeType('PER_HEADGATE'), true)
    assert.equal(isChargeType('PER_TAX'), false)
  })
})

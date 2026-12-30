import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  displayPersonName,
  normalizeEmail,
  normalizeUsPhone,
  resolveRecipient,
} from './communication-recipients'

describe('normalizeUsPhone', () => {
  it('adds +1 to 10-digit US numbers', () => {
    assert.equal(normalizeUsPhone('(541) 555-0199'), '+15415550199')
  })

  it('keeps an existing country code', () => {
    assert.equal(normalizeUsPhone('1-541-555-0199'), '+15415550199')
    assert.equal(normalizeUsPhone('+1 541 555 0199'), '+15415550199')
  })

  it('rejects incomplete numbers', () => {
    assert.equal(normalizeUsPhone('555-0199'), null)
    assert.equal(normalizeUsPhone(''), null)
  })

  it('uses the first usable number in a multi-value field', () => {
    assert.equal(
      normalizeUsPhone('541-382-6735; 541-610-7610 (Brad); 541-480-1963 (J'),
      '+15413826735'
    )
    assert.equal(normalizeUsPhone('Renter-Dan Meredith-208-830-4970'), '+12088304970')
  })
})

describe('normalizeEmail', () => {
  it('accepts a simple address', () => {
    assert.equal(normalizeEmail('  Pat@Example.com '), 'Pat@Example.com')
  })

  it('rejects invalid addresses', () => {
    assert.equal(normalizeEmail('not-an-email'), null)
    assert.equal(normalizeEmail(''), null)
  })

  it('uses the first address in a multi-value field', () => {
    assert.equal(
      normalizeEmail('Brad@ABVHS.com; brad.elliott56@gmail.com'),
      'Brad@ABVHS.com'
    )
    assert.equal(normalizeEmail('rk@kell-con.com (Rob)'), 'rk@kell-con.com')
  })
})

describe('resolveRecipient', () => {
  const patron = {
    firstName: 'Pat',
    lastName: 'Miller',
    legalName: 'Miller Farms',
    primaryEmail: 'pat@example.com',
    primaryPhone: '541-555-0100',
  }

  it('uses the patron primary email', () => {
    assert.deepEqual(resolveRecipient('EMAIL', patron), {
      recipientName: 'Pat Miller',
      recipientAddress: 'pat@example.com',
    })
  })

  it('uses the patron primary phone in E.164', () => {
    assert.deepEqual(resolveRecipient('SMS', patron), {
      recipientName: 'Pat Miller',
      recipientAddress: '+15415550100',
    })
  })

  it('uses an additional contact when provided', () => {
    assert.deepEqual(
      resolveRecipient('EMAIL', patron, {
        firstName: 'Alex',
        lastName: 'Miller',
        email: 'alex@example.com',
        mobilePhone: '5415550111',
      }),
      {
        recipientName: 'Alex Miller',
        recipientAddress: 'alex@example.com',
      }
    )
  })

  it('returns an error when the chosen recipient has no usable address', () => {
    assert.deepEqual(resolveRecipient('EMAIL', { ...patron, primaryEmail: null }), {
      error: 'This patron does not have a valid primary email address.',
    })
    assert.deepEqual(
      resolveRecipient('SMS', patron, {
        firstName: 'Alex',
        lastName: 'Miller',
        email: 'alex@example.com',
        mobilePhone: '',
      }),
      { error: 'This contact does not have a valid mobile phone number.' }
    )
  })
})

describe('displayPersonName', () => {
  it('falls back to legal name', () => {
    assert.equal(displayPersonName({ legalName: 'Miller Farms' }), 'Miller Farms')
  })
})

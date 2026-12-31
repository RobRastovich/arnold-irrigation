import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  districtLocalToIso,
  formatMeetingWhen,
  isBlankHtml,
  parseMeetingPayload,
  publicMeetingView,
  toDateTimeLocalValue,
} from './public-meetings'

describe('parseMeetingPayload', () => {
  it('requires a title and start time', () => {
    assert.throws(() => parseMeetingPayload({ title: '', startsAt: '2026-04-14T18:00:00.000Z' }), /title/)
    assert.throws(() => parseMeetingPayload({ title: 'Board Meeting' }), /date and time/)
  })

  it('rejects an end time before the start', () => {
    assert.throws(
      () =>
        parseMeetingPayload({
          title: 'Board Meeting',
          startsAt: '2026-04-14T18:00:00.000Z',
          endsAt: '2026-04-14T17:00:00.000Z',
        }),
      /End time/
    )
  })
})

describe('publicMeetingView', () => {
  it('hides draft agendas and minutes from the public page', () => {
    const view = publicMeetingView({
      agenda: '<p>Call to order</p>',
      agendaStatus: 'DRAFT',
      minutes: '<p>Approved</p>',
      minutesStatus: 'PUBLISHED',
    })
    assert.equal(view.agenda, null)
    assert.equal(view.minutes, '<p>Approved</p>')
  })
})

describe('meeting date helpers', () => {
  it('treats empty editor HTML as blank', () => {
    assert.equal(isBlankHtml('<p></p>'), true)
    assert.equal(isBlankHtml('<p>Budget hearing</p>'), false)
  })

  it('formats a Pacific meeting time for the public page', () => {
    const label = formatMeetingWhen('2026-04-14T18:00:00.000Z', '2026-04-14T20:00:00.000Z')
    assert.match(label, /April 14, 2026/)
    assert.match(label, /11:00 AM/)
    assert.match(label, /1:00 PM/)
  })

  it('round-trips a district local datetime', () => {
    const iso = districtLocalToIso('2026-04-14T11:00')
    assert.equal(toDateTimeLocalValue(iso), '2026-04-14T11:00')
  })
})

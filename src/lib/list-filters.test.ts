import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { containsWholeWord, matchesAnyWholeWord } from './list-filters'

describe('containsWholeWord', () => {
  it('does not match a partial token like 10 inside 1019', () => {
    assert.equal(containsWholeWord('1019', '10'), false)
    assert.equal(containsWholeWord('Ticket 1019', '10'), false)
  })

  it('matches a whole token or phrase', () => {
    assert.equal(containsWholeWord('1019', '1019'), true)
    assert.equal(containsWholeWord('Juanita Harvey', 'Harvey'), true)
    assert.equal(containsWholeWord('Juanita Harvey', 'Juanita Harvey'), true)
  })

  it('treats hyphen and underscore as word boundaries', () => {
    assert.equal(containsWholeWord('TK-1019', '1019'), true)
    assert.equal(containsWholeWord('NOT_STARTED', 'started'), true)
  })
})

describe('matchesAnyWholeWord', () => {
  it('returns true when any field has the whole word', () => {
    assert.equal(matchesAnyWholeWord('Harvey', 'Juanita Harvey', '1019'), true)
    assert.equal(matchesAnyWholeWord('10', '1019', 'ticket 1019'), false)
  })
})

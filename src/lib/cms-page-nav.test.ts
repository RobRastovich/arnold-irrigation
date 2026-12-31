import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { cmsPagePath, linkMatchesPage, parseMenuPlacement, slugFromNavUrl } from './cms-page-nav'

describe('cmsPagePath', () => {
  it('normalizes slugs to a site path', () => {
    assert.equal(cmsPagePath('staff'), '/staff')
    assert.equal(cmsPagePath('/board-of-directors'), '/board-of-directors')
    assert.equal(cmsPagePath('  projects  '), '/projects')
  })
})

describe('linkMatchesPage', () => {
  it('matches a link attached to the page id', () => {
    assert.equal(
      linkMatchesPage({ url: '/old-staff', cmsPageId: 'page-1' }, { id: 'page-1', slug: 'staff' }),
      true
    )
  })

  it('matches an unattached link by slug path', () => {
    assert.equal(
      linkMatchesPage({ url: '/staff', cmsPageId: null }, { id: 'page-1', slug: 'staff' }),
      true
    )
    assert.equal(
      linkMatchesPage({ url: '/district/staff', cmsPageId: null }, { id: 'page-1', slug: 'staff' }),
      false
    )
  })

  it('does not steal a link that belongs to another page', () => {
    assert.equal(
      linkMatchesPage({ url: '/staff', cmsPageId: 'page-2' }, { id: 'page-1', slug: 'staff' }),
      false
    )
  })
})

describe('slugFromNavUrl', () => {
  it('strips leading and trailing slashes from a menu URL', () => {
    assert.equal(slugFromNavUrl('/staff'), 'staff')
    assert.equal(slugFromNavUrl('district/history'), 'district/history')
    assert.equal(slugFromNavUrl('/board-of-directors/'), 'board-of-directors')
  })
})

describe('parseMenuPlacement', () => {
  it('reads editor placement fields', () => {
    assert.deepEqual(
      parseMenuPlacement({ showInNav: true, navGroupId: 'group-1', navLabel: ' Staff ' }),
      { showInNav: true, navGroupId: 'group-1', navLabel: 'Staff' }
    )
  })

  it('treats a blank group as a top-level menu item', () => {
    assert.deepEqual(parseMenuPlacement({ showInNav: true, navGroupId: '' }), {
      showInNav: true,
      navGroupId: null,
    })
  })
})

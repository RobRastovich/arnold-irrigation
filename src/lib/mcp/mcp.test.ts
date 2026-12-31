import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { canUseTool } from './access'
import { listAllowedToolNames } from './tools'
import { sha256Hex } from '../oauth/crypto'

describe('feature-filtered MCP tools', () => {
  it('hides patron tools when the staff user lacks the patrons feature', () => {
    const names = listAllowedToolNames({ role: 'STAFF' }, ['turnouts'])
    assert.equal(names.includes('list_turnouts'), true)
    assert.equal(names.includes('list_patrons'), false)
    assert.equal(names.includes('list_users'), false)
    assert.equal(names.includes('whoami'), true)
  })

  it('shows admin-only tools only to admins', () => {
    const staff = listAllowedToolNames({ role: 'STAFF' }, ['audit-logs', 'tickets'])
    const admin = listAllowedToolNames({ role: 'ADMIN' }, ['audit-logs', 'tickets'])
    assert.equal(staff.includes('purge_audit_logs'), false)
    assert.equal(staff.includes('delete_ticket'), false)
    assert.equal(admin.includes('purge_audit_logs'), true)
    assert.equal(admin.includes('list_users'), true)
    assert.equal(admin.includes('refresh_sandbox'), true)
  })

  it('shows snowpack tools when the staff user has the snowpack feature', () => {
    const names = listAllowedToolNames({ role: 'STAFF' }, ['snowpack'])
    assert.equal(names.includes('get_snowpack_summary'), true)
    assert.equal(names.includes('refresh_snotel_data'), true)
    assert.equal(names.includes('list_storage_reports'), false)
  })

  it('requires admin role for sandbox tools', () => {
    assert.equal(canUseTool({ role: 'STAFF' }, [], { feature: 'sandbox', adminOnly: true }), false)
    assert.equal(canUseTool({ role: 'ADMIN' }, [], { feature: 'sandbox', adminOnly: true }), true)
  })
})

describe('refresh token hashing', () => {
  it('stores a stable hash for rotation lookups', () => {
    assert.equal(sha256Hex('refresh-token'), sha256Hex('refresh-token'))
    assert.notEqual(sha256Hex('refresh-token'), sha256Hex('other-token'))
  })
})

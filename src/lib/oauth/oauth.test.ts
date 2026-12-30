import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { generateMcpAccessToken, generateToken, verifyMcpAccessToken, verifyToken } from '../auth'
import { sha256Base64Url, verifyPkceS256 } from './crypto'
import { staffLoginError } from './staff'
import { resourcesMatch } from './urls'

describe('PKCE S256', () => {
  it('accepts a matching verifier and challenge', () => {
    const verifier = 'a'.repeat(43)
    const challenge = sha256Base64Url(verifier)
    assert.equal(verifyPkceS256(verifier, challenge), true)
  })

  it('rejects a mismatched verifier', () => {
    const challenge = sha256Base64Url('a'.repeat(43))
    assert.equal(verifyPkceS256('b'.repeat(43), challenge), false)
  })
})

describe('MCP access tokens', () => {
  const audience = 'http://localhost:3000/api/mcp'
  const payload = {
    userId: 'user-1',
    email: 'staff@arnoldid.com',
    role: 'STAFF',
    firstName: 'Staff',
    lastName: 'User',
  }

  it('accepts a token issued for the MCP audience', () => {
    const token = generateMcpAccessToken(payload, audience)
    const verified = verifyMcpAccessToken(token, audience)
    assert.equal(verified?.userId, 'user-1')
    assert.equal(verified?.tokenUse, 'mcp')
  })

  it('rejects a website JWT', () => {
    const token = generateToken(payload)
    assert.equal(verifyMcpAccessToken(token, audience), null)
    assert.equal(verifyToken(token)?.userId, 'user-1')
  })

  it('rejects an MCP token on the website verifier', () => {
    const token = generateMcpAccessToken(payload, audience)
    assert.equal(verifyToken(token), null)
  })

  it('rejects a token with the wrong audience', () => {
    const token = generateMcpAccessToken(payload, audience)
    assert.equal(verifyMcpAccessToken(token, 'https://example.com/api/mcp'), null)
  })
})

describe('staff login rules', () => {
  it('rejects patron accounts', () => {
    assert.equal(staffLoginError({ role: 'PATRON', isActive: true }), 'Access denied. Admin and staff only.')
  })

  it('allows active staff', () => {
    assert.equal(staffLoginError({ role: 'STAFF', isActive: true }), null)
  })
})

describe('resource matching', () => {
  it('ignores a trailing slash', () => {
    assert.equal(resourcesMatch('http://localhost:3000/api/mcp/', 'http://localhost:3000/api/mcp'), true)
  })
})

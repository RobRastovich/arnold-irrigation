/**
 * Protocol check for the remote MCP:
 * unauthenticated 401, OAuth token exchange, tools/list, a read tool,
 * and a forbidden tool for a staff user missing that feature.
 *
 * Usage:
 *   APP_PUBLIC_URL=http://localhost:3001 npx tsx scripts/mcp-protocol-check.ts
 */

import { createHash, randomBytes } from 'crypto'

const origin = (process.env.APP_PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, '')
const mcpUrl = `${origin}/api/mcp`
const adminEmail = process.env.MCP_CHECK_ADMIN_EMAIL || 'admin@arnoldid.com'
const adminPassword = process.env.MCP_CHECK_ADMIN_PASSWORD || 'Arnold-06172026'
const staffEmail = process.env.MCP_CHECK_STAFF_EMAIL || 'staff@arnoldid.com'
const staffPassword = process.env.MCP_CHECK_STAFF_PASSWORD || 'Staff123!'

function pkce() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

async function json(response: Response) {
  const text = await response.text()
  const sse = text
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .filter(Boolean)
  const payload = sse.length ? sse[sse.length - 1] : text
  try {
    return JSON.parse(payload)
  } catch {
    return payload
  }
}

async function registerClient() {
  const response = await fetch(`${origin}/api/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'MCP protocol check',
      redirect_uris: ['http://127.0.0.1:9876/callback'],
      token_endpoint_auth_method: 'none',
    }),
  })
  if (!response.ok) throw new Error(`register failed: ${response.status} ${await response.text()}`)
  return json(response)
}

async function authorize(email: string, password: string, clientId: string, challenge: string) {
  const response = await fetch(`${origin}/api/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      client_id: clientId,
      redirect_uri: 'http://127.0.0.1:9876/callback',
      state: 'protocol-check',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: mcpUrl,
      scope: 'mcp',
      approve: true,
    }),
  })
  const body = await json(response)
  if (!response.ok) throw new Error(`authorize failed for ${email}: ${JSON.stringify(body)}`)
  const redirect = new URL(body.redirectTo)
  const code = redirect.searchParams.get('code')
  if (!code) throw new Error('authorization code missing')
  return code
}

async function exchange(clientId: string, code: string, verifier: string) {
  const response = await fetch(`${origin}/api/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      redirect_uri: 'http://127.0.0.1:9876/callback',
      code_verifier: verifier,
      resource: mcpUrl,
    }),
  })
  const body = await json(response)
  if (!response.ok) throw new Error(`token failed: ${JSON.stringify(body)}`)
  return body
}

async function mcp(token: string | null, payload: unknown) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch(mcpUrl, { method: 'POST', headers, body: JSON.stringify(payload) })
}

async function loginAndToken(email: string, password: string) {
  const client = await registerClient()
  const { verifier, challenge } = pkce()
  const code = await authorize(email, password, client.client_id, challenge)
  const tokens = await exchange(client.client_id, code, verifier)
  return tokens
}

async function main() {
  const unauth = await mcp(null, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'check', version: '1.0.0' } } })
  if (unauth.status !== 401) throw new Error(`expected 401, got ${unauth.status}`)
  const www = unauth.headers.get('www-authenticate') || ''
  if (!www.includes('resource_metadata=')) throw new Error(`missing resource_metadata challenge: ${www}`)
  console.log('unauthenticated 401 challenge: ok')

  const metadata = await fetch(`${origin}/.well-known/oauth-protected-resource/api/mcp`)
  if (!metadata.ok) throw new Error('protected resource metadata missing')
  const asMeta = await fetch(`${origin}/.well-known/oauth-authorization-server`)
  if (!asMeta.ok) throw new Error('authorization server metadata missing')
  console.log('discovery metadata: ok')

  const adminClient = await registerClient()
  const adminPkce = pkce()
  const adminCode = await authorize(adminEmail, adminPassword, adminClient.client_id, adminPkce.challenge)
  const adminTokens = await exchange(adminClient.client_id, adminCode, adminPkce.verifier)
  const list = await mcp(adminTokens.access_token, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
  const listBody = await json(list)
  const toolNames: string[] = (listBody.result?.tools || []).map((tool: { name: string }) => tool.name)
  if (!toolNames.includes('whoami') || !toolNames.includes('list_patrons') || !toolNames.includes('list_users')) {
    throw new Error(`admin tools/list unexpected: ${toolNames.slice(0, 20).join(', ')}`)
  }
  console.log(`admin tools/list: ${toolNames.length} tools`)

  const whoami = await mcp(adminTokens.access_token, {
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'whoami', arguments: {} },
  })
  const whoamiBody = await json(whoami)
  const whoamiText = whoamiBody.result?.content?.[0]?.text || ''
  if (!whoamiText.includes('ADMIN')) throw new Error(`whoami failed: ${JSON.stringify(whoamiBody)}`)
  console.log('admin whoami: ok')

  const patrons = await mcp(adminTokens.access_token, {
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'list_patrons', arguments: {} },
  })
  const patronsBody = await json(patrons)
  if (patronsBody.result?.isError) throw new Error(`list_patrons failed: ${JSON.stringify(patronsBody)}`)
  console.log('admin list_patrons: ok')

  const createdView = await mcp(adminTokens.access_token, {
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: {
      name: 'create_list_view',
      arguments: {
        name: `MCP protocol ${Date.now()}`,
        entityType: 'patron',
        columns: ['accountNumber', 'legalName'],
        filters: [],
      },
    },
  })
  const createdViewBody = await json(createdView)
  if (createdViewBody.result?.isError) throw new Error(`create_list_view failed: ${JSON.stringify(createdViewBody)}`)
  const createdViewText = createdViewBody.result?.content?.[0]?.text || ''
  const createdViewJson = JSON.parse(createdViewText)
  if (!createdViewJson.id) throw new Error('create_list_view did not return an id')
  const deletedView = await mcp(adminTokens.access_token, {
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'delete_list_view', arguments: { id: createdViewJson.id } },
  })
  const deletedViewBody = await json(deletedView)
  if (deletedViewBody.result?.isError) throw new Error(`delete_list_view failed: ${JSON.stringify(deletedViewBody)}`)
  console.log('admin list view write: ok')

  const refresh = await fetch(`${origin}/api/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: adminClient.client_id,
      refresh_token: adminTokens.refresh_token,
      resource: mcpUrl,
    }),
  })
  const refreshed = await json(refresh)
  if (!refresh.ok || !refreshed.access_token || !refreshed.refresh_token) {
    throw new Error(`refresh rotation failed: ${JSON.stringify(refreshed)}`)
  }
  const reused = await fetch(`${origin}/api/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: adminClient.client_id,
      refresh_token: adminTokens.refresh_token,
      resource: mcpUrl,
    }),
  })
  if (reused.ok) throw new Error('rotated refresh token was accepted again')
  console.log('refresh rotation: ok')

  const staffTokens = await loginAndToken(staffEmail, staffPassword)
  const staffList = await mcp(staffTokens.access_token, { jsonrpc: '2.0', id: 5, method: 'tools/list', params: {} })
  const staffBody = await json(staffList)
  const staffTools: string[] = (staffBody.result?.tools || []).map((tool: { name: string }) => tool.name)
  if (staffTools.includes('list_users') || staffTools.includes('refresh_sandbox')) {
    throw new Error('staff user can see admin-only tools')
  }
  const forbidden = await mcp(staffTokens.access_token, {
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'list_users', arguments: {} },
  })
  const forbiddenBody = await json(forbidden)
  if (!forbiddenBody.error && !forbiddenBody.result?.isError) {
    throw new Error(`staff list_users should fail: ${JSON.stringify(forbiddenBody)}`)
  }
  console.log('staff forbidden admin tool: ok')
  console.log('protocol check passed')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

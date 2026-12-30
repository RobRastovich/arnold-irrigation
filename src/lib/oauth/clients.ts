import { lookup } from 'dns/promises'
import { isIP } from 'net'
import { prisma } from '@/lib/db'

export interface ResolvedOAuthClient {
  clientId: string
  clientName: string
  redirectUris: string[]
}

function isPrivateIp(ip: string) {
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0') return true
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1])
    if (second >= 16 && second <= 31) return true
  }
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')) return true
  return false
}

export function isAllowedRedirectUri(uri: string) {
  try {
    const parsed = new URL(uri)
    if (parsed.protocol === 'https:') return true
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function redirectUriAllowed(registered: string[], requested: string) {
  return registered.includes(requested)
}

async function assertSafeMetadataUrl(clientId: string) {
  const parsed = new URL(clientId)
  if (parsed.protocol !== 'https:') {
    throw new Error('Client ID metadata documents must use HTTPS')
  }
  if (!parsed.pathname || parsed.pathname === '/') {
    throw new Error('Client ID metadata documents must include a path')
  }
  if (parsed.username || parsed.password) {
    throw new Error('Client ID metadata URL must not include credentials')
  }
  const hostname = parsed.hostname
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Client ID metadata host is not allowed')
  }
  if (isIP(hostname) && isPrivateIp(hostname)) {
    throw new Error('Client ID metadata host is not allowed')
  }
  const records = await lookup(hostname, { all: true })
  if (records.some((record) => isPrivateIp(record.address))) {
    throw new Error('Client ID metadata host is not allowed')
  }
}

async function fetchClientMetadataDocument(clientId: string): Promise<ResolvedOAuthClient> {
  await assertSafeMetadataUrl(clientId)
  const response = await fetch(clientId, {
    method: 'GET',
    redirect: 'error',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) {
    throw new Error('Unable to fetch client metadata document')
  }
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('json')) {
    throw new Error('Client metadata document must be JSON')
  }
  const text = await response.text()
  if (text.length > 64_000) {
    throw new Error('Client metadata document is too large')
  }
  const doc = JSON.parse(text) as {
    client_id?: string
    client_name?: string
    redirect_uris?: unknown
  }
  if (doc.client_id !== clientId) {
    throw new Error('Client metadata client_id must match the document URL')
  }
  if (!Array.isArray(doc.redirect_uris) || doc.redirect_uris.some((uri) => typeof uri !== 'string')) {
    throw new Error('Client metadata document must include redirect_uris')
  }
  const redirectUris = doc.redirect_uris as string[]
  if (redirectUris.length === 0 || redirectUris.some((uri) => !isAllowedRedirectUri(uri))) {
    throw new Error('Client metadata document has invalid redirect_uris')
  }
  return {
    clientId,
    clientName: typeof doc.client_name === 'string' && doc.client_name.trim() ? doc.client_name.trim() : clientId,
    redirectUris,
  }
}

export async function resolveOAuthClient(clientId: string): Promise<ResolvedOAuthClient | null> {
  if (!clientId) return null

  if (clientId.startsWith('https://')) {
    const metadata = await fetchClientMetadataDocument(clientId)
    await prisma.oAuthClient.upsert({
      where: { clientId },
      update: {
        clientName: metadata.clientName,
        redirectUris: metadata.redirectUris,
      },
      create: {
        clientId,
        clientName: metadata.clientName,
        redirectUris: metadata.redirectUris,
        grantTypes: ['authorization_code', 'refresh_token'],
        responseTypes: ['code'],
        tokenEndpointAuthMethod: 'none',
      },
    })
    return metadata
  }

  const stored = await prisma.oAuthClient.findUnique({ where: { clientId } })
  if (!stored) return null
  const redirectUris = Array.isArray(stored.redirectUris) ? (stored.redirectUris as string[]) : []
  return {
    clientId: stored.clientId,
    clientName: stored.clientName,
    redirectUris,
  }
}

export async function registerOAuthClient(input: {
  clientName?: string
  redirectUris: string[]
  grantTypes?: string[]
  responseTypes?: string[]
  tokenEndpointAuthMethod?: string
}) {
  if (!input.redirectUris.length || input.redirectUris.some((uri) => !isAllowedRedirectUri(uri))) {
    throw new Error('redirect_uris must be HTTPS or localhost HTTP URLs')
  }
  const clientId = `mcp_${crypto.randomUUID()}`
  const client = await prisma.oAuthClient.create({
    data: {
      clientId,
      clientName: input.clientName?.trim() || 'MCP Client',
      redirectUris: input.redirectUris,
      grantTypes: input.grantTypes?.length ? input.grantTypes : ['authorization_code', 'refresh_token'],
      responseTypes: input.responseTypes?.length ? input.responseTypes : ['code'],
      tokenEndpointAuthMethod: input.tokenEndpointAuthMethod || 'none',
    },
  })
  return client
}

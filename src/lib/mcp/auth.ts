import { verifyMcpAccessToken, type JWTPayload } from '@/lib/auth'
import { mcpResourceUrl, protectedResourceMetadataUrl } from '@/lib/oauth/urls'
import { MCP_CORS_HEADERS } from '@/lib/mcp/cors'

export interface McpActor extends JWTPayload {
  accessToken: string
}

export function unauthorizedMcpResponse(request: Request) {
  const metadataUrl = protectedResourceMetadataUrl(request)
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: {
      'Content-Type': 'application/json',
      'WWW-Authenticate': `Bearer realm="mcp", resource_metadata="${metadataUrl}", scope="mcp"`,
      ...MCP_CORS_HEADERS,
    },
  })
}

export function authenticateMcpRequest(request: Request): McpActor | null {
  const header = request.headers.get('authorization')
  if (!header?.startsWith('Bearer ')) return null
  const token = header.slice(7).trim()
  if (!token) return null
  const payload = verifyMcpAccessToken(token, mcpResourceUrl(request))
  if (!payload) return null
  if (payload.role !== 'ADMIN' && payload.role !== 'STAFF') return null
  return {
    userId: payload.userId,
    email: payload.email,
    role: payload.role,
    firstName: payload.firstName,
    lastName: payload.lastName,
    timezone: payload.timezone,
    accessToken: token,
  }
}

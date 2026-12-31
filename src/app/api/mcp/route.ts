import { createMcpHandler } from '@modelcontextprotocol/server'
import { authenticateMcpRequest, unauthorizedMcpResponse } from '@/lib/mcp/auth'
import { mcpCorsOptions, withMcpCors } from '@/lib/mcp/cors'
import { createArnoldMcpServer } from '@/lib/mcp/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(
  async ({ authInfo }) => {
    const actor = authInfo?.extra?.actor
    if (!actor) {
      throw new Error('MCP actor missing')
    }
    return createArnoldMcpServer(actor as any)
  },
  { responseMode: 'json' }
)

async function handle(request: Request) {
  const actor = authenticateMcpRequest(request)
  if (!actor) return unauthorizedMcpResponse(request)

  const response = await handler.fetch(request, {
    authInfo: {
      token: actor.accessToken,
      clientId: actor.userId,
      scopes: ['mcp'],
      extra: { actor },
    },
  })
  return withMcpCors(response)
}

export async function GET(request: Request) {
  return handle(request)
}

export async function POST(request: Request) {
  return handle(request)
}

export async function DELETE(request: Request) {
  return handle(request)
}

export async function OPTIONS() {
  return mcpCorsOptions()
}

import { McpServer } from '@modelcontextprotocol/server'
import type { McpActor } from '@/lib/mcp/auth'
import { registerMcpTools } from '@/lib/mcp/tools'
import { registerUploadTools } from '@/lib/mcp/uploads'

export async function createArnoldMcpServer(actor: McpActor) {
  const server = new McpServer({
    name: 'arnold-irrigation',
    version: '1.0.0',
  })
  await registerMcpTools(server, actor)
  await registerUploadTools(server, actor)
  return server
}

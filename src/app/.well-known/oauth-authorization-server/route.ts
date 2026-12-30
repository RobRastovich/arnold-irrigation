import { jsonWithCors, corsOptions } from '@/lib/oauth/cors'
import { authorizationServerMetadata } from '@/lib/oauth/metadata'

export async function GET(request: Request) {
  return jsonWithCors(authorizationServerMetadata(request))
}

export async function OPTIONS() {
  return corsOptions()
}

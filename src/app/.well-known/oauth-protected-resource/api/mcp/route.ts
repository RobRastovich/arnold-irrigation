import { jsonWithCors, corsOptions } from '@/lib/oauth/cors'
import { protectedResourceMetadata } from '@/lib/oauth/metadata'

export async function GET(request: Request) {
  return jsonWithCors(protectedResourceMetadata(request))
}

export async function OPTIONS() {
  return corsOptions()
}

import { corsOptions, jsonWithCors } from '@/lib/oauth/cors'
import { registerOAuthClient } from '@/lib/oauth/clients'

export async function OPTIONS() {
  return corsOptions()
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((uri: unknown) => typeof uri === 'string') : []
    const client = await registerOAuthClient({
      clientName: typeof body.client_name === 'string' ? body.client_name : undefined,
      redirectUris,
      grantTypes: Array.isArray(body.grant_types) ? body.grant_types : undefined,
      responseTypes: Array.isArray(body.response_types) ? body.response_types : undefined,
      tokenEndpointAuthMethod: typeof body.token_endpoint_auth_method === 'string' ? body.token_endpoint_auth_method : 'none',
    })

    return jsonWithCors(
      {
        client_id: client.clientId,
        client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        grant_types: client.grantTypes,
        response_types: client.responseTypes,
        token_endpoint_auth_method: client.tokenEndpointAuthMethod,
      },
      201
    )
  } catch (error: any) {
    return jsonWithCors({ error: 'invalid_client_metadata', error_description: error.message || 'Invalid client metadata' }, 400)
  }
}

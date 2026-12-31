import { corsOptions, jsonWithCors } from '@/lib/oauth/cors'
import { exchangeAuthorizationCode, rotateRefreshToken } from '@/lib/oauth/tokens'

export async function OPTIONS() {
  return corsOptions()
}

async function readParams(request: Request) {
  const contentType = request.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return (await request.json()) as Record<string, string>
  }
  const text = await request.text()
  const params = new URLSearchParams(text)
  return Object.fromEntries(params.entries())
}

export async function POST(request: Request) {
  try {
    const params = await readParams(request)
    const grantType = params.grant_type
    const clientId = params.client_id
    const resource = params.resource

    if (!grantType || !clientId || !resource) {
      return jsonWithCors({ error: 'invalid_request', error_description: 'grant_type, client_id, and resource are required' }, 400)
    }

    if (grantType === 'authorization_code') {
      if (!params.code || !params.redirect_uri || !params.code_verifier) {
        return jsonWithCors({ error: 'invalid_request', error_description: 'code, redirect_uri, and code_verifier are required' }, 400)
      }
      const tokens = await exchangeAuthorizationCode({
        code: params.code,
        clientId,
        redirectUri: params.redirect_uri,
        codeVerifier: params.code_verifier,
        resource,
        request,
      })
      return jsonWithCors(tokens)
    }

    if (grantType === 'refresh_token') {
      if (!params.refresh_token) {
        return jsonWithCors({ error: 'invalid_request', error_description: 'refresh_token is required' }, 400)
      }
      const tokens = await rotateRefreshToken({
        refreshToken: params.refresh_token,
        clientId,
        resource,
        request,
      })
      return jsonWithCors(tokens)
    }

    return jsonWithCors({ error: 'unsupported_grant_type' }, 400)
  } catch (error: any) {
    const oauthError = error.oauthError || 'invalid_request'
    const status = oauthError === 'invalid_grant' || oauthError === 'invalid_target' ? 400 : 400
    return jsonWithCors({ error: oauthError, error_description: error.message }, status)
  }
}

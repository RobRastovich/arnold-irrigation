import { mcpResourceUrl, oauthIssuer, publicOrigin } from '@/lib/oauth/urls'

export function protectedResourceMetadata(request?: Request) {
  const origin = publicOrigin(request)
  return {
    resource: mcpResourceUrl(request),
    authorization_servers: [oauthIssuer(request)],
    scopes_supported: ['mcp'],
    bearer_methods_supported: ['header'],
    resource_name: 'Arnold Irrigation MCP',
    resource_documentation: `${origin}/MCP.md`,
  }
}

export function authorizationServerMetadata(request?: Request) {
  const origin = publicOrigin(request)
  return {
    issuer: oauthIssuer(request),
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['mcp'],
    client_id_metadata_document_supported: true,
  }
}

export function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, '')
}

export function publicOrigin(request?: Request) {
  const configured = process.env.APP_PUBLIC_URL?.trim()
  if (configured) return stripTrailingSlash(configured)
  if (request) return new URL(request.url).origin
  return 'http://localhost:3000'
}

export function mcpResourceUrl(request?: Request) {
  return `${publicOrigin(request)}/api/mcp`
}

export function oauthIssuer(request?: Request) {
  return publicOrigin(request)
}

export function protectedResourceMetadataUrl(request?: Request) {
  return `${publicOrigin(request)}/.well-known/oauth-protected-resource/api/mcp`
}

export function resourcesMatch(left: string, right: string) {
  return stripTrailingSlash(left) === stripTrailingSlash(right)
}

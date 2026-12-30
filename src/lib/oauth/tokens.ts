import { prisma } from '@/lib/db'
import { generateMcpAccessToken, type JWTPayload } from '@/lib/auth'
import { randomToken, sha256Hex, verifyPkceS256 } from '@/lib/oauth/crypto'
import { mcpResourceUrl, resourcesMatch } from '@/lib/oauth/urls'

const AUTH_CODE_TTL_MS = 10 * 60 * 1000
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000

export async function issueAuthorizationCode(input: {
  clientId: string
  userId: string
  redirectUri: string
  codeChallenge: string
  codeChallengeMethod: string
  resource: string
  scope?: string | null
}) {
  const code = randomToken(32)
  await prisma.oAuthAuthorizationCode.create({
    data: {
      codeHash: sha256Hex(code),
      clientId: input.clientId,
      userId: input.userId,
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      codeChallengeMethod: input.codeChallengeMethod,
      resource: input.resource,
      scope: input.scope || 'mcp',
      expiresAt: new Date(Date.now() + AUTH_CODE_TTL_MS),
    },
  })
  return code
}

function userPayload(user: {
  id: string
  email: string
  role: string
  firstName: string
  lastName: string
  timezone: string
}): JWTPayload {
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    timezone: user.timezone,
  }
}

async function issueRefreshToken(input: {
  clientId: string
  userId: string
  resource: string
  scope?: string | null
}) {
  const token = randomToken(48)
  const created = await prisma.oAuthRefreshToken.create({
    data: {
      tokenHash: sha256Hex(token),
      clientId: input.clientId,
      userId: input.userId,
      resource: input.resource,
      scope: input.scope || 'mcp',
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  })
  return { token, id: created.id }
}

export async function exchangeAuthorizationCode(input: {
  code: string
  clientId: string
  redirectUri: string
  codeVerifier: string
  resource: string
  request?: Request
}) {
  const expectedResource = mcpResourceUrl(input.request)
  if (!resourcesMatch(input.resource, expectedResource)) {
    throw Object.assign(new Error('invalid_target'), { oauthError: 'invalid_target' })
  }

  const stored = await prisma.oAuthAuthorizationCode.findUnique({
    where: { codeHash: sha256Hex(input.code) },
    include: { user: true },
  })
  if (!stored || stored.usedAt || stored.expiresAt.getTime() < Date.now()) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }
  if (stored.clientId !== input.clientId || stored.redirectUri !== input.redirectUri) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }
  if (stored.codeChallengeMethod !== 'S256' || !verifyPkceS256(input.codeVerifier, stored.codeChallenge)) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }
  if (!resourcesMatch(stored.resource, expectedResource)) {
    throw Object.assign(new Error('invalid_target'), { oauthError: 'invalid_target' })
  }
  if (!stored.user.isActive || (stored.user.role !== 'ADMIN' && stored.user.role !== 'STAFF')) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }

  await prisma.oAuthAuthorizationCode.update({
    where: { id: stored.id },
    data: { usedAt: new Date() },
  })

  const accessToken = generateMcpAccessToken(userPayload(stored.user), expectedResource)
  const refresh = await issueRefreshToken({
    clientId: stored.clientId,
    userId: stored.userId,
    resource: stored.resource,
    scope: stored.scope,
  })

  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: refresh.token,
    scope: stored.scope || 'mcp',
  }
}

export async function rotateRefreshToken(input: {
  refreshToken: string
  clientId: string
  resource: string
  request?: Request
}) {
  const expectedResource = mcpResourceUrl(input.request)
  if (!resourcesMatch(input.resource, expectedResource)) {
    throw Object.assign(new Error('invalid_target'), { oauthError: 'invalid_target' })
  }

  const stored = await prisma.oAuthRefreshToken.findUnique({
    where: { tokenHash: sha256Hex(input.refreshToken) },
    include: { user: true },
  })
  if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }
  if (stored.clientId !== input.clientId) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }
  if (!resourcesMatch(stored.resource, expectedResource)) {
    throw Object.assign(new Error('invalid_target'), { oauthError: 'invalid_target' })
  }
  if (!stored.user.isActive || (stored.user.role !== 'ADMIN' && stored.user.role !== 'STAFF')) {
    throw Object.assign(new Error('invalid_grant'), { oauthError: 'invalid_grant' })
  }

  const next = await issueRefreshToken({
    clientId: stored.clientId,
    userId: stored.userId,
    resource: stored.resource,
    scope: stored.scope,
  })

  await prisma.oAuthRefreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedBy: next.id },
  })

  return {
    access_token: generateMcpAccessToken(userPayload(stored.user), expectedResource),
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: next.token,
    scope: stored.scope || 'mcp',
  }
}

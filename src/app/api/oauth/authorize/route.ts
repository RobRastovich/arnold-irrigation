import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { verifyPassword } from '@/lib/auth'
import { redirectUriAllowed, resolveOAuthClient } from '@/lib/oauth/clients'
import { staffLoginError } from '@/lib/oauth/staff'
import { issueAuthorizationCode } from '@/lib/oauth/tokens'
import { mcpResourceUrl, resourcesMatch } from '@/lib/oauth/urls'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = String(body.email || '').trim()
    const password = String(body.password || '')
    const clientId = String(body.client_id || '')
    const redirectUri = String(body.redirect_uri || '')
    const state = typeof body.state === 'string' ? body.state : ''
    const codeChallenge = String(body.code_challenge || '')
    const codeChallengeMethod = String(body.code_challenge_method || '')
    const resource = String(body.resource || '')
    const scope = typeof body.scope === 'string' ? body.scope : 'mcp'
    const approve = body.approve !== false

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }
    if (!clientId || !redirectUri || !codeChallenge || codeChallengeMethod !== 'S256') {
      return NextResponse.json({ error: 'Invalid authorization request' }, { status: 400 })
    }
    if (!resourcesMatch(resource, mcpResourceUrl(request))) {
      return NextResponse.json({ error: 'Invalid resource' }, { status: 400 })
    }

    const client = await resolveOAuthClient(clientId)
    if (!client || !redirectUriAllowed(client.redirectUris, redirectUri)) {
      return NextResponse.json({ error: 'Unknown client or redirect URI' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { email } })
    const loginError = staffLoginError(user)
    if (loginError || !user) {
      const status = loginError === 'Account is deactivated' || loginError === 'Access denied. Admin and staff only.' ? 403 : 401
      return NextResponse.json({ error: loginError || 'Invalid credentials' }, { status })
    }

    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
    }

    if (!approve) {
      const denied = new URL(redirectUri)
      denied.searchParams.set('error', 'access_denied')
      if (state) denied.searchParams.set('state', state)
      return NextResponse.json({ redirectTo: denied.toString() })
    }

    await prisma.oAuthConsent.upsert({
      where: { userId_clientId: { userId: user.id, clientId: client.clientId } },
      update: { scope },
      create: { userId: user.id, clientId: client.clientId, scope },
    })

    const code = await issueAuthorizationCode({
      clientId: client.clientId,
      userId: user.id,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      resource: mcpResourceUrl(request),
      scope,
    })

    const redirect = new URL(redirectUri)
    redirect.searchParams.set('code', code)
    if (state) redirect.searchParams.set('state', state)
    return NextResponse.json({ redirectTo: redirect.toString() })
  } catch (error: any) {
    console.error('OAuth authorize error:', error)
    return NextResponse.json({ error: error.message || 'Authorization failed' }, { status: 400 })
  }
}

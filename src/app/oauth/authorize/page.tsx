'use client'

import { FormEvent, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'

export default function OAuthAuthorizePage() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const request = useMemo(() => {
    return {
      clientId: searchParams.get('client_id') || '',
      redirectUri: searchParams.get('redirect_uri') || '',
      state: searchParams.get('state') || '',
      codeChallenge: searchParams.get('code_challenge') || '',
      codeChallengeMethod: searchParams.get('code_challenge_method') || '',
      resource: searchParams.get('resource') || '',
      scope: searchParams.get('scope') || 'mcp',
      responseType: searchParams.get('response_type') || '',
    }
  }, [searchParams])

  const redirectHost = useMemo(() => {
    try {
      return new URL(request.redirectUri).host
    } catch {
      return request.redirectUri
    }
  }, [request.redirectUri])

  async function submit(approve: boolean) {
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          client_id: request.clientId,
          redirect_uri: request.redirectUri,
          state: request.state,
          code_challenge: request.codeChallenge,
          code_challenge_method: request.codeChallengeMethod,
          resource: request.resource,
          scope: request.scope,
          approve,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Authorization failed')
      }
      window.location.href = data.redirectTo
    } catch (err: any) {
      setError(err.message || 'Authorization failed')
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit(true)
  }

  const invalidRequest =
    request.responseType !== 'code' ||
    !request.clientId ||
    !request.redirectUri ||
    !request.codeChallenge ||
    request.codeChallengeMethod !== 'S256' ||
    !request.resource

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-8">
      <div className="w-full max-w-md bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Connect to Arnold Irrigation</h1>
        <p className="text-gray-600 mt-2 text-sm">
          Sign in with your staff account to allow this application to act as you. Access matches your role and assigned features.
        </p>
        {redirectHost && (
          <p className="mt-3 text-sm text-gray-700">
            After approval you will return to <span className="font-medium">{redirectHost}</span>.
          </p>
        )}

        {invalidRequest ? (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
            This authorization request is missing required OAuth parameters.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">{error}</div>
            )}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-600 text-white py-2.5 rounded-md font-medium hover:bg-primary-700 disabled:opacity-50 text-sm"
            >
              {loading ? 'Authorizing...' : 'Sign in and allow access'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void submit(false)}
              className="w-full border border-gray-300 text-gray-700 py-2.5 rounded-md font-medium text-sm"
            >
              Deny
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

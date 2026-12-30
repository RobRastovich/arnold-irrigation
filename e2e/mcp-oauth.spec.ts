import { test, expect } from '@playwright/test'

async function registerClient(request: { post: Function }) {
  const response = await request.post('/api/oauth/register', {
    data: {
      client_name: 'MCP E2E',
      redirect_uris: ['http://127.0.0.1:9876/callback'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
  })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

function authorizeUrl(clientId: string) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: 'http://127.0.0.1:9876/callback',
    state: 'e2e-state',
    code_challenge: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ',
    code_challenge_method: 'S256',
    resource: `${process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'}/api/mcp`,
    scope: 'mcp',
  })
  return `/oauth/authorize?${params.toString()}`
}

test.describe('MCP OAuth authorize', () => {
  test('shows the staff login and consent form', async ({ page, request }) => {
    const client = await registerClient(request)
    await page.goto(authorizeUrl(client.client_id))
    await expect(page.getByRole('heading', { name: 'Connect to Arnold Irrigation' })).toBeVisible()
    await expect(page.getByLabel('Email Address')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in and allow access' })).toBeVisible()
  })

  test('rejects patron credentials', async ({ page, request }) => {
    const client = await registerClient(request)
    const register = await request.post('/api/auth/register', {
      data: {
        email: `patron-mcp-${Date.now()}@example.com`,
        password: 'Patron123!',
        firstName: 'Pat',
        lastName: 'Ron',
        address: '1 Main',
        city: 'Bend',
        state: 'OR',
        zip: '97701',
        phone: '5415550100',
      },
    })
    expect(register.ok()).toBeTruthy()
    const created = await register.json()

    await page.goto(authorizeUrl(client.client_id))
    await page.fill('input[name="email"]', created.user.email)
    await page.fill('input[name="password"]', 'Patron123!')
    await page.click('button[type="submit"]')
    await expect(page.getByText('Access denied. Admin and staff only.')).toBeVisible()
  })
})

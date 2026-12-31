import { test, expect } from '@playwright/test'

const stamp = Date.now()
const title = `Board Meeting ${stamp}`

test.describe('Public meeting compliance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[name="email"]', 'admin@arnoldid.com')
    await page.fill('input[name="password"]', 'Arnold-06172026')
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/dashboard/)
  })

  test('staff can schedule a meeting and publish agenda and minutes', async ({ page }) => {
    await page.goto('/admin/meetings/new')
    await page.getByLabel('Meeting Title *').fill(title)
    await page.getByLabel('Start *').fill('2026-12-15T18:00')
    await page.getByLabel('Location').fill('District office')

    const editors = page.locator('.ProseMirror, [contenteditable="true"]')
    await editors.nth(0).click()
    await page.keyboard.type('Call to order and approve the agenda.')
    await page.getByLabel('Agenda status').selectOption('PUBLISHED')

    await editors.nth(1).click()
    await page.keyboard.type('The board approved the previous minutes.')
    await page.getByLabel('Minutes status').selectOption('PUBLISHED')

    await page.getByRole('button', { name: 'Save Meeting' }).click()
    await page.waitForURL('/admin/meetings')
    await expect(page.getByText(title)).toBeVisible()

    await page.goto('/district/meetings')
    await expect(page.getByRole('heading', { name: 'Board Meetings' })).toBeVisible()
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.getByText('Call to order and approve the agenda.')).toBeVisible()
    await expect(page.getByText('The board approved the previous minutes.')).toBeVisible()
  })

  test.afterAll(async ({ request }) => {
    const login = await request.post('/api/auth/login', {
      data: { email: 'admin@arnoldid.com', password: 'Arnold-06172026' },
    })
    const { token } = await login.json()
    const meetings = await request.get('/api/admin/meetings', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const rows = await meetings.json()
    const match = rows.find((meeting: { title: string }) => meeting.title === title)
    if (match) {
      await request.delete(`/api/admin/meetings/${match.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    }
  })
})

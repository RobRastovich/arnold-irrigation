import { test, expect } from '@playwright/test'

test.describe('Patron communications', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[name="email"]', 'admin@arnoldid.com')
    await page.fill('input[name="password"]', 'Arnold-06172026')
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/dashboard/)
    await page.goto('/admin/dashboard')
    await page.waitForLoadState('networkidle')
  })

  test('shows Communications and the send modal on a patron record', async ({ page }) => {
    await page.goto('/admin/patrons')
    await page.waitForURL('/admin/patrons')
    await page.waitForLoadState('networkidle')
    await page.waitForSelector('tbody tr a', { timeout: 15000 })

    await page.locator('tbody tr a').first().click()
    await page.waitForURL(/\/admin\/patrons\/.+/)
    await expect(page.getByRole('heading', { name: 'Patron Details' })).toBeVisible({ timeout: 20000 })

    await expect(page.getByText(/Communications \(\d+\)/)).toBeVisible()
    await page.getByRole('button', { name: 'Send Message' }).click()

    await expect(page.getByRole('heading', { name: 'Send Message' })).toBeVisible()
    await expect(page.getByLabel('Channel *')).toBeVisible()
    await expect(page.getByLabel('Recipient *')).toBeVisible()
    await expect(page.getByLabel('Subject *')).toBeVisible()
    await expect(page.getByLabel('Message *')).toBeVisible()

    await page.getByLabel('Channel *').selectOption('SMS')
    await expect(page.getByText(/characters/)).toBeVisible()

    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('heading', { name: 'Send Message' })).toHaveCount(0)
  })
})

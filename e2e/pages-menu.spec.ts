import { test, expect } from '@playwright/test'

const stamp = Date.now()
const title = `Menu Test ${stamp}`
const slug = `menu-test-${stamp}`

test.describe('CMS page menu placement', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[name="email"]', 'admin@arnoldid.com')
    await page.fill('input[name="password"]', 'Arnold-06172026')
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/dashboard/)
  })

  test('publishing a page can add it to a chosen public menu group', async ({ page }) => {
    await page.goto('/admin/pages/new')
    await page.getByPlaceholder('Enter page title...').fill(title)
    await page.locator('.ProseMirror, [contenteditable="true"]').first().click()
    await page.keyboard.type('Menu placement test content.')

    await page.getByLabel('Show in the public menu').check()
    await page.getByLabel('Menu location').selectOption({ label: 'The District' })
    await page.getByLabel('Menu label').fill(title)

    await page.getByRole('button', { name: 'Publish' }).first().click()
    await page.waitForURL('/admin/pages')
    await expect(page.getByText(title)).toBeVisible()
    await expect(page.getByRole('row', { name: new RegExp(title) }).getByText('In menu')).toBeVisible()

    await page.goto('/')
    await page.getByRole('button', { name: 'The District' }).click()
    const menuLink = page.getByRole('menuitem', { name: title })
    await expect(menuLink).toBeVisible()
    await menuLink.click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/${slug}$`))
  })

  test.afterAll(async ({ request }) => {
    const login = await request.post('/api/auth/login', {
      data: { email: 'admin@arnoldid.com', password: 'Arnold-06172026' },
    })
    if (!login.ok()) return
    const { token } = await login.json()
    const pages = await request.get('/api/admin/pages', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!pages.ok()) return
    const list = await pages.json()
    const created = list.find((item: { slug: string }) => item.slug === slug)
    if (!created) return
    await request.delete(`/api/admin/pages/${created.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  })
})

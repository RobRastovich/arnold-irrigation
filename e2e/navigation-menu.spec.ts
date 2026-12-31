import { test, expect } from '@playwright/test'

test.describe('Public navigation submenus', () => {
  test('clicking a top-level menu arrow opens its submenu', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')

    const district = page.getByRole('button', { name: 'The District' })
    await expect(district).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'History' })).toHaveCount(0)

    await district.click()
    await expect(district).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('menuitem', { name: 'History' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Board of Directors' })).toBeVisible()

    await page.getByRole('menuitem', { name: 'Board of Directors' }).click()
    await expect(page).toHaveURL(/\/board-of-directors$/)

    await page.goto('/')
    await district.click()
    await district.click()
    await expect(district).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('menuitem', { name: 'History' })).toHaveCount(0)
  })

  test('the mobile menu arrow expands a group', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')

    await page.getByRole('button', { name: 'Open menu' }).click()
    const district = page.getByRole('navigation').getByRole('button', { name: 'The District' })
    await district.click()
    const history = page.getByRole('navigation').getByRole('link', { name: 'History' })
    await expect(history).toBeVisible()
    await history.click()
    await expect(page).toHaveURL(/\/district\/history$/)
  })
})
import { test, expect } from '@playwright/test'

// The whole chain works: browser → Vite → Express → Postgres and back.
test('the Plans screen loads and reports the server and database as up', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Plans' })).toBeVisible()
  await expect(page.getByTestId('health')).toHaveText('Server running · database connected')
  expect(errors).toEqual([])
})

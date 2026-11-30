import { test, expect } from '@playwright/test'

// The whole chain works: browser → Vite → Express → Postgres and back.
test('the API reports the server and database as up, and the Plans screen loads', async ({
  page,
  request,
}) => {
  const health = await request.get('/api/health')
  expect(health.status()).toBe(200)
  expect(await health.json()).toMatchObject({ status: 'ok', database: 'connected' })

  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Plans' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Saved plans' })).toBeVisible()
  await expect(page.locator('main.library')).toHaveAttribute('aria-busy', 'false')
  expect(errors).toEqual([])
})

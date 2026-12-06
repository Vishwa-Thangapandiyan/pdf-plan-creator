import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

// The dashboard and the create flow, in a real browser against the real API.
const SAMPLE = readFileSync(new URL('../samples/2bhk-sample.pdf', import.meta.url))
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})

async function openDashboard(page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('main.library')).toHaveAttribute('aria-busy', 'false')
}
const pick = (page, file) => page.locator('input[type="file"]').setInputFiles(file)

test('A user can upload a valid PDF successfully', async ({ page }) => {
  await openDashboard(page)
  await pick(page, { name: 'ground-floor-2bhk.pdf', mimeType: 'application/pdf', buffer: SAMPLE })

  const dialog = page.getByRole('dialog', { name: 'New plan' })
  await expect(dialog.getByLabel('Plan name')).toHaveValue('Ground floor 2BHK')
  await expect(dialog.locator('.file small')).toHaveText(/ · 2 pages$/) // counted in the browser
  await dialog.getByLabel('Plan name').fill('Upload test plan')
  await dialog.getByRole('button', { name: 'Create plan' }).click()

  // the new plan opens in the editor, its PDF drawn
  await expect(page).toHaveURL(/\/plans\/\d+\/edit$/)
  created.push(page.url().match(/plans\/(\d+)/)[1])
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upload test plan')
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
  await expect(page.locator('.pg')).toContainText('1 of 2')

  // and it's on the dashboard, first
  await page.getByRole('link', { name: 'Plan Creator, all plans' }).click()
  await expect(page.locator('.register tbody tr').first()).toContainText('Upload test plan')
})

test('a file that is too big or not a PDF is refused before uploading, with what to do', async ({
  page,
}) => {
  await openDashboard(page)
  const big = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(21 * 1024 * 1024)])
  await pick(page, { name: 'site-plan-scan.pdf', mimeType: 'application/pdf', buffer: big })
  const dialog = page.getByRole('dialog', { name: 'New plan' })
  await expect(dialog).toContainText(
    'This file is 21.0MB — the limit is 20MB. Saving the PDF again at a lower image quality usually brings it under.',
  )
  await expect(dialog.getByRole('button', { name: 'Create plan' })).toHaveCount(0)

  await pick(page, {
    name: 'house-plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('PK not a pdf'),
  })
  await expect(dialog).toContainText('This isn’t a PDF, even though its name ends in .pdf.')

  // starts like a PDF, but PDF.js can't open it: refused before uploading, in the server's words
  await pick(page, {
    name: 'damaged.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nthe rest is missing'),
  })
  await expect(dialog).toContainText('This PDF can’t be opened: it may be damaged')
  await expect(dialog.getByRole('button', { name: 'Create plan' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
})

test('a PDF dropped anywhere on the page starts a new plan', async ({ page }) => {
  await openDashboard(page)
  const transfer = await page.evaluateHandle(
    (bytes) => {
      const data = new DataTransfer()
      data.items.add(
        new File([new Uint8Array(bytes)], 'dropped-plan.pdf', { type: 'application/pdf' }),
      )
      return data
    },
    [...SAMPLE],
  )
  await page.dispatchEvent('main.library', 'dragover', { dataTransfer: transfer })
  await expect(page.getByText('Drop to start a new plan')).toBeVisible()
  await page.dispatchEvent('main.library', 'drop', { dataTransfer: transfer })
  const dialog = page.getByRole('dialog', { name: 'New plan' })
  await expect(dialog.getByLabel('Plan name')).toHaveValue('Dropped plan')
  await expect(page.getByText('Drop to start a new plan')).toBeHidden()
})

test('a plan is deleted only after the confirmation, with its PDF', async ({ page, request }) => {
  const plan = await (await request.post('/api/plans/sample', { data: { sample: 'drawn' } })).json()
  created.push(plan.id)
  await request.put(`/api/plans/${plan.id}`, {
    data: {
      name: 'Plan to delete',
      icons: [{ page_number: 1, icon_type: 'tv', position_x: 5, position_y: 5 }],
    },
  })
  await openDashboard(page)
  const row = page.locator('.register tbody tr').filter({ hasText: 'Plan to delete' })
  await row.getByRole('button', { name: 'More for Plan to delete' }).click()
  await page.getByRole('menuitem', { name: 'Delete plan…' }).click()

  const ask = page.getByRole('alertdialog', { name: 'Delete “Plan to delete”?' })
  await expect(ask).toContainText(
    'This deletes the plan, its PDF and its 1 icon. It can’t be undone.',
  )
  await ask.getByRole('button', { name: 'Keep plan' }).click()
  await expect(row).toBeVisible()

  await row.getByRole('button', { name: 'More for Plan to delete' }).click()
  await page.getByRole('menuitem', { name: 'Delete plan…' }).click()
  await ask.getByRole('button', { name: 'Delete plan' }).click()
  await expect(row).toHaveCount(0)
  expect((await request.get(`/api/plans/${plan.id}`)).status()).toBe(404)
  expect((await request.get(`/api/plans/${plan.id}/pdf`)).status()).toBe(404)
  created.pop() // already gone
})

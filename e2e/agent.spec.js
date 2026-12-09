import { test, expect } from '@playwright/test'
import { colourAt, iconList, isRed, openEditor, samplePlan } from './helpers.js'

// The Agent tab in a real browser, against the real API. Only the model is faked: the agent's
// answer comes from page.route, so the test is quick, free and gives the same result every time.
// (The real model is tried with backend/scripts/try-agent.mjs.)
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})
async function newPlan(request) {
  const id = await samplePlan(request, [])
  created.push(id)
  return id
}
const stored = async (request, id) => (await (await request.get(`/api/plans/${id}`)).json()).icons

const EXTINGUISHER = {
  icon_type: 'fire_extinguisher',
  page_number: 1,
  position_x: 66,
  position_y: 61,
  room: 'KITCHEN',
}
function fakeAgent(page, answer) {
  const asked = []
  page.route('**/api/plans/*/agent', async (route) => {
    asked.push(route.request().postDataJSON())
    await route.fulfill({ json: answer })
  })
  return asked
}

test('The agent suggests an icon; accepting and saving stores it', async ({ page, request }) => {
  const id = await newPlan(request)
  const asked = fakeAgent(page, {
    suggestions: [EXTINGUISHER],
    question: null,
    reply: 'I placed a fire extinguisher in the kitchen.',
    stopped_at_limit: false,
    labels: [],
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // the Agent tab is open, listing the room labels read from the PDF
  const panel = page.locator('#p-agent')
  await expect(panel.getByText('Room labels the agent can read on page 1')).toBeVisible()
  await panel.getByRole('button', { name: 'KITCHEN', exact: true }).click()
  await expect(panel.getByLabel('Instruction for the agent')).toHaveValue('KITCHEN')
  await panel.getByLabel('Instruction for the agent').fill('put a fire extinguisher in the kitchen')
  await panel.getByRole('button', { name: 'Send' }).click()

  // the app's own confirmation; the model's "I placed…" would only repeat it
  await expect(panel.getByText('Suggested 1 fire extinguisher on page 1.')).toBeVisible()
  await expect(panel.getByText('I placed a fire extinguisher in the kitchen.')).toHaveCount(0)
  expect(asked).toEqual([{ page: 1, instruction: 'put a fire extinguisher in the kitchen' }])
  // drawn on the plan as a suggestion, counted on the tab, and not part of the plan yet
  await expect(iconList(page)).toContainText('Fire extinguisher, suggested in KITCHEN')
  expect(isRed(await colourAt(page, 66, 61))).toBe(true)
  await expect(page.locator('#tab-agent .badge')).toHaveText('1')
  await expect(page.locator('.status')).toHaveCount(0)

  await panel.getByRole('button', { name: 'Accept Fire extinguisher, KITCHEN' }).click()
  await expect(panel.getByText('Accepted 1 fire extinguisher on page 1.')).toBeVisible()
  await expect(page.locator('#tab-agent .badge')).toHaveCount(0)
  await page.keyboard.press('Control+s')
  await expect(page.getByText('Plan saved')).toBeVisible()
  expect(await stored(request, id)).toMatchObject([
    { icon_type: 'fire_extinguisher', page_number: 1, position_x: 66, position_y: 61 },
  ])
})

test('Saving with a suggestion waiting asks first; rejected suggestions are never saved', async ({
  page,
  request,
}) => {
  const id = await newPlan(request)
  fakeAgent(page, {
    suggestions: [EXTINGUISHER, { ...EXTINGUISHER, icon_type: 'tv', position_x: 40 }],
    question: null,
    reply: 'Two icons.',
    stopped_at_limit: false,
    labels: [],
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  const panel = page.locator('#p-agent')
  await panel.getByLabel('Instruction for the agent').fill('two icons please')
  await panel.getByLabel('Instruction for the agent').press('Enter')
  await panel.getByRole('button', { name: 'Reject TV, KITCHEN' }).click()

  await page.locator('#save').click()
  const dialog = page.getByRole('dialog', { name: 'Save plan' })
  await expect(dialog).toContainText('1 suggestion hasn’t been accepted.')
  await dialog.getByRole('button', { name: 'Accept all and save' }).click()
  await expect(page.getByText('Plan saved')).toBeVisible()
  expect((await stored(request, id)).map((icon) => icon.icon_type)).toEqual(['fire_extinguisher'])
})

test('A question from the agent, then an error, are shown in words', async ({ page, request }) => {
  const id = await newPlan(request)
  let calls = 0
  await page.route('**/api/plans/*/agent', (route) =>
    ++calls === 1
      ? route.fulfill({
          json: {
            suggestions: [],
            question: 'I can’t find a garage on page 1. Did you mean CAR PARKING?',
            reply: null,
            stopped_at_limit: false,
            labels: [],
          },
        })
      : route.fulfill({
          status: 503,
          json: { error: 'The model’s limit was reached. Wait a minute and try again.' },
        }),
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  const panel = page.locator('#p-agent')
  await panel.getByLabel('Instruction for the agent').fill('a fire extinguisher in the garage')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel.getByText('Did you mean CAR PARKING?')).toBeVisible()

  await panel.getByLabel('Instruction for the agent').fill('yes')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel.getByRole('alert')).toContainText(
    'The model’s limit was reached. Wait a minute and try again. Nothing was suggested',
  )
  await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
})

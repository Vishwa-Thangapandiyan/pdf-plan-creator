import { test, expect } from '@playwright/test'
import {
  colourAt,
  expectLayerOverPage,
  iconList,
  isGreen,
  isRed,
  openEditor,
  samplePlan as makePlan,
  screenPoint,
} from './helpers.js'

// The coordinate rule in a real browser: icons are stored as percent of the page, and Konva draws
// them on a canvas laid over the PDF. Wherever the page is drawn (any zoom, any window size, a
// page saved rotated), each icon must land on the same spot of the plan.
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})
// the 22 in the palette, leaving out any icon types of your own the dev database has (#29)
const builtInTypes = (page) =>
  page.locator('.palette .group:not([aria-labelledby="g-yours"]) .item')

async function samplePlan(request, icons) {
  const id = await makePlan(request, icons)
  created.push(id)
  return id
}

// A one-page PDF stored landscape (842 × 595) with /Rotate 90, so viewers show it portrait.
function rotatedPdf() {
  const content = '0 0 0 rg 20 20 200 100 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Rotate 90 /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((body, i) => {
    const at = pdf.length
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

test('Icons stay on the same spot of the plan when zooming and resizing', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
    { page_number: 1, icon_type: 'first_aid', position_x: 75, position_y: 65 },
  ])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  const check = async () => {
    await expectLayerOverPage(page)
    await expect.poll(() => colourAt(page, 30, 40).then(isRed)).toBe(true)
    await expect.poll(() => colourAt(page, 75, 65).then(isGreen)).toBe(true)
    expect(isRed(await colourAt(page, 50, 50))).toBe(false) // nothing drawn where no icon is
  }
  await check()
  await expect(page.getByRole('list', { name: 'Icons on this page' })).toContainText(
    'Fire extinguisher, 30% across, 40% down',
  )

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByLabel('Zoom level')).toHaveText('150%')
  await check()

  await page.getByRole('button', { name: 'Fit page to screen' }).click()
  await page.setViewportSize({ width: 1000, height: 760 })
  await check()
})

test('a page saved rotated is measured as it is displayed', async ({ page, request }) => {
  const upload = await request.post('/api/plans', {
    multipart: {
      name: 'Rotated test page',
      pdf: { name: 'rotated.pdf', mimeType: 'application/pdf', buffer: rotatedPdf() },
    },
  })
  expect(upload.status()).toBe(201)
  const { id } = await upload.json()
  created.push(id)
  await request.put(`/api/plans/${id}`, {
    data: {
      name: 'Rotated test page',
      icons: [{ page_number: 1, icon_type: 'fire_extinguisher', position_x: 50, position_y: 25 }],
    },
  })

  await openEditor(page, id)
  const box = await page.getByRole('img', { name: 'Page 1 of the plan' }).boundingBox()
  expect(box.height / box.width).toBeCloseTo(842 / 595, 1) // shown portrait, as viewers show it
  await expectLayerOverPage(page)
  // 50% across and 25% down the page as it appears, not as it is stored
  await expect.poll(() => colourAt(page, 50, 25).then(isRed)).toBe(true)
})

test('Users can place, move, and delete icons', async ({ page, request }) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // click to place: choose the icon type, then click the plan
  await page.getByRole('button', { name: 'Fire extinguisher' }).click()
  await expect(page.locator('.placing-hint')).toContainText(
    'Click the plan to place a fire extinguisher',
  )
  const at = await screenPoint(page, 30, 40)
  await page.mouse.move(at.x, at.y)
  await expect(page.locator('.ghost-chip')).toHaveText(
    /^\s*(29\.[5-9]|30\.[0-4])\d% · (39\.[5-9]|40\.[0-4])\d%\s*$/,
  )
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press('Escape')
  await expect(page.locator('.placing-hint')).toBeHidden()
  await expect.poll(() => colourAt(page, 30, 40).then(isRed)).toBe(true)

  // select it, then drag it to a new spot
  await page.mouse.click(at.x, at.y)
  await expect(page.locator('.readout .what')).toHaveText('Fire extinguisher')
  const to = await screenPoint(page, 60, 70)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  // within half a percent: the pointer lands on whole screen pixels
  const readout = async () =>
    (await page.locator('.readout .xy').textContent()).match(/[\d.]+/g).map(Number)
  await expect.poll(async () => (await readout()).map((n) => Math.round(n))).toEqual([60, 70])
  await expect.poll(() => colourAt(page, 60, 70).then(isRed)).toBe(true)
  expect(isRed(await colourAt(page, 30, 40))).toBe(false)

  // delete it
  await page.getByRole('button', { name: 'Delete Fire extinguisher' }).click()
  await expect(page.locator('.readout')).toHaveText(/No icons on this page yet/)
  expect(isRed(await colourAt(page, 60, 70))).toBe(false)
})

test('Multiple icons can be placed on the same page', async ({ page, request }) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // armed, each click places another
  await page.getByRole('button', { name: 'First aid' }).click()
  for (const [x, y] of [
    [20, 30],
    [50, 30],
    [80, 30],
  ]) {
    const at = await screenPoint(page, x, y)
    await page.mouse.click(at.x, at.y)
  }
  await page.keyboard.press('Escape')

  // and one dragged from the palette
  const target = await screenPoint(page, 50, 75)
  const box = await page.locator('.icon-layer').boundingBox()
  await page
    .getByRole('button', { name: 'Fire extinguisher' })
    .dragTo(page.locator('.icon-layer'), {
      targetPosition: { x: target.x - box.x, y: target.y - box.y },
    })
  await expect(page.locator('.readout .what')).toHaveText('Fire extinguisher')

  await expect(iconList(page).getByRole('listitem')).toHaveCount(4)
  await expect(page.locator('.page-row').first()).toContainText('4 icons')
  for (const x of [20, 50, 80])
    await expect.poll(() => colourAt(page, x, 30).then(isGreen)).toBe(true)
  await expect.poll(() => colourAt(page, 50, 75).then(isRed)).toBe(true)
})

test('the keyboard: place, nudge, undo and redo, and the shortcut sheet', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  const readout = page.locator('.readout')

  // 1 arms the fire extinguisher, Enter places one at the centre of the view
  await page.keyboard.press('1')
  await expect(page.getByRole('button', { name: 'Fire extinguisher' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('Enter')
  await expect(iconList(page).getByRole('listitem')).toHaveCount(1)
  await expect(page.locator('.placing-hint')).toBeHidden() // placing stops; the new icon is selected

  // nudge it 1% right
  const before = (await readout.locator('.xy').textContent()).match(/[\d.]+/g).map(Number)
  await page.keyboard.press('Shift+ArrowRight')
  await expect
    .poll(async () => (await readout.locator('.xy').textContent()).match(/[\d.]+/g).map(Number)[0])
    .toBeCloseTo(before[0] + 1, 2)

  // undo the nudge and the placement; redo brings the icon back
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.keyboard.press('Control+z')
  await expect(iconList(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await page.keyboard.press('Control+Shift+Z')
  await expect(iconList(page).getByRole('listitem')).toHaveCount(1)

  await page.keyboard.press('?')
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
})

test('on a phone the editor is view only', async ({ page, request }) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
  ])
  await page.setViewportSize({ width: 390, height: 844 })
  await openEditor(page, id)

  await expect(page.getByText('View only on a phone.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fire extinguisher' })).toBeHidden() // no palette
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await expect.poll(() => colourAt(page, 30, 40, -6, -6).then(isRed)).toBe(true) // the icon shows

  // pressing the icon or a shortcut changes nothing
  const at = await screenPoint(page, 30, 40)
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press('1')
  await expect(page.locator('.readout')).toBeHidden()
  await expect(iconList(page).getByRole('button')).toHaveCount(0)

  // the page body fits the screen: no sideways scrolling
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(page.getByRole('heading', { name: 'Icon schedule' })).toBeVisible()
})

test('Check: icons placed by hand stay on the same spot through zoom and window resizing', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // place a fire extinguisher and a first aid by hand
  for (const [name, x, y] of [
    ['Fire extinguisher', 25, 35],
    ['First aid', 70, 60],
  ]) {
    await page.getByRole('button', { name }).click()
    const at = await screenPoint(page, x, y)
    await page.mouse.click(at.x, at.y)
    await page.keyboard.press('Escape')
  }
  // the stored values, in full: each icon's hidden button carries them
  const stored = () =>
    iconList(page)
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((b) => [b.dataset.x, b.dataset.y]))
  const placed = await stored()
  expect(placed).toHaveLength(2)

  const check = async () => {
    await expectLayerOverPage(page)
    await expect.poll(() => colourAt(page, 25, 35).then(isRed)).toBe(true)
    await expect.poll(() => colourAt(page, 70, 60).then(isGreen)).toBe(true)
    expect(await stored()).toEqual(placed) // the stored percentages never change
  }

  // zoom in around the pointer, then with the buttons
  const middle = await screenPoint(page, 50, 50)
  await page.mouse.move(middle.x, middle.y)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -400)
  await page.keyboard.up('Control')
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect
    .poll(async () => parseInt(await page.getByLabel('Zoom level').textContent()))
    .toBeGreaterThan(150)
  await check()

  // a smaller window, then a tall narrow one, then fit
  await page.setViewportSize({ width: 1024, height: 700 })
  await check()
  await page.setViewportSize({ width: 800, height: 1000 })
  await page.getByRole('button', { name: 'Fit page to screen' }).click()
  await check()
})

test('At least six predefined icons are available', async ({ page, request }) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  const types = ['Fire extinguisher', 'First aid', 'Kitchen stove', 'Sofa', 'TV', 'Parking']
  const palette = page.getByRole('complementary', { name: 'Icon types and pages' })
  // the spec's six are all there, among the 22
  await expect(builtInTypes(page)).toHaveCount(22)
  for (const name of types) {
    await expect(palette.getByRole('button', { name, exact: true })).toBeVisible()
  }

  // each one can be placed: keys 1–6 arm them in order, Enter places at the centre of the view
  for (const [i] of types.entries()) {
    await page.keyboard.press(String(i + 1))
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
  }
  await expect(iconList(page).getByRole('listitem')).toHaveText(
    types.map((name) => new RegExp(`^\\s*${name}, `)),
  )
})

test('a dragged icon snaps into line with another, and Ctrl turns that off', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
    { page_number: 1, icon_type: 'first_aid', position_x: 60, position_y: 70 },
  ])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  const box = await page.locator('.icon-layer').boundingBox()
  const values = () =>
    iconList(page)
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((b) => [Number(b.dataset.x), Number(b.dataset.y)]))

  // drag the first aid to 3px off the extinguisher's line across: it lands exactly on 30%
  const from = await screenPoint(page, 60, 70)
  const near = { x: box.x + 0.3 * box.width + 3, y: from.y }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(near.x, near.y, { steps: 6 })
  await expect(page.locator('.icon-layer .guide-x')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator('.icon-layer .guide')).toHaveCount(0)
  expect((await values())[1][0]).toBe(30)

  // with Ctrl held it stays where it's put
  const again = await screenPoint(page, 30, 70)
  await page.keyboard.down('Control')
  await page.mouse.move(again.x, again.y)
  await page.mouse.down()
  await page.mouse.move(again.x + 3, again.y, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.up('Control')
  expect((await values())[1][0]).toBeGreaterThan(30.1)
})

test('moving around the page with Space+drag never places or selects an icon', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Sofa' }).click() // armed
  const at = await screenPoint(page, 50, 50)
  await page.mouse.move(at.x, at.y)
  await page.keyboard.down('Space')
  await page.mouse.down()
  await page.mouse.move(at.x - 80, at.y - 40, { steps: 5 })
  await page.keyboard.up('Space') // Space let go first…
  await page.mouse.up() // …then the mouse: still the end of a pan, not a click on the plan
  await expect(iconList(page)).toHaveCount(0)
})

test('the 22 icon types: find one, place it, save; after a reload each is drawn in its own colour', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  await expect(builtInTypes(page)).toHaveCount(22)

  const find = page.getByRole('searchbox', { name: 'Find an icon type' })
  const place = async (words, name, x, y) => {
    await find.fill(words)
    await page.getByRole('button', { name, exact: true }).click()
    const at = await screenPoint(page, x, y)
    await page.mouse.click(at.x, at.y)
    await page.keyboard.press('Escape') // disarm
  }
  await place('smoke', 'Smoke detector', 30, 30) // a red sign
  await place('exit', 'Emergency exit', 60, 30) // a green sign
  await place('wash', 'Washing machine', 45, 60) // an ink glyph
  await find.fill('zither') // a word no icon type has, built in or (very likely) your own
  await expect(page.getByText('No icon type called “zither”.')).toBeVisible()

  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.locator('.status')).toHaveText(/Saved at/)
  const saved = (await (await request.get(`/api/plans/${id}`)).json()).icons
  expect(saved.map((i) => i.icon_type).sort()).toEqual([
    'emergency_exit',
    'smoke_detector',
    'washing_machine',
  ])

  await page.reload()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
  await expect.poll(async () => isRed(await colourAt(page, 30, 30))).toBe(true)
  await expect.poll(async () => isGreen(await colourAt(page, 60, 30))).toBe(true)
  await expect(iconList(page).getByRole('button')).toHaveText([
    /Smoke detector/,
    /Emergency exit/,
    /Washing machine/,
  ])
  // the Legend lists just the three types on the plan
  await page.getByRole('tab', { name: 'Legend' }).click()
  await expect(page.locator('.schedule tbody tr')).toHaveCount(3)
})

test('your own icon type (#29): make one from the find box, place it, save; it stays after a reload', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  try {
    await page.getByRole('searchbox', { name: 'Find an icon type' }).fill('harmonium')
    await page.getByRole('button', { name: 'Make “Harmonium” an icon type' }).click()
    // it heads the list, and is armed: the next click on the plan places one
    await expect(page.locator('.palette .types h2').first()).toHaveText('Your icon types')
    await expect(page.locator('[data-type="harmonium"]')).toHaveAttribute('aria-pressed', 'true')
    const at = await screenPoint(page, 40, 50)
    await page.mouse.click(at.x, at.y)
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Save plan' }).click()
    await expect(page.locator('.status')).toHaveText(/Saved at/)
    const saved = (await (await request.get(`/api/plans/${id}`)).json()).icons
    expect(saved.map((i) => i.icon_type)).toEqual(['harmonium'])

    await page.reload()
    await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
    await expect(iconList(page).getByRole('button')).toHaveText([/Harmonium/])
    // drawn as a white square (an empty spot of the layer reads black, a missing picture a dark dot)
    await expect.poll(async () => colourAt(page, 40, 50)).toEqual([255, 255, 255])
    await page.getByRole('tab', { name: 'Legend' }).click()
    await expect(page.locator('.schedule tbody tr')).toHaveText([/HAR\s*Harmonium\s*1/])

    // it's on this plan, so it can't be removed
    await page.getByRole('button', { name: 'Remove the icon type Harmonium' }).click()
    await expect(page.locator('.types-error')).toHaveText(
      'Harmonium is on this plan, or Undo can bring it back, so it stays.',
    )
  } finally {
    // the plan goes first (afterEach), then the type; done here so it can't leak into the dev list
    await request.delete(`/api/plans/${created.pop()}`)
    await request.delete('/api/icon-types/harmonium')
  }
})

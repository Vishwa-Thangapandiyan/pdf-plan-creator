// The test plans (samples/, issue #11) and their answer key (samples/plans/index.mjs) must agree:
// the agent eval scores a placement by the room boxes, so a box in the wrong place would score
// a right answer as wrong. Each room name printed on a page must sit inside its own box.
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { plans } from '../../samples/plans/index.mjs'
import { readPage } from '../src/pages/read-page.js'
import { roomLabels } from '../src/agent/rooms.js'

const pdfOf = (plan) => readFileSync(new URL(`../../samples/${plan.file}`, import.meta.url))
const inside = ({ x, y }, [left, top, right, bottom]) =>
  x >= left && x <= right && y >= top && y <= bottom

describe('the sample plans and their room boxes', () => {
  it('has a box for every room, in percent of the page, the right way round', () => {
    for (const plan of plans) {
      for (const page of plan.pages) {
        expect(page.rooms.length, `${plan.id} page ${page.number}`).toBeGreaterThan(0)
        for (const { name, box } of page.rooms) {
          const [left, top, right, bottom] = box
          expect(left < right && top < bottom, `${plan.id} ${name}`).toBe(true)
          expect(
            box.every((n) => n >= 0 && n <= 100),
            `${plan.id} ${name}`,
          ).toBe(true)
        }
      }
    }
  })

  it.each(plans.map((plan) => [plan.id, plan]))(
    '%s: each room name printed on a page sits inside its own box',
    async (_, plan) => {
      const pdf = pdfOf(plan)
      for (const page of plan.pages) {
        const { labels } = await readPage(pdf, page.number)
        for (const label of roomLabels(labels)) {
          const boxes = page.rooms.filter((room) => room.name === label.text)
          expect(boxes.length, `${plan.id} p${page.number}: no box for ${label.text}`).toBe(1)
          expect(inside(label, boxes[0].box), `${plan.id} p${page.number}: ${label.text}`).toBe(
            true,
          )
        }
      }
    },
  )

  it('has no text to read on the scanned plan and the online plan', async () => {
    for (const id of ['flat-1bhk-scan', 'commons-2bhk']) {
      const plan = plans.find((p) => p.id === id)
      const { labels } = await readPage(pdfOf(plan), 1)
      expect(labels, id).toEqual([])
    }
  })
})

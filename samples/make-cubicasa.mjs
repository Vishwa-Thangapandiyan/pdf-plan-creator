// Picks 30 real floor plans from CubiCasa5K and makes the agent eval's biggest test set (#26):
// one PDF per plan (samples/cubicasa/<id>.pdf) and their answer key (samples/plans/cubicasa.mjs).
//
// CubiCasa5K (Kalervo et al., 2019; Zenodo 2613548; CC BY-NC 4.0) is 5,000 Finnish home plans,
// each a picture (F1_original.png) and an outline of every room drawn over it (model.svg,
// <g class="Space Kitchen"><polygon points="…"/>). The outline gives the answer key: each room's
// shape in percent of the picture, the same unit the agent's x and y use.
//
// Run from the project root, after unzipping only the outlines into a new, empty folder:
//   mkdir -p ~/Documents/cubicasa5k-picked/raw && cd ~/Documents/cubicasa5k-picked/raw
//   unzip -q <zip> 'cubicasa5k/*/*/model.svg'
//   node samples/make-cubicasa.mjs ~/Documents/cubicasa5k-picked/raw/cubicasa5k <zip>
// The script unzips the 30 picked pictures itself. --preview <folder> draws each answer key over
// its picture as a PNG instead of making PDFs, to check the outlines by eye.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const [root, zip] = process.argv.slice(2)
if (!root || !zip) {
  console.error(
    'Usage: node samples/make-cubicasa.mjs <unzipped cubicasa5k folder> <cubicasa5k.zip>',
  )
  process.exit(1)
}
const previewAt = process.argv.indexOf('--preview')
const previewDir = previewAt > 0 ? process.argv[previewAt + 1] : null
const here = (file) => fileURLToPath(new URL(file, import.meta.url))

// The three styles of the dataset, ten plans from each.
const STYLES = {
  colorful: 'colour',
  high_quality: 'black and white',
  high_quality_architectural: 'architectural drawing',
}
const PER_STYLE = 10

// Plans looked at and left out (by drawing each answer key over its picture with --preview).
// A picture that shows neighbouring flats is unfair: only one flat is outlined, so "the
// kitchen" could be either. The pick moves on to the next plan in its place.
const LEFT_OUT = {
  10341: 'two flats in one picture; only one is outlined',
  13066: 'neighbouring flats in the picture',
  4915: 'part of a block: neighbouring flats and the stairs',
  11192: 'the same townhouse as 11191',
  11196: 'the same townhouse as 11191',
}

// CubiCasa's room classes → the names the eval's instructions use. A class not listed here
// (Undefined, Room, UserDefined, Alcove) has no name, so no instruction can point at it.
const NAMES = [
  [/^Kitchen/, 'KITCHEN'],
  [/^LivingRoom|^Den/, 'LIVING ROOM'],
  [/^Dining/, 'DINING'],
  [/^Bedroom/, 'BEDROOM'],
  [/^Bath/, 'BATHROOM'],
  [/^Sauna/, 'SAUNA'],
  [/^Entry|^DraughtLobby/, 'ENTRANCE'],
  [/^Closet|^DressingRoom/, 'WARDROBE'],
  [/^Storage/, 'STORAGE'],
  [/^Utility/, 'UTILITY'],
  [/^TechnicalRoom/, 'TECHNICAL ROOM'],
  [/^Garage|^CarPort/, 'GARAGE'],
  [/^Office/, 'OFFICE'],
  [/^Outdoor Balcony/, 'BALCONY'],
  [/^Outdoor/, 'OUTDOOR'],
]
const nameOf = (kind) => NAMES.find(([re]) => re.test(kind))?.[1] ?? null

// A repeatable shuffle (mulberry32), so the same 30 plans come out every time.
function shuffled(list, seed) {
  let a = seed
  const random = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// One outline: its size and its rooms, each a polygon in the outline's own units. Returns null
// for an outline this script can't read safely (more than one floor, or a moved room).
function readOutline(svg) {
  const size = svg.match(/<svg[^>]*\bheight="([\d.]+)"[^>]*\bwidth="([\d.]+)"/)
  if (!size) return null
  if ((svg.match(/class="Floorplan Floor-/g) ?? []).length !== 1) return null
  const floor = svg.match(/id="Floor-1" transform="matrix\(([^)]*)\)"/)
  if (!floor || floor[1].replace(/\s/g, '') !== '1,0,0,1,0,0') return null
  const rooms = []
  for (const m of svg.matchAll(
    /<g [^>]*class="Space ([^"]+)"([^>]*)>\s*<polygon points="([^"]+)"/g,
  )) {
    if (/transform=/.test(m[0])) return null
    const numbers = m[3]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    const points = []
    for (let i = 0; i + 1 < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]])
    rooms.push({ kind: m[1], points })
  }
  return { height: Number(size[1]), width: Number(size[2]), rooms }
}

// A PNG's size, from its header.
function pngSize(file) {
  const b = readFileSync(file)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}

const round = (n) => Math.round(n * 10) / 10

// The answer key of one outline: named rooms, each with its polygon and box in percent of the
// picture. The outline's units are the pixels of F1_scaled.png (as CubiCasa's own loader reads
// them), not the outline's canvas, which is often a little smaller.
function roomsOf(outline, { width, height } = outline) {
  return outline.rooms
    .map(({ kind, points }) => {
      const name = nameOf(kind)
      if (!name) return null
      const polygon = points.map(([x, y]) => [round((x / width) * 100), round((y / height) * 100)])
      const xs = polygon.map((p) => p[0])
      const ys = polygon.map((p) => p[1])
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      return { name, box, polygon }
    })
    .filter(Boolean)
}

// ---- pick: plans whose outline reads cleanly and that have the rooms the instructions use ----
const picked = []
for (const [style, label] of Object.entries(STYLES)) {
  const ids = readdirSync(path.join(root, style)).sort()
  const chosen = []
  for (const id of shuffled(ids, 26)) {
    if (chosen.length === PER_STYLE) break
    if (LEFT_OUT[id]) continue
    const outline = readOutline(readFileSync(path.join(root, style, id, 'model.svg'), 'utf8'))
    if (!outline) continue
    const rooms = roomsOf(outline)
    const names = new Set(rooms.map((r) => r.name))
    const enough = ['KITCHEN', 'LIVING ROOM', 'BEDROOM', 'BATHROOM'].every((n) => names.has(n))
    if (!enough || rooms.length < 5 || rooms.length > 16) continue
    chosen.push({ id, style, label, outline, rooms })
  }
  picked.push(...chosen.sort((a, b) => Number(a.id) - Number(b.id)))
}
console.log(`Picked ${picked.length} plans`)

// ---- each plan's pictures, unzipped on their own: the original goes in the PDF, the scaled
// one gives the outline's units; both must have the same shape ----
for (const plan of picked) {
  const fileOf = (name) => path.join(root, plan.style, plan.id, name)
  for (const name of ['F1_original.png', 'F1_scaled.png']) {
    if (existsSync(fileOf(name))) continue
    execFileSync('unzip', ['-q', '-o', zip, `cubicasa5k/${plan.style}/${plan.id}/${name}`], {
      cwd: path.dirname(root),
    })
  }
  plan.picture = fileOf('F1_original.png')
  plan.pixels = pngSize(plan.picture)
  const scaled = pngSize(fileOf('F1_scaled.png'))
  const shape = ({ width, height }) => width / height
  if (Math.abs(shape(plan.pixels) / shape(scaled) - 1) > 0.01) {
    throw new Error(`${plan.id}: the original and scaled pictures have different shapes`)
  }
  plan.rooms = roomsOf(plan.outline, scaled)
}

const systemChromium = '/usr/bin/chromium-browser'
const browser = await chromium.launch(
  existsSync(systemChromium) ? { executablePath: systemChromium } : {},
)
const page = await browser.newPage()

for (const plan of picked) {
  const png = readFileSync(plan.picture).toString('base64')
  const { width, height } = plan.pixels
  if (previewDir) {
    // the answer key over the picture: each room's outline and name
    const shapes = plan.rooms
      .map(
        (r) =>
          `<polygon points="${r.polygon.map((p) => p.join(',')).join(' ')}" fill="rgba(220,40,40,.12)" stroke="red" stroke-width=".25"/>` +
          `<text x="${(r.box[0] + r.box[2]) / 2}" y="${(r.box[1] + r.box[3]) / 2}" font-size="2" fill="red" text-anchor="middle">${r.name}</text>`,
      )
      .join('')
    await page.setViewportSize({ width: 900, height: Math.round((900 * height) / width) })
    await page.setContent(`<style>body{margin:0}div{position:relative}img,svg{display:block;width:900px}svg{position:absolute;inset:0;height:100%}</style>
<div><img src="data:image/png;base64,${png}"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${shapes}</svg></div>`)
    await page.screenshot({ path: path.join(previewDir, `${plan.id}.png`), fullPage: true })
    continue
  }
  // the picture on one page of its own shape, at 150 pixels to the inch
  await page.setContent(`<!doctype html><style>
  @page { size: ${width / 150}in ${height / 150}in; margin: 0 }
  html, body { margin: 0 } img { display: block; width: 100%; height: 100% }
</style><img src="data:image/png;base64,${png}">`)
  await page.waitForLoadState('load')
  mkdirSync(here('cubicasa'), { recursive: true })
  await page.pdf({
    path: here(`cubicasa/${plan.id}.pdf`),
    width: `${width / 150}in`,
    height: `${height / 150}in`,
    printBackground: true,
    // the page size in inches rounds, and a picture a fraction too tall spills onto an empty
    // second page: the agent would then read a 2-page plan. One page, always.
    pageRanges: '1',
  })
}
await browser.close()
if (previewDir) process.exit(0)

// ---- the answer key, written as a module the eval imports ----
const key = picked.map((plan) => ({
  id: `cubicasa-${plan.id}`,
  file: `cubicasa/${plan.id}.pdf`,
  style: plan.label,
  source: `cubicasa5k/${plan.style}/${plan.id}`,
  pages: [{ number: 1, rooms: plan.rooms }],
}))
writeFileSync(
  here('plans/cubicasa.mjs'),
  `// Made by samples/make-cubicasa.mjs from CubiCasa5K (Zenodo 2613548), CC BY-NC 4.0: do not edit.
// 30 real Finnish home plans, ten of each style. Each room's polygon and box are in percent of
// the page, from the room outlines drawn over each picture (model.svg). Room names are the
// outline's room types in English; the pictures print Finnish shorthand (K, OH, MH, KH) or nothing.
export default ${JSON.stringify(key)}
`,
)
console.log(`Wrote ${picked.length} PDFs in samples/cubicasa/ and samples/plans/cubicasa.mjs`)

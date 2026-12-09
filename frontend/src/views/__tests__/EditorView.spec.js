import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub, enableAutoUnmount } from '@vue/test-utils'
import EditorView from '../EditorView.vue'
import { openPdf, drawPage } from '@/pdf/pdf'
import { listIconTypes, makeIconType, removeIconTypeOnServer } from '@/api/icon-types'
import { ICON_TYPES, removeIconType } from '@/icon-types'

// jsdom can't run PDF.js or draw on a canvas, so a stand-in PDF opens instantly and "draws"
// nothing. The real drawing is checked in a browser: e2e/editor.spec.js.
// The page text (room labels) comes from its own request; it's answered here so the fetch
// replies each test lines up stay for the plan and the save.
const pageText = vi.hoisted(() => ({
  labels: [
    { text: 'KITCHEN', x: 63.7, y: 58.1 },
    { text: 'SCALE', x: 90, y: 90 },
  ],
  rooms: [{ text: 'KITCHEN', x: 63.7, y: 58.1 }],
}))
vi.mock('@/api/plans', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchLabels: vi.fn(async () => pageText),
}))

// your own icon types (#29): none, unless a test says otherwise
const ownTypes = vi.hoisted(() => ({ list: [] }))
vi.mock('@/api/icon-types', () => ({
  listIconTypes: vi.fn(async () => ownTypes.list),
  makeIconType: vi.fn(),
  removeIconTypeOnServer: vi.fn(),
}))

vi.mock('@/pdf/pdf', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, openPdf: vi.fn(), drawPage: vi.fn() }
})

// each test's editor is unmounted after it, so its window listeners don't hear the next test
enableAutoUnmount(afterEach)

function fakePdf(numPages = 2) {
  const page = { getViewport: ({ scale }) => ({ width: 842 * scale, height: 595 * scale }) }
  return { numPages, getPage: vi.fn(() => Promise.resolve(page)) }
}

beforeEach(() => {
  openPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf()), destroy: vi.fn() }))
  drawPage.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }))
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage: vi.fn() })
  // jsdom has no showModal (the shortcut sheet is a native <dialog>)
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const PLAN = {
  id: 7,
  name: 'Sai Residency',
  page_count: 2,
  pdf_url: '/api/plans/7/pdf',
  icons: [
    { id: 1, page_number: 1, icon_type: 'sofa', position_x: 35, position_y: 45 },
    { id: 2, page_number: 1, icon_type: 'tv', position_x: 50, position_y: 72 },
    { id: 3, page_number: 2, icon_type: 'first_aid', position_x: 70, position_y: 75 },
  ],
}

// Each call to fetch answers with the next reply: { status, body } or an Error to throw.
function answer(...replies) {
  const fetchMock = vi.fn(() => {
    const reply = replies.shift()
    if (reply instanceof Error) return Promise.reject(reply)
    return Promise.resolve({
      ok: reply.status < 400,
      status: reply.status,
      json: () => Promise.resolve(reply.body),
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function openEditor(...replies) {
  const fetchMock = answer(...replies)
  const wrapper = mount(EditorView, {
    props: { id: '7' },
    // the icon layer needs a real canvas (Konva), and the Agent tab calls the API itself; both have
    // their own tests and an e2e check
    global: { stubs: { RouterLink: RouterLinkStub, IconLayer: true, AgentPanel: true } },
  })
  await flushPromises()
  return { wrapper, fetchMock }
}

describe('EditorView', () => {
  it('opens the plan from the API: its name is the h1, under Plans in the breadcrumb', async () => {
    const { wrapper, fetchMock } = await openEditor({ status: 200, body: PLAN })
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/7')
    expect(wrapper.get('h1').text()).toBe('Sai Residency')
    expect(wrapper.get('nav').text()).toContain('Plans')
    expect(wrapper.get('.body').classes()).toContain('body--three')
  })

  it('shows the key that chooses each of the spec’s six types beside it in the palette', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const keys = Object.fromEntries(
      wrapper
        .findAll('.palette .item')
        .filter((b) => b.find('.key').exists())
        .map((b) => [b.attributes('data-type'), b.get('.key').text()]),
    )
    expect(keys).toEqual({
      fire_extinguisher: '1',
      first_aid: '2',
      kitchen_stove: '3',
      sofa: '4',
      tv: '5',
      parking: '6',
    })
    // the number is for sighted people; the button already says it with aria-keyshortcuts
    const first = wrapper.get('.palette .item[data-type="first_aid"]')
    expect(first.get('.key').attributes('aria-hidden')).toBe('true')
    expect(first.attributes('aria-keyshortcuts')).toBe('2')
  })

  it('lists the 22 icon types under five headings, safety first', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const groups = wrapper.findAll('.palette .types .group')
    expect(groups.map((g) => g.get('h2').text())).toEqual([
      'Safety',
      'Furniture',
      'Kitchen and utility',
      'Bathroom',
      'Services and outside',
    ])
    expect(groups.map((g) => g.findAll('.item').length)).toEqual([6, 6, 5, 2, 3])
    const label = (b) =>
      b
        .findAll('span')
        .find((s) => !s.classes('key') && s.text())
        ?.text()
    expect(groups[0].findAll('.item').map(label)).toEqual([
      'Fire extinguisher',
      'Fire alarm call point',
      'Smoke detector',
      'First aid',
      'Emergency exit',
      'Assembly point',
    ])
    expect(groups[0].findAll('.tile-red')).toHaveLength(3)
    expect(groups[0].findAll('.tile-green')).toHaveLength(3)
    // keys 1–6 still choose the spec's six; the palette says which
    expect(wrapper.get('[data-type="first_aid"]').attributes('aria-keyshortcuts')).toBe('2')
    expect(wrapper.get('[data-type="bed"]').attributes('aria-keyshortcuts')).toBeUndefined()
  })

  it('finds icon types by any part of their name; no match says so', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const find = wrapper.get('input[type="search"]')
    await find.setValue('wa')
    expect(wrapper.findAll('.palette .item').map((b) => b.text())).toEqual([
      'Wardrobe',
      'Washing machine',
      'Water heater',
    ])
    expect(wrapper.findAll('.palette .types h2').map((h) => h.text())).toEqual([
      'Furniture',
      'Kitchen and utility',
    ])
    await find.setValue('  SHOWER ')
    expect(wrapper.findAll('.palette .item').map((b) => b.text())).toEqual(['Shower'])
    await find.setValue('piano')
    expect(wrapper.findAll('.palette .item')).toHaveLength(0)
    expect(wrapper.get('.types-none [role="status"]').text()).toBe('No icon type called “piano”.')
    await find.trigger('keydown', { key: 'Escape' })
    expect(wrapper.findAll('.palette .item')).toHaveLength(22)
  })

  describe('your own icon types (#29)', () => {
    const piano = { key: 'piano', label: 'Piano', short: 'PNO' }
    afterEach(() => {
      ownTypes.list = []
      for (const key of Object.keys(ICON_TYPES)) removeIconType(key) // only your own go
    })
    const ownItems = (wrapper) => wrapper.findAll('.own .item').map((b) => b.text())

    it('makes one from the find box, lists it first under Your icon types, and arms it', async () => {
      makeIconType.mockResolvedValueOnce({
        icon_type: { key: 'harmonium', label: 'Harmonium', short: 'HAR', builtin: false },
        made: true,
      })
      const { wrapper } = await openEditor({ status: 200, body: PLAN })
      await wrapper.get('input[type="search"]').setValue('  harmonium ')
      const make = wrapper.get('.types-none button')
      expect(make.text()).toBe('Make “Harmonium” an icon type')
      await make.trigger('click')
      await flushPromises()
      expect(makeIconType).toHaveBeenCalledWith('harmonium')
      expect(wrapper.get('.palette .types h2').text()).toBe('Your icon types')
      expect(ownItems(wrapper)).toEqual(['HARHarmonium'])
      expect(wrapper.get('[data-type="harmonium"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.get('input[type="search"]').element.value).toBe('')
    })

    it('a name that’s taken arms the type that has it; a refused name is shown', async () => {
      makeIconType
        .mockResolvedValueOnce({
          icon_type: { key: 'sofa', label: 'Sofa', short: null, builtin: true },
          made: false,
        })
        .mockRejectedValueOnce(new Error('Name the icon type in 1 to 40 letters.'))
      const { wrapper } = await openEditor({ status: 200, body: PLAN })
      const find = wrapper.get('input[type="search"]')
      await find.setValue('couch') // no type is called "couch"; pretend the server knows better
      await wrapper.get('.types-none button').trigger('click')
      await flushPromises()
      expect(wrapper.get('[data-type="sofa"]').attributes('aria-pressed')).toBe('true')
      expect(ownItems(wrapper)).toEqual([])

      await find.setValue('???')
      await wrapper.get('.types-none button').trigger('click')
      await flushPromises()
      expect(wrapper.get('.types-error').text()).toBe('Name the icon type in 1 to 40 letters.')
    })

    it('opens a plan with one of your own on it, and won’t remove a type the plan uses', async () => {
      ownTypes.list = [piano]
      const icon = { id: 9, page_number: 1, icon_type: 'piano', position_x: 40, position_y: 50 }
      const { wrapper } = await openEditor({
        status: 200,
        body: { ...PLAN, icons: [...PLAN.icons, icon] },
      })
      expect(listIconTypes).toHaveBeenCalled()
      expect(ownItems(wrapper)).toEqual(['PNOPiano'])
      await wrapper.get('[aria-label="Remove the icon type Piano"]').trigger('click')
      expect(removeIconTypeOnServer).not.toHaveBeenCalled()
      expect(wrapper.get('.types-error').text()).toBe(
        'Piano is on this plan, or Undo can bring it back, so it stays.',
      )
    })

    it('removes one the plan doesn’t use; the server’s refusal is shown', async () => {
      ownTypes.list = [piano, { key: 'harp', label: 'Harp', short: 'HRP' }]
      removeIconTypeOnServer
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(new Error('Harp is on a plan, so it stays.'))
      const { wrapper } = await openEditor({ status: 200, body: PLAN })
      await wrapper.get('[aria-label="Remove the icon type Piano"]').trigger('click')
      await flushPromises()
      expect(removeIconTypeOnServer).toHaveBeenCalledWith('piano')
      expect(ownItems(wrapper)).toEqual(['HRPHarp'])
      await wrapper.get('[aria-label="Remove the icon type Harp"]').trigger('click')
      await flushPromises()
      expect(ownItems(wrapper)).toEqual(['HRPHarp'])
      expect(wrapper.get('.types-error').text()).toBe('Harp is on a plan, so it stays.')
    })
  })

  it('lists each page with its icon count, and the readout counts this page', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const rows = wrapper.findAll('.page-row')
    expect(rows.map((r) => [r.get('strong').text(), r.get('small').text()])).toEqual([
      ['Page 1', '2 icons'],
      ['Page 2', '1 icon'],
    ])
    expect(rows[0].attributes('aria-current')).toBe('page')
    expect(wrapper.get('.readout').text()).toBe('2 icons on this page · click one to select it')
  })

  it('moves between pages from the page bar and the page list', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const prev = wrapper.get('button[aria-label="Previous page"]')
    const next = wrapper.get('button[aria-label="Next page"]')
    expect(prev.attributes('disabled')).toBeDefined()

    await next.trigger('click')
    expect(wrapper.get('.navzoom .pg').text()).toBe('Page 2 of 2')
    expect(wrapper.get('main.canvas').attributes('aria-label')).toBe('Page 2 of 2')
    expect(next.attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('.page-row')[1].attributes('aria-current')).toBe('page')
    expect(wrapper.get('.readout').text()).toBe('1 icon on this page · click one to select it')

    await wrapper.findAll('.page-row')[0].trigger('click')
    expect(wrapper.get('.navzoom .pg').text()).toBe('Page 1 of 2')
  })

  it('zooms in steps, stops at the ends, and Fit goes back to 100%', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const level = () => wrapper.get('output').text()
    const zoomIn = wrapper.get('button[aria-label="Zoom in"]')
    const zoomOut = wrapper.get('button[aria-label="Zoom out"]')
    await zoomIn.trigger('click')
    expect(level()).toBe('125%')
    for (let i = 0; i < 10; i++) await zoomIn.trigger('click')
    expect(level()).toBe('400%')
    expect(zoomIn.attributes('disabled')).toBeDefined()
    await wrapper.get('button[aria-label="Fit page to screen"]').trigger('click')
    expect(level()).toBe('100%')
    for (let i = 0; i < 10; i++) await zoomOut.trigger('click')
    expect(level()).toBe('25%')
    expect(zoomOut.attributes('disabled')).toBeDefined()
  })

  it('closes the side panel from its ✕ and opens it again from the top bar', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const frame = wrapper.get('.app')
    const toggle = wrapper.get('#panel-toggle')
    expect(frame.attributes('data-panel')).toBe('open') // jsdom has no matchMedia: desktop default
    await wrapper.get('button[aria-label="Close panel"]').trigger('click')
    expect(frame.attributes('data-panel')).toBe('closed')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(frame.attributes('data-panel')).toBe('open')
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('opens on the Agent tab; the tabs switch by click or arrow key', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const agentTab = wrapper.get('#tab-agent')
    const legendTab = wrapper.get('#tab-legend')
    expect(agentTab.attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#p-legend').attributes('hidden')).toBeDefined()
    await legendTab.trigger('click')
    expect(legendTab.attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#p-agent').attributes('hidden')).toBeDefined()
    expect(wrapper.get('#p-legend').attributes('hidden')).toBeUndefined()
    await legendTab.trigger('keydown', { key: 'ArrowLeft' })
    expect(agentTab.attributes('aria-selected')).toBe('true')
    expect(agentTab.attributes('tabindex')).toBe('0')
    expect(legendTab.attributes('tabindex')).toBe('-1')
  })

  it('shows the layout in grey while the plan is opening', async () => {
    answer({ status: 200, body: PLAN })
    const wrapper = mount(EditorView, {
      props: { id: '7' },
      global: { stubs: { RouterLink: RouterLinkStub, IconLayer: true, AgentPanel: true } },
    })
    expect(wrapper.get('main.canvas').attributes('aria-busy')).toBe('true')
    expect(wrapper.get('[role="status"]').text()).toBe('Opening the plan…')
    expect(wrapper.find('.tb-right').exists()).toBe(false)
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Sai Residency')
  })

  it('says why a plan didn’t open, in the API’s words, and Try again opens it', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 500, body: { error: 'Something went wrong on the server. Try again.' } },
      { status: 200, body: PLAN },
    )
    expect(wrapper.get('[role="alert"]').text()).toContain(
      'Something went wrong on the server. Try again.',
    )
    await wrapper.get('[role="alert"] .btn-primary').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(wrapper.get('h1').text()).toBe('Sai Residency')
  })

  it('offers only Back to plans for a plan that was deleted', async () => {
    const { wrapper } = await openEditor({
      status: 404,
      body: { error: 'There’s no plan 7. It may have been deleted.' },
    })
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('There’s no plan 7. It may have been deleted.')
    expect(alert.text()).not.toContain('Try again')
    const back = wrapper
      .findAllComponents(RouterLinkStub)
      .find((link) => link.text() === 'Back to plans')
    expect(back.props('to')).toBe('/')
    expect(back.classes()).toContain('btn-primary')
  })

  it('says the server isn’t answering when the request fails', async () => {
    const { wrapper } = await openEditor(new TypeError('Failed to fetch'))
    expect(wrapper.get('[role="alert"]').text()).toContain('The server isn’t answering.')
  })

  it('takes the page count from the PDF once it opens, also for an old uncounted plan', async () => {
    openPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf(3)), destroy: vi.fn() }))
    const { wrapper } = await openEditor({ status: 200, body: { ...PLAN, page_count: null } })
    expect(wrapper.findAll('.page-row')).toHaveLength(3)
    expect(wrapper.get('.navzoom .pg').text()).toBe('Page 1 of 3')
  })

  it('opens the plan’s PDF and draws the page and a thumbnail of each page', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    expect(openPdf).toHaveBeenCalledWith('/api/plans/7/pdf')
    expect(wrapper.findAll('.page-row canvas')).toHaveLength(2)
    expect(wrapper.find('.canvas .page canvas').exists()).toBe(true)
    expect(wrapper.get('main.canvas').attributes('aria-busy')).toBe('false')
  })

  it('says the PDF is missing, and Try again opens it again', async () => {
    const missing = Object.assign(new Error('Missing PDF'), {
      name: 'ResponseException',
      status: 404,
    })
    openPdf
      .mockImplementationOnce(() => ({ promise: Promise.reject(missing), destroy: vi.fn() }))
      .mockImplementationOnce(() => ({ promise: Promise.resolve(fakePdf()), destroy: vi.fn() }))
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    expect(wrapper.get('.canvas [role="alert"]').text()).toContain(
      'The PDF for plan 7 is missing from the server. Upload it again as a new plan.',
    )
    await wrapper.get('.canvas [role="alert"] button').trigger('click')
    await flushPromises()
    expect(openPdf).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.canvas [role="alert"]').exists()).toBe(false)
  })

  it('zooms with Ctrl+scroll, and leaves a plain scroll alone', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const well = wrapper.get('main.canvas')
    await well.trigger('wheel', { deltaY: -100 })
    expect(wrapper.get('output').text()).toBe('100%')
    await well.trigger('wheel', { deltaY: -100, ctrlKey: true })
    expect(wrapper.get('output').text()).toBe('116%')
  })

  it('holding Space over the plan turns the pointer into a hand for dragging', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const well = wrapper.get('main.canvas')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    await flushPromises()
    expect(well.classes()).not.toContain('pan') // not over the plan: Space keeps its usual job
    await well.trigger('pointerenter')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    await flushPromises()
    expect(well.classes()).toContain('pan')
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
    await flushPromises()
    expect(well.classes()).not.toContain('pan')
    wrapper.unmount()
  })
})

describe('EditorView: placing, selecting, moving and deleting icons', () => {
  // The icon layer is stubbed (it needs a real canvas), so these tests send the events it would.
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const readout = (wrapper) => wrapper.get('.readout')
  const key = (event) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: event, bubbles: true }))
  async function editing() {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    return wrapper
  }

  it('arms an icon type from the palette, says how to place it, and Esc stops', async () => {
    const wrapper = await editing()
    const ext = wrapper.get('.item[data-type="fire_extinguisher"]')
    await ext.trigger('click')
    expect(ext.attributes('aria-pressed')).toBe('true')
    expect(layer(wrapper).props('armed')).toBe('fire_extinguisher')
    expect(wrapper.get('.placing-hint').text()).toContain(
      'Click the plan to place a fire extinguisher. It stays armed for the next one.',
    )
    expect(wrapper.get('main.canvas').classes()).toContain('placing')
    key('Escape')
    await flushPromises()
    expect(ext.attributes('aria-pressed')).toBe('false')
    expect(wrapper.find('.placing-hint').exists()).toBe(false)
  })

  it('clicking the armed icon type again, or Stop, also stops placing', async () => {
    const wrapper = await editing()
    const tv = wrapper.get('.item[data-type="tv"]')
    await tv.trigger('click')
    await tv.trigger('click')
    expect(layer(wrapper).props('armed')).toBeNull()
    await tv.trigger('click')
    await wrapper.get('.placing-hint button').trigger('click')
    expect(layer(wrapper).props('armed')).toBeNull()
  })

  it('places icons on the current page; the counts follow', async () => {
    const wrapper = await editing()
    await wrapper.get('.item[data-type="first_aid"]').trigger('click')
    layer(wrapper).vm.$emit('place', { type: 'first_aid', x: 10, y: 20 })
    layer(wrapper).vm.$emit('place', { type: 'first_aid', x: 30, y: 40 })
    await flushPromises()
    const icons = layer(wrapper).props('icons')
    expect(icons).toHaveLength(4)
    expect(icons.at(-1)).toMatchObject({ icon_type: 'first_aid', page_number: 1, position_x: 30 })
    expect(wrapper.findAll('.page-row small')[0].text()).toBe('4 icons')
    expect(layer(wrapper).props('selected')).toBeNull() // still placing, nothing selected
    expect(layer(wrapper).props('armed')).toBe('first_aid')
  })

  it('selects an icon dropped from the palette', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('place', { type: 'tv', x: 60, y: 30, select: true })
    await flushPromises()
    expect(readout(wrapper).text()).toContain('TV')
    expect(readout(wrapper).text()).toContain('60.00% across · 30.00% down')
  })

  it('shows the selected icon in the readout and marks it on the rulers', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    expect(readout(wrapper).get('.what').text()).toBe('Sofa')
    expect(readout(wrapper).get('.xy').text()).toBe('35.00% across · 45.00% down')
    expect(wrapper.get('.ruler-x .at').attributes('style')).toBe('left: 35%;')
    expect(wrapper.get('.ruler-y .at').attributes('style')).toBe('top: 45%;')
  })

  it('moves an icon, and the readout and rulers follow', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 12.5, y: 80 })
    await flushPromises()
    expect(readout(wrapper).get('.xy').text()).toBe('12.50% across · 80.00% down')
    expect(wrapper.get('.ruler-x .at').attributes('style')).toBe('left: 12.5%;')
  })

  it('names the room near the selected icon, following it as it moves', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1') // the sofa at 35, 45: no room label near
    await flushPromises()
    expect(readout(wrapper).find('.where').exists()).toBe(false)
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 61, y: 56 }) // beside the KITCHEN label
    await flushPromises()
    expect(readout(wrapper).get('.where').text()).toBe('near KITCHEN')
    layer(wrapper).vm.$emit('point', { x: 85, y: 88 }) // dragged over the title block (SCALE)
    await flushPromises()
    expect(readout(wrapper).find('.where').exists()).toBe(false)
  })

  it('marks the pointer on the rulers while placing or dragging', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('point', { x: 70, y: 10 })
    await flushPromises()
    expect(wrapper.get('.ruler-x .at').attributes('style')).toBe('left: 70%;')
  })

  it('deletes the selected icon with its button or the Delete key', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    await readout(wrapper).get('button[aria-label="Delete Sofa"]').trigger('click')
    expect(
      layer(wrapper)
        .props('icons')
        .map((i) => i.key),
    ).toEqual(['saved-2'])
    expect(readout(wrapper).text()).toContain('1 icon on this page')

    layer(wrapper).vm.$emit('select', 'saved-2')
    await flushPromises()
    key('Delete')
    await flushPromises()
    expect(layer(wrapper).props('icons')).toEqual([])
  })

  it('Esc lets go of the selected icon; clicking the empty page does too', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    key('Escape')
    await flushPromises()
    expect(wrapper.find('.readout .what').exists()).toBe(false)
    layer(wrapper).vm.$emit('select', 'saved-2')
    layer(wrapper).vm.$emit('select', null)
    await flushPromises()
    expect(wrapper.find('.ruler .at').exists()).toBe(false)
  })

  it('lets go of the selection when the page changes', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await wrapper.get('button[aria-label="Next page"]').trigger('click')
    await flushPromises()
    expect(layer(wrapper).props('selected')).toBeNull()
    expect(
      layer(wrapper)
        .props('icons')
        .map((i) => i.icon_type),
    ).toEqual(['first_aid'])
  })

  it('leaves Delete alone while typing', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    const input = document.createElement('input')
    document.body.append(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    await flushPromises()
    expect(layer(wrapper).props('icons')).toHaveLength(2)
    input.remove()
  })
})

describe('EditorView: undo, redo and keyboard shortcuts', () => {
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const keys = (wrapper) =>
    layer(wrapper)
      .props('icons')
      .map((i) => i.key)
  const press = (key, extra = {}) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }))
  async function editing() {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    return wrapper
  }
  const button = (wrapper, name) => wrapper.get(`button[aria-label="${name}"]`)

  it('undo and redo start disabled, then step through changes', async () => {
    const wrapper = await editing()
    expect(button(wrapper, 'Undo').attributes('disabled')).toBeDefined()
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 10, y: 10 })
    await flushPromises()
    await button(wrapper, 'Undo').trigger('click')
    expect(layer(wrapper).props('icons')[0].position_x).toBe(35)
    expect(button(wrapper, 'Undo').attributes('disabled')).toBeDefined()
    await button(wrapper, 'Redo').trigger('click')
    expect(layer(wrapper).props('icons')[0].position_x).toBe(10)
    expect(button(wrapper, 'Redo').attributes('disabled')).toBeDefined()
  })

  it('Ctrl+Z and Ctrl+Shift+Z undo and redo; an undone placement is no longer selected', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('place', { type: 'tv', x: 5, y: 5, select: true })
    await flushPromises()
    expect(layer(wrapper).props('selected')).toMatch(/^new-/)
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(keys(wrapper)).toEqual(['saved-1', 'saved-2'])
    expect(layer(wrapper).props('selected')).toBeNull()
    press('Z', { ctrlKey: true, shiftKey: true })
    await flushPromises()
    expect(keys(wrapper)).toHaveLength(3)
  })

  it('arrow keys nudge the selected icon 0.1%, with Shift 1%, and each nudge can be undone', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    press('ArrowRight')
    press('ArrowUp', { shiftKey: true })
    await flushPromises()
    expect(layer(wrapper).props('icons')[0]).toMatchObject({ position_x: 35.1, position_y: 44 })
    expect(wrapper.get('.readout .xy').text()).toBe('35.10% across · 44.00% down')
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(layer(wrapper).props('icons')[0]).toMatchObject({ position_x: 35.1, position_y: 45 })
  })

  it('1–6 arm the icon types; Enter places the armed type at the centre of the view', async () => {
    const wrapper = await editing()
    press('2')
    await flushPromises()
    expect(layer(wrapper).props('armed')).toBe('first_aid')
    // jsdom lays nothing out: give the view and the page the same 800 × 600 box
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
    })
    press('Enter')
    await flushPromises()
    expect(layer(wrapper).props('icons').at(-1)).toMatchObject({
      icon_type: 'first_aid',
      position_x: 50,
      position_y: 50,
    })
  })

  it('PgDn and PgUp change the page; Ctrl+= and Ctrl+- zoom; Shift+1 fits', async () => {
    const wrapper = await editing()
    press('PageDown')
    await flushPromises()
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
    press('PageDown')
    press('PageUp')
    await flushPromises()
    expect(wrapper.get('.pg').text()).toContain('1 of 2')
    const zoom = () => wrapper.get('output[aria-label="Zoom level"]').text()
    press('=', { ctrlKey: true })
    await flushPromises()
    expect(zoom()).toBe('125%')
    press('-', { ctrlKey: true })
    await flushPromises()
    press('-', { ctrlKey: true })
    await flushPromises()
    expect(zoom()).toBe('75%')
    press('!', { shiftKey: true, code: 'Digit1' })
    await flushPromises()
    expect(zoom()).toBe('100%')
  })

  it('? and the link under the icon types open the shortcut sheet', async () => {
    const wrapper = await editing()
    const sheet = () => wrapper.get('dialog')
    press('?', { shiftKey: true })
    await flushPromises()
    expect(sheet().element.open).toBe(true)
    expect(sheet().get('h2').text()).toBe('Keyboard shortcuts')
    expect(sheet().text()).toContain('Move the selected icon 0.1% (with Shift, 1%)')
    const row = (does) =>
      sheet()
        .findAll('tr')
        .find((tr) => tr.text().startsWith(does))
        .text()
    expect(row('Undo · redo')).toBe('Undo · redoCtrl+Z · Ctrl+Shift+Z')
    expect(row('Save the plan')).toBe('Save the planCtrl+S')
    await sheet().get('button[aria-label="Close"]').trigger('click')
    expect(sheet().element.open).toBe(false)
    await wrapper.get('.linkbtn').trigger('click')
    expect(sheet().element.open).toBe(true)
  })
})

describe('EditorView: below 768px, view only', () => {
  // a phone-sized screen: matchMedia answers yes to the phone query
  function onPhone() {
    let changed = null
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query.includes('max-width: 767px'),
      addEventListener: (_, fn) => (changed = fn),
      removeEventListener: () => {},
    }))
    return { rotate: (matches) => changed({ matches }) }
  }
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const press = (key, extra = {}) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }))

  it('says it is view only, offers the pages as buttons, and shows icons small and fixed', async () => {
    onPhone()
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    expect(wrapper.get('.phone-note').text()).toBe(
      'View only on a phone. To edit, open this plan on a tablet or computer. Tap the plan to zoom in.',
    )
    const pages = wrapper.findAll('.phone-pages button')
    expect(pages.map((b) => b.text())).toEqual(['Page 1', 'Page 2'])
    expect(pages[0].attributes('aria-current')).toBe('page')
    await pages[1].trigger('click')
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
    expect(layer(wrapper).props()).toMatchObject({ editable: false, compact: true })
  })

  it('tapping the plan opens it full screen, zoomed in; Close and Esc go back to the whole page', async () => {
    onPhone()
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    const canvas = wrapper.get('main.canvas')
    expect(canvas.classes()).not.toContain('full')
    await wrapper.get('.page').trigger('click')
    await flushPromises()
    expect(canvas.classes()).toContain('full')
    expect(wrapper.get('output').text()).toBe('300%')
    expect(document.documentElement.style.overflow).toBe('hidden') // the screen behind stays put
    expect(wrapper.find('.phone-note').exists()).toBe(false)
    expect(layer(wrapper).props('compact')).toBe(false) // full-size icons, up close

    await wrapper.get('.full-close button').trigger('click')
    await flushPromises()
    expect(canvas.classes()).not.toContain('full')
    expect(wrapper.get('output').text()).toBe('100%')
    expect(document.documentElement.style.overflow).toBe('')

    await wrapper.get('.page').trigger('click')
    await flushPromises()
    press('Escape')
    await flushPromises()
    expect(canvas.classes()).not.toContain('full')
  })

  it('a wider screen has no full-screen view: clicking the plan does nothing to the zoom', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    await wrapper.get('.page').trigger('click')
    await flushPromises()
    expect(wrapper.get('main.canvas').classes()).not.toContain('full')
    expect(wrapper.get('output').text()).toBe('100%')
  })

  it('ignores the editing shortcuts', async () => {
    onPhone()
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    press('1')
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(layer(wrapper).props('armed')).toBeNull()
  })

  it('turning a tablet to a phone width stops placing and lets go of the selection', async () => {
    const screen = onPhone()
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    screen.rotate(false) // wide again: editing
    await flushPromises()
    expect(wrapper.find('.phone-note').exists()).toBe(false)
    press('1')
    layer(wrapper).vm.$emit('select', 'saved-1')
    await flushPromises()
    screen.rotate(true)
    await flushPromises()
    expect(layer(wrapper).props()).toMatchObject({ armed: null, selected: null, editable: false })
  })

  it('edits as usual on a wider screen', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    expect(wrapper.find('.phone-note').exists()).toBe(false)
    expect(layer(wrapper).props('editable')).toBe(true)
  })
})

describe('EditorView: Gate 3 fixes', () => {
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const press = (key, extra = {}) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }))
  const box = { left: 0, top: 0, width: 800, height: 600 }
  async function editing() {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    await flushPromises()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box)
    return wrapper
  }

  it('Enter on an icon type places one at the centre of the view, selected for nudging', async () => {
    const wrapper = await editing()
    await wrapper.get('.item[data-type="parking"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(layer(wrapper).props('icons').at(-1)).toMatchObject({
      icon_type: 'parking',
      position_x: 50,
      position_y: 50,
    })
    expect(wrapper.get('.readout .what').text()).toBe('Parking')
    press('ArrowLeft', { shiftKey: true })
    await flushPromises()
    expect(wrapper.get('.readout .xy').text()).toBe('49.00% across · 50.00% down')
  })

  it('Enter while placing places one, selects it and stops placing', async () => {
    const wrapper = await editing()
    press('5')
    press('Enter')
    await flushPromises()
    expect(layer(wrapper).props('armed')).toBeNull()
    expect(wrapper.get('.readout .what').text()).toBe('TV')
  })

  it('says “a TV”, not “a tv”, while placing', async () => {
    const wrapper = await editing()
    press('5')
    await flushPromises()
    expect(wrapper.get('.placing-hint strong').text()).toBe('TV')
  })

  it('shows the position live in the readout while an icon is dragged', async () => {
    const wrapper = await editing()
    layer(wrapper).vm.$emit('select', 'saved-1')
    layer(wrapper).vm.$emit('point', { x: 12.345, y: 67.8 })
    await flushPromises()
    expect(wrapper.get('.readout .xy').text()).toBe('12.35% across · 67.80% down')
  })

  it('says the changes are unsaved, and warns before the tab closes, until they are undone', async () => {
    const wrapper = await editing()
    const leaving = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(wrapper.find('.status').exists()).toBe(false)
    expect(leaving()).toBe(false)
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 1 })
    await flushPromises()
    expect(wrapper.get('.status').text()).toBe('Unsaved changes')
    expect(leaving()).toBe(true)
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(wrapper.find('.status').exists()).toBe(false)
  })

  it('undo and redo go to the page they change', async () => {
    const wrapper = await editing()
    await wrapper.get('button[aria-label="Next page"]').trigger('click')
    layer(wrapper).vm.$emit('move', 'saved-3', { x: 1, y: 1 }) // the first aid, on page 2
    await wrapper.get('button[aria-label="Previous page"]').trigger('click')
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
  })

  it('a page that can’t be drawn says so, and Try again draws it afresh', async () => {
    drawPage.mockImplementation(() => ({
      promise: Promise.reject(new Error('bad page')),
      cancel: vi.fn(),
    }))
    const wrapper = await editing()
    await new Promise((done) => setTimeout(done, 150)) // the plan draws after the 120ms pause
    await flushPromises()
    const alert = wrapper.get('main.canvas [role="alert"]')
    expect(alert.text()).toContain('This page can’t be shown')
    expect(alert.text()).toContain('it may be damaged')
    drawPage.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }))
    await alert.get('button').trigger('click')
    await new Promise((done) => setTimeout(done, 150))
    await flushPromises()
    expect(wrapper.find('main.canvas [role="alert"]').exists()).toBe(false)
  })

  it('lets go of Space when the window loses focus, so the page doesn’t stay in move mode', async () => {
    const wrapper = await editing()
    const well = wrapper.get('main.canvas')
    await well.trigger('pointerenter')
    press(' ', { code: 'Space' })
    await flushPromises()
    expect(well.classes()).toContain('pan')
    window.dispatchEvent(new Event('blur'))
    await flushPromises()
    expect(well.classes()).not.toContain('pan')
  })
})

describe('EditorView: the viewer (mode view)', () => {
  async function viewer() {
    const fetchMock = answer({ status: 200, body: PLAN })
    const wrapper = mount(EditorView, {
      props: { id: '7', mode: 'view' },
      global: { stubs: { RouterLink: RouterLinkStub, IconLayer: true, AgentPanel: true } },
    })
    await flushPromises()
    return { wrapper, fetchMock }
  }
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })

  it('turns on the template’s view mode, and off again when it closes', async () => {
    const { wrapper } = await viewer()
    expect(document.documentElement.dataset.mode).toBe('view')
    wrapper.unmount()
    expect(document.documentElement.dataset.mode).toBeUndefined()
  })

  it('always shows its side panel, even on a tablet where the editor starts with it closed', async () => {
    // a tablet: not wide enough for the panel beside the plan, not a phone
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const { wrapper } = await viewer()
    expect(wrapper.get('.app').attributes('data-panel')).toBe('open')
    expect(wrapper.find('#p-legend').exists()).toBe(true)
    vi.unstubAllGlobals()
  })

  it('puts Download PDF before Edit plan, so the one primary action is last', async () => {
    const { wrapper } = await viewer()
    const actions = wrapper
      .findAll('.topbtn')
      .map((a) => a.attributes('aria-label') ?? a.text().trim())
    expect(actions).toEqual(['Back to plans', 'Download PDF', 'Edit plan'])
  })

  it('offers Back to plans and Edit plan in the top bar', async () => {
    const { wrapper } = await viewer()
    expect(wrapper.get('#download').attributes('href')).toBe('/api/plans/7/export')
    const links = wrapper.findAllComponents(RouterLinkStub).map((l) => [l.text(), l.props('to')])
    expect(links).toContainEqual(['Back to plans', '/'])
    expect(links).toContainEqual(['Edit plan', { path: '/plans/7/edit', query: {} }])
  })

  it('shows the icons without editing: no selecting, placing or editing hints', async () => {
    const { wrapper } = await viewer()
    expect(layer(wrapper).props()).toMatchObject({ editable: false, compact: false })
    expect(wrapper.get('.readout').text()).toBe('2 icons on this page')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))
    await flushPromises()
    expect(layer(wrapper).props('armed')).toBeNull()
  })

  it('lists the pages above the icon schedule, in the side panel', async () => {
    const { wrapper } = await viewer()
    const side = wrapper.get('#p-legend')
    expect(side.findAll('.page-row')).toHaveLength(2)
    await side.findAll('.page-row')[1].trigger('click')
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
    expect(wrapper.get('.readout').text()).toBe('1 icon on this page')
  })

  it('Edit plan switches to editing without opening the plan again', async () => {
    const { wrapper, fetchMock } = await viewer()
    await wrapper.setProps({ mode: 'edit' })
    expect(document.documentElement.dataset.mode).toBeUndefined()
    expect(layer(wrapper).props('editable')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('EditorView: Download PDF (#24)', () => {
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  // a click on the link: true when the editor lets the browser download it. A listener added
  // after the editor's own one sees what the editor did, then stops jsdom following the link.
  function clickDownload(wrapper) {
    const link = wrapper.get('#download').element
    let allowed
    const look = (event) => {
      allowed = !event.defaultPrevented
      event.preventDefault()
    }
    link.addEventListener('click', look)
    link.dispatchEvent(new MouseEvent('click', { cancelable: true }))
    link.removeEventListener('click', look)
    return allowed
  }
  let clicked
  beforeEach(() => {
    // the editor starts a download by clicking a link of its own; jsdom can't download
    clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {})
  })
  afterEach(() => clicked.mockRestore())

  it('is a download link to the export, in the viewer and in the editor', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const link = wrapper.get('#download')
    expect(link.attributes('href')).toBe('/api/plans/7/export')
    expect(link.attributes('download')).toBeDefined()
    expect(link.attributes('aria-label')).toBe('Download PDF')
    // nothing unsaved: the link downloads as it is, without asking
    expect(clickDownload(wrapper)).toBe(true)
    await flushPromises()
    expect(wrapper.find('dialog[open]').exists()).toBe(false)
  })

  it('with unsaved changes, asks first; “Download the saved plan” downloads without saving', async () => {
    const { wrapper, fetchMock } = await openEditor({ status: 200, body: PLAN })
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    expect(clickDownload(wrapper)).toBe(false) // held back for the question
    await flushPromises()
    const dialog = wrapper.get('dialog[open]')
    expect(dialog.text()).toContain('The PDF has the icons as they were last saved.')
    await dialog
      .findAll('button')
      .find((b) => b.text() === 'Download the saved plan')
      .trigger('click')
    expect(clicked).toHaveBeenCalledTimes(1)
    expect(clicked.mock.contexts[0].getAttribute('href')).toBe('/api/plans/7/export')
    expect(fetchMock).toHaveBeenCalledTimes(1) // no save
  })

  it('“Save and download” saves first, and downloads only when the save worked', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      { status: 500, body: { error: 'The database is down.' } },
      { status: 200, body: { ...PLAN, updated_at: new Date().toISOString() } },
    )
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    const saveAndDownload = async () => {
      clickDownload(wrapper)
      await flushPromises()
      await wrapper.get('dialog[open] .btn-primary').trigger('click')
      await flushPromises()
    }
    await saveAndDownload() // the save fails: nothing downloads
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(clicked).not.toHaveBeenCalled()
    await saveAndDownload() // saved: then it downloads
    expect(fetchMock.mock.calls[2][1].method).toBe('PUT')
    expect(clicked).toHaveBeenCalledTimes(1)
  })
})

describe('EditorView: saving and renaming', () => {
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const saveButton = (wrapper) => wrapper.get('#save')
  const body = (fetchMock, call) => JSON.parse(fetchMock.mock.calls[call][1].body)

  it('Save is off until something changes; the status says “Unsaved changes”', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.find('.status').exists()).toBe(false)
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    expect(saveButton(wrapper).attributes('disabled')).toBeUndefined()
    expect(wrapper.get('.status').text()).toBe('Unsaved changes')
  })

  it('saves the name and every icon in one request, then says when', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      { status: 200, body: { ...PLAN, updated_at: new Date().toISOString() } },
    )
    layer(wrapper).vm.$emit('place', { type: 'tv', x: 10, y: 20 })
    await flushPromises()
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    const [url, options] = fetchMock.mock.calls[1]
    expect([url, options.method]).toEqual(['/api/plans/7', 'PUT'])
    expect(body(fetchMock, 1).name).toBe('Sai Residency')
    expect(body(fetchMock, 1).icons).toHaveLength(4)
    expect(body(fetchMock, 1).icons.at(-1)).toEqual({
      page_number: 1,
      icon_type: 'tv',
      position_x: 10,
      position_y: 20,
    })
    expect(wrapper.get('.status').text()).toMatch(/^Saved at \d\d:\d\d$/)
    expect(wrapper.get('.confirm').text()).toContain('Plan saved · 4 icons on 2 pages')
    // the button keeps its name while saving; the status beside the title says "Saving…"
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined()
  })

  it('Ctrl+S saves too', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      { status: 200, body: PLAN },
    )
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('a failed save keeps the changes, says why, and Try again saves', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      new TypeError('Failed to fetch'),
      { status: 200, body: PLAN },
    )
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('.status').text()).toBe('Not saved')
    const alert = wrapper.get('.confirm-failed')
    expect(alert.text()).toContain(
      'Couldn’t save: the server didn’t answer. Your changes are still here.',
    )
    expect(layer(wrapper).props('icons')[0].position_x).toBe(1)
    await alert.get('button').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(wrapper.get('.status').text()).toMatch(/^Saved at/)
  })

  it('renames in the top bar (click or F2): Enter keeps the name, which is saved with the plan', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      { status: 200, body: PLAN },
    )
    await wrapper.get('button[aria-label="Rename plan: Sai Residency"]').trigger('click')
    await wrapper.get('#rename').setValue('Sai Residency, final')
    await wrapper.get('#rename').trigger('keydown', { key: 'Enter' })
    expect(wrapper.get('h1').text()).toBe('Sai Residency, final')
    expect(wrapper.get('.status').text()).toBe('Unsaved changes')
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    expect(body(fetchMock, 1).name).toBe('Sai Residency, final')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }))
    await flushPromises()
    await wrapper.get('#rename').setValue('   ')
    await wrapper.get('#rename').trigger('keydown', { key: 'Escape' })
    expect(wrapper.get('h1').text()).toBe('Sai Residency, final')
  })
})

describe('EditorView: leaving with unsaved changes', () => {
  async function inApp(...replies) {
    const { createRouter, createMemoryHistory, RouterView } = await import('vue-router')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<p>Plans</p>' } },
        { path: '/plans/:id/edit', component: EditorView, props: true },
      ],
    })
    answer(...replies)
    router.push('/plans/7/edit')
    await router.isReady()
    const wrapper = mount(RouterView, {
      global: { plugins: [router], stubs: { IconLayer: true, AgentPanel: true } },
    })
    await flushPromises()
    return { wrapper, router }
  }
  const dialog = (wrapper) => wrapper.find('dialog[open]')
  const changeSomething = async (wrapper) => {
    wrapper.findComponent({ name: 'IconLayer' }).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
  }

  it('leaves at once when nothing has changed', async () => {
    const { router } = await inApp({ status: 200, body: PLAN })
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('asks first; Stay keeps the plan open', async () => {
    const { wrapper, router } = await inApp({ status: 200, body: PLAN })
    await changeSomething(wrapper)
    await router.push('/')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plans/7/edit')
    expect(dialog(wrapper).text()).toContain('Leave without saving?')
    expect(dialog(wrapper).text()).toContain('You’ve changed “Sai Residency”')
    await dialog(wrapper)
      .findAll('button')
      .find((b) => b.text() === 'Stay')
      .trigger('click')
    expect(dialog(wrapper).exists()).toBe(false)
    expect(router.currentRoute.value.path).toBe('/plans/7/edit')
  })

  it('asks before leaving with the agent’s suggestions still waiting, though nothing else changed', async () => {
    const { wrapper, router } = await inApp({ status: 200, body: PLAN })
    wrapper
      .findComponent({ name: 'AgentPanel' })
      .vm.$emit('suggest', [
        { page_number: 1, icon_type: 'tv', position_x: 40, position_y: 60, room: 'KITCHEN' },
      ])
    await flushPromises()
    await router.push('/')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plans/7/edit')
    const text = dialog(wrapper).text()
    expect(text).toContain(
      '1 suggestion from the agent hasn’t been accepted, and it will be gone too.',
    )
    expect(text).not.toContain('You’ve changed')
    // nothing to save, so only Stay and Leave
    expect(
      dialog(wrapper)
        .findAll('button')
        .map((b) => b.text()),
    ).not.toContain('Save and leave')
  })

  it('Leave without saving goes, and nothing is saved', async () => {
    const { wrapper, router } = await inApp({ status: 200, body: PLAN })
    await changeSomething(wrapper)
    await router.push('/')
    await flushPromises()
    const leave = dialog(wrapper)
      .findAll('button')
      .find((b) => b.text() === 'Leave without saving')
    await leave.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('Save and leave saves first, then goes', async () => {
    const { wrapper, router } = await inApp(
      { status: 200, body: PLAN },
      { status: 200, body: PLAN },
    )
    await changeSomething(wrapper)
    await router.push('/')
    await flushPromises()
    await dialog(wrapper)
      .findAll('button')
      .find((b) => b.text() === 'Save and leave')
      .trigger('click')
    await flushPromises()
    expect(fetch.mock.calls[1][1].method).toBe('PUT')
    expect(router.currentRoute.value.path).toBe('/')
  })
})

describe('EditorView: Gate 4 fixes', () => {
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const leaving = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }

  it('doesn’t ask “Leave site?” for a plan that never opened', async () => {
    await openEditor({ status: 404, body: { error: 'There’s no plan 7.' } })
    expect(leaving()).toBe(false)
  })

  it('counts the pages that have icons in “Plan saved”', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN }, { status: 200, body: PLAN })
    wrapper.findComponent({ name: 'EditorCanvas' }).vm.$emit('remove', 'saved-3') // page 2's only icon
    await flushPromises()
    await wrapper.get('#save').trigger('click')
    await flushPromises()
    expect(wrapper.get('.confirm').text()).toContain('2 icons on 1 page')
  })

  it('Ctrl+S while renaming keeps the new name, then saves it', async () => {
    const { wrapper, fetchMock } = await openEditor(
      { status: 200, body: PLAN },
      { status: 200, body: PLAN },
    )
    await wrapper.get('button[aria-label="Rename plan: Sai Residency"]').trigger('click')
    const field = wrapper.get('#rename')
    await field.setValue('Typed, not yet kept')
    // (the wrapper isn't in the document, so the key goes to the window, as it would bubble)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
    await flushPromises()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).name).toBe('Typed, not yet kept')
  })

  it('the save-failed note can be hidden; “Not saved” stays beside the title', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN }, new TypeError('offline'))
    layer(wrapper).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    await wrapper.get('#save').trigger('click')
    await flushPromises()
    await wrapper.get('.confirm-failed button[aria-label^="Hide"]').trigger('click')
    expect(wrapper.find('.confirm-failed').exists()).toBe(false)
    expect(wrapper.get('.status').text()).toBe('Unsaved changes')
  })
})

describe('EditorView: leaving, through the router', () => {
  async function inApp(path, ...replies) {
    const { createRouter, createMemoryHistory, RouterView } = await import('vue-router')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<p>Plans</p>' } },
        {
          path: '/plans/:id',
          component: EditorView,
          props: (route) => ({ id: route.params.id, mode: 'view' }),
        },
        { path: '/plans/:id/edit', component: EditorView, props: true },
      ],
    })
    answer(...replies)
    router.push(path)
    await router.isReady()
    const wrapper = mount(RouterView, {
      global: { plugins: [router], stubs: { IconLayer: true, AgentPanel: true } },
    })
    await flushPromises()
    return { wrapper, router }
  }
  const press = (wrapper, text) =>
    wrapper
      .find('dialog[open]')
      .findAll('button')
      .find((b) => b.text() === text)
      .trigger('click')

  it('viewer → Edit plan → change → Back: the viewer shows the plan as saved, and the next leave asks again', async () => {
    const { wrapper, router } = await inApp(
      '/plans/7',
      { status: 200, body: PLAN }, // the viewer opens
      { status: 200, body: PLAN }, // back in the viewer: the plan again, as saved
    )
    await router.push('/plans/7/edit')
    await flushPromises()
    wrapper.findComponent({ name: 'IconLayer' }).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    await router.push('/plans/7')
    await flushPromises()
    await press(wrapper, 'Leave without saving')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plans/7')
    expect(wrapper.findComponent({ name: 'IconLayer' }).props('icons')[0].position_x).toBe(35)

    await router.push('/plans/7/edit')
    await flushPromises()
    wrapper.findComponent({ name: 'IconLayer' }).vm.$emit('move', 'saved-1', { x: 3, y: 4 })
    await flushPromises()
    await router.push('/')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plans/7/edit')
    expect(wrapper.find('dialog[open]').text()).toContain('Leave without saving?')
  })

  it('Save and leave: a second click while saving does nothing; a failed save stays', async () => {
    let fail
    const { wrapper, router } = await inApp('/plans/7/edit', { status: 200, body: PLAN })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((_, reject) => (fail = reject))),
    )
    wrapper.findComponent({ name: 'IconLayer' }).vm.$emit('move', 'saved-1', { x: 1, y: 2 })
    await flushPromises()
    await router.push('/')
    await flushPromises()
    await press(wrapper, 'Save and leave')
    await flushPromises()
    const buttons = wrapper.find('dialog[open]').findAll('.dialog-foot button')
    expect(buttons.filter((b) => b.attributes('disabled') !== undefined)).toHaveLength(2)
    fail(new TypeError('offline'))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plans/7/edit')
    expect(wrapper.get('.confirm-failed').text()).toContain('Couldn’t save')
  })
})

describe('EditorView: the agent’s suggestions', () => {
  const agent = (wrapper) => wrapper.findComponent({ name: 'AgentPanel' })
  const layer = (wrapper) => wrapper.findComponent({ name: 'IconLayer' })
  const FROM_AGENT = [
    {
      page_number: 1,
      icon_type: 'fire_extinguisher',
      position_x: 65,
      position_y: 60,
      room: 'KITCHEN',
      location: 'at the entrance',
    },
    { page_number: 1, icon_type: 'tv', position_x: 40, position_y: 60, room: 'LIVING / DINING' },
  ]
  async function withSuggestions(...replies) {
    const opened = await openEditor({ status: 200, body: PLAN }, ...replies)
    agent(opened.wrapper).vm.$emit('suggest', FROM_AGENT)
    await flushPromises()
    return opened
  }

  it('goes to the page of the agent’s icons when none landed on the page on screen', async () => {
    const { wrapper } = await openEditor({ status: 200, body: PLAN })
    const upstairs = { ...FROM_AGENT[1], page_number: 2, room: 'BEDROOM 2' }
    agent(wrapper).vm.$emit('suggest', [upstairs])
    await flushPromises()
    expect(wrapper.get('.navzoom .pg').text()).toBe('Page 2 of 2')
    // one on the page on screen too: it stays where it is
    agent(wrapper).vm.$emit('suggest', [{ ...upstairs, page_number: 1 }, upstairs])
    await flushPromises()
    expect(wrapper.get('.navzoom .pg').text()).toBe('Page 2 of 2')
    expect(agent(wrapper).props('suggestions')).toHaveLength(3) // every page's, for the Agent tab
  })

  it('draws suggestions on the plan and counts them on the Agent tab, not in the plan', async () => {
    const { wrapper } = await withSuggestions()
    const icons = layer(wrapper).props('icons')
    expect(icons.filter((icon) => icon.suggested)).toHaveLength(2)
    expect(agent(wrapper).props('suggestions')).toHaveLength(2)
    expect(wrapper.get('#tab-agent .badge').text()).toBe('2')
    expect(wrapper.find('.status').exists()).toBe(false) // suggestions aren't unsaved changes
  })

  it('A accepts the selected suggestion and R rejects one; undo takes each back', async () => {
    const { wrapper } = await withSuggestions()
    const [first, second] = agent(wrapper)
      .props('suggestions')
      .map((icon) => icon.key)
    layer(wrapper).vm.$emit('select', first)
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await flushPromises()
    expect(
      agent(wrapper)
        .props('suggestions')
        .map((icon) => icon.key),
    ).toEqual([second])
    expect(wrapper.get('.status').text()).toBe('Unsaved changes')

    layer(wrapper).vm.$emit('select', second)
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }))
    await flushPromises()
    expect(layer(wrapper).props('icons')).toHaveLength(3) // two saved, one accepted
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
    await flushPromises()
    expect(agent(wrapper).props('suggestions')).toHaveLength(1)
  })

  it('Save with suggestions waiting asks first; Accept all and save saves them', async () => {
    const { wrapper, fetchMock } = await withSuggestions({
      status: 200,
      body: { ...PLAN, updated_at: new Date().toISOString() },
    })
    await wrapper.get('#save').trigger('click')
    const dialog = wrapper.get('dialog[open]')
    expect(dialog.text()).toContain('2 suggestions haven’t been accepted.')
    expect(dialog.findAll('.waiting-list li').map((li) => li.text())).toEqual([
      'Fire extinguisher · KITCHEN · at the entrance · page 1',
      'TV · LIVING / DINING · page 1',
    ])
    expect(dialog.get('.btn-secondary').attributes('disabled')).toBeDefined() // nothing else to save
    await dialog.get('.btn-primary').trigger('click')
    await flushPromises()
    const sent = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(sent.icons).toHaveLength(5)
    expect(agent(wrapper).props('suggestions')).toEqual([])
  })

  it('the readout’s Accept and Reject act on the selected suggestion', async () => {
    const { wrapper } = await withSuggestions()
    const [first] = agent(wrapper)
      .props('suggestions')
      .map((icon) => icon.key)
    wrapper.findComponent({ name: 'EditorCanvas' }).vm.$emit('reject', first)
    await flushPromises()
    expect(agent(wrapper).props('suggestions')).toHaveLength(1)
  })
})

describe('EditorView: the page in the address', () => {
  async function at(address, ...replies) {
    const { createRouter, createMemoryHistory, RouterView } = await import('vue-router')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<p>Plans</p>' } },
        {
          path: '/plans/:id/edit',
          component: EditorView,
          props: (route) => ({ id: route.params.id, pageInUrl: route.query.page }),
        },
        {
          path: '/plans/:id',
          component: EditorView,
          props: (route) => ({ id: route.params.id, mode: 'view', pageInUrl: route.query.page }),
        },
      ],
    })
    answer(...replies)
    router.push(address)
    await router.isReady()
    const wrapper = mount(RouterView, {
      global: { plugins: [router], stubs: { IconLayer: true, AgentPanel: true } },
    })
    await flushPromises()
    return { wrapper, router }
  }
  const url = (router) => router.currentRoute.value.fullPath

  it('opens the page the address names, so a refresh shows the same page', async () => {
    const { wrapper } = await at('/plans/7/edit?page=2', { status: 200, body: PLAN })
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
  })

  it('turning the page updates the address, without adding a Back step; page 1 needs no ?page', async () => {
    const { wrapper, router } = await at('/plans/7/edit', { status: 200, body: PLAN })
    const push = vi.spyOn(router, 'push')
    const replace = vi.spyOn(router, 'replace')
    await wrapper.get('[aria-label="Next page"]').trigger('click')
    await flushPromises()
    expect(url(router)).toBe('/plans/7/edit?page=2')
    await wrapper.get('[aria-label="Previous page"]').trigger('click')
    await flushPromises()
    expect(url(router)).toBe('/plans/7/edit')
    expect(replace).toHaveBeenCalledTimes(2) // replaced, never pushed: Back leaves the plan
    expect(push).not.toHaveBeenCalled()
  })

  it('a page the plan doesn’t have opens the nearest real one, and the address is tidied', async () => {
    const { wrapper, router } = await at('/plans/7/edit?page=99', { status: 200, body: PLAN })
    expect(wrapper.get('.pg').text()).toContain('2 of 2')
    expect(url(router)).toBe('/plans/7/edit?page=2')

    const other = await at('/plans/7/edit?page=abc', { status: 200, body: PLAN })
    expect(other.wrapper.get('.pg').text()).toContain('1 of 2')
    expect(url(other.router)).toBe('/plans/7/edit')
  })

  it('the viewer’s Edit plan keeps the page you were looking at', async () => {
    const { wrapper } = await at('/plans/7?page=2', { status: 200, body: PLAN })
    const edit = wrapper.findAll('a').find((a) => a.text() === 'Edit plan')
    expect(edit.attributes('href')).toBe('/plans/7/edit?page=2')
  })
})

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises, RouterLinkStub, enableAutoUnmount } from '@vue/test-utils'

// Thumbnails need PDF.js and a canvas; a stand-in shows which PDF each would draw.
vi.mock('@/components/PlanThumb.vue', () => ({
  __esModule: true,
  default: defineComponent({
    props: { url: String },
    setup: (props) => () => h('i', { 'data-thumb': props.url }),
  }),
}))
const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('vue-router', async (original) => ({ ...(await original()), useRouter: () => router }))

import PlansView from '../PlansView.vue'
import { MAX_UPLOAD_MB } from '@/create/pdf-file'

enableAutoUnmount(afterEach)
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const today = new Date()
const PLANS = [
  {
    id: 7,
    name: '2BHK Ground Floor',
    page_count: 2,
    pdf_url: '/api/plans/7/pdf',
    created_at: '2026-11-21T09:00:00',
    updated_at: today.toISOString(),
    icon_count: 9,
    icon_counts: { fire_extinguisher: 0, first_aid: 2, sofa: 7 },
  },
  {
    id: 4,
    name: 'Flat 304',
    page_count: 1,
    pdf_url: '/api/plans/4/pdf',
    created_at: '2026-11-09T09:00:00',
    updated_at: '2026-11-09T10:00:00',
    icon_count: 0,
    icon_counts: {},
  },
]

// Each call to fetch answers with the next reply: { status, body } or an Error to throw.
function answer(...replies) {
  const fetchMock = vi.fn(() => {
    const reply = replies.shift()
    if (reply instanceof Error) return Promise.reject(reply)
    return Promise.resolve({
      ok: reply.status < 400,
      status: reply.status,
      json: () => Promise.resolve(structuredClone(reply.body)), // a fresh copy, as from a server
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
async function dashboard(...replies) {
  const fetchMock = answer(...replies)
  const wrapper = mount(PlansView, {
    global: { stubs: { RouterLink: RouterLinkStub } },
    attachTo: document.body,
  })
  await flushPromises()
  await flushPromises() // the lazily loaded thumbnails
  return { wrapper, fetchMock }
}
const rows = (wrapper) => wrapper.findAll('.register tbody tr')

describe('PlansView: the register', () => {
  it('shows the register in grey while the plans load', () => {
    answer({ status: 200, body: PLANS })
    const wrapper = mount(PlansView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(wrapper.get('main').attributes('aria-busy')).toBe('true')
    expect(wrapper.get('.meta').text()).toBe('Loading…')
    expect(wrapper.findAll('.skeleton.thumb')).toHaveLength(3)
  })

  it('lists each plan: thumbnail, name, pages, safety tally, dates and actions', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    expect(wrapper.get('h1').text()).toBe('Plans')
    expect(wrapper.get('.meta').text()).toBe('2 plans')
    const [first, second] = rows(wrapper)
    expect(first.get('[data-thumb]').attributes('data-thumb')).toBe('/api/plans/7/pdf')
    expect(first.get('.name').text()).toContain('2BHK Ground Floor')
    expect(first.get('.name').text()).toContain('2 pages')
    expect(first.get('.tally').attributes('aria-label')).toBe(
      '9 icons: no fire extinguishers, 2 first aid',
    )
    expect(first.get('.tally .total').text()).toBe('9 in all')
    // what the two tiles count, on hover too, not only for screen readers
    expect(first.get('.tally').attributes('title')).toBe(
      first.get('.tally').attributes('aria-label'),
    )
    // the phone line, mid-sentence: "saved today", not "saved Today"
    expect(first.get('.name .phone').text()).toMatch(/^9 icons · saved today, \d\d:\d\d$/)
    expect(first.get('.col-created').text()).toBe('21 Nov 2026')
    expect(first.get('.col-saved strong').text()).toMatch(/^Today, \d\d:\d\d$/)
    expect(second.get('.col-icons').text()).toBe('No icons yet')
    expect(second.get('.col-saved').text()).toBe('9 Nov 2026')
    const links = first.findAllComponents(RouterLinkStub).map((l) => [l.text(), l.props('to')])
    expect(links).toContainEqual(['View', '/plans/7'])
    expect(links).toContainEqual(['Edit', '/plans/7/edit'])
  })

  it('says why the plans didn’t load, inside the panel, and Try again loads them', async () => {
    const { wrapper, fetchMock } = await dashboard(new TypeError('Failed to fetch'), {
      status: 200,
      body: PLANS,
    })
    expect(wrapper.get('[role="alert"]').text()).toContain(
      'Couldn’t load your plans: the server didn’t answer. They’re stored on the server, so nothing has been lost.',
    )
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(rows(wrapper)).toHaveLength(2)
  })
})

describe('PlansView: first run', () => {
  it('offers the sample plan, which opens in the editor', async () => {
    const { wrapper, fetchMock } = await dashboard(
      { status: 200, body: [] },
      { status: 201, body: { id: 12 } },
    )
    expect(wrapper.get('.meta').text()).toBe('None yet')
    // a plan from online, credited as its licence asks (CC BY-SA 4.0)
    expect(wrapper.get('.sample').text()).toContain('a real plan from Wikimedia Commons')
    const credit = wrapper.get('.sample a')
    expect(credit.text()).toBe('CC BY-SA 4.0')
    expect(credit.attributes('href')).toBe(
      'https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg',
    )
    expect(wrapper.get('.sample').text()).toContain('By Jithurad4539')
    await wrapper.get('.sample button').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/plans/sample', { method: 'POST' })
    expect(router.push).toHaveBeenCalledWith({ name: 'editor', params: { id: 12 } })
  })

  it('says so if the sample can’t be made, and lets you try again', async () => {
    const { wrapper } = await dashboard(
      { status: 200, body: [] },
      { status: 500, body: { error: 'Something went wrong on the server. Try again.' } },
    )
    await wrapper.get('.sample button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.first [role="alert"]').text()).toBe(
      'Something went wrong on the server. Try again.',
    )
    expect(wrapper.get('.sample button').attributes('disabled')).toBeUndefined()
  })
})

describe('PlansView: the ⋯ menu and rename', () => {
  const more = (wrapper, i = 0) => rows(wrapper)[i].get('[aria-haspopup="menu"]')

  it('opens one menu at a time; Esc or a click elsewhere closes it', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    await more(wrapper).trigger('click')
    expect(more(wrapper).attributes('aria-expanded')).toBe('true')
    await more(wrapper, 1).trigger('click')
    expect(wrapper.findAll('[role="menu"]')).toHaveLength(1)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    await more(wrapper).trigger('click')
    document.body.click()
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('renames in place: Enter saves just the name', async () => {
    const icons = [{ id: 1, page_number: 1, icon_type: 'sofa', position_x: 1, position_y: 2 }]
    const { wrapper, fetchMock } = await dashboard(
      { status: 200, body: PLANS },
      { status: 200, body: { ...PLANS[0], name: 'Ground floor, final', icons } },
    )
    await more(wrapper).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    const field = wrapper.get('#rn')
    expect(field.element.value).toBe('2BHK Ground Floor')
    expect(wrapper.get('#rn-help').text()).toBe('Enter to save · Esc to cancel')
    await field.setValue('Ground floor, final')
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: 'Ground floor, final' })
    expect(rows(wrapper)[0].get('.name').text()).toContain('Ground floor, final')
    expect(wrapper.find('#rn').exists()).toBe(false)
  })

  it('Esc cancels a rename; an unchanged name saves nothing', async () => {
    const { wrapper, fetchMock } = await dashboard({ status: 200, body: PLANS })
    await more(wrapper).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    await wrapper.get('#rn').setValue('Something else')
    await wrapper.get('#rn').trigger('keydown', { key: 'Escape' })
    expect(rows(wrapper)[0].get('.name').text()).toContain('2BHK Ground Floor')
    await more(wrapper).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    await wrapper.get('#rn').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the API’s sentence when a rename is refused, and keeps the field', async () => {
    const { wrapper } = await dashboard(
      { status: 200, body: PLANS },
      { status: 400, body: { error: 'Give the plan a name.' } },
    )
    await more(wrapper).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    await wrapper.get('#rn').setValue('   ')
    await wrapper.get('#rn').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(wrapper.get('#rn-help').text()).toBe('Give the plan a name.')
    expect(wrapper.get('#rn').attributes('aria-invalid')).toBe('true')
  })
})

describe('PlansView: starting a new plan', () => {
  it('Create new plan, Choose a PDF and the drop line all open the file picker', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    const picker = wrapper.get('input[type="file"]')
    const click = vi.spyOn(picker.element, 'click').mockImplementation(() => {})
    expect(picker.attributes('accept')).toBe('application/pdf,.pdf')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Create new plan')
      .trigger('click')
    await wrapper.get('.foot-slot button').trigger('click')
    expect(click).toHaveBeenCalledTimes(2)
    expect(wrapper.get('.foot-slot').text()).toContain(`PDF only, up to ${MAX_UPLOAD_MB}MB.`)
  })

  it('a picked PDF opens the New plan dialog with it', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    const file = new File(['%PDF-1.7'], 'ground-floor-2bhk.pdf')
    const picker = wrapper.get('input[type="file"]')
    Object.defineProperty(picker.element, 'files', { value: [file] })
    await picker.trigger('change')
    const dialog = wrapper.findComponent({ name: 'CreatePlanDialog' })
    expect(dialog.props()).toMatchObject({ open: true, file })
  })

  it('a PDF dragged over the page turns the panel into the drop target; dropping it starts a plan', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    const file = new File(['%PDF-1.7'], 'plan.pdf')
    const drag = (type) => {
      const event = new Event(type, { cancelable: true })
      event.dataTransfer = { types: ['Files'], files: [file] }
      window.dispatchEvent(event)
      return event
    }
    expect(drag('dragover').defaultPrevented).toBe(true)
    await flushPromises()
    expect(wrapper.get('.drop-over').text()).toContain('Drop to start a new plan')
    drag('drop')
    await flushPromises()
    expect(wrapper.find('.drop-over').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'CreatePlanDialog' }).props('file')).toBe(file)
  })

  it('ignores things dragged over the page that aren’t files', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    const event = new Event('dragover', { cancelable: true })
    event.dataTransfer = { types: ['text/plain'] }
    window.dispatchEvent(event)
    await flushPromises()
    expect(wrapper.find('.drop-over').exists()).toBe(false)
  })

  it('first run: the drop slot sits where the rows will be', async () => {
    const { wrapper } = await dashboard({ status: 200, body: [] })
    expect(wrapper.get('.first .slot').text()).toContain(
      'Drop a floor plan PDF on this page to start your first plan',
    )
    expect(wrapper.get('.sample strong .only-wide').text()).toBe('Or try it on a sample plan first')
    // on a phone there's no drop slot before it, so no "Or"
    expect(wrapper.get('.sample strong .only-narrow-phone').text()).toBe('Try it on a sample plan')
  })
})

describe('PlansView: delete', () => {
  const more = (wrapper, i = 0) => rows(wrapper)[i].get('[aria-haspopup="menu"]')
  async function askToDelete(...afterList) {
    const { wrapper, fetchMock } = await dashboard({ status: 200, body: PLANS }, ...afterList)
    await more(wrapper).trigger('click')
    await wrapper
      .findAll('[role="menuitem"]')
      .find((b) => b.text() === 'Delete plan…')
      .trigger('click')
    return { wrapper, fetchMock, dialog: () => wrapper.find('dialog[open]') }
  }
  const press = (dialog, text) =>
    dialog
      .findAll('button')
      .find((b) => b.text() === text)
      .trigger('click')

  it('asks first, naming the plan and what goes with it', async () => {
    const { dialog } = await askToDelete()
    expect(dialog().attributes('role')).toBe('alertdialog')
    expect(dialog().get('h2').text()).toBe('Delete “2BHK Ground Floor”?')
    expect(dialog().text()).toContain(
      'This deletes the plan, its PDF and its 9 icons. It can’t be undone.',
    )
  })

  it('Keep plan keeps it', async () => {
    const { wrapper, fetchMock, dialog } = await askToDelete()
    await press(dialog(), 'Keep plan')
    expect(dialog().exists()).toBe(false)
    expect(rows(wrapper)).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('Delete plan deletes it and takes its row away', async () => {
    const { wrapper, fetchMock, dialog } = await askToDelete({ status: 204 })
    await press(dialog(), 'Delete plan')
    await flushPromises()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/plans/7', { method: 'DELETE' })
    expect(rows(wrapper).map((r) => r.get('.name a').text())).toEqual(['Flat 304'])
    expect(wrapper.get('.meta').text()).toBe('1 plan')
    expect(dialog().exists()).toBe(false)
  })

  it('says why if the delete fails, and keeps the plan', async () => {
    const { wrapper, dialog } = await askToDelete(new TypeError('Failed to fetch'))
    await press(dialog(), 'Delete plan')
    await flushPromises()
    expect(dialog().get('[role="alert"]').text()).toContain('The server isn’t answering.')
    expect(rows(wrapper)).toHaveLength(2)
  })

  it('a plan already deleted elsewhere just leaves the list', async () => {
    const { wrapper, dialog } = await askToDelete({
      status: 404,
      body: { error: 'There’s no plan 7. It may have been deleted.' },
    })
    await press(dialog(), 'Delete plan')
    await flushPromises()
    expect(rows(wrapper)).toHaveLength(1)
    expect(dialog().exists()).toBe(false)
  })

  it('a plan with no icons: “the plan and its PDF”', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    await more(wrapper, 1).trigger('click')
    await wrapper
      .findAll('[role="menuitem"]')
      .find((b) => b.text() === 'Delete plan…')
      .trigger('click')
    expect(wrapper.get('dialog[open]').text()).toContain(
      'This deletes the plan and its PDF. It can’t be undone.',
    )
  })
})

describe('PlansView: Gate 4 fixes', () => {
  const more = (wrapper, i = 0) => rows(wrapper)[i].get('[aria-haspopup="menu"]')

  it('a renamed plan moves to the top: it’s now the most recently saved', async () => {
    const { wrapper } = await dashboard(
      { status: 200, body: PLANS },
      {
        status: 200,
        body: { ...PLANS[1], name: 'Flat 304, final', updated_at: '2099-01-01T00:00:00Z' },
      },
    )
    await more(wrapper, 1).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    await wrapper.get('#rn').setValue('Flat 304, final')
    await wrapper.get('#rn').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(rows(wrapper)[0].get('.name a').text()).toBe('Flat 304, final')
  })

  it('a blank name is refused before sending, and the field stays focused', async () => {
    const { wrapper, fetchMock } = await dashboard({ status: 200, body: PLANS })
    await more(wrapper).trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    await wrapper.get('#rn').setValue('  ')
    await wrapper.get('#rn').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(wrapper.get('#rn-help').text()).toBe('Give the plan a name.')
    expect(document.activeElement.id).toBe('rn')
  })

  it('the menu takes ↑ ↓ and closes when focus leaves it', async () => {
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    await more(wrapper).trigger('click')
    const menu = wrapper.get('[role="menu"]')
    const [renameItem, deleteItem] = menu.findAll('[role="menuitem"]')
    renameItem.element.focus()
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(deleteItem.element)
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(renameItem.element)
    await menu.trigger('focusout', { relatedTarget: document.body })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('after a delete, focus goes to the register’s heading; Esc can’t close it mid-delete', async () => {
    let finish
    const { wrapper } = await dashboard({ status: 200, body: PLANS })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((resolve) => (finish = resolve))),
    )
    await more(wrapper).trigger('click')
    await wrapper
      .findAll('[role="menuitem"]')
      .find((b) => b.text() === 'Delete plan…')
      .trigger('click')
    const dialog = wrapper.get('dialog[open]')
    await dialog
      .findAll('button')
      .find((b) => b.text() === 'Delete plan')
      .trigger('click')
    const esc = new Event('cancel', { cancelable: true })
    dialog.element.dispatchEvent(esc)
    expect(esc.defaultPrevented).toBe(true)
    finish({ ok: true, status: 204 })
    await flushPromises()
    expect(document.activeElement.id).toBe('lib-title')
  })
})

import { describe, it, expect, vi, afterEach } from 'vitest'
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

enableAutoUnmount(afterEach)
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
      'Couldn’t load your plans: The server isn’t answering.',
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

  it('renames in place: Enter saves the name with the plan’s icons unchanged', async () => {
    const icons = [{ id: 1, page_number: 1, icon_type: 'sofa', position_x: 1, position_y: 2 }]
    const { wrapper, fetchMock } = await dashboard(
      { status: 200, body: PLANS },
      { status: 200, body: { ...PLANS[0], icons } },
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
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      name: 'Ground floor, final',
      icons: [{ page_number: 1, icon_type: 'sofa', position_x: 1, position_y: 2 }],
    })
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
      { status: 200, body: { ...PLANS[0], icons: [] } },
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

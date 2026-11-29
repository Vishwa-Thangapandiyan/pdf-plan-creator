import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import PlansView from '../PlansView.vue'

afterEach(() => vi.unstubAllGlobals())

describe('PlansView', () => {
  it('shows the Plans title and the server status once it answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ json: () => Promise.resolve({ status: 'ok', database: 'connected' }) }),
      ),
    )
    const wrapper = mount(PlansView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(wrapper.get('h1').text()).toBe('Plans')
    await flushPromises()
    expect(wrapper.get('[data-testid="health"]').text()).toBe('Server running · database connected')
  })

  it('offers Try again when the database is unreachable, and checks again', async () => {
    const replies = [
      { status: 'degraded', database: 'unreachable' },
      { status: 'ok', database: 'connected' },
    ]
    const fetchMock = vi.fn(() => Promise.resolve({ json: () => Promise.resolve(replies.shift()) }))
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(PlansView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-testid="health"]').text()).toBe('Server running · database connected')
    expect(wrapper.find('button').exists()).toBe(false)
  })
})

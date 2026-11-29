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
})

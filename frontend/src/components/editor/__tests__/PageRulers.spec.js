import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PageRulers from '../PageRulers.vue'

describe('PageRulers', () => {
  it('measures the page 0–100 across and down, numbered at 0, 50 and 100', () => {
    const wrapper = mount(PageRulers)
    const across = wrapper.get('.ruler-x')
    expect(across.findAll('i')).toHaveLength(21)
    expect(across.findAll('b').map((b) => b.text())).toEqual(['0', '50', '100'])
    expect(
      wrapper
        .get('.ruler-y')
        .findAll('b')
        .map((b) => b.attributes('style')),
    ).toEqual(['top: 0%;', 'top: 50%;', 'top: 100%;'])
  })

  it('marks the selected icon on both rulers', () => {
    const wrapper = mount(PageRulers, { props: { mark: { x: 35.5, y: 72 } } })
    expect(wrapper.get('.ruler-x .at').attributes('style')).toBe('left: 35.5%;')
    expect(wrapper.get('.ruler-y .at').attributes('style')).toBe('top: 72%;')
  })

  it('slides each ruler by its pin to stay in view, on a pale band only while slid', () => {
    const wrapper = mount(PageRulers, { props: { pin: { down: 120, across: 0 } } })
    const across = wrapper.get('.ruler-x')
    expect(across.attributes('style')).toBe('transform: translateY(120px);')
    expect(across.classes()).toContain('pinned')
    const down = wrapper.get('.ruler-y')
    expect(down.attributes('style')).toBeUndefined()
    expect(down.classes()).not.toContain('pinned')
  })

  it('marks nothing when no icon is selected, and is hidden from screen readers', () => {
    const wrapper = mount(PageRulers)
    expect(wrapper.find('.at').exists()).toBe(false)
    expect(wrapper.findAll('.ruler').every((r) => r.attributes('aria-hidden') === 'true')).toBe(
      true,
    )
  })
})

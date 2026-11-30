import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AppIcon from '../AppIcon.vue'

describe('AppIcon', () => {
  it('draws the named symbol from the shared sprite, hidden from screen readers', () => {
    const wrapper = mount(AppIcon, { props: { name: 'undo' } })
    expect(wrapper.get('use').attributes('href')).toBe('/icons.svg#i-undo')
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.attributes('width')).toBe('18')
  })

  it('takes a size and follows a changed name', async () => {
    const wrapper = mount(AppIcon, { props: { name: 'plus', size: 16 } })
    expect(wrapper.attributes('height')).toBe('16')
    await wrapper.setProps({ name: 'minus' })
    expect(wrapper.get('use').attributes('href')).toBe('/icons.svg#i-minus')
  })
})

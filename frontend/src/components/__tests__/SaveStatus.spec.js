import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SaveStatus from '../SaveStatus.vue'

describe('SaveStatus', () => {
  it.each([
    ['unsaved', 'Unsaved changes'],
    ['saving', 'Saving…'],
    ['failed', 'Not saved'],
  ])('says "%s" in words', (state, words) => {
    const wrapper = mount(SaveStatus, { props: { state } })
    expect(wrapper.text()).toBe(words)
    expect(wrapper.classes()).toContain(`status-${state}`)
    expect(wrapper.attributes('role')).toBe('status')
  })

  it('shows the time of the last save, with a tick', () => {
    const savedAt = new Date(2026, 10, 30, 14, 32)
    const wrapper = mount(SaveStatus, { props: { state: 'saved', savedAt } })
    expect(wrapper.text()).toBe('Saved at 14:32')
    expect(wrapper.get('use').attributes('href')).toContain('#i-check')
  })

  it('says just "Saved" when the time is unknown', () => {
    expect(mount(SaveStatus, { props: { state: 'saved' } }).text()).toBe('Saved')
  })
})

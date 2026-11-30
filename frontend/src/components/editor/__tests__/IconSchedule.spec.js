import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import IconSchedule from '../IconSchedule.vue'

const icon = (page_number, icon_type) => ({
  key: `${page_number}-${icon_type}-${Math.random()}`,
  page_number,
  icon_type,
})
const ICONS = [icon(1, 'sofa'), icon(1, 'sofa'), icon(1, 'kitchen_stove'), icon(2, 'first_aid')]
const schedule = (props = {}) =>
  mount(IconSchedule, { props: { icons: ICONS, pageCount: 2, page: 1, ...props } })
const row = (wrapper, label) =>
  wrapper
    .findAll('tbody tr')
    .find((tr) => tr.findAll('td')[1].text() === label)
    .findAll('td')
    .slice(2)
    .map((td) => td.text())

describe('IconSchedule', () => {
  it('counts each icon type per page and in total, all six types listed', () => {
    const wrapper = schedule()
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Icon',
      'Icon type',
      'Pg 1',
      'Pg 2',
      'Total',
    ])
    expect(wrapper.findAll('tbody tr')).toHaveLength(6)
    expect(row(wrapper, 'Sofa')).toEqual(['2', '0', '2'])
    expect(row(wrapper, 'First aid')).toEqual(['0', '1', '1'])
    expect(wrapper.findAll('tfoot td').map((td) => td.text())).toEqual([
      '',
      'All icons',
      '3',
      '1',
      '4',
    ])
  })

  it('shows the page on screen in blue', () => {
    const wrapper = schedule({ page: 2 })
    expect(wrapper.get('th.cur').text()).toBe('Pg 2')
    expect(wrapper.findAll('tfoot td.cur').map((td) => td.text())).toEqual(['1'])
  })

  it('shows just the page on screen when the plan has more than 3 pages', () => {
    const wrapper = schedule({ pageCount: 5, page: 4 })
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Icon',
      'Icon type',
      'Pg 4',
      'Total',
    ])
  })

  it('notes a page with a kitchen stove but no fire extinguisher; hidden until the counts change', async () => {
    const wrapper = schedule()
    expect(wrapper.get('.note').text()).toBe('Page 1 has a kitchen stove but no fire extinguisher.')
    await wrapper.get('.note button').trigger('click')
    expect(wrapper.find('.note').exists()).toBe(false)
    await wrapper.setProps({ icons: [...ICONS, icon(2, 'kitchen_stove')] })
    expect(wrapper.get('.note').text()).toBe(
      'Pages 1 and 2 have a kitchen stove but no fire extinguisher.',
    )
  })

  it('has no note when each stove has an extinguisher on its page', () => {
    const wrapper = schedule({ icons: [...ICONS, icon(1, 'fire_extinguisher')] })
    expect(wrapper.find('.note').exists()).toBe(false)
  })

  it('counts nothing on an empty plan', () => {
    const wrapper = schedule({ icons: [] })
    expect(wrapper.findAll('tfoot td').at(-1).text()).toBe('0')
    expect(wrapper.find('.note').exists()).toBe(false)
  })
})

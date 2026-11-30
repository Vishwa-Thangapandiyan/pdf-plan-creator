import { describe, it, expect } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import AppShell from '../AppShell.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('AppShell', () => {
  it('has one h1 with the title, and the mark links to Plans', () => {
    const wrapper = mount(AppShell, { props: { title: 'Plans' }, ...stubs })
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.get('h1').text()).toBe('Plans')
    const mark = wrapper.findAllComponents(RouterLinkStub)[0]
    expect(mark.props('to')).toBe('/')
    expect(mark.attributes('aria-label')).toBe('Plan Creator, all plans')
  })

  it('puts the breadcrumb links before the h1', () => {
    const wrapper = mount(AppShell, {
      props: { title: 'Sai Residency', crumbs: [{ label: 'Plans', to: '/' }] },
      ...stubs,
    })
    const links = wrapper.get('nav').findAllComponents(RouterLinkStub)
    expect(links.map((link) => [link.text(), link.props('to')])).toEqual([['Plans', '/']])
    expect(wrapper.get('nav').text()).toBe('/Plans/Sai Residency')
  })

  it('fills the status, actions and body from slots, in the chosen layout', () => {
    const wrapper = mount(AppShell, {
      props: { title: 'Plan', layout: 'three' },
      slots: {
        status: '<span class="status">Unsaved changes</span>',
        actions: '<button class="btn btn-primary">Save plan</button>',
        default: '<section class="panel">Pages</section>',
      },
      ...stubs,
    })
    expect(wrapper.get('nav .status').text()).toBe('Unsaved changes')
    expect(wrapper.get('.tb-right').text()).toBe('Save plan')
    expect(wrapper.get('.body').classes()).toContain('body--three')
    expect(wrapper.get('.body .panel').text()).toBe('Pages')
  })

  it('leaves out the actions area when a screen has no actions', () => {
    const wrapper = mount(AppShell, { props: { title: 'Plans' }, ...stubs })
    expect(wrapper.find('.tb-right').exists()).toBe(false)
    expect(wrapper.get('.body').classes()).toContain('body--single')
  })

  it('lets the title slot replace the h1 text', () => {
    const wrapper = mount(AppShell, {
      slots: { title: '<button class="title-btn">Sai Residency</button>' },
      ...stubs,
    })
    expect(wrapper.get('h1 .title-btn').text()).toBe('Sai Residency')
  })
})

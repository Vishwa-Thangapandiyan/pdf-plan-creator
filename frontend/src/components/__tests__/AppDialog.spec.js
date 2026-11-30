import { describe, it, expect, vi, beforeAll } from 'vitest'
import { mount } from '@vue/test-utils'
import AppDialog from '../AppDialog.vue'

// jsdom has <dialog> but not showModal() or close(), so the tests give it simple versions of both.
// The real browser behaviour is checked by the Playwright tests.
beforeAll(() => {
  const proto = window.HTMLDialogElement.prototype
  proto.showModal = vi.fn(function () {
    this.setAttribute('open', '')
  })
  proto.close = vi.fn(function () {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  })
})

// Mounted the way a screen uses it, v-model:open: each update:open is written back into the prop.
function mountDialog(props = {}, slots = {}) {
  const wrapper = mount(AppDialog, {
    props: {
      title: 'Delete plan?',
      open: false,
      'onUpdate:open': (value) => wrapper.setProps({ open: value }),
      ...props,
    },
    slots: { default: '<p>The plan and its icons are deleted.</p>', ...slots },
    attachTo: document.body,
  })
  return wrapper
}

describe('AppDialog', () => {
  it('opens as a modal when open turns true, labelled by its title', async () => {
    const wrapper = mountDialog()
    const dialog = wrapper.get('dialog')
    expect(dialog.element.open).toBe(false)
    await wrapper.setProps({ open: true })
    expect(dialog.element.open).toBe(true)
    expect(dialog.attributes('aria-labelledby')).toBe(wrapper.get('h2').attributes('id'))
    expect(wrapper.get('h2').text()).toBe('Delete plan?')
    wrapper.unmount()
  })

  it('is open from the start when mounted with open', () => {
    const wrapper = mountDialog({ open: true })
    expect(wrapper.get('dialog').element.open).toBe(true)
    wrapper.unmount()
  })

  it('the close button and Esc both set open back to false', async () => {
    const wrapper = mountDialog({ open: true })
    await wrapper.get('button[aria-label="Close"]').trigger('click')
    expect(wrapper.emitted('update:open')).toEqual([[false]])
    expect(wrapper.get('dialog').element.open).toBe(false)

    // Esc: the browser closes the dialog itself, then fires `close`
    await wrapper.setProps({ open: true })
    wrapper.get('dialog').element.removeAttribute('open')
    await wrapper.get('dialog').trigger('close')
    expect(wrapper.emitted('update:open')).toEqual([[false], [false]])
    expect(wrapper.props('open')).toBe(false)
    wrapper.unmount()
  })

  it('hands close() to the footer buttons', async () => {
    const wrapper = mountDialog(
      { open: true },
      {
        footer: `<template #footer="{ close }">
          <button class="btn btn-quiet left" @click="close">Cancel</button>
        </template>`,
      },
    )
    await wrapper.get('.dialog-foot button').trigger('click')
    expect(wrapper.emitted('update:open')).toEqual([[false]])
    wrapper.unmount()
  })

  it('as an alert, has no close button and the alertdialog role', () => {
    const wrapper = mountDialog({ open: true, alert: true })
    expect(wrapper.find('button[aria-label="Close"]').exists()).toBe(false)
    expect(wrapper.get('dialog').attributes('role')).toBe('alertdialog')
    wrapper.unmount()
  })
})

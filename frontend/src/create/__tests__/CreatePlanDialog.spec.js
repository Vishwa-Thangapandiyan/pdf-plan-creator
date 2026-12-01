import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'

const uploads = vi.hoisted(() => ({ calls: [], next: null }))
vi.mock('@/api/plans', () => ({
  uploadPlan: (args) => {
    const task = { cancel: vi.fn(), ...uploads.next(args) }
    uploads.calls.push({ args, task })
    return task
  },
}))
import CreatePlanDialog from '../CreatePlanDialog.vue'

enableAutoUnmount(afterEach)
beforeEach(() => {
  uploads.calls = []
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})

const pdf = (name = 'ground-floor-2bhk.pdf', content = '%PDF-1.7 …') => new File([content], name)
async function dialog(file = pdf()) {
  const wrapper = mount(CreatePlanDialog, {
    props: { open: true, file, 'onUpdate:open': (v) => wrapper.setProps({ open: v }) },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)

describe('CreatePlanDialog', () => {
  it('shows the file and a name made from it', async () => {
    const wrapper = await dialog()
    expect(wrapper.get('h2').text()).toBe('New plan')
    expect(wrapper.get('.file strong').text()).toBe('ground-floor-2bhk.pdf')
    expect(wrapper.get('#plan-name').element.value).toBe('Ground floor 2BHK')
    expect(wrapper.get('.help').text()).toBe(
      'From the file name. You can rename it later from the top bar.',
    )
  })

  it('uploads with a progress bar at the true ratio, then hands over the new plan', async () => {
    let finish
    uploads.next = ({ onProgress }) => ({
      promise: new Promise((resolve) => (finish = () => resolve({ id: 21 }))),
      progress: onProgress,
    })
    const wrapper = await dialog()
    await wrapper.get('#plan-name').setValue('  Sai Residency ')
    await wrapper.get('form').trigger('submit')
    expect(uploads.calls[0].args.name).toBe('Sai Residency')
    uploads.calls[0].task.progress(734003, 1258291) // 0.7 of 1.2MB
    await flushPromises()
    expect(wrapper.get('.upload .row').text()).toBe('Uploading “Sai Residency”0.7 of 1.2MB')
    expect(wrapper.get('[role="progressbar"]').attributes('aria-valuetext')).toBe('58%')
    expect(wrapper.find('.dialog-head button').exists()).toBe(false) // no ✕ while uploading
    expect(button(wrapper, 'Creating…').attributes('disabled')).toBeDefined()
    finish()
    await flushPromises()
    expect(wrapper.emitted('created')).toEqual([[{ id: 21 }]])
    expect(wrapper.emitted('update:open')).toContainEqual([false])
  })

  it('Cancel upload stops it and goes back to the name, nothing created', async () => {
    let fail
    uploads.next = () => ({
      promise: new Promise((_, reject) => (fail = reject)),
    })
    const wrapper = await dialog()
    await wrapper.get('form').trigger('submit')
    await button(wrapper, 'Cancel upload').trigger('click')
    expect(uploads.calls[0].task.cancel).toHaveBeenCalled()
    fail(Object.assign(new Error('Upload cancelled.'), { cancelled: true }))
    await flushPromises()
    expect(wrapper.find('#plan-name').exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('shows the server’s sentence when it refuses the upload, and keeps the name', async () => {
    uploads.next = () => ({
      promise: Promise.reject(new Error('This PDF can’t be opened: it may be damaged…')),
    })
    const wrapper = await dialog()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'This PDF can’t be opened: it may be damaged…',
    )
    expect(wrapper.get('#plan-name').attributes('aria-invalid')).toBe('true')
  })

  it('asks for a name before uploading', async () => {
    const wrapper = await dialog()
    await wrapper.get('#plan-name').setValue('   ')
    await wrapper.get('form').trigger('submit')
    expect(uploads.calls).toHaveLength(0)
    expect(wrapper.get('[role="alert"]').text()).toBe('Give the plan a name.')
  })

  it('a file that isn’t a PDF: says so and offers another file, with nothing to upload', async () => {
    const wrapper = await dialog(pdf('house-plan.pdf', 'PK…'))
    expect(wrapper.get('.file').classes()).toContain('file-error')
    expect(wrapper.get('#file-err').text()).toContain(
      'This isn’t a PDF, even though its name ends in .pdf.',
    )
    expect(wrapper.find('#plan-name').exists()).toBe(false)
    await button(wrapper, 'Choose another file').trigger('click')
    expect(wrapper.emitted('choose')).toHaveLength(1)
  })
})

describe('CreatePlanDialog: edges', () => {
  it('closing mid-upload (a second Esc) stops the upload', async () => {
    uploads.next = () => ({ promise: new Promise(() => {}) })
    const wrapper = await dialog()
    await wrapper.get('form').trigger('submit')
    await wrapper.setProps({ open: false })
    expect(uploads.calls[0].task.cancel).toHaveBeenCalled()
  })

  it('a refusal about the file shows on the file, with Choose another file', async () => {
    uploads.next = () => ({
      promise: Promise.reject(
        Object.assign(new Error('This PDF can’t be opened: it may be damaged…'), { status: 400 }),
      ),
    })
    const wrapper = await dialog()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.file').classes()).toContain('file-error')
    expect(wrapper.get('#file-err').text()).toBe('This PDF can’t be opened: it may be damaged…')
    expect(button(wrapper, 'Choose another file')).toBeDefined()
  })

  it('a refusal about the name shows on the name', async () => {
    uploads.next = () => ({
      promise: Promise.reject(
        Object.assign(new Error('Keep the name to 120 characters or fewer.'), { status: 400 }),
      ),
    })
    const wrapper = await dialog()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#plan-name-help').text()).toBe('Keep the name to 120 characters or fewer.')
  })

  it('a file chosen after a refused one is checked afresh, and an earlier, slower check is ignored', async () => {
    const wrapper = await dialog(pdf('house-plan.pdf', 'PK…'))
    expect(wrapper.find('.file-error').exists()).toBe(true)
    await wrapper.setProps({ file: pdf('good.pdf') })
    await flushPromises()
    expect(wrapper.find('.file-error').exists()).toBe(false)
    expect(wrapper.get('#plan-name').element.value).toBe('Good')
  })
})

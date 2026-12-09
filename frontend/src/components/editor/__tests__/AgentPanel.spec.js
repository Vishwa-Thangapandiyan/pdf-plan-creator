import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const api = vi.hoisted(() => ({ askAgent: vi.fn() }))
vi.mock('@/api/plans', () => api)
import AgentPanel from '../AgentPanel.vue'
import { ICON_TYPES, removeIconType } from '@/icon-types'

const LABELS = [
  { text: 'KITCHEN', x: 63.7, y: 58.1 },
  { text: 'CAR PARKING', x: 14.8, y: 60.8 },
]
const SUGGESTED = {
  key: 'new-1',
  page_number: 1,
  icon_type: 'fire_extinguisher',
  position_x: 65,
  position_y: 60,
  suggested: true,
  room: 'KITCHEN',
}

const PAGE_TEXT = {
  state: 'ready',
  labels: [...LABELS, { text: 'SCALE', x: 90, y: 90 }],
  rooms: LABELS,
}

beforeEach(() => {
  api.askAgent.mockReset()
})

async function panel(props = {}) {
  const wrapper = mount(AgentPanel, {
    props: { planId: 7, page: 1, pageCount: 2, text: PAGE_TEXT, suggestions: [], ...props },
  })
  await flushPromises()
  return wrapper
}
async function ask(wrapper, words) {
  await wrapper.get('textarea').setValue(words)
  await wrapper.get('form').trigger('submit')
}

describe('AgentPanel', () => {
  it('lists the room labels the agent can read, and a click adds one to the instruction', async () => {
    const wrapper = await panel()
    expect(wrapper.text()).toContain('Room labels the agent can read on page 1')
    // the rooms are chips; the title block (SCALE) isn't
    expect(wrapper.findAll('.labels button').map((b) => b.text())).toEqual([
      'KITCHEN',
      'CAR PARKING',
    ])
    await wrapper.get('textarea').setValue('put a TV in')
    await wrapper.findAll('.labels button')[1].trigger('click')
    expect(wrapper.get('textarea').element.value).toBe('put a TV in CAR PARKING')
  })

  it('says when a page has no text, like a scan', async () => {
    const wrapper = await panel({ text: { state: 'ready', labels: [], rooms: [] } })
    expect(wrapper.text()).toContain('Page 1 has no room labels the agent can read')
  })

  it('shows its steps while it works, with Stop, and nothing can be sent meanwhile', async () => {
    let finish
    api.askAgent.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const wrapper = await panel()
    await ask(wrapper, 'put a fire extinguisher in the kitchen')

    expect(api.askAgent).toHaveBeenCalledWith(
      7,
      { page: 1, instruction: 'put a fire extinguisher in the kitchen', followUp: null },
      { signal: expect.any(AbortSignal) },
    )
    expect(wrapper.get('.steps').text()).toContain('Read 2 room labels on page 1')
    expect(wrapper.get('.steps').text()).toContain('Choosing where each icon goes…')
    expect(wrapper.get('textarea').attributes('disabled')).toBeDefined()

    finish({
      suggestions: [SUGGESTED],
      question: null,
      reply: 'Placed one.',
      stopped_at_limit: false,
    })
    await flushPromises()
    expect(wrapper.emitted('suggest')).toEqual([[[SUGGESTED]]])
    // the app's own confirmation; the model's sentence would only repeat it ("placed")
    expect(wrapper.text()).toContain('Suggested 1 fire extinguisher on page 1.')
    expect(wrapper.text()).not.toContain('Placed one.')
    expect(wrapper.find('.steps').exists()).toBe(false)
  })

  it('Stop cancels the request and says nothing changed', async () => {
    api.askAgent.mockImplementation(
      (id, body, { signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('Stopped.'), { cancelled: true })),
          ),
        ),
    )
    const wrapper = await panel()
    await ask(wrapper, 'add a sofa')
    await wrapper.get('.decide button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Stopped. Nothing was suggested; your plan hasn’t changed.')
    expect(wrapper.emitted('suggest')).toBeUndefined()
    // what was typed comes back, to change or send again
    expect(wrapper.get('textarea').element.value).toBe('add a sofa')
  })

  it('shows the model’s sentence when there’s nothing to confirm', async () => {
    api.askAgent.mockResolvedValue({
      suggestions: [],
      question: null,
      reply: 'There is already a fire extinguisher in the kitchen.',
    })
    const wrapper = await panel()
    await ask(wrapper, 'a fire extinguisher in the kitchen')
    await flushPromises()
    expect(wrapper.text()).toContain('There is already a fire extinguisher in the kitchen.')
  })

  it('adds an icon type it made to the list, and says so (#29)', async () => {
    api.askAgent.mockResolvedValue({
      suggestions: [{ ...SUGGESTED, icon_type: 'piano', room: 'LIVING / DINING' }],
      question: null,
      reply: 'Placed a piano.',
      new_icon_types: [{ key: 'piano', label: 'Piano', short: 'PNO' }],
    })
    const wrapper = await panel()
    await ask(wrapper, 'a piano in the living room')
    await flushPromises()
    expect(ICON_TYPES.piano).toEqual({
      label: 'Piano',
      short: 'PNO',
      kind: 'custom',
      group: 'yours',
    })
    expect(wrapper.text()).toContain('Suggested 1 piano on page 1.')
    expect(wrapper.text()).toContain('Piano is a new icon type, in Your icon types.')
    // rejected, then removed from the palette: the note about this instruction still reads
    removeIconType('piano')
    await flushPromises()
    expect(wrapper.text()).toContain('Suggested 1 piano on page 1.')
  })

  it('clears the note about the last decision when a new instruction is sent', async () => {
    api.askAgent.mockResolvedValue({ suggestions: [], question: null, reply: 'Done.' })
    const wrapper = await panel({ suggestions: [SUGGESTED] })
    await ask(wrapper, 'a fire extinguisher in the kitchen')
    await flushPromises()
    await wrapper.get('[aria-label="Reject Fire extinguisher, KITCHEN"]').trigger('click')
    expect(wrapper.text()).toContain('Rejected 1 fire extinguisher.')
    await ask(wrapper, 'a TV in the kitchen')
    expect(wrapper.text()).not.toContain('Rejected 1 fire extinguisher.')
  })

  it('a suggestion the person moved says so instead of the agent’s room', async () => {
    const moved = { ...SUGGESTED, room: null, location: null }
    const wrapper = await panel({ suggestions: [moved] })
    await ask(wrapper, 'x')
    await flushPromises()
    expect(wrapper.get('.listbox li').text()).toBe('Fire extinguisherwhere you moved it')
  })

  it('shows a question, and sends the answer as a follow-up to the first instruction', async () => {
    const question = 'I can’t find a garage on page 1. Did you mean CAR PARKING?'
    api.askAgent.mockResolvedValueOnce({
      suggestions: [SUGGESTED], // it placed one icon, then asked about the other
      question,
      answers: [],
      reply: null,
    })
    const wrapper = await panel()
    await ask(wrapper, 'a fire extinguisher in the kitchen and one in the garage')
    await flushPromises()
    expect(wrapper.text()).toContain('Suggested 1 fire extinguisher on page 1.')
    expect(wrapper.text()).toContain('Did you mean CAR PARKING?')
    expect(wrapper.get('textarea').attributes('placeholder')).toBe('Your answer…')

    api.askAgent.mockResolvedValueOnce({ suggestions: [], question: null, reply: 'Done.' })
    await ask(wrapper, 'yes, car parking')
    await flushPromises()
    expect(api.askAgent.mock.calls[1][1]).toEqual({
      page: 1,
      instruction: 'a fire extinguisher in the kitchen and one in the garage',
      followUp: {
        question,
        answer: 'yes, car parking',
        placed: [{ icon_type: 'fire_extinguisher', room: 'KITCHEN' }], // so it isn't placed twice
      },
    })
    expect(wrapper.get('.turn-you').text()).toContain('yes, car parking')
  })

  it('offers the agent’s short answers as buttons', async () => {
    api.askAgent.mockResolvedValueOnce({
      suggestions: [],
      question: 'Did you mean CAR PARKING?',
      answers: ['Yes, CAR PARKING', 'No'],
      reply: null,
    })
    const wrapper = await panel()
    await ask(wrapper, 'parking in the garage')
    await flushPromises()
    api.askAgent.mockResolvedValueOnce({ suggestions: [], question: null, reply: 'Done.' })
    const yes = wrapper.findAll('button').find((b) => b.text() === 'Yes, CAR PARKING')
    await yes.trigger('click')
    await flushPromises()
    expect(api.askAgent.mock.calls[1][1].followUp.answer).toBe('Yes, CAR PARKING')
  })

  it('keeps one exchange for the plan when the page changes, and asks from the page on screen', async () => {
    api.askAgent.mockResolvedValue({ suggestions: [], question: null, reply: 'Done.' })
    const wrapper = await panel()
    await ask(wrapper, 'add a sofa')
    await flushPromises()
    await wrapper.setProps({ page: 2 })
    expect(wrapper.text()).toContain('Done.')
    await ask(wrapper, 'add a TV')
    expect(api.askAgent.mock.calls[1][1]).toMatchObject({ page: 2, instruction: 'add a TV' })
  })

  it('leaving the editor stops a request that is still running', async () => {
    let signal
    api.askAgent.mockImplementation((id, body, options) => {
      signal = options.signal
      return new Promise(() => {})
    })
    const wrapper = await panel()
    await ask(wrapper, 'add a sofa')
    wrapper.unmount()
    expect(signal.aborted).toBe(true)
  })

  it('shows the API’s error, and Try again sends the same instruction', async () => {
    api.askAgent.mockRejectedValueOnce(new Error('The model is busy. Try again in a minute.'))
    const wrapper = await panel()
    await ask(wrapper, 'add a sofa')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain(
      'The model is busy. Try again in a minute. Nothing was suggested; your plan hasn’t changed.',
    )
    api.askAgent.mockResolvedValueOnce({ suggestions: [], question: null, reply: 'Done.' })
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(api.askAgent.mock.calls[1][1]).toEqual({
      page: 1,
      instruction: 'add a sofa',
      followUp: null,
    })
    expect(wrapper.text()).toContain('Done.')
  })

  it('says when the agent hit its turn limit', async () => {
    api.askAgent.mockResolvedValue({
      suggestions: [],
      question: null,
      reply: null,
      stopped_at_limit: true,
      turn_limit: 6,
    })
    const wrapper = await panel()
    await ask(wrapper, 'fill every room')
    await flushPromises()
    expect(wrapper.text()).toContain('stopped after 6 rounds without finishing')
  })

  it('lists suggestions to accept or reject, one at a time or all together', async () => {
    const tv = { ...SUGGESTED, key: 'new-2', icon_type: 'tv', room: 'LIVING / DINING' }
    const atDoor = { ...SUGGESTED, location: 'at the entrance' } // the agent said where in the room
    api.askAgent.mockResolvedValue({ suggestions: [], question: null, reply: 'Placed two.' })
    const wrapper = await panel()
    await ask(wrapper, 'add a fire extinguisher and a TV')
    await flushPromises()
    await wrapper.setProps({ suggestions: [atDoor, tv] })

    const rows = wrapper.findAll('.listbox li')
    expect(rows.map((row) => row.text())).toEqual([
      'Fire extinguisherKITCHEN · at the entrance',
      'TVLIVING / DINING',
    ])
    expect(
      wrapper.find('[aria-label="Reject Fire extinguisher, KITCHEN · at the entrance"]').exists(),
    ).toBe(true)
    await rows[1].trigger('mouseenter')
    expect(wrapper.emitted('link').at(-1)).toEqual(['new-2'])
    await wrapper.get('[aria-label="Accept TV, LIVING / DINING"]').trigger('click')
    expect(wrapper.emitted('accept')).toEqual([[['new-2']]])
    expect(wrapper.text()).toContain('Accepted 1 TV on page 1. Undo puts it back as a suggestion.')

    await wrapper.findAll('.decide button').at(1).trigger('click') // Reject both
    expect(wrapper.emitted('reject')).toEqual([[['new-1', 'new-2']]])
    expect(wrapper.text()).toContain('Rejected 2 icons. Undo brings them back.')
    // the editor removes them; Undo brings them back, and the note goes
    await wrapper.setProps({ suggestions: [] })
    await wrapper.setProps({ suggestions: [SUGGESTED, tv] })
    expect(wrapper.text()).not.toContain('Rejected 2 icons')
  })

  it('says what it reads: the plan, both pages, or all of them', async () => {
    expect((await panel({ pageCount: 1 })).text()).toContain('The agent reads the plan and')
    expect((await panel()).text()).toContain('The agent reads both pages and')
    expect((await panel({ pageCount: 3 })).text()).toContain('The agent reads all 3 pages and')
  })

  it('names the pages its icons went on, and lists those on other pages with their page', async () => {
    const office = {
      ...SUGGESTED,
      key: 'new-3',
      page_number: 3,
      icon_type: 'tv',
      room: 'HOME OFFICE',
    }
    const sofa = { ...SUGGESTED, key: 'new-4', icon_type: 'sofa', room: 'LIVING' }
    api.askAgent.mockResolvedValue({ suggestions: [office, sofa], question: null, reply: null })
    const wrapper = await panel({ pageCount: 3 })
    await ask(wrapper, 'a TV in the home office and a sofa in the living room')
    await flushPromises()
    expect(wrapper.text()).toContain('Suggested 1 sofa on page 1 and 1 TV on page 3.')

    await wrapper.setProps({ suggestions: [sofa, office] })
    const rows = wrapper.findAll('.listbox li')
    expect(rows.map((row) => row.text())).toEqual(['SofaLIVING', 'TVHOME OFFICE · page 3'])
    await rows[1].get('.row-name').trigger('click') // the editor goes to page 3 and selects it
    expect(wrapper.emitted('select')).toEqual([['new-3']])
    await wrapper.get('[aria-label="Accept TV, HOME OFFICE · page 3"]').trigger('click')
    expect(wrapper.text()).toContain('Accepted 1 TV on page 3.')
  })

  it('says while the page’s text is still being read, and when it couldn’t be', async () => {
    const wrapper = await panel({ text: { state: 'loading', labels: [], rooms: [] } })
    expect(wrapper.text()).toContain('Reading the room labels on page 1…')
    await wrapper.setProps({ text: { state: 'failed', labels: [], rooms: [] } })
    expect(wrapper.text()).toContain('The room labels on this page couldn’t be read.')
  })

  it('Enter sends, Shift+Enter doesn’t', async () => {
    api.askAgent.mockResolvedValue({ suggestions: [], question: null, reply: 'Done.' })
    const wrapper = await panel()
    const box = wrapper.get('textarea')
    await box.setValue('add a sofa')
    await box.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(api.askAgent).not.toHaveBeenCalled()
    await box.trigger('keydown', { key: 'Enter' })
    expect(api.askAgent).toHaveBeenCalledTimes(1)
  })
})

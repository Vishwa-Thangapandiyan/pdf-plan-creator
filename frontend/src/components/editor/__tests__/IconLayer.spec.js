import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'

// Konva needs a real canvas, which jsdom doesn't have; its shapes are stood in by plain elements
// that show their config (and can send Konva's events), so the test can read where each icon
// would be drawn. The real drawing and dragging are checked in a browser (e2e/icons.spec.js).
vi.mock('vue-konva/core', () => {
  const shape = (name) =>
    defineComponent({
      name: `Konva${name}`,
      props: { config: Object },
      setup:
        (props, { slots }) =>
        () =>
          h(
            'div',
            { 'data-shape': name, 'data-config': JSON.stringify(props.config) },
            slots.default?.(),
          ),
    })
  return {
    Stage: shape('stage'),
    Layer: shape('layer'),
    Group: shape('group'),
    Image: shape('image'),
    Circle: shape('circle'),
    Rect: shape('rect'),
  }
})
const pictures = vi.hoisted(() => ({ load: null }))
vi.mock('@/editor/glyphs', async (original) => ({
  ...(await original()),
  loadGlyphs: () => pictures.load(),
}))

import { Group, Stage } from 'vue-konva/core' // the stand-ins above
import IconLayer from '../IconLayer.vue'

const ICONS = [
  { key: 'saved-1', icon_type: 'fire_extinguisher', position_x: 35, position_y: 45 },
  { key: 'new-2', icon_type: 'sofa', position_x: 50, position_y: 100 },
]
const configs = (wrapper, name) =>
  wrapper.findAll(`[data-shape="${name}"]`).map((el) => JSON.parse(el.attributes('data-config')))
const groups = (wrapper) => wrapper.findAllComponents(Group)

async function layer(
  props = {},
  load = () => Promise.resolve({ fire_extinguisher: {}, sofa: {} }),
) {
  pictures.load = load
  const wrapper = mount(IconLayer, { props: { width: 800, height: 600, icons: ICONS, ...props } })
  // the layer's box on screen: 800 × 600 at (100, 50)
  wrapper.element.getBoundingClientRect = () => ({ left: 100, top: 50, width: 800, height: 600 })
  await flushPromises()
  return wrapper
}

describe('IconLayer: drawing', () => {
  it('is as big as the drawn page', async () => {
    expect(configs(await layer(), 'stage')[0]).toEqual({ width: 800, height: 600 })
  })

  it('draws each icon centred on its stored position', async () => {
    const wrapper = await layer()
    expect(configs(wrapper, 'group').map(({ x, y }) => [x, y])).toEqual([
      [280, 270],
      [400, 600],
    ])
    expect(configs(wrapper, 'image')[0]).toMatchObject({ width: 28, offsetX: 14, offsetY: 14 })
  })

  it('moves the icons with the page when it is zoomed, keeping their percentages', async () => {
    const wrapper = await layer()
    await wrapper.setProps({ width: 1600, height: 1200 })
    expect(configs(wrapper, 'group')[0]).toMatchObject({ x: 560, y: 540 })
    expect(wrapper.props('icons')[0].position_x).toBe(35)
  })

  it('still shows where icons are if their pictures fail to load', async () => {
    const wrapper = await layer({}, () => Promise.reject(new Error('offline')))
    expect(configs(wrapper, 'circle')).toHaveLength(2)
  })

  it('rings the selected icon only', async () => {
    const wrapper = await layer({ selected: 'new-2' })
    const rings = wrapper.findAll('[data-shape="rect"]')
    expect(rings).toHaveLength(1)
    expect(groups(wrapper)[1].find('[data-shape="rect"]').exists()).toBe(true)
  })
})

describe('IconLayer: selecting and moving', () => {
  it('selects an icon when it is pressed, and lets go when the empty page is clicked', async () => {
    const wrapper = await layer()
    const sofa = { findAncestor: () => ({ name: () => 'new-2' }) } // its picture, in its group
    wrapper.findComponent(Stage).vm.$emit('pointerdown', { target: sofa })
    const stage = { getStage: () => stage }
    wrapper.findComponent(Stage).vm.$emit('click', { target: stage })
    expect(wrapper.emitted('select')).toEqual([['new-2'], [null]])
  })

  it('ignores a middle-button press, which moves around the page instead', async () => {
    const wrapper = await layer()
    const sofa = { findAncestor: () => ({ name: () => 'new-2' }) }
    wrapper.findComponent(Stage).vm.$emit('pointerdown', { target: sofa, evt: { button: 1 } })
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('reports where a dragged icon ends up, in percent', async () => {
    const wrapper = await layer()
    const group = { position: () => ({ x: 200, y: 150 }), name: () => 'saved-1' }
    group.findAncestor = () => group // a group is its own nearest group
    const stage = wrapper.findComponent(Stage)
    stage.vm.$emit('dragmove', { target: group })
    stage.vm.$emit('dragend', { target: group })
    expect(wrapper.emitted('point')).toEqual([[{ x: 25, y: 25 }], [null]])
    expect(wrapper.emitted('move')).toEqual([['saved-1', { x: 25, y: 25 }]])
  })

  it('keeps a dragged icon on the page', async () => {
    const wrapper = await layer()
    const bound = groups(wrapper)[0].props('config').dragBoundFunc
    expect(bound({ x: -40, y: 900 })).toEqual({ x: 0, y: 600 })
  })

  it('lets icons be dragged only when editing, not placing, and not moving around the page', async () => {
    expect(configs(await layer(), 'group')[0]).toMatchObject({ draggable: true, listening: true })
    for (const props of [{ armed: 'tv' }, { locked: true }, { editable: false }]) {
      expect(configs(await layer(props), 'group')[0]).toMatchObject({ draggable: false })
    }
  })
})

describe('IconLayer: alignment guides while dragging', () => {
  // the sofa (new-2) is at (400, 600); drag the extinguisher near its line across
  const bound = async (event) => {
    const wrapper = await layer()
    const fn = groups(wrapper)[0].props('config').dragBoundFunc
    return { wrapper, at: fn({ x: 404, y: 300 }, event) }
  }

  it('snaps onto another icon’s line and shows a guide there', async () => {
    const { wrapper, at } = await bound({})
    expect(at).toEqual({ x: 400, y: 300 })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.guide-x').attributes('style')).toBe('left: 50%;')
    expect(wrapper.find('.guide-y').exists()).toBe(false)
  })

  it('doesn’t snap with Ctrl or ⌘ held', async () => {
    expect((await bound({ ctrlKey: true })).at).toEqual({ x: 404, y: 300 })
    expect((await bound({ metaKey: true })).at).toEqual({ x: 404, y: 300 })
  })

  it('takes the guides away when the drag ends', async () => {
    const { wrapper } = await bound({})
    const group = { position: () => ({ x: 400, y: 300 }), name: () => 'saved-1' }
    group.findAncestor = () => group
    wrapper.findComponent(Stage).vm.$emit('dragend', { target: group })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.guide').exists()).toBe(false)
  })
})

describe('IconLayer: placing', () => {
  it('places the armed icon type where the plan is clicked', async () => {
    const wrapper = await layer({ armed: 'first_aid' })
    await wrapper.trigger('click', { clientX: 300, clientY: 200 })
    expect(wrapper.emitted('place')).toEqual([[{ type: 'first_aid', x: 25, y: 25 }]])
  })

  it('shows a ghost, guides and the position under the pointer while placing', async () => {
    const wrapper = await layer({ armed: 'sofa' }, () =>
      Promise.resolve({ sofa: { src: 'data:sofa' } }),
    )
    await wrapper.trigger('pointermove', { clientX: 500, clientY: 350 })
    expect(wrapper.get('img.ghost').attributes('style')).toContain('left: 50%')
    expect(wrapper.get('.ghost-chip').text()).toBe('50.00% · 50.00%')
    expect(wrapper.findAll('.guide')).toHaveLength(2)
    expect(wrapper.emitted('point')).toEqual([[{ x: 50, y: 50 }]])
    await wrapper.trigger('pointerleave')
    expect(wrapper.find('img.ghost').exists()).toBe(false)
  })

  it('clears the ghost and the ruler marks when placing stops with the pointer still on the plan', async () => {
    const wrapper = await layer({ armed: 'sofa' }, () =>
      Promise.resolve({ sofa: { src: 'data:sofa' } }),
    )
    await wrapper.trigger('pointermove', { clientX: 500, clientY: 350 })
    await wrapper.setProps({ armed: null })
    expect(wrapper.find('img.ghost').exists()).toBe(false)
    expect(wrapper.emitted('point').at(-1)).toEqual([null])
  })

  it('does not place while moving around the page, or on a view-only page', async () => {
    for (const props of [{ locked: true }, { editable: false }]) {
      const wrapper = await layer({ armed: 'tv', ...props })
      await wrapper.trigger('click', { clientX: 300, clientY: 200 })
      expect(wrapper.emitted('place')).toBeUndefined()
    }
  })

  it('places an icon type dropped from the palette, and only a real one', async () => {
    const wrapper = await layer()
    const drop = (type) => ({
      clientX: 900,
      clientY: 650,
      dataTransfer: { types: ['application/x-plan-icon-type'], getData: () => type },
    })
    await wrapper.trigger('drop', drop('kitchen_stove'))
    await wrapper.trigger('drop', drop('lamp'))
    expect(wrapper.emitted('place')).toEqual([
      [{ type: 'kitchen_stove', x: 100, y: 100, select: true }],
    ])
  })
})

describe('IconLayer: for keyboards and screen readers', () => {
  it('has a button per icon that selects it', async () => {
    const wrapper = await layer({ selected: 'saved-1' })
    const buttons = wrapper.findAll('li button')
    expect(buttons.map((b) => b.text())).toEqual([
      'Fire extinguisher, 35% across, 45% down',
      'Sofa, 50% across, 100% down',
    ])
    expect(buttons[0].attributes('aria-pressed')).toBe('true')
    expect(buttons[0].attributes()).toMatchObject({ 'data-x': '35', 'data-y': '45' })
    await buttons[1].trigger('click')
    await buttons[0].trigger('focus') // Tabbing onto an icon selects it, so its ring shows
    expect(wrapper.emitted('select')).toEqual([['new-2'], ['saved-1']])
  })

  it('lists icons as plain text when the page is view-only, and nothing on an empty page', async () => {
    const viewing = await layer({ editable: false })
    expect(viewing.find('li button').exists()).toBe(false)
    expect(viewing.findAll('li')).toHaveLength(2)
    expect((await layer({ icons: [] })).find('ul').exists()).toBe(false)
  })
})

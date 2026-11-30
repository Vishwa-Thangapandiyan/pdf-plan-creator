import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'

// Konva needs a real canvas, which jsdom doesn't have; its shapes are stood in by plain elements
// that show their config, so the test can read where each icon would be drawn.
// The real drawing is checked in the browser (e2e/editor.spec.js).
vi.mock('vue-konva/core', () => {
  const shape = (name) =>
    defineComponent({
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
    Image: shape('image'),
    Circle: shape('circle'),
  }
})
const pictures = vi.hoisted(() => ({ load: null }))
vi.mock('@/editor/glyphs', async (original) => ({
  ...(await original()),
  loadGlyphs: () => pictures.load(),
}))

import IconLayer from '../IconLayer.vue'

const ICONS = [
  { id: 1, page_number: 1, icon_type: 'fire_extinguisher', position_x: 35, position_y: 45 },
  { id: 2, page_number: 1, icon_type: 'sofa', position_x: 50, position_y: 100 },
]
const configs = (wrapper, name) =>
  wrapper.findAll(`[data-shape="${name}"]`).map((el) => JSON.parse(el.attributes('data-config')))

async function layer(props) {
  const wrapper = mount(IconLayer, { props: { width: 800, height: 600, icons: ICONS, ...props } })
  await flushPromises()
  return wrapper
}

describe('IconLayer', () => {
  it('is as big as the drawn page', async () => {
    pictures.load = () => Promise.resolve({ fire_extinguisher: {}, sofa: {} })
    const wrapper = await layer()
    expect(configs(wrapper, 'stage')[0]).toEqual({ width: 800, height: 600 })
  })

  it('draws each icon centred on its stored position', async () => {
    pictures.load = () =>
      Promise.resolve({ fire_extinguisher: { tag: 'ext' }, sofa: { tag: 'sofa' } })
    const [ext, sofa] = configs(await layer(), 'image')
    expect(ext).toMatchObject({ x: 280, y: 270, width: 28, offsetX: 14, offsetY: 14 })
    expect(sofa).toMatchObject({ x: 400, y: 600 })
  })

  it('moves the icons with the page when it is zoomed, keeping their percentages', async () => {
    pictures.load = () => Promise.resolve({ fire_extinguisher: {}, sofa: {} })
    const wrapper = await layer()
    await wrapper.setProps({ width: 1600, height: 1200 })
    expect(configs(wrapper, 'image')[0]).toMatchObject({ x: 560, y: 540 })
    expect(wrapper.props('icons')[0].position_x).toBe(35)
  })

  it('still shows where icons are if their pictures fail to load', async () => {
    pictures.load = () => Promise.reject(new Error('offline'))
    const dots = configs(await layer(), 'circle')
    expect(dots).toHaveLength(2)
    expect(dots[0]).toMatchObject({ x: 280, y: 270 })
  })

  it('lists the icons as text for screen readers', async () => {
    pictures.load = () => Promise.resolve({})
    const items = (await layer()).findAll('li').map((li) => li.text())
    expect(items).toEqual([
      'Fire extinguisher, 35% across, 45% down',
      'Sofa, 50% across, 100% down',
    ])
  })

  it('draws nothing on a page without icons', async () => {
    pictures.load = () => Promise.resolve({})
    const wrapper = await layer({ icons: [] })
    expect(wrapper.find('[data-shape="image"]').exists()).toBe(false)
    expect(wrapper.find('ul').exists()).toBe(false)
  })
})

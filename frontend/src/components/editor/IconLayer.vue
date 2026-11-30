<script setup>
import { computed, onMounted, shallowRef } from 'vue'
// Konva's core plus only the two shapes used, rather than the whole library
import {
  Circle as VCircle,
  Image as VImage,
  Layer as VLayer,
  Stage as VStage,
} from 'vue-konva/core'
import 'konva/lib/shapes/Image'
import 'konva/lib/shapes/Circle'
import { ICON_TYPES } from '@/icon-types'
import { GLYPH, TILE, loadGlyphs } from '@/editor/glyphs'
import { toPixels } from '@/pdf/view-maths'

// The icons on one page, drawn by Konva on a transparent canvas laid exactly over the PDF page.
// The stage is the same size as the drawn page, so the coordinate rule is one multiplication:
// pixel = percent ÷ 100 × the page's size on screen (toPixels). Zoom or resize the window and
// width/height change, the icons are drawn again at the same spot of the plan, and their stored
// percentages never change. Icons keep one size on screen at every zoom, like map pins.
const { width, height, icons } = defineProps({
  width: { type: Number, required: true }, // the page as drawn, CSS pixels
  height: { type: Number, required: true },
  icons: { type: Array, required: true }, // this page's icons, as the API sends them
})

const glyphs = shallowRef(null) // { [icon_type]: <img> } once loaded
onMounted(
  () =>
    loadGlyphs()
      .then((images) => (glyphs.value = images))
      .catch(() => {}), // without the pictures, each icon is drawn as a plain dot (below)
)

const shapes = computed(() =>
  icons.map((icon) => {
    const at = toPixels({ x: icon.position_x, y: icon.position_y }, { width, height })
    const image = glyphs.value?.[icon.icon_type]
    if (!image)
      return { key: icon.id, dot: { ...at, radius: 7, fill: '#131416', listening: false } }
    const size = ICON_TYPES[icon.icon_type].kind === 'ink' ? GLYPH : TILE
    // offset = half the size, so (x, y) is the icon's centre, as the coordinate rule says
    return {
      key: icon.id,
      image: { ...at, image, width: size, height: size, offsetX: size / 2, offsetY: size / 2 },
    }
  }),
)

// A canvas is one picture to a screen reader, so the icons are also listed as text.
const described = computed(() =>
  icons.map((icon) => ({
    key: icon.id,
    text: `${ICON_TYPES[icon.icon_type]?.label ?? icon.icon_type}, ${round(icon.position_x)}% across, ${round(icon.position_y)}% down`,
  })),
)
const round = (n) => Math.round(n * 10) / 10
</script>

<template>
  <div class="icon-layer">
    <VStage :config="{ width, height }">
      <VLayer :config="{ listening: false }">
        <template v-for="shape in shapes" :key="shape.key">
          <VImage v-if="shape.image" :config="shape.image" />
          <VCircle v-else :config="shape.dot" />
        </template>
      </VLayer>
    </VStage>
    <ul v-if="described.length" class="sr" aria-label="Icons on this page">
      <li v-for="item in described" :key="item.key">{{ item.text }}</li>
    </ul>
  </div>
</template>

<style scoped>
.icon-layer {
  position: absolute;
  inset: 0;
}
</style>

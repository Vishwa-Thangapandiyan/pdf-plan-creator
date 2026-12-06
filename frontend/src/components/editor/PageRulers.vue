<script setup>
// Rulers along the top and left of the page, measured 0–100: the same numbers icons are stored
// in (the coordinate rule), so "35% across" can be read straight off the plan. The selected icon,
// or the spot where one is about to be placed, is marked on both in blue. Hidden on phones
// (edit-only), where the editor is view-only.
// Zoomed in and scrolled, the page's top and left edges leave the screen and the rulers with them,
// so the canvas slides them back into view by `pin` (rulerPin in view-maths.js): they then lie
// over the plan, on a grey band so the numbers stay readable.
const { mark = null, pin = { down: 0, across: 0 } } = defineProps({
  mark: Object, // { x, y } in percent, or null
  pin: Object, // { down, across } px: how far to slide the across ruler down and the down ruler right
})
const slid = (axis) => (axis === 'x' ? pin.down : pin.across)
const slide = (axis) =>
  slid(axis)
    ? { transform: axis === 'x' ? `translateY(${pin.down}px)` : `translateX(${pin.across}px)` }
    : null
const TICKS = Array.from({ length: 21 }, (_, k) => k * 5) // a tick every 5%, a number every 50%
</script>

<template>
  <div
    v-for="axis in ['x', 'y']"
    :key="axis"
    :class="[`ruler ruler-${axis} edit-only`, { pinned: slid(axis) > 0 }]"
    :style="slide(axis)"
    aria-hidden="true"
  >
    <template v-for="t in TICKS" :key="t">
      <i :class="{ major: t % 50 === 0 }" :style="{ [axis === 'x' ? 'left' : 'top']: `${t}%` }"></i>
      <b v-if="t % 50 === 0" :style="{ [axis === 'x' ? 'left' : 'top']: `${t}%` }">{{ t }}</b>
    </template>
    <i v-if="mark" class="at" :style="{ [axis === 'x' ? 'left' : 'top']: `${mark[axis]}%` }"></i>
  </div>
</template>

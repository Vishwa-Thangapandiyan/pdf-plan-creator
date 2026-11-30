<script setup>
// The page template every screen uses (docs/DESIGN.md §9): a top bar, then white panels on the grey frame.
//   crumbs: links shown before the h1, e.g. [{ label: 'Plans', to: '/' }]
//   layout: 'single' (dashboard: one panel) or 'three' (editor and viewer: left, canvas, side)
// Slots: #title replaces the h1's text (the editor puts a rename button there), #status sits after the h1,
// #actions fills the right of the top bar, and the default slot is the body's panels.
const {
  title = '',
  crumbs = [],
  layout = 'single',
} = defineProps({
  title: String,
  crumbs: Array,
  layout: { type: String, validator: (value) => ['single', 'three'].includes(value) },
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <RouterLink class="mark" to="/" aria-label="Plan Creator, all plans">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <rect
            x="2.5"
            y="2.5"
            width="19"
            height="19"
            rx="3"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
          <path d="M2.5 13.5h8v8" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M10.5 13.5a6 6 0 0 1 6-6" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <span class="word">Plan Creator</span>
      </RouterLink>
      <nav class="crumbs" aria-label="Breadcrumb">
        <template v-for="crumb in crumbs" :key="crumb.to">
          <span class="sep" aria-hidden="true">/</span>
          <RouterLink :to="crumb.to">{{ crumb.label }}</RouterLink>
        </template>
        <span class="sep" aria-hidden="true">/</span>
        <h1>
          <slot name="title">{{ title }}</slot>
        </h1>
        <slot name="status" />
      </nav>
      <div v-if="$slots.actions" class="tb-right">
        <slot name="actions" />
      </div>
    </header>

    <div class="body" :class="`body--${layout}`">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.mark svg {
  color: var(--ink-blue);
}
.body--single {
  align-content: start;
}
</style>

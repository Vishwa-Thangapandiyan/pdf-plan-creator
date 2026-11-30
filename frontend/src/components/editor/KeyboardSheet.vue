<script setup>
import AppDialog from '@/components/AppDialog.vue'
import { SHEET } from '@/editor/shortcuts'

// The `?` sheet: every keyboard shortcut the editor has, opened with ? or the link under the icon
// types. The rows come from shortcuts.js, so the list can't drift from what the keys really do.
// Rename (F2) and Save (Ctrl+S) join it with saving in Step 4, and Accept · reject with the agent.
const open = defineModel('open', { type: Boolean, required: true })
const PLAIN = new Set(['…', 'drag']) // words in a row that aren't keys
</script>

<template>
  <AppDialog v-model:open="open" title="Keyboard shortcuts">
    <table class="keys">
      <tbody>
        <tr v-for="row in SHEET" :key="row.does">
          <td>{{ row.does }}</td>
          <td>
            <template v-for="(combo, c) in row.keys" :key="c">
              <template v-if="c > 0">{{ row.separator ? ` ${row.separator} ` : ' ' }}</template>
              <template v-for="(part, p) in combo" :key="p">
                <span v-if="p > 0" class="plus">+</span>
                <template v-if="PLAIN.has(part)">{{ part }}</template>
                <kbd v-else>{{ part }}</kbd>
              </template>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </AppDialog>
</template>

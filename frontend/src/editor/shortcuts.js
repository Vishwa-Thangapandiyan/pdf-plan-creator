import { ICON_TYPES } from '@/icon-types'
import { keepOnPage } from '@/pdf/view-maths'

// The editor's keyboard shortcuts, in one place: which key press means what. The editor
// (EditorView.vue) carries the actions out, and the `?` sheet (KeyboardSheet.vue) lists them.
// Space+drag to move around the page lives with the canvas, because it needs the pointer too.

const TYPE_ORDER = Object.keys(ICON_TYPES) // 1–6 choose these, in the order the palette lists them
const NUDGE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/** True when the key press is going into a text field, so it isn't a shortcut. */
export const isTyping = (target) => target?.closest?.('input, textarea, select, [contenteditable]')
const pressing = (target) => target?.closest?.('button, a[href], summary')

/**
 * The action a key press asks for, or null when it's not a shortcut (or the person is typing,
 * or a dialog is open). Actions: help, undo, redo, zoom-in, zoom-out, fit, escape, delete,
 * place (Enter: the armed type at the centre of the view), nudge { dx, dy } in percent,
 * arm { type }, next-page, previous-page, save (Ctrl+S), rename (F2), accept and reject (A, R: the
 * selected suggestion).
 */
export function shortcutFor(event) {
  // Ctrl+S saves from anywhere, even mid-rename, rather than open the browser's "Save page as"
  if ((event.ctrlKey || event.metaKey) && (event.key === 's' || event.key === 'S')) {
    return { action: 'save' }
  }
  if (isTyping(event.target) || event.target?.closest?.('dialog') || event.altKey) return null
  const ctrl = event.ctrlKey || event.metaKey // ⌘ on a Mac
  const key = event.key

  if (ctrl) {
    if (key === 'z' || key === 'Z') return { action: event.shiftKey ? 'redo' : 'undo' }
    if (key === 'y') return { action: 'redo' }
    if (key === '=' || key === '+') return { action: 'zoom-in' }
    if (key === '-') return { action: 'zoom-out' }
    return null
  }
  if (key === '?') return { action: 'help' }
  if (key === 'F2') return { action: 'rename' }
  if (event.shiftKey && event.code === 'Digit1') return { action: 'fit' }
  if (key === 'Escape') return { action: 'escape' }
  if (key === 'Delete' || key === 'Backspace') return { action: 'delete' }
  if (key === 'Enter' && !pressing(event.target)) return { action: 'place' }
  if (key === 'a' || key === 'A') return { action: 'accept' }
  if (key === 'r' || key === 'R') return { action: 'reject' }
  if (key === 'PageDown') return { action: 'next-page' }
  if (key === 'PageUp') return { action: 'previous-page' }
  if (NUDGE[key]) {
    const step = event.shiftKey ? 1 : 0.1
    const [dx, dy] = NUDGE[key]
    return { action: 'nudge', dx: dx * step, dy: dy * step }
  }
  if (/^[1-6]$/.test(key) && !event.shiftKey) return { action: 'arm', type: TYPE_ORDER[key - 1] }
  return null
}

/** Moves a position by a nudge, kept on the page and to 4 decimals (the stored precision). */
export function nudged({ x, y }, { dx, dy }) {
  return { x: keepOnPage(x + dx), y: keepOnPage(y + dy) }
}

/** The rows of the `?` sheet: what each shortcut does, and its keys. */
export const SHEET = [
  { does: 'Place the chosen icon type at the centre of the view', keys: [['Enter']] },
  { does: 'Stop placing, or deselect', keys: [['Esc']] },
  { does: 'Move the selected icon 0.1% (with Shift, 1%)', keys: [['←'], ['→'], ['↑'], ['↓']] },
  { does: 'Choose an icon type (in the order listed)', keys: [['1'], ['…'], ['6']] },
  { does: 'Delete the selected icon', keys: [['Delete']] },
  { does: 'Accept · reject the selected suggestion', keys: [['A'], ['R']], separator: '·' },
  { does: 'Rename the plan', keys: [['F2']] },
  {
    does: 'Undo · redo',
    keys: [
      ['Ctrl', 'Z'],
      ['Ctrl', 'Shift', 'Z'],
    ],
    separator: '·',
  },
  {
    does: 'Zoom in · out · fit the page',
    keys: [
      ['Ctrl', '='],
      ['Ctrl', '-'],
      ['Shift', '1'],
    ],
    separator: '·',
  },
  { does: 'Move around the page', keys: [['Space', 'drag']] },
  { does: 'Next · previous page', keys: [['PgDn'], ['PgUp']], separator: '·' },
  { does: 'Save the plan', keys: [['Ctrl', 'S']] },
  { does: 'Show this list', keys: [['?']] },
]

import { describe, it, expect } from 'vitest'
import { nudged, shortcutFor, SHEET } from '../shortcuts'

const press = (key, extra = {}) => shortcutFor({ key, target: document.body, ...extra })

describe('keyboard shortcuts', () => {
  it('undo and redo, with Ctrl or ⌘', () => {
    expect(press('z', { ctrlKey: true })).toEqual({ action: 'undo' })
    expect(press('Z', { ctrlKey: true, shiftKey: true })).toEqual({ action: 'redo' })
    expect(press('z', { metaKey: true })).toEqual({ action: 'undo' })
    expect(press('y', { ctrlKey: true })).toEqual({ action: 'redo' })
  })

  it('zoom in, out and fit', () => {
    expect(press('=', { ctrlKey: true })).toEqual({ action: 'zoom-in' })
    expect(press('+', { ctrlKey: true })).toEqual({ action: 'zoom-in' })
    expect(press('-', { ctrlKey: true })).toEqual({ action: 'zoom-out' })
    expect(press('!', { shiftKey: true, code: 'Digit1' })).toEqual({ action: 'fit' })
  })

  it('nudges 0.1%, or 1% with Shift', () => {
    expect(press('ArrowLeft')).toEqual({ action: 'nudge', dx: -0.1, dy: 0 })
    expect(press('ArrowDown', { shiftKey: true })).toEqual({ action: 'nudge', dx: 0, dy: 1 })
  })

  it('1–6 choose the spec’s six icon types, as before there were 22', () => {
    expect(press('1')).toEqual({ action: 'arm', type: 'fire_extinguisher' })
    expect(press('2')).toEqual({ action: 'arm', type: 'first_aid' })
    expect(press('3')).toEqual({ action: 'arm', type: 'kitchen_stove' })
    expect(press('6')).toEqual({ action: 'arm', type: 'parking' })
    expect(press('7')).toBeNull()
  })

  it('the rest: help, Esc, Delete, Enter, pages', () => {
    expect(press('?', { shiftKey: true })).toEqual({ action: 'help' })
    expect(press('Escape')).toEqual({ action: 'escape' })
    expect(press('Backspace')).toEqual({ action: 'delete' })
    expect(press('Enter')).toEqual({ action: 'place' })
    expect(press('PageDown')).toEqual({ action: 'next-page' })
    expect(press('PageUp')).toEqual({ action: 'previous-page' })
  })

  it('stays out of the way while typing, in a dialog, with Alt, or for other Ctrl keys', () => {
    const input = document.createElement('input')
    const dialog = document.createElement('dialog')
    const inDialog = dialog.appendChild(document.createElement('button'))
    expect(shortcutFor({ key: 'Delete', target: input })).toBeNull()
    expect(shortcutFor({ key: '?', target: inDialog })).toBeNull()
    expect(press('ArrowLeft', { altKey: true })).toBeNull()
    expect(press('p', { ctrlKey: true })).toBeNull()
  })

  it('Ctrl+S saves and F2 renames', () => {
    expect(press('s', { ctrlKey: true })).toEqual({ action: 'save' })
    expect(press('F2')).toEqual({ action: 'rename' })
  })

  it('leaves Enter to a focused button', () => {
    expect(shortcutFor({ key: 'Enter', target: document.createElement('button') })).toBeNull()
  })
})

describe('nudged', () => {
  it('moves a position and keeps 4 decimals', () => {
    expect(nudged({ x: 35, y: 45 }, { dx: 0.1, dy: 0 })).toEqual({ x: 35.1, y: 45 })
    expect(nudged({ x: 0.3, y: 0.2 }, { dx: -0.1, dy: -0.1 })).toEqual({ x: 0.2, y: 0.1 })
  })

  it('keeps it on the page', () => {
    expect(nudged({ x: 99.5, y: 0.5 }, { dx: 1, dy: -1 })).toEqual({ x: 100, y: 0 })
  })
})

describe('the sheet', () => {
  it('lists every shortcut once', () => {
    expect(SHEET.map((row) => row.does)).toHaveLength(new Set(SHEET.map((r) => r.does)).size)
    expect(SHEET.at(-1)).toMatchObject({ does: 'Show this list' })
  })
})

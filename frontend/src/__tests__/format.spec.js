import { describe, it, expect } from 'vitest'
import { atOrOn, count, formatDate, savedWhen } from '../format'

describe('format', () => {
  it('writes dates the Indian English way', () => {
    expect(formatDate('2026-11-29T10:00:00')).toBe('29 Nov 2026')
    expect(formatDate('2026-01-05T10:00:00')).toBe('5 Jan 2026')
    expect(formatDate('2026-09-05T10:00:00')).toBe('5 Sep 2026') // not "Sept"
  })

  it('says “Today” with the time for a save made today, otherwise the date', () => {
    const now = new Date('2026-11-30T18:00:00')
    expect(savedWhen('2026-11-30T11:05:00', now)).toBe('Today, 11:05')
    expect(savedWhen('2026-11-27T11:05:00', now)).toBe('27 Nov 2026')
  })

  it('says when in a sentence: “at 11:05” today, “on 27 Nov 2026” before', () => {
    const now = new Date('2026-11-30T18:00:00')
    expect(atOrOn('2026-11-30T11:05:00', now)).toBe('at 11:05')
    expect(atOrOn('2026-11-27T11:05:00', now)).toBe('on 27 Nov 2026')
  })

  it('counts things in words', () => {
    expect(count(0, 'icon')).toBe('No icons yet')
    expect(count(1, 'icon')).toBe('1 icon')
    expect(count(9, 'icon')).toBe('9 icons')
    expect(count(2, 'page')).toBe('2 pages')
  })
})

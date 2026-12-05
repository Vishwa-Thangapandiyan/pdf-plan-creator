import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'

const api = vi.hoisted(() => ({ fetchLabels: vi.fn() }))
vi.mock('@/api/plans', () => api)
import { roomNear, usePageText } from '../page-text'

const KITCHEN = { text: 'KITCHEN', x: 63.7, y: 58.1 }
const UTILITY = { text: 'UTILITY', x: 63.7, y: 76.5 }

describe('usePageText', () => {
  beforeEach(() => api.fetchLabels.mockReset())

  it('loads each page’s text once', async () => {
    api.fetchLabels.mockResolvedValue({ labels: [KITCHEN], rooms: [KITCHEN] })
    const text = usePageText(() => 7)
    expect(text.of(1).state).toBe('loading')
    text.load(1)
    text.load(1)
    await flushPromises()
    expect(text.of(1)).toEqual({ state: 'ready', labels: [KITCHEN], rooms: [KITCHEN] })
    expect(api.fetchLabels).toHaveBeenCalledTimes(1)
    expect(api.fetchLabels).toHaveBeenCalledWith(7, 1)
  })

  it('says when a page’s text couldn’t be read, and tries again next time', async () => {
    api.fetchLabels.mockRejectedValueOnce(new Error('offline'))
    const text = usePageText(() => 7)
    await text.load(2)
    expect(text.of(2)).toEqual({ state: 'failed', labels: [], rooms: [] })
    api.fetchLabels.mockResolvedValueOnce({ labels: [], rooms: [] })
    await text.load(2)
    expect(text.of(2).state).toBe('ready')
  })
})

describe('roomNear', () => {
  it('names the room whose label is nearest', () => {
    expect(roomNear([KITCHEN, UTILITY], 66, 61)).toBe('KITCHEN')
    expect(roomNear([KITCHEN, UTILITY], 66, 73)).toBe('UTILITY')
  })

  it('names none when every label is far away, or the page has none', () => {
    expect(roomNear([KITCHEN], 10, 10)).toBeNull()
    expect(roomNear([], 50, 50)).toBeNull()
  })
})

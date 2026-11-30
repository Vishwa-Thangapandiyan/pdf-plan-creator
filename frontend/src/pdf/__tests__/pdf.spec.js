import { describe, it, expect, vi } from 'vitest'

vi.mock('pdfjs-dist', () => ({ getDocument: vi.fn(), GlobalWorkerOptions: {} }))
const { drawPage, pageSize, pdfErrorText, isCancelled } = await import('../pdf')

// A stand-in for a PDF.js page: 842 × 595 units (landscape A4) at scale 1.
function fakePage() {
  return {
    getViewport: ({ scale }) => ({ width: 842 * scale, height: 595 * scale }),
    render: vi.fn(() => ({ promise: Promise.resolve(), cancel() {} })),
  }
}

describe('drawPage', () => {
  it('sizes the bitmap for the CSS width times the screen’s pixel ratio', () => {
    window.devicePixelRatio = 2
    const page = fakePage()
    const canvas = document.createElement('canvas')
    drawPage(page, canvas, 421)
    expect([canvas.width, canvas.height]).toEqual([842, 595])
    expect(page.render).toHaveBeenCalledWith({ canvas, viewport: { width: 842, height: 595 } })
    window.devicePixelRatio = 1
  })

  it('caps a huge bitmap at about 16 million pixels', () => {
    const canvas = document.createElement('canvas')
    drawPage(fakePage(), canvas, 20000)
    expect(canvas.width * canvas.height).toBeLessThanOrEqual(16_000_000)
    expect(canvas.width / canvas.height).toBeCloseTo(842 / 595, 2)
  })
})

describe('pageSize and errors', () => {
  it('measures the page as displayed', () => {
    expect(pageSize(fakePage())).toEqual({ width: 842, height: 595 })
  })

  it('names a missing PDF, a failed download and a damaged file differently', () => {
    expect(pdfErrorText({ name: 'ResponseException', status: 404 }, 7)).toBe(
      'The PDF for plan 7 is missing from the server. Upload it again as a new plan.',
    )
    expect(pdfErrorText({ name: 'ResponseException', status: 0 }, 7)).toContain('didn’t download')
    expect(pdfErrorText({ name: 'InvalidPDFException' }, 7)).toContain('may be damaged')
  })

  it('recognises a cancelled drawing', () => {
    expect(isCancelled({ name: 'RenderingCancelledException' })).toBe(true)
    expect(isCancelled(new Error('x'))).toBe(false)
  })
})

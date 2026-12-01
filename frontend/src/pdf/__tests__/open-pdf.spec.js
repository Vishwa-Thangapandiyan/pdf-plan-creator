import { describe, it, expect, vi } from 'vitest'

// PDF.js itself needs a real worker; a stand-in records what openPdf asks of it.
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: vi.fn((params) => ({ params })),
  PDFWorker: class {
    destroyed = false
  },
}))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/worker.js' }))
import { openPdf } from '../pdf'

describe('openPdf', () => {
  it('opens a plan in full, with PDF.js’s own worker', () => {
    expect(openPdf('/api/plans/7/pdf').params).toEqual({ url: '/api/plans/7/pdf' })
  })

  it('opens thumbnails for page 1 only, all on one shared worker', () => {
    const a = openPdf('/api/plans/1/pdf', { firstPageOnly: true }).params
    const b = openPdf('/api/plans/2/pdf', { firstPageOnly: true }).params
    expect(a).toMatchObject({ disableAutoFetch: true, disableStream: true })
    expect(a.worker).toBeDefined()
    expect(b.worker).toBe(a.worker)
  })

  it('starts a new shared worker if the old one was destroyed', () => {
    const a = openPdf('/a', { firstPageOnly: true }).params.worker
    a.destroyed = true
    expect(openPdf('/b', { firstPageOnly: true }).params.worker).not.toBe(a)
  })
})

// Opening a plan's PDF and drawing its pages, with PDF.js (pdfjs-dist 6).
// PDF.js does the heavy work (reading the file) in a Web Worker, a second thread, so the editor
// stays responsive while a big plan opens. Vite serves the worker file; `?url` gives its address.
import { getDocument, GlobalWorkerOptions, PDFWorker } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

// A canvas this big is about 64MB of memory; past it, a page at 400% is drawn a little softer
// rather than risk the browser refusing the canvas.
const MAX_PIXELS = 16_000_000

/**
 * Starts opening the PDF at `url`. Await `.promise` for the document; call `.destroy()` when the
 * editor closes or opens another plan, to free the worker.
 * `firstPageOnly`: for a thumbnail, fetch only the parts of the file page 1 needs (the server
 * answers range requests), rather than the whole PDF, which may be 20MB.
 */
export function openPdf(url, { firstPageOnly = false } = {}) {
  if (!firstPageOnly) return getDocument({ url })
  return getDocument({
    url,
    disableAutoFetch: true,
    disableStream: true,
    worker: thumbnailWorker(),
  })
}

/**
 * How many pages a PDF file has, read in the browser before it's uploaded, or null when PDF.js
 * can't open it (damaged, or locked with a password). The server counts again with the same
 * library (countPages in backend/src/pdf-files.js) and refuses a file it can't open.
 */
export async function countPages(file) {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
  try {
    return (await task.promise).numPages
  } catch {
    return null
  } finally {
    task.destroy() // frees the worker's copy of the file
  }
}

// The dashboard draws one thumbnail per plan. Without a shared worker, PDF.js starts a Web Worker
// (a background thread) for each one: 30 plans, 30 threads. They share this one instead; closing
// a thumbnail's document leaves a worker that was passed in running.
let sharedWorker = null
function thumbnailWorker() {
  if (!sharedWorker || sharedWorker.destroyed) sharedWorker = new PDFWorker({ name: 'thumbnails' })
  return sharedWorker
}

/**
 * A page's size in PDF units (1/72 inch), as displayed: a page saved rotated (its /Rotate) is
 * measured the way it appears, because getViewport applies the page's rotation by default.
 */
export function pageSize(pdfPage) {
  const { width, height } = pdfPage.getViewport({ scale: 1 })
  return { width, height }
}

/**
 * Draws `pdfPage` onto `canvas`, sized for `cssWidth` CSS pixels on this screen: the bitmap gets
 * devicePixelRatio more pixels, so lines stay sharp on high-density screens.
 * Returns PDF.js's RenderTask: await `.promise`; `.cancel()` stops it (the promise then rejects
 * with a RenderingCancelledException, which isCancelled() recognises).
 */
export function drawPage(pdfPage, canvas, cssWidth) {
  const page = pdfPage.getViewport({ scale: 1 })
  let scale = (cssWidth / page.width) * (window.devicePixelRatio || 1)
  const pixels = page.width * page.height * scale * scale
  if (pixels > MAX_PIXELS) scale *= Math.sqrt(MAX_PIXELS / pixels)
  const viewport = pdfPage.getViewport({ scale })
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  return pdfPage.render({ canvas, viewport })
}

export function isCancelled(err) {
  return err?.name === 'RenderingCancelledException'
}

/** The sentence to show when a plan's PDF won't open (PDF.js gives `status` for HTTP errors). */
export function pdfErrorText(err, planId) {
  if (err?.status === 404) {
    return `The PDF for plan ${planId} is missing from the server. Upload it again as a new plan.`
  }
  if (err?.name === 'ResponseException' || err?.status) {
    return 'The plan’s PDF didn’t download. Check that the server is running, then try again.'
  }
  return 'The plan’s PDF can’t be drawn: it may be damaged. Upload a fresh copy as a new plan.'
}

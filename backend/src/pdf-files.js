import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { HttpError } from './http-error.js'

// Everything about the uploaded PDF files: checking that a file really is a PDF we can open,
// and keeping the files in the uploads folder. The database stores only each file's name.

const MB = 1024 * 1024
export const formatMb = (bytes) => `${(bytes / MB).toFixed(1)}MB`

// Checks that this is a PDF we can keep, and returns how many pages it has.
// Throws an HttpError with a message the person can act on if not.
// `file` is what multer gives us: { originalname, size, buffer }.
export async function checkPdf(file) {
  if (!file) throw new HttpError(400, 'Choose a PDF to upload.')
  if (file.size === 0) throw new HttpError(400, 'This file is empty. Choose the PDF again.')
  // The file's name and type can say anything; its first bytes can't. Every PDF starts with
  // "%PDF-". PDF readers also accept a little junk before it, so look in the first 1KB.
  if (!file.buffer.subarray(0, 1024).includes('%PDF-')) {
    const namedPdf = file.originalname.toLowerCase().endsWith('.pdf')
    throw new HttpError(
      400,
      namedPdf
        ? 'This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.'
        : 'This isn’t a PDF. Choose a floor plan saved as a PDF.',
    )
  }
  // It starts like a PDF; now open it the way the browser will (with PDF.js) and count its pages.
  const pageCount = await countPages(file.buffer)
  if (pageCount === null) {
    throw new HttpError(
      400,
      'This PDF can’t be opened: it may be damaged or protected by a password. Open it, save a fresh copy without a password, and upload that.',
    )
  }
  return pageCount
}

// How many pages the PDF has, or null if PDF.js can't open it.
export async function countPages(buffer) {
  // PDF.js takes over the bytes it's given, so hand it a copy and keep the original intact.
  const task = getDocument({ data: new Uint8Array(buffer), verbosity: 0 })
  try {
    const pdf = await task.promise
    return pdf.numPages
  } catch {
    return null
  } finally {
    await task.destroy()
  }
}

// The message for a file over the limit. Multer stops reading at the limit, so the file's
// full size comes from the request's Content-Length (the file plus a few hundred bytes of form).
export function tooBigMessage(contentLength, maxUploadMb) {
  const limit = `${maxUploadMb}MB`
  const advice = 'Saving the PDF again at a lower image quality usually brings it under.'
  // Name the size only when it rounds to more than the limit ("20.0MB — the limit is 20MB" reads wrong).
  const size = Number(contentLength)
  if (size / MB >= maxUploadMb + 0.05) {
    return `This file is ${formatMb(size)} — the limit is ${limit}. ${advice}`
  }
  return `This file is over the ${limit} limit. ${advice}`
}

// The uploads folder. Files get a random name, so two uploads called plan.pdf never collide
// and a file name sent by the browser never becomes a path on the server.
export function createPdfStore(uploadDir) {
  return {
    async save(buffer) {
      await mkdir(uploadDir, { recursive: true })
      const fileName = `${randomUUID()}.pdf`
      await writeFile(path.join(uploadDir, fileName), buffer, { flag: 'wx' }) // wx: never overwrite
      return fileName
    },
    async remove(fileName) {
      await unlink(path.join(uploadDir, fileName)).catch((err) => {
        if (err.code !== 'ENOENT') throw err // already gone is fine
      })
    },
    pathOf: (fileName) => path.join(uploadDir, fileName),
  }
}

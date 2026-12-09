// Checking a PDF before it's uploaded, so nobody waits for an upload the server would refuse.
// The server checks again (backend/src/pdf-files.js) and has the final say; the sentences here
// are the API's own (docs/learn/API.md), so the person reads the same words either way.

export const MAX_UPLOAD_MB = Number(import.meta.env.MAX_UPLOAD_MB) || 20 // from .env, via Vite
const MB = 1024 * 1024

/** "1.2MB", "23.8MB"; a small file in KB ("31KB"), so it never reads "0MB" */
export function formatMb(bytes) {
  return bytes < MB / 10
    ? `${Math.max(1, Math.round(bytes / 1024))}KB`
    : `${Math.round((bytes / MB) * 10) / 10}MB`
}

/** Upload progress in the total's unit: "0.7 of 1.2MB", "12 of 31KB" */
export function formatProgress(sent, total) {
  const unit = formatMb(total).endsWith('KB') ? 'KB' : 'MB'
  const amount = unit === 'KB' ? Math.round(sent / 1024) : Math.round((sent / MB) * 10) / 10
  return `${amount} of ${formatMb(total)}`
}

/**
 * The sentence saying what's wrong with `file`, or '' when it looks like a PDF that fits.
 * A PDF is recognised by its content (`%PDF-` in the first 1KB), whatever its name says.
 */
export async function problemWith(file, maxMb = MAX_UPLOAD_MB) {
  if (file.size === 0) return 'This file is empty. Choose the PDF again.'
  if (file.size > maxMb * MB) return tooBig(file.size, maxMb)
  const start = new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer())
  if (start.includes('%PDF-')) return ''
  return /\.pdf$/i.test(file.name)
    ? 'This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.'
    : 'This isn’t a PDF. Choose a floor plan saved as a PDF.'
}

// Word for word the server's refusal of a PDF that PDF.js can't open (backend/src/pdf-files.js).
export const UNREADABLE =
  'This PDF can’t be opened: it may be damaged or protected by a password. Open it, save a fresh copy without a password, and upload that.'

// Word for word the server's tooBigMessage (backend/src/pdf-files.js): the size to one decimal,
// named only when it rounds above the limit ("20.0MB — the limit is 20MB" would read wrong).
function tooBig(bytes, maxMb) {
  const advice = 'Saving the PDF again at a lower image quality usually brings it under.'
  if (bytes / MB >= maxMb + 0.05) {
    return `This file is ${(bytes / MB).toFixed(1)}MB — the limit is ${maxMb}MB. ${advice}`
  }
  return `This file is over the ${maxMb}MB limit. ${advice}`
}

/** A plan name from a file name: "ground-floor-2bhk.pdf" → "Ground floor 2BHK". */
export function nameFromFile(fileName) {
  const words = fileName
    .replace(/\.pdf$/i, '')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => (/^\d*bhk$/i.test(word) ? word.toUpperCase() : word.toLowerCase()))
  const name = words.join(' ')
  return (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, 120) || 'New plan'
}

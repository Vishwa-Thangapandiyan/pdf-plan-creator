// A tiny file that starts like every PDF does. The API only checks the start, so this is enough.
export const pdfBytes = (extra = '') =>
  Buffer.from(`%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n${extra}%%EOF\n`)

// The smallest real PDF: a catalog, a page tree and `pages` blank A4 pages. PDF.js opens it
// (the API counts its pages), and `extra` adds a comment so two files can differ byte for byte.
export function pdfBytes(extra = '', pages = 1) {
  const kids = Array.from({ length: pages }, (_, i) => `${i + 3} 0 R`).join(' ')
  const pageObjects = Array.from(
    { length: pages },
    (_, i) => `${i + 3} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >> endobj\n`,
  ).join('')
  return Buffer.from(
    '%PDF-1.7\n' +
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
      `2 0 obj << /Type /Pages /Kids [${kids}] /Count ${pages} >> endobj\n` +
      pageObjects +
      `${extra ? `% ${extra.replace(/\n/g, ' ')}\n` : ''}` +
      'trailer << /Root 1 0 R >>\n%%EOF\n',
  )
}

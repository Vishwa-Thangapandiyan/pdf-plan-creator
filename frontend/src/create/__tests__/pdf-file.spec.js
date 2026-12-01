import { describe, it, expect } from 'vitest'
import { formatMb, formatProgress, nameFromFile, problemWith } from '../pdf-file'

const MB = 1024 * 1024
const file = (content, name = 'plan.pdf', size) => {
  const f = new File([content], name, { type: 'application/pdf' })
  return size === undefined ? f : Object.defineProperty(f, 'size', { value: size })
}

describe('checking a PDF before upload', () => {
  it('accepts a file that starts like a PDF and fits', async () => {
    expect(await problemWith(file('%PDF-1.7 …'))).toBe('')
  })

  it('finds %PDF- anywhere in the first 1KB, as the server does', async () => {
    expect(await problemWith(file(`${' '.repeat(500)}%PDF-1.4`))).toBe('')
  })

  it('says how big a file is, and the limit, as the server does', async () => {
    expect(await problemWith(file('%PDF-', 'scan.pdf', 23.8 * MB), 20)).toBe(
      'This file is 23.8MB — the limit is 20MB. Saving the PDF again at a lower image quality usually brings it under.',
    )
    expect(await problemWith(file('%PDF-', 'scan.pdf', 20.01 * MB), 20)).toBe(
      'This file is over the 20MB limit. Saving the PDF again at a lower image quality usually brings it under.',
    )
  })

  it('tells a renamed file from a file that was never a PDF', async () => {
    expect(await problemWith(file('PK zip…', 'house-plan.pdf'))).toBe(
      'This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.',
    )
    expect(await problemWith(file('GIF89a', 'photo.gif'))).toBe(
      'This isn’t a PDF. Choose a floor plan saved as a PDF.',
    )
  })

  it('says an empty file is empty', async () => {
    expect(await problemWith(file(''))).toBe('This file is empty. Choose the PDF again.')
  })
})

describe('names and sizes', () => {
  it('makes a readable plan name from the file name', () => {
    expect(nameFromFile('ground-floor-2bhk.pdf')).toBe('Ground floor 2BHK')
    expect(nameFromFile('SAI_RESIDENCY final.PDF')).toBe('Sai residency final')
    expect(nameFromFile('.pdf')).toBe('New plan')
    expect(nameFromFile(`${'a'.repeat(200)}.pdf`)).toHaveLength(120)
  })

  it('writes sizes in MB with one decimal', () => {
    expect(formatMb(1.2 * MB)).toBe('1.2MB')
    expect(formatMb(20 * MB)).toBe('20MB')
  })

  it('writes a small file in KB, never “0MB”', () => {
    expect(formatMb(31 * 1024)).toBe('31KB')
    expect(formatMb(10)).toBe('1KB')
  })

  it('writes progress in the total’s unit', () => {
    expect(formatProgress(0.7 * MB, 1.2 * MB)).toBe('0.7 of 1.2MB')
    expect(formatProgress(12 * 1024, 31 * 1024)).toBe('12 of 31KB')
  })
})

import { describe, it, expect, vi } from 'vitest'
import { glyphSvg, loadGlyphs, ownGlyphSvg, symbolsFrom } from '../glyphs'
import { addIconTypes, removeIconType } from '@/icon-types'

const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg">
<symbol id="i-ext" viewBox="0 0 24 24"><path d="M12 7.5V5"/></symbol>
<symbol id="i-aid" viewBox="0 0 24 24"><path d="M12 6.5v11"/></symbol>
<symbol id="i-sofa" viewBox="0 0 24 24"><path d="M5.5 11V8.5"/></symbol>
</svg>`

describe('icon pictures for the canvas', () => {
  it('takes each icon type’s symbol from the sprite', () => {
    const symbols = symbolsFrom(SPRITE)
    expect(symbols.fire_extinguisher).toContain('M12 7.5V5')
    expect(symbols.sofa).toContain('M5.5 11V8.5')
    expect(symbols.tv).toBe('') // not in this sprite
  })

  it('draws a fire extinguisher as a white symbol on a red IS 16451 tile', () => {
    const svg = glyphSvg('fire_extinguisher', '<path d="M1 1"/>')
    expect(svg).toContain('fill="#b3261e"')
    expect(svg).toContain('stroke="#fff" stroke-width="2"')
    expect(svg).toContain('<path d="M1 1"/>')
  })

  it('draws your own icon type as its letters on a white square, never a safety colour (#29)', () => {
    expect(ownGlyphSvg('PNO')).toContain('fill="#fff" stroke="#131416"')
    expect(ownGlyphSvg('PNO')).toMatch(/>PNO<\/text>/)
    addIconTypes([{ key: 'piano', label: 'Piano', short: 'PNO' }])
    expect(glyphSvg('piano', '')).toBe(ownGlyphSvg('PNO'))
    expect(Object.keys(symbolsFrom(SPRITE))).not.toContain('piano') // not in the sprite
    removeIconType('piano')
  })

  it('draws first aid on a green tile with a bolder cross', () => {
    const svg = glyphSvg('first_aid', '')
    expect(svg).toContain('fill="#1d7348"')
    expect(svg).toContain('stroke-width="3"')
  })

  it('draws everyday icons in ink with a white halo, so they read on plan lines', () => {
    const svg = glyphSvg('sofa', '<path d="M1 1"/>')
    expect(svg).not.toContain('<rect width')
    expect(svg).toContain('stroke="#fff" stroke-width="6"')
    expect(svg).toContain('stroke="#131416" stroke-width="1.75"')
  })

  it('fails when the sprite can’t be fetched, and tries again next time', async () => {
    const failing = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    await expect(loadGlyphs(failing)).rejects.toThrow('icons.svg answered 404')
    await expect(loadGlyphs(failing)).rejects.toThrow('icons.svg answered 404')
    expect(failing).toHaveBeenCalledTimes(2)
  })
})

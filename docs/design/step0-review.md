# Step 0 design review (29 Nov 2026)

Reviewer's stance: a senior design director judging whether each option looks **made for this product** or **generated**. Scores combine the measurements below with a look at real browser renders at 1440, 768 and 390px.

## How it was checked
| Check | Tool | What it catches |
|---|---|---|
| Source scan | `node ~/.claude/skills/design-taste-frontend/scripts/lint.mjs --app <files>` | Gradients, monospace costume, shadows, index numbering, stock phrases |
| Browser measurement | `node ~/.claude/skills/design-taste-frontend/scripts/inspect.mjs --app <page>` | Fonts actually loaded, contrast, overflow, borders, tiny text, missing h1, icon chips; screenshots at 3 widths |
| Anti-pattern detector | `~/.claude/skills/impeccable/scripts/impeccable detect <page>` | Overused AI-era fonts, undersized text, cramped padding, grid/stripe backgrounds |
| Click-through | Playwright (system Chromium) | Tabs, selection readout, accept/reject, counts staying in sync, console errors |

## Scores

| Option | Score | Measured | Verdict |
|---|---|---|---|
| A · Drafting Table | **5.0** | 7 FAIL, 6 WARN; 9 detector hits shared across A–C | Right layout, generated look: dot-grid background, cream palette, monospace and tracked-caps labels, chat bubbles, panel shadows, 53% of text under 13px, no product name, no h1, a 300px dead band in the agent panel. Instrument Sans flagged as an overused AI-era font. |
| B · Night Studio | **4.0** | 5 FAIL, 1 WARN | Most "AI demo"-like: floating panels with heavy shadows cover the plan, a tooltip sits on the drawing, grid-line background, amber-on-graphite glow. Space Grotesk flagged as overused. Dark chrome around a white PDF tires the eye. |
| C · Site Survey | **5.5** | 4 FAIL, 3 WARN | Most tool-like: labelled icon toolbar and an always-visible legend are good ideas. Costume elements (hazard stripe, black "UNSAVED" chip, "01/02" page numbers, mono caps) make it look staged. |
| **D · Framed sheet** (new) | **8.0** | **0 FAIL**, 1 WARN (defended); detector: 2 false positives | Reads as a real product: named, quiet, precise. What's still missing is shown at the end. |

The defended items for D: the palette panel runs the full height of the window by design, so its empty foot is a sidebar, not a stretched card. The detector's "cramped" hits are the PDF sheet (flush in its frame on purpose) and the tab underline (sits on the rule on purpose).

## What made A–C look generated
1. **Costume details:** monospace for labels that aren't code, tiny uppercase tracked labels, page numbers like "01".
2. **Decorative surfaces:** dot grid, grid lines, hazard stripes, shadows on things that don't float.
3. **Fonts every AI tool picks:** Instrument Sans, Space Grotesk.
4. **Generic chat UI:** dark speech bubbles, which look like any AI chat and not like a tool.
5. **No product:** no name or mark, no h1, nothing that says "this is Plan Creator".
6. **Boxes everywhere:** every icon in a bordered tile, on the plan and in the sidebar.

## The design list for D (what to build in Step 3)
- **Style:** *framed sheet* from the taste library (measured on real builder screens). The light-grey frame (`#f5f6f7`) holds the top bar and panels, the plan sits on a white sheet in a flat well (`#eceef0`), and panels have 1px borders (`#e3e5e8`), 14px corners and **no shadows** (only floating overlays get a small one).
- **Type:** **IBM Plex Sans** only (400/500/600), 14px body, 12px small, 16px title. Tabular figures for counts and positions. **No monospace anywhere.**
- **Colour:** ink `#131416` and muted `#5d5f62`. One data hue, **drawing-ink blue `#24589e`**, for selection, suggestions and the current sheet. Safety signs keep IS 16451 red `#b3261e` and green `#1d7348`. The primary button is near-black, not coloured.
- **Icons:** one set, 1.75px stroke on a 24px grid. **Safety signs are filled squares** (that *is* the standard), and **everyday icons are plain ink glyphs with a white halo**, never boxed.
- **Layout:**
  - Top bar (product mark, breadcrumb, plan name as the h1, an "Unsaved changes" pill, undo/redo, Save).
  - Palette (Safety signs / Home and site / Sheets, each with a per-sheet count).
  - The canvas, with two floating controls: selection readout + delete, and zoom.
  - A right panel with underlined **Agent** and **Legend** tabs.
- **Signature element:** the Legend is a **symbol schedule** (symbol · item · qty · total), like the one printed on architectural drawings.
- **Agent:** a plain transcript, not chat bubbles. Each suggestion is a row with accept ✓ / remove ✕, plus Accept all and Reject all. The tab badge counts suggestions waiting for review.
- **Responsive:**
  - At 1180px or less, the right panel becomes a sheet opened from the top bar.
  - Below 768px, it becomes a read-only viewer: saved icons only, no suggestions, and the symbol schedule under the plan.
- **Motion:** 150ms ease-out feedback only (hover, press). Nothing animates on page load.

## Still to do
The dashboard screen, the drag preview while placing an icon, the empty / loading / error states, and the save dialog. The prototype lives at `docs/design/prototypes/editor/index.html`, with screenshots in `screens/`.

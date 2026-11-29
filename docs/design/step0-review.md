# Step 0 design review (29 Nov 2026)

**Outcome:** option **D · Framed sheet** is locked (Vishwa, 29 Nov 2026). Every screen is built on one shared template (DESIGN.md §9).

## 1. How each option was checked
| Check | Tool | What it catches |
|---|---|---|
| Source scan | `node ~/.claude/skills/design-taste-frontend/scripts/lint.mjs --app <files>` | Gradients, monospace costume, shadows, index numbering, stock phrases |
| Browser measurement | `node ~/.claude/skills/design-taste-frontend/scripts/inspect.mjs --app --allow icon-chips <url>` | Fonts actually loaded, contrast, overflow, tiny text, missing h1, empty bands; screenshots at 3 widths |
| Anti-pattern detector | `~/.claude/skills/impeccable/scripts/impeccable detect <page>` and its in-browser overlay | Overused AI-era fonts, nested cards, orphans, cramped padding |
| Design rubric | impeccable `critique` (Nielsen 10 heuristics, cognitive load, personas) and taste `references/critique.md` + app-screens §2.7 | Whether the screen is good, not just free of banned patterns |
| Click-through | Playwright (system Chromium) | Tabs, selection, accept/reject, counts staying in sync, console errors |

## 2. Scores, and who gave them
| Option | Score | Given by | Measured |
|---|---|---|---|
| A · Drafting Table | 5.0 / 10 | Claude's own judgement | 7 FAIL, 6 WARN |
| B · Night Studio | 4.0 / 10 | Claude's own judgement | 5 FAIL, 1 WARN |
| C · Site Survey | 5.5 / 10 | Claude's own judgement | 4 FAIL, 3 WARN |
| D · Framed sheet (first prototype) | ~~8.0~~ | Claude's own judgement, grading its own design: **withdrawn** | 0 FAIL, 1 WARN |
| D · Framed sheet (first prototype) | **25 / 40** heuristics · **6.6 / 10** taste | **Independent reviewer** (a separate agent that did not build it), using the skills' own rubrics | detector: 2 real findings (nested box, orphan word), 0 FAIL |

A–C were never put through the formal rubrics; they were dropped on the measurements. D's own 8.0 was too generous: the independent reviewer called it "clean and honest, but with the shell borrowed and the key moments (place, save, tablet review) not yet designed".

### The independent critique of D, in short
- **Nielsen heuristics 25/40:** system status 2, real-world match 3, user control 3, consistency 2, error prevention 3, recognition 3, efficiency 2, minimalism 3, error recovery 2, help 2.
- **Taste rubric:** design 7.0 · usability 6.5 · creativity 6.5 · content 5.0 (capped by a placeholder thumbnail) → **6.6**.
- **Best element:** the selection readout ("Sofa · Living / dining · position") and the IS 16451 safety tiles against plain ink icons.
- **Biggest problems:** no save moment at all; on tablets the agent panel covered the icon it asked you to review and undo disappeared; icons could only be dragged (no keyboard placing); the legend repeated the palette's counts and only covered one page; "Sheet" where the glossary says Page.

## 3. What was fixed in the template (same day)
| Finding | Fix |
|---|---|
| Save had no feedback (P1) | Pill goes Unsaved changes → Saving… → Saved at 14:32; a toast "Plan saved · 11 icons on 2 pages · Back to plans"; save-failed keeps the work and offers Try again; a save dialog when suggestions are waiting ("Accept all and save"); a leave-without-saving dialog |
| Tablet panel covered the plan, no undo (P1) | 768–1180px: the panel docks under the canvas and pushes it; undo/redo always shown; badge on the panel toggle; ✕ in the panel |
| Drag-only placing (P1) | Click an icon type to arm it, click the plan to place, stays armed until Esc; a guide-line preview with the room and position; Enter places at the centre for keyboard users |
| Right panel couldn't collapse | Panel toggle in the top bar at every width |
| Legend duplicated counts, one page only (P2) | The **icon schedule** is now whole-plan: Pg 1 · Pg 2 · Total, current page in ink blue; counts removed from the palette |
| Wording (P2) | Sheet → Page everywhere; Legend tab holds the "Icon schedule"; Reject used throughout; the "Agent& legend" spacing bug gone |
| Suggested tile turned IS red pink | Full-strength red; the dashed ink-blue outline alone says "suggested"; the flag only shows on hover/focus |
| 11px text, eight corner radii, off-scale sizes | 12px floor; four radii (14/10/6/3); five type sizes on tokens |
| Coordinates meant nothing to a homeowner | "34.52% across · 72.39% down" with a tooltip |
| Placeholder Page 2 thumbnail | Real page drawings; a second sample plan (1BHK) |
| Bordered list inside a bordered panel | Accepted as the one exception (a suggestion list is a real group); dashboard cards replaced by a ruled register so there are no cards inside the panel |
| Generic card grid on the dashboard (template risk) | The dashboard is a **drawing register**: a ruled table like an architect's drawing list, styled like the icon schedule |

**Gate after the fixes:** taste lint 0 FAIL (7 shadow WARNs, all on dialogs, menus, toasts, canvas controls or focus rings); taste inspect 0 FAIL on dashboard, editor and viewer, with one WARN each (dashboard: space under a 5-row list; editor/viewer: the grey well around the page), both defended; impeccable detect: tab strip and dialog-foot "cramped" hits, both by design. No console errors; no horizontal overflow at 1440/768/390.

The fixed version has **not** been re-scored by an independent reviewer yet. Run the critique again before Step 3 starts to get an honest number.

## 4. What made A–C look generated (kept for reference)
1. Costume details: monospace for labels that aren't code, tiny tracked capitals, "01" page numbers.
2. Decorative surfaces: dot grid, grid lines, hazard stripes, shadows on things that don't float.
3. Fonts every AI tool picks: Instrument Sans, Space Grotesk.
4. Generic chat UI: dark speech bubbles.
5. No product: no name, no h1.
6. Boxes everywhere.

## 5. Still to do in Step 3–4 (not in the prototype)
Drag preview while dragging (the click-to-place preview shows the look) and the drop "settle" on the canvas. Everything else from this list is now in the prototype (§6).

## 6. Designer pass with taste and impeccable (29 Nov 2026, same day)
This time the skills were used to design, not only to check: impeccable `polish`, `harden` and `onboard`, with taste's app-screen rules (`references/app-screens.md` §11–14) as the brief. What still looked generated, and what replaced it:

| Looked generated | Replaced with | Rule it follows |
|---|---|---|
| Centred empty state: drawing, "No plans yet", button, in a 900px white panel | The register keeps its title; the first action sits where the rows will be ("Drop a floor plan PDF on this page…", Choose a PDF), then **Or try it on a sample plan first** | taste §11 first run; impeccable onboard |
| A blank band under a 5-row register | The panel is as tall as its rows and ends on the drop line; the grey frame shows below | taste `panel-void` |
| Status pills ("Unsaved changes" in an amber capsule) | Words with a mark beside the h1: ● Unsaved changes, Saving…, ✓ Saved at 14:32, ● Not saved | taste §7.6 (6px dot and an ink label) |
| A dark toast at the bottom centre, over the canvas controls | The confirmation drops from the Save button it answers, top right; failure stays until Try again | emil: origin-aware popovers |
| Blue-tinted current page row | Neutral `#e8eaec`; blue stays on data | taste §14: accent on data, not chrome |
| Badge on the panel button and on the tab at once (the same fact twice) | The panel button shows the count only while the panel is closed | taste §2.7 q4 |
| Boxed suggestion list and dashed drop boxes inside panels | Ruled rows, like the register and schedule; while a PDF is dragged over, the whole panel becomes the target | impeccable `nested-cards` |
| Unicode arrows (↓, ←) as icons | Drawn glyphs from the sprite | impeccable craft floor |
| Browser defaults (scrollbars, caret, checkboxes) | Themed: thin control-grey scrollbars, ink-blue caret and accent | impeccable craft floor |
| Top bar h1 at 16px, the same step as panel titles | 20px, so the screen's name is the clear first read | impeccable `flat-type-hierarchy`, taste §4.3 |

**Added, because the screens were missing them** (impeccable `harden` and `onboard`):
- **Page rulers**, 0–100 across and down, with the selected icon (or the one being placed) marked in ink blue. It shows the coordinate rule itself: the readout's "34.52% across · 72.39% down" is now visible on the page edge. Edit mode only.
- **Agent, before the first instruction:** the room labels it can read on this page, taken from the PDF's text. Click one to add it to the instruction. This shows the user what the agent sees (ADR 0002).
- **Agent working:** its steps as it goes ("Read 10 room labels on page 1 · Found KITCHEN and MAIN ENTRANCE · Choosing where each fire extinguisher goes…") and a Stop button.
- **Agent failed** ("didn't answer within 30 seconds… your plan hasn't changed", Try again) and **scanned page** (no text layer, so it reads the drawing only and may miss small rooms).
- **Keyboard shortcuts sheet** (`?`, or the link under the icon types).
- **Rename in place** on the h1 (editor) and in the register row (dashboard).
- **Create flow:** upload progress at its true ratio ("0.7 of 1.2MB", Cancel upload), "This isn't a PDF" error, and the drop-over state for the whole panel.

**Gate after the pass:** taste lint 0 FAIL (the same 7 shadow WARNs, all on floating things); taste inspect 0 FAIL, 0 WARN on the dashboard, and one WARN on the editor and viewer (the grey well around the fitted page, defended as before). On the first-run dashboard, one WARN for the grey frame below a short panel: an empty register is short, and that space is the screen's one rest. impeccable detect: nested cards 0, and no other findings. No console errors and no horizontal overflow at 1440, 768 or 390.

## 7. Gate 0: independent critique of the template (29 Nov 2026)
Run with impeccable's method: two isolated reviewers. **A** did the design review (heuristics, the taste rubric, personas) and was told not to read this file, so its scores weren't anchored. **B** collected the detector and browser evidence. Neither built the template. The snapshot is in `.impeccable/critique/`.

| | First prototype of D | Template after the designer pass |
|---|---|---|
| Nielsen heuristics | 25 / 40 | **30 / 40** (Good) |
| Taste rubric | 6.6 / 10 | **6.9 / 10** (design 7, usability 6.5, creativity 7, content 7) |
| impeccable detect, rendered pages | 2 real findings | **0 findings** on 8 views; the in-page overlay found nothing |
| taste lint / inspect | 0 FAIL | 0 FAIL |

**Verdict (A):** "Authored at the centre, generic at the edges." The rulers and readout, the IS 16451 tiles, the icon schedule, the room-label chips and the IS 962 plans belong to this product. The chrome (grey frame, white panels, breadcrumb bar) could belong to any tool. Error recovery scored 4/4; help scored 2/4.

**Findings and what was done:**
| Finding | Severity | Done |
|---|---|---|
| Numbers that lie: the coverage note missed page 1; the sample promised "no icons yet" but opened with 9; "floors 1 to 4" was listed as 1 page | P1 | The note is now computed from the counts ("Pages 1 and 2 have a kitchen stove but no fire extinguisher"). The sample opens as a new, empty plan ("Created just now"). The register data is fixed |
| Suggestions could only be reviewed in the panel; on tablet the panel started closed | P1 | Selecting a suggested icon puts Accept and Reject in the readout (keys A and R), with the full room name and one solid ring. On tablet the panel opens when suggestions are waiting |
| Tablet widths cramped | P2 | Register: the icon column shrinks and names keep 180px. Editor: when the canvas is under 780px, the readout moves to the top (a container query), so it never hits the page/zoom bar |
| Rename hidden behind a tooltip | P2 | The title is a real button with a pencil on hover and focus, plus F2, and it's listed in the shortcuts |
| Phone viewer hard to read | P2 | Partly: clearer note ("View only on a phone. To edit, open this plan on a tablet or computer."), and the suggestion line is hidden. **Open:** tap the plan for a full-screen pinch-zoom view (Step 4) |
| Viewer's left panel was mostly empty | minor | The viewer has no left panel. Pages sit above the schedule in the side panel, and the plan gets the width |
| Save still enabled after saving; placing hint said twice; zero shown as "–" in one place and "0" in another | minor | Save is disabled until the next change; the readout hides while placing; zeros print as a grey "0" everywhere |

Still open, deliberately: the chrome is generic (A's main specificity point; product UI earns familiarity, so it stays unless Vishwa wants a bolder frame), help scores 2/4, there is no autosave, and there are no keys 1–6 yet (they're listed in the shortcuts sheet and get built in Step 3). The fixes above have **not** been re-scored. The next independent score comes at Gate 3, against the real editor.

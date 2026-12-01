# PDF Plan Creator — design brief

This is the brief for the frontend-design and impeccable setup in Step 0. Once the direction is chosen, add the final tokens (fonts, colours, spacing, motion) to the bottom of this file.

## 1. Who it's for and what they need

**Users:** homeowners, property managers, safety officers and contractors marking up a floor plan.

**What they're trying to do:** put the right symbols in the right places, accurately, without fighting the tool, then find the plan again later.

**What "good" feels like:** like a drafting table. The plan sits in the middle, the tools are close at hand, every drag lands exactly where you meant, and saving feels safe.

**Design principle:** the plan is the main thing on screen. The interface frames it and doesn't compete with it.

## 2. Features

### Required by the spec (must ship)
Upload a PDF (PDF only, ≤20MB; the spec says 5MB, raised for large floor plans), view it with page navigation, use six icons, drag to place, move and delete icons, save with a name, update without duplicates, list saved plans, reopen a plan with icons in the same spots.

### 2.1 Editor layout (agreed 2026-11-29, revised with option D the same day)
```
┌──────────────────────────────────────────────────────────────────────────┐
│ ◳ Plan Creator / Plans / Plan name [Unsaved changes]   ↶ ↷ │ ▣² [Save plan] │  top bar
├────────────┬────────────────────────────────────────────┬────────────────┤
│ Safety     │  ┌──────────────────────────────────────┐  │ Agent² Legend ✕│  side panel (collapsible)
│ icons      │  │                                      │  │                │
│ Home and   │  │          the plan page (white)       │  │ transcript and │
│ site       │  │          in a grey well              │  │ suggestions,   │
│────────────│  └──────────────────────────────────────┘  │ or the icon    │
│ Pages      │ [Sofa · Living / dining · 34.52% across …]│ schedule       │
│ thumbnails │                  [‹ Page 1 of 2 › − 100% + ⤢]│                │
└────────────┴────────────────────────────────────────────┴────────────────┘
```
- The plan gets most of the screen. The side panel collapses from the top bar (▣) and has its own ✕; the badge counts suggestions waiting.
- There is no status bar. The selected icon's readout (name, room, position) and the page and zoom controls float at the foot of the canvas.
- **768–1180px:** the side panel docks under the canvas and pushes it up, so it never covers the icon being reviewed. Undo and redo stay visible at every editing width.
- **Placing:** drag from the palette, or click an icon type to arm it, then click the plan; it stays armed for the next one until Esc. Keyboard: Enter on an icon type places it at the centre of the view, then the arrow keys nudge it.
- **Create flow:** Create New Plan → pick a PDF → a name box pre-filled from the file name → the editor opens. Errors appear in the same box ("This file is 23.8MB — the limit is 20MB").
- **Viewer:** the same screen in read-only mode (no icon palette or Save), with **Edit Plan** and **Back to Dashboard**.
- **Screen sizes:** designed for tablet and desktop (768px and up). Below 768px, the dashboard and viewer work, and the editor shows the plan read-only with one line: "View only on a phone. To edit, open this plan on a tablet or computer." (the prototype's wording) Phone editing is v2.
- **Dates** are written the Indian English way: "29 Nov 2026".

### Expected in any canvas editor (people notice when these are missing)
- **Undo / redo** (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z). Keep the history in the data model, not the canvas.
- **Keyboard:** Delete/Backspace removes the selected icon, Esc deselects, arrow keys nudge (Shift+arrow nudges further).
- **Zoom and pan:** fit-to-width, +/−, Ctrl+scroll to zoom, Space+drag to pan.
- **Alignment guides** while dragging near another icon (hold Ctrl/Cmd to turn snapping off).
- **Unsaved-changes dot** next to the plan name, and a warning before leaving with unsaved changes.
- **Clear errors:** "This file is 23.8MB — the limit is 20MB" rather than "Upload failed".
- **Empty, loading and error states** designed for every screen, not left blank.

### Specific to floor plans (makes it feel made for the job)
- **Safety icons follow the official Indian standard:** India adopted ISO 7010 unchanged as **IS 16451:2023** (safety colours per IS 9457). Fire-fighting equipment is a red square with a white symbol, and first aid is a green square with a white cross. We draw our own SVGs in that convention; we don't copy the standard's artwork. People already recognise these signs. Everyday icons (sofa, TV, stove, parking) use a calm neutral ink style so the safety icons stand out. See ADR 0004.
- **Our sample floor plans follow IS 962:1989** (Indian code for architectural drawings): metric, a stated scale such as 1:100, a north point, and room labels in capitals using Indian room names (LIVING, KITCHEN, BEDROOM, TOILET, POOJA, BALCONY, UTILITY, CAR PARKING).
- **Legend panel = the icon schedule:** one table for the whole plan, a row per icon type and a column per page plus Total, with the current page's column in ink blue. Past 3 pages the panel is too narrow for a column each, so it shows the page on screen and Total. Suggested icons are not counted until accepted. This is the only place per-type counts appear.
- **Page thumbnails** with a small icon count on each one.
- **Gentle coverage hint:** if a page has a kitchen stove but no fire extinguisher, show a quiet, dismissible note. It's useful and never nags.
- **Plan cards on the dashboard:** a thumbnail of page 1, name, date and icon count.
- **Suggested icons (Step 5):** icons the agent proposes show as suggested (dashed outline) until accepted. In the Agent tab, each agent reply lists its suggestions with **Accept all / Reject all**; on the plan, clicking a suggested icon accepts or removes just that one. A whole agent reply undoes in one step. Only accepted icons are saved: if suggestions are still pending, the save dialog says "2 suggestions not accepted will be discarded" and offers **Accept all and save**. The chat isn't saved with the plan.
- **The agent asks instead of guessing:** when a room can't be found, the reply is a question in the chat ("I can't find a kitchen on this page — where is it?"), never a random placement.

### Not allowed (out of scope)
Icon rotation or resizing, drawing tools, PDF export, logins.

## 3. Avoiding AI slop

Common giveaways that a UI was generated by AI:
- purple-to-blue gradients, gradient text, glassy cards everywhere
- Inter, Roboto or Arial used with no thought behind it
- everything centred, identical rounded cards, default 8px spacing everywhere
- emoji as icons, a fake "✨ AI-powered" badge, filler copy and placeholder names ("John Doe", "Acme")
- shadows and hover effects on everything

What to do instead:
- **Pick one clear direction and commit to it.** A good starting point for this app is a *drafting table*: a warm paper-tone canvas area, crisp ink-coloured lines and text, one accent colour, and the safety colours above. The frontend-design process should test this against at least two alternatives before choosing.
- **Typography with intent:** a characterful but very readable UI typeface, plus a monospace or technical face for small labels such as coordinates, page numbers and counts. Use tabular numbers for any counts.
- **A real spacing and type scale** stored as tokens (CSS variables), used everywhere.
- **Custom SVG icons drawn as one set:** same stroke weight, same corner style, same grid. No mixing icon libraries.
- **Copy written for this domain:** "Place a fire extinguisher", "Plan saved", "Page 2 of 3". Short and specific.
- **Accessibility from the start:** keyboard access to everything, visible focus rings, colour contrast that meets WCAG AA, and labels on icon buttons. Never use colour as the only signal; the safety icons have distinct symbols too.

## 4. Making people want to come back (honestly)

The aim is that people come back because the tool is good, not because it tricks them.
- **Attractive things feel easier to use** (the aesthetic-usability effect), so polish matters. It still can't cover real usability problems.
- **Speed:** respond to every action in under ~400ms (the Doherty threshold). Optimistic UI: an icon appears the instant it's dropped, and saving happens in the background with clear status.
- **Make the end feel good** (the peak-end rule): the save moment is the high point of a session. Give it a small, satisfying confirmation, like the plan card on the dashboard updating with its new count.
- **Forgiving:** undo everywhere, and no destructive action without a way back. Deleting a plan asks for confirmation; deleting an icon doesn't, because undo covers it.
- **Small moments of delight:** a dropped icon settles into place with a subtle ink-stamp feel; the empty dashboard has a warm, well-drawn illustration and one clear action.
- **No dark patterns:** no fake urgency, no nagging, no confirm-shaming.

## 5. Motion, animation and 3D

### When to animate (based on Emil Kowalski's rules)
- **How often will someone see it?** Things that happen hundreds of times a session (keyboard shortcuts, nudging, tool switching) get **no animation**. Occasional things (opening a dialog, a save confirmation, entering a screen) can animate.
- **Durations:** button press feedback ~100–160ms, small UI (tooltips, dropdowns) ~150–250ms, dialogs and panels up to ~300ms. Nothing in the editor goes over ~300ms.
- **Easing:** ease-out for things entering or leaving, ease-in-out for things moving on screen, never ease-in for UI. Use custom curves stored as tokens, e.g. `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- **Respect `prefers-reduced-motion`:** swap movement for a simple fade, or turn it off.
- Animate only `transform` and `opacity` wherever possible.

### Which tool for which job (use the simplest that works)
1. **CSS transitions:** hovers, focus, simple state changes.
2. **motion-v (Motion for Vue):** component enter/exit (`AnimatePresence`), dialogs, list changes, layout animations. Declarative and tied to Vue state.
3. **GSAP:** choreographed sequences such as the dashboard entrance or the Flip transition from a plan card into the editor. GSAP and all its plugins are free, including for commercial use. In Vue, create animations in `onMounted` inside `gsap.context(…, rootRef)` and call `ctx.revert()` in `onUnmounted`.
4. **Konva's own tweens:** animating icons on the canvas (the drop "settle", the AI-suggestion pulse). Don't use DOM animation libraries on canvas shapes.
5. **TresJS (Three.js for Vue), optional:** if any 3D is used, keep it out of the editor. A good place is the dashboard's empty state or a small hero: for example a stylised floor plan lifting into simple 3D walls. Lazy-load it, give it a static fallback, and turn it off under reduced motion. It's a stretch goal, not a requirement.

### Never
- Motion that delays the user (they should never wait for an animation to finish before they can act).
- Bouncy or springy motion inside the editor; it feels imprecise for a measuring tool.
- Parallax or scroll-jacking in a work tool.

## 6. Review checklist (every UI task)
- [ ] Screenshots at 375 / 768 / 1440px look intentional, with nothing cramped or overflowing (at 375 the editor shows its read-only note)
- [ ] No console errors
- [ ] Keyboard-only run-through works (Tab, Enter, Esc, Delete, arrows)
- [ ] Reduced-motion mode checked
- [ ] impeccable `/audit` and web-design-guidelines review done and fixes applied
- [ ] Empty, loading and error states exist for this screen
- [ ] Copy is specific to this app, with no placeholders

## 7. Final tokens (locked 29 Nov 2026: option D, framed sheet)
The source of truth is `docs/design/prototypes/shared/tokens.css`; Step 3 copies it to `frontend/src/styles/tokens.css`. Light theme only for v1.
- **Typeface:** IBM Plex Sans 400/500/600, nothing else (no monospace). Tabular figures for every count, date and position.
- **Type sizes:** 12 small labels and ruler numbers · 13 meta, readouts and save status · 14 body · 16 titles (panel and dialog headings) · 20 the top bar h1 (the plan's name, or Plans). Nothing below 12px.
- **Colour:**
  - Surfaces: frame `#f5f6f7`, panel `#ffffff`, well `#eceef0`, hover `#f4f6f8` / `#e8eaec`.
  - Lines: border `#e3e5e8`, rule `#eef0f2`, control `#cdced1`, page edge `#dcdfe3`.
  - Text: `#131416`, muted `#5d5f62`, faint `#6b6e72` (all AA on white).
  - **One data hue, drawing-ink blue `#24589e`** (tint `#e8eef7`): selection, suggested icons, the ruler marks, the current page's column in the schedule, focus ring, count badges. Navigation and current rows use the neutral `#e8eaec`, never the blue.
  - Safety icons only: IS 16451 red `#b3261e` and green `#1d7348`.
  - Status: danger `#b3261e` (tint `#fbeceb`); unsaved dot `#a35c00` with words `#7a3d00`; saved check and words `#13502f`. Status is words with a mark, not a pill.
  - Primary button is near-black `#131416`; there is one primary per screen.
- **Spacing:** 4px base: 4, 8, 12, 16, 20, 24, 32, 48. Frame margin 8, gap between panels 12, top bar 52.
- **Radius:** four, each with one job: 14 panels and dialogs, 10 boxes inside panels and floating controls, 6 buttons/inputs/rows, 3 safety tiles, page thumbnails and room-label tags. Only count badges are fully round.
- **Elevation:** resting things have no shadow. Floating controls and menus: `0 2px 6px rgba(19,20,22,.06)`. Dialogs and the save confirmation: `0 12px 32px rgba(19,20,22,.16)` over a `rgba(19,20,22,.32)` scrim.
- **Motion:** feedback only. Press 100ms, hover and small UI 150ms, dialog and confirmation 200ms; ease-out `cubic-bezier(.23,1,.32,1)`, ease-in-out `cubic-bezier(.77,0,.175,1)`. Nothing animates on page load; reduced motion turns all of it off.

## 8. Direction options (Step 0)
Three layout and visual options are shown side by side on one artboard page so Vishwa can compare them before picking one. Link: https://claude.ai/artifact/32DQMB3XzdKrHVNunGzUVf (private until shared). The source is kept in `docs/design/step0-artboard/`, including `plan.svg`, the sample IS 962-style 2BHK plan the boards use. Once an option is picked, record it in §7 and note what was taken from the other options.

**Review (29 Nov 2026):** A–C read as generated (my scores 5.0, 4.0, 5.5). A fourth option, **D · Framed sheet**, was built and **Vishwa locked it**. An independent critique (impeccable's dual-agent method plus taste's app-screen rubric) then scored D at **25/40 and 6.6/10**, not the 8.0 I had given my own work, and its findings were fixed in the template below. Details: `docs/design/step0-review.md`.

| Option | Layout | Look |
|---|---|---|
| **A · Drafting Table** | The agreed three-column layout: icon types + pages on the left, plan in the centre, Agent/Legend tabs on the right | Warm paper, ink, one drafting-blue accent; Instrument Sans + JetBrains Mono |
| **B · Night Studio** | Full-bleed plan with floating docks: icon dock on the left, page strip bottom-left, floating Agent card on the right | Graphite chrome, amber accent; Space Grotesk + IBM Plex Mono |
| **C · Site Survey** | Icon types as a labelled toolbar under the top bar; page rail on the left; Legend and Agent both visible on the right | Off-white, black ink, safety-yellow accent with a hazard stripe; Archivo + DM Mono |

## 9. The page template (every screen follows it)
**v1, frozen 29 Nov 2026** after Gate 0 (independent critique 30/40, 6.9/10; `docs/design/step0-review.md` §7). Changing it means editing this section first and saying why.

Changes since v1:
- 1 Dec 2026: a disabled primary button (Save plan with nothing to save, Creating…) is muted text on `--raised` with a `--border` edge, about 6:1. It was white on `--control`, 1.6:1: unreadable, and a contrast FAIL at Gate 4.

The reference implementation is `docs/design/prototypes/shared/` (`tokens.css`, `ui.css`, `icons.svg`), used by every prototype screen. In Step 3 these become one `AppShell.vue` plus small components, and no screen styles itself outside the tokens.

### The frame
```
┌ top bar 52px ── mark / breadcrumb / h1 · status ·················· [tools] │ [secondary] [ONE primary] ┐
│ body: panels on the frame ground, 8px from the window edge, 12px apart                                  │
│   single layout:  [ one white panel ]                         → Dashboard                               │
│   three layout:   [ left 248 ][ canvas well ][ side 336 ]     → Editor, Viewer                           │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
1. **Top bar:** the mark always links to Plans. The breadcrumb ends in the page's **h1** (every screen has exactly one). The save status sits after the h1 as words with a mark (● Unsaved changes, Saving…, ✓ Saved at 14:32, ● Not saved), never a pill. Page actions sit on the right: tools, a divider, secondary actions, then **one** primary.
2. **Body:** white panels with 1px borders and 14px corners on the grey frame. Never a bordered box inside a bordered box: inside a panel, group with rules, whitespace or the well colour.
3. **Floating things** (canvas controls, menus, dialogs, the save confirmation) are the only things with shadows. The save confirmation drops from the Save button it answers (top right), not a toast at the bottom.
4. **States live in the panel they replace, and the panel keeps its title.** First run puts the first action where the rows will appear (the dashboard: drop a PDF, or open the sample plan); errors are one sentence and Try again inside the panel; loading shows the real layout with grey bars, not a spinner. A panel is as tall as its content: no blank band under a short list.
   Inside a panel, groups are ruled rows (the register, the schedule, suggestion lists), never boxes.
5. **Dialogs** are native `<dialog>`: title, one sentence saying what happens, then buttons on the right: quiet Cancel on the left, the primary (or danger) on the far right with focus.
6. **Words** come from GLOSSARY.md: Page (never Sheet), Icon type, Suggested icon. Buttons say what they do ("Delete plan", "Accept all and save").
7. **Screen sizes:** ≥1181 full layout; 768–1180 the side panel docks under the canvas (open when suggestions are waiting); <768 view-only, panels stack, top-bar actions move into the page. Canvas overlays respond to the canvas's own width (a container query), not the window's.

### Screens and their states
| Screen | Prototype | States (add `?state=` / `?dialog=`) |
|---|---|---|
| Dashboard: the drawing register of saved plans (thumbnail, name, pages, safety tally, created, last saved, View / Edit / ⋯), ending in the drop line | `prototypes/dashboard/` | `empty` (first run with the sample plan), `loading`, `error`, `menu`, `rename`, `dropping`; dialogs `create`, `create-uploading`, `create-error` (too big), `create-notpdf`, `delete` |
| Editor (page rulers 0–100 mark the selected icon) | `prototypes/editor/` | `placing`, `saving`, `saved`, `save-failed`, `rename`, `loading`; `?select=10` (a suggested icon selected: Accept/Reject in the readout); `?plan=sample` (a new plan from the sample, no icons); agent `agent-empty` (room labels it can read), `agent-thinking` (its steps, Stop), `ask`, `agent-error`, `agent-scanned`; dialogs `save`, `leave`, `keys` (also the `?` key); `?panel=closed`, `?tab=legend` |
| Viewer (the editor, read-only; no left panel, pages above the schedule) | `prototypes/editor/?mode=view` | phone layout below 768px |

Serve the prototypes with `python3 -m http.server 8731` in `docs/design/prototypes/` (the shared icon sprite does not load from `file://`).

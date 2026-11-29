# PDF Plan Creator — design brief

This is the brief for the frontend-design and impeccable setup in Step 0. Once the direction is chosen, add the final tokens (fonts, colours, spacing, motion) to the bottom of this file.

## 1. Who it's for and what they need

**Users:** homeowners, property managers, safety officers and contractors marking up a floor plan.

**What they're trying to do:** put the right symbols in the right places, accurately, without fighting the tool, then find the plan again later.

**What "good" feels like:** like a drafting table. The plan sits in the middle, the tools are close at hand, every drag lands exactly where you meant, and saving feels safe.

**Design principle:** the plan is the main thing on screen. The interface frames it and doesn't compete with it.

## 2. Features

### Required by the spec (must ship)
Upload a PDF (PDF only, ≤5MB), view it with page navigation, use six icons, drag to place, move and delete icons, save with a name, update without duplicates, list saved plans, reopen a plan with icons in the same spots.

### 2.1 Editor layout (agreed 2026-11-29)
```
┌──────────────────────────────────────────────────────────────────────┐
│ ← Plans   Plan name ●   ↶ ↷          − 100% + Fit           [ Save ] │  top bar (● = unsaved)
├────────────┬────────────────────────────────────────┬────────────────┤
│ ICON TYPES │                                        │ Agent | Legend │  right panel, collapsible
│ (six)      │            the floor plan              │                │
│────────────│            (the main thing)            │ chat, or       │
│ PAGES      │                                        │ per-page icon  │
│ thumbnails │                                        │ counts         │
│ + counts   │                                        │                │
├────────────┴────────────────────────────────────────┴────────────────┤
│ Page 1 of 2                                   Selected: x 35.20  y 45.10 │  status bar (monospace, tabular)
└──────────────────────────────────────────────────────────────────────┘
```
- The plan gets most of the screen. Collapsing the right panel gives it more room.
- **Create flow:** Create New Plan → pick a PDF → a name box pre-filled from the file name → the editor opens. Errors appear in the same box ("This file is 7.2MB — the limit is 5MB").
- **Viewer:** the same screen in read-only mode (no icon palette or Save), with **Edit Plan** and **Back to Dashboard**.
- **Screen sizes:** designed for tablet and desktop (768px and up). Below 768px, the dashboard and viewer work, and the editor shows the plan read-only with one line: "Editing needs a larger screen." Phone editing is v2.
- **Dates** are written the Indian English way: "29 Nov 2026".

### Expected in any canvas editor (people notice when these are missing)
- **Undo / redo** (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z). Keep the history in the data model, not the canvas.
- **Keyboard:** Delete/Backspace removes the selected icon, Esc deselects, arrow keys nudge (Shift+arrow nudges further).
- **Zoom and pan:** fit-to-width, +/−, Ctrl+scroll to zoom, Space+drag to pan.
- **Alignment guides** while dragging near another icon (hold Ctrl/Cmd to turn snapping off).
- **Unsaved-changes dot** next to the plan name, and a warning before leaving with unsaved changes.
- **Clear errors:** "This file is 7.2MB — the limit is 5MB" rather than "Upload failed".
- **Empty, loading and error states** designed for every screen, not left blank.

### Specific to floor plans (makes it feel made for the job)
- **Safety icons follow the official Indian standard:** India adopted ISO 7010 unchanged as **IS 16451:2023** (safety colours per IS 9457). Fire-fighting equipment is a red square with a white symbol, and first aid is a green square with a white cross. We draw our own SVGs in that convention; we don't copy the standard's artwork. People already recognise these signs. Everyday icons (sofa, TV, stove, parking) use a calm neutral ink style so the safety icons stand out. See ADR 0004.
- **Our sample floor plans follow IS 962:1989** (Indian code for architectural drawings): metric, a stated scale such as 1:100, a north point, and room labels in capitals using Indian room names (LIVING, KITCHEN, BEDROOM, TOILET, POOJA, BALCONY, UTILITY, CAR PARKING).
- **Legend panel:** a live count per icon type for each page ("Page 1: 2 fire extinguishers, 1 first aid").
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

## 7. Final tokens (fill in after Step 0)
- Typefaces:
- Colour tokens (light/dark):
- Spacing scale:
- Radius:
- Motion tokens (durations, easings):

## 8. Direction options (Step 0)
Three layout and visual options are shown side by side on one artboard page so Vishwa can compare them before picking one. Link: https://claude.ai/artifact/32DQMB3XzdKrHVNunGzUVf (private until shared). The source is kept in `docs/design/step0-artboard/`, including `plan.svg`, the sample IS 962-style 2BHK plan the boards use. Once an option is picked, record it in §7 and note what was taken from the other options.

**Review (29 Nov 2026):** after a senior review and automated anti-slop checks, A–C scored 5.0, 4.0 and 5.5 out of 10 and read as generated. A fourth option, **D · Framed sheet**, scored 8.0 with 0 failures at 1440/768/390 and is recommended. Its full design list (fonts, colours, icons, layout, signature element) is in `docs/design/step0-review.md`, and the working prototype is `docs/design/prototypes/editor/index.html`. The artboard's bottom row shows D.

| Option | Layout | Look |
|---|---|---|
| **A · Drafting Table** | The agreed three-column layout: icon types + pages on the left, plan in the centre, Agent/Legend tabs on the right | Warm paper, ink, one drafting-blue accent; Instrument Sans + JetBrains Mono |
| **B · Night Studio** | Full-bleed plan with floating docks: icon dock on the left, page strip bottom-left, floating Agent card on the right | Graphite chrome, amber accent; Space Grotesk + IBM Plex Mono |
| **C · Site Survey** | Icon types as a labelled toolbar under the top bar; page rail on the left; Legend and Agent both visible on the right | Off-white, black ink, safety-yellow accent with a hazard stripe; Archivo + DM Mono |

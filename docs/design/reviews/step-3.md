# Step 3 design review: the editor

30 Nov 2026 · branch `step-3-editor` · screen: `/plans/:id/edit` at 1440, 1024, 768 and 390.

## Scores

| Rubric | Score | Who gave it |
|---|---|---|
| Nielsen's 10 heuristics (impeccable `critique`) | **28 / 40** | Independent reviewer (a fresh agent that did not build the editor, given the rubric and the URL) |
| Taste rubric (design 7 · usability 6 · creativity 7 · content 7) | **6.7 / 10** | Same independent reviewer |
| taste `inspect --app` | 0 FAIL, 2 WARN | Tool (after the fixes below) |
| impeccable `detect` | 0 findings | Tool |
| taste `lint --app` (editor files) | 0 FAIL, 0 WARN | Tool |

Heuristics: system status 2 · real-world match 3 · user control 3 · consistency 3 · error prevention 2 · recognition 3 · efficiency 3 · minimalism 3 · error recovery 3 · help 3.

The scores are for the editor as reviewed, before the fixes; nobody has re-scored it since. Step 0's prototype scored 30/40 and 6.9/10. The reviewer's main reason for the lower usability score was the zoom problem (P1 1 below), which is now fixed.

## What the reviewer found, and what happened

| # | Finding | Outcome |
|---|---|---|
| P1 1 | Zoomed in, the page/zoom bar and readout scrolled away with the page (they sat inside the scrolling well) | **Fixed.** The well stays still and an inner scroller moves the page. e2e checks both stay inside the frame after zoom and Space+drag |
| P1 2 | Enter placed an icon but didn't select it, so the arrows couldn't nudge it (DESIGN §2.1) | **Fixed.** Enter, on an icon type or while one is armed, places at the centre of the view, selects it and stops placing |
| P1 3 | Keyboard focus on plan icons was invisible | **Fixed.** Tabbing onto an icon selects it, so its blue ring shows |
| P1 4 | Edits are lost with no warning | **Fixed for now.** "Unsaved changes" shows beside the title once anything changes, and closing or reloading the tab asks first. The in-app "Leave without saving?" dialog and Save itself come in Step 4 |
| P1 5 | The Agent tab opened first, as a 336px placeholder | **Fixed.** The editor opens on Legend until the agent exists (Step 5) |
| P2 | Readout didn't follow a drag | **Fixed.** It shows the live position |
| P2 | "place a tv" | **Fixed.** "a TV" |
| P2 | Rulers scroll out of view when zoomed | **Deferred** to Step 4 polish: pinning them to the well edges needs the rulers to track scroll |
| P2 | No room name in the readout | **Deferred** to Step 5: room names come from the PDF text layer (ADR 0002) |
| P2 | Ghost chip "60.03% · 29.92%" vs readout "% across · % down" | **Kept.** The chip copies the prototype, where it also carries the room name |
| P3 | Zoom buttons lacked `aria-keyshortcuts` and titles | **Fixed** |
| P3 | Placing hint not announced | **Fixed** (`role="status"`) |
| P3 | Tabs had no arrow keys | **Fixed** (← →, roving tabindex) |
| P3 | "Pg 1", zeros in the current column, no phone Back button, page not in the URL, no 1–6 hints on the palette | **Kept for now.** "Pg" and the zeros copy the frozen template; the phone has the Plans breadcrumb; the others are noted for Step 4 polish |

## Also fixed from the two code reviews (standards, spec)

- Alignment guides while dragging, with snapping; Ctrl/⌘ turns it off (FEATURES.md, Step 3: it had been missed).
- Space stuck down after switching windows; releasing Space before the mouse button placed an icon; a middle-button pan selected the icon under it.
- A page that fails to draw now says "This page can't be shown" with Try again (it stayed blank).
- Undo and redo go to the page they change.
- A slow first load can no longer replace a newer one.
- Duplicates removed: one drag type, one "is typing" check, one 0–100 / 4-decimal rule (`keepOnPage`).
- DESIGN.md, FEATURES.md and AGENTS.md now match the code: the phone note's wording, the schedule past 3 pages, room names in Step 5, positions "as displayed".

# Step 7 design review: the taste pass (#25)

9 Dec 2026 · branch `step-7-extras` · every screen: `/` (and the New plan dialog), `/plans/:id` (viewer), `/plans/:id/edit` (editor, its tabs, dialogs and the find box), at 1440, 768 and 390, and the viewer also at 1024, 1180 and 1181.

## Scores

| Rubric | Score | Who gave it |
|---|---|---|
| Nielsen's 10 heuristics (impeccable `critique`) | **31 / 40** at 1181px and wider; **24 / 40** for the viewer at 768–1180 (the P0 below) | Independent reviewer (a fresh agent, given the rubric and the URLs) |
| impeccable `detect` | 0 findings on `/`, `/plans/834`, `/plans/834/edit` | Tool (reviewer, then again after the fixes) |
| taste `inspect --app` after the fixes | 0 FAIL on all three; the only WARN is dev-server (the `panel-void` WARN of Steps 3–5 is gone) | Tool |
| taste `lint --app` (changed files) | 0 FAIL, 2 WARN (the shadows from before) | Tool |
| Console | 0 errors, 0 warnings on every screen and width | Reviewer, then me |

Heuristics (wide screens): status 3 · real-world match 3 · control 4 · consistency 3 · error prevention 3 · recognition 3 · flexibility 3 · minimalism 3 · error recovery 3 · help 3. The scores are for the screens as reviewed, before the fixes below; Step 5 scored 29/40.

## What the critique found, and what happened

All fixed in the prototype first (`docs/design/prototypes/`), then in Vue, each with a test.

| Finding | Outcome |
|---|---|
| **P0:** the viewer at 768–1180px drew the plan about 120px wide in the palette's column and hid the Legend. The editor's closed-panel columns won over the viewer's rule, and the viewer started "closed" on a tablet | **Fixed:** the viewer's panel is always open (it has no toggle; the prototype already did this), and its tablet rule now wins (`html[data-mode="view"] .app .body--three`) |
| **P2:** keys 1–6 choose six types, but nothing on the palette shows which | **Fixed:** the number sits at the end of each of those six rows, where the drag grip appears on hover. The keys stay the spec's six (renumbering to palette order would shift whenever your own icon types appear at the top) |
| **P2:** the viewer's Download PDF sat after the primary Edit plan | **Fixed:** Back to plans · Download PDF · Edit plan |
| **P2:** the dashboard's red and green tiles say what they count only to screen readers | **Fixed:** the same words on hover (`title`). Counting all six safety types would need new tile pictures; not done |
| P3: the editor's title at 390 cut mid-letter | **Fixed:** it ends in "…" (phone rule only; a first try shortened it on wide screens too, caught on the screenshots) |
| P3: Cancel bordered in New plan, quiet in every other dialog | **Fixed:** quiet, on the left (DESIGN.md §9.5) |
| P3: a cleared name box still said "From the file name…" | **Fixed:** "Give the plan a name." |
| P3: "saved Today, 18:38" mid-sentence on the phone dashboard | **Fixed:** "saved today, 18:38" |
| P3: "Fire alarm call point" wraps in the 184px palette at 768 | **Fixed:** rows may grow to two lines there (min-height 40px) |

The reviewer's "what works": the editor at 1440 (rulers that mark the selected icon, the readout with its room), honest saving (the unsaved mark, the Download and Leave dialogs), specific errors with a way forward, the Agent tab's room-label chips, the phone views.

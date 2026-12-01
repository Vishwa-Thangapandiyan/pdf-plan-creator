# Step 4 design review: dashboard, create flow, viewer, saving

1 Dec 2026 · branch `step-4-screens` · screens `/`, `/plans/:id`, `/plans/:id/edit` (saving) at 1440, 1024, 768 and 390.

## Scores

| Rubric | Score | Who gave it |
|---|---|---|
| Nielsen's 10 heuristics (impeccable `critique`) | **29 / 40** | Independent reviewer (a fresh agent, given the rubric and the URLs) |
| Taste rubric (design 7 · usability 7 · creativity 6.5 · content 7.5) | **6.95 / 10** | Same independent reviewer |
| taste `inspect --app` | 0 FAIL on every screen after the fixes; WARNs: dev-server; `hero-void` on a short register (by design since Step 0); `panel-void` (the editor well's bottom padding) | Tool |
| impeccable `detect` | 0 findings on every screen | Tool |
| taste `lint --app` | 0 FAIL, 0 WARN | Tool |

Heuristics: status 3 · real-world match 3 · control 3 · consistency 3 · error prevention 3 · recognition 3 · flexibility 3 · minimalism 3 · error recovery 3 · help 2. The scores are for the screens as reviewed, before the fixes below; Step 3's editor scored 28/40 and 6.7/10.

## What the reviews found, and what happened

| Finding | Outcome |
|---|---|
| Phone viewer: no tap-to-zoom (FEATURES.md) | **Deferred to Step 6.** Phones are view-only; the browser's own pinch zoom works (the viewport doesn't block scaling) |
| Dashboard rename: blank name sent, focus lost, error not in danger colour | **Fixed:** checked before sending, field stays focusable (readonly), refocused, danger colour |
| Focus lost after delete, and after a file error is replaced | **Fixed:** focus goes to the "Saved plans" heading; to the name field once a good file is in |
| Save-failed note covers the side panel's tabs | **Fixed:** it can be hidden (✕); "Not saved" stays beside the title |
| Two renames behave differently | **Kept, explained:** the dashboard renames at once (PATCH, name only); the editor's name is saved with the plan, and its field now says so to screen readers |
| "Saving…" twice | **Fixed:** the button keeps its name |
| ⋯ menu without arrow keys, stays open on Tab | **Fixed** |
| Error copy lost the prototype's reassurance; "Sept"; page count in "Plan saved"; straight apostrophes | **Fixed** |
| Page count in the New plan dialog; the drop overlay can't name the file | **Deferred** (needs PDF.js to read the file first) / **can't**: browsers hide the file until it's dropped |
| No status for an unchanged plan | **Kept:** nothing to report is the quiet default |

## Also fixed from the code reviews (standards, spec)

- Dashboard rename could undo an editor's save: new name-only `PATCH /api/plans/:id`.
- "Leave site?" on a plan that never opened; edits left behind showing in the viewer, and a leave that stopped asking; a double click on Save and leave; Ctrl+S mid-rename.
- A second Esc during upload closed the dialog but not the upload; server file errors shown on the name; a late file check overwriting a newer one; too-big wording differing from the server's.
- Esc during Deleting…; a renamed plan not moving to the top.
- One PDF.js worker for all thumbnails, not one per row.
- The disabled primary button (1.6:1) fixed in the template itself (DESIGN.md §9 "Changes since v1").

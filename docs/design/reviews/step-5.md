# Step 5 design review: the Agent tab

6 Dec 2026 · branch `step-5-agent` · screens `/plans/:id/edit` (the Agent tab, suggestions on the plan, the pages list) and `/` (the sample offer and its credit), at 1440, 768 and 390.

## Scores

| Rubric | Score | Who gave it |
|---|---|---|
| Nielsen's 10 heuristics (impeccable `critique`) | **29 / 40** | Independent reviewer (a fresh agent, given the rubric and the URLs) |
| Taste rubric (design 7 · usability 7 · creativity 7 · content 7) | **7.0 / 10** | Same independent reviewer |
| impeccable `audit` of the Agent tab (a11y 3 · performance 3 · theming 3 · responsive 3 · integrity 3) | **15 / 20** | Same independent reviewer |
| taste `inspect --app` | 0 FAIL on every screen; WARNs: dev-server; `panel-void` (the editor well's bottom padding, as since Step 3) | Tool |
| impeccable `detect` | 0 findings on every screen | Tool |
| taste `lint --app` (Step 5 files) | 0 FAIL, 2 WARN (the same two as Step 4) | Tool |
| Console | 0 errors, 0 warnings (dashboard, editor on the 3-floor plan, editor on the picture-only sample) | Reviewer |

Heuristics: status 3 · real-world match 3 · control 3 · consistency 3 · error prevention 3 · recognition 3 · flexibility 2 · minimalism 3 · error recovery 3 · help 3. The scores are for the screens as reviewed, before the fixes below; Step 4 scored 29/40 and 6.95/10.

The reviewer ran the live agent: a kitchen and a home-office icon from page 1 of the 3-floor plan (one landed on page 3; clicking its row went there), a room that doesn't exist (a question with three rooms to pick, in 2 s), Stop, and the picture-only sample (the scan note, then two sensible placements in 20 s).

## What the reviews found, and what happened

Design review (critique and audit) and web-design-guidelines:

| Finding | Outcome |
|---|---|
| P1: suggested icons sit on the room label ("K▮N"), hiding it | **Fixed in the tool's description:** near a label means about 5 below or above it, never on it. Measured by the eval re-run (`docs/evals/agent-scores.md`) |
| The model's "I placed…" under the app's "Suggested 1 fire extinguisher…": a repeat, and "placed" for a suggestion | **Fixed:** the model's sentence shows only when there's nothing to confirm |
| "Read 19 labels on page 1" beside 9 room chips | **Fixed:** "Read 9 room labels on page 1" |
| Room chips for page 1 only, while the agent reads all 3 pages | **Deferred to #25** (the design pass): chips grouped by page need each page's text read first. The scope line already says the agent reads every page, and it finds the home office on page 3 by itself |
| An old "Rejected 1 fire extinguisher" note stays under the next exchange | **Fixed:** sending clears it |
| Pages list: no sign of a suggestion waiting on another page | **Fixed:** "1 suggestion" in suggestion blue under that page |
| Save turns primary and Undo active as soon as suggestions arrive | **Kept, explained:** Save with suggestions waiting opens "Accept all and save / Save without them" (they'd be lost otherwise); one Ctrl+Z takes back a whole reply. Both are tested |
| Stop empties the instruction box | **Fixed:** what was typed comes back after Stop or an error |
| Sample credit not shown in the editor | **Kept:** the credit is beside the offer on the dashboard, where the plan is given out; the plan keeps its name "2BHK bungalow (sample)". Revisit with export (#24), which copies the plan out of the app |
| Phone (390): "Unsaved changes" and Save hidden | **Kept:** phones are view-only by design since Step 4 |
| 768: a blank band below Pages | **Kept:** the `panel-void` WARN, the same since Step 3 |
| Instruction label visually hidden | **Kept:** the composer pattern; the label is read by screen readers, and the panel's scope line and room chips sit above it |
| ✓ and ✕ 2px apart (32px targets) | **Fixed:** 8px apart |
| Placeholders without "…"; textarea without `name`/`autocomplete` | **Fixed** |
| A long room label could push Accept and Reject out of the row | **Fixed:** the name wraps (`min-width: 0`) |
| Buttons in sentence case, not Title Case (guidelines) | **Kept:** the house style (DESIGN.md) is sentence case throughout |

## Also fixed from the code reviews (standards, spec)

- The agent could name the kitchen and put the icon anywhere on the page (spec §11.4: "ask… rather than place an icon randomly"): an icon more than 35% of the page from its room's label is refused, and the model is told to place it inside the room or ask. 35 comes from the test plans: no point in a room is farther than 33 from its label.
- A moved suggestion kept the agent's "KITCHEN · at the entrance": moving it drops both; its row says "where you moved it".
- `scripts/try-agent.mjs`, the learn doc's "Try it", crashed since the agent started reading every page: fixed and run.
- "Room name" in the prompt, comments and UI copy → "room label" (GLOSSARY).
- `AGENTS.md` showed the spec's one-reply format; it now shows the tool calls the agent really makes, with the same fields.
- `12-agent-code.md` had 8 sections and 11 questions: split into `12-agent-code.md` (tools, loop, checks, SDK) and `15-agent-at-work.md` (the tab, every page, thinking, the eval), with Python for `rooms.js` and the SDK runner's question-stop.
- The 499 "Stopped." added to `docs/learn/API.md`; one "no page" message shared by the loop and the checks.

Kept, with reasons: one exchange shown at a time (the plan is the record: accepted icons stay on it, and the badge and pages list show what's waiting); `{"sample": "drawn"}` stays public (the end-to-end tests need a 2-page plan with text); `EditorView.vue` still holds the agent's wiring (splitting it is a refactor for Step 6).

# Workflow: the order we build and check things in

Committed 29 Nov 2026. This file is the plan and the progress tracker: which step we are on, its tasks, and the gate that closes it. *How* each task is done (the task loop) and *how* work is evaluated (the gates) are in `AGENTS.md`.

## The order of events

```mermaid
flowchart LR
  S0["Step 0<br/>Design template"] --> G0{{"Gate 0<br/>independent critique<br/>+ Vishwa's OK"}}
  G0 --> S1["Step 1<br/>Foundation"] --> G1{{Gate 1}}
  G1 --> S2["Step 2<br/>Backend API"] --> G2{{Gate 2}}
  G2 --> S3["Step 3<br/>PDF editor"] --> G3{{Gate 3}}
  G3 --> S4["Step 4<br/>Screens and saving"] --> G4{{Gate 4}}
  G4 --> S5["Step 5<br/>AI agent"] --> G5{{Gate 5}}
  S6["Step 6: quality and delivery<br/>(runs alongside 1–5)"] -.-> G5
```

- **One step at a time, in this order.** A step starts only when the previous gate has passed. Step 6 is not a phase: its items are done as the step they belong to finishes (each step adds its own end-to-end tests and learning docs).
- **Design before code.** A screen is changed in `docs/DESIGN.md` and the prototype in `docs/design/prototypes/` first, then in the Vue app. After Gate 0 the template is frozen as v1; changing it means editing DESIGN.md §9 and saying why.
- **One branch per step:** `step-1-foundation`, `step-2-api`, and so on. One commit per task. When the gate passes, merge to `main` and tag it `step-N`.
- **Every open task is a GitHub issue** ([pdf-plan-creator issues](https://github.com/Vishwa-Thangapandiyan/pdf-plan-creator/issues), one milestone per step, labelled `build mode` (`tutor mode` on older issues)). Its number is at the end of the task line. The task's commit ends with `Closes #N`, so the issue closes when the step merges to `main`.
- **Every session:** open this file, find **Now**, take the first unticked task, run the task loop (`AGENTS.md`), tick it, and commit. End the session by saying what changed and what Vishwa should read.

## Now

**Step 7 is merged and tagged `step-7`** (10 Dec 2026): every step is done. Left for Vishwa: submitting the repo link, and the teach-back on docs 12, 15 and 16 (for interviews; not needed to submit). Vishwa's key is in `.env` (1 Dec 2026).

## Gates: what closes a step

Every gate needs all of these. The specific checks for each step are listed under the step.

| Check | How | Recorded in |
|---|---|---|
| Tests green | `npm test` in each app, plus that step's end-to-end tests | CI output in the merge commit message |
| Acceptance criteria covered | Each spec criterion delivered in this step has a Playwright test named after it | `docs/ACCEPTANCE.md` (criterion → test file), from Step 2 |
| Code review | A review of the step branch against `main`: standards and spec. A fresh reviewer, not the builder | Findings fixed or answered on the branch |
| Design review (UI steps) | The anti-slop gate on every screen, then impeccable `audit`, web-design-guidelines, and an **independent critique** scored with the same rubric as Step 0 | `docs/design/reviews/step-N.md`, with a score table showing who gave each score |
| Teach-back | **Build steps (1–4, 6):** an overview. Vishwa skims the step's learn doc and answers one or two short questions in chat. **Step 5 (the agent):** in depth, since that is what he is here to learn. He explains the loop and tools in his own words and answers every "Check yourself" question. Gaps become edits to the learn doc | The learn doc itself |
| Vishwa's OK | Demo in the browser | The merge to `main` |

**Who scores.** Scores come from tools or from an independent reviewer: a fresh agent that did not build the work and is given only the rubric and the URL. Whoever built it reports measurements, never its own score (step0-review.md shows why: a self-score of 8.0 became 6.6 independently).

## Step 0: Design direction

- [x] Dev environment, design skills and MCP servers set up
- [x] Layout and direction artboard published; options A–C reviewed; option D built as a working prototype
- [x] Vishwa picks **D · Framed sheet** (29 Nov 2026)
- [x] Independent critique of D (25/40 heuristics, 6.6/10 taste) and its fixes
- [x] One page template for every screen (`docs/design/prototypes/shared/`), PRODUCT.md, final tokens (DESIGN.md §7)
- [x] Designer pass with taste and impeccable: AI-made patterns removed, missing states added (step0-review.md §6)
- [x] Gate 0 critique: independent dual-agent review, 30/40 and 6.9/10; P1s and most P2s fixed (step0-review.md §7)
- [x] **Vishwa's OK** (29 Nov 2026) → template v1 frozen, tagged `step-0`

## Step 1: Foundation (build) · branch `step-1-foundation`

- [x] `frontend/` (Vue 3 + Vite) and `backend/` (Express), each with its own `package.json`
- [x] Root README: nvm, `podman compose up -d`, copying `.env`, running both apps (checked on a fresh clone)
- [x] Backend connects to Postgres from `DATABASE_URL`; `GET /api/health` reports the API and database status
- [x] Test runners wired up: Vitest in both apps, Supertest in the backend, Playwright at the root with one smoke test
- [x] `docs/learn/00-big-picture.md`, `01-how-the-web-works.md`; extend `11-dev-environment.md` with the npm scripts

**Gate 1 also needs:** a fresh clone sets up from the README alone, and the health check is green.

*Gate 1 record (29 Nov 2026):* fresh clone verified by an independent reviewer (17 tests green). Code review on two axes (standards, spec) found no blockers; fixed: pool timeouts so a stuck database can't fill the pool, a shutdown that can't hang or run twice, human messages for every body-reader error, PORT validated, backticks removed from UI copy, template styles copied byte-for-byte and excluded from Prettier, one Prettier config for the repo, frontend README rewritten, README waits for Postgres. Step 1 is not a UI step: its one screen is a placeholder that Step 4 replaces, so it got the anti-slop gate (0 FAIL) but no independent design critique. The template files were copied in Step 1 (needed by that screen), ahead of Step 3. Teach-back (30 Nov): the health check flow and 503 vs 500 explained; CORS was the gap (the request reaching Express doesn't mean the page may read the reply), so `docs/learn/01` now explains it with the bank example, a diagram and a console test. Vishwa's OK given; merged and tagged `step-1`.

## Step 2: Backend API (build, Vishwa reviews) · `step-2-api`

- [x] Migrations for `plans` and `plan_icons` (decimal positions with 0–100 checks, icon_type limited to the six)
- [x] `POST /api/plans`: the PDF and the name together, checked by content and size; the original PDF is never modified
- [x] List, get, update and delete routes with specific error messages; delete removes the file too
- [x] Create a plan from the sample PDF (first-run dashboard, FEATURES.md)
- [x] API tests for every route, including the failure cases, against `TEST_DATABASE_URL`
- [x] `docs/learn/02`, `03`, `04`; `docs/learn/API.md`; start `docs/ACCEPTANCE.md`

**Gate 2 also needs:** every error message in the API tests matches the wording in FEATURES.md.

*Gate 2 record (30 Nov 2026):* code review on two axes (standards, spec) found no blockers. Fixed:
- plans now store their `page_count` (migration 002; PDF.js opens every upload, so a damaged or locked PDF is refused at upload), and a save refuses icons on pages the plan doesn't have or page numbers too big to store (was a 500);
- plain messages for missing fields ("Icon 1 needs a position_y…") and for every multer limit;
- a cancelled PDF download no longer logs a second error; a failed ROLLBACK or file removal no longer hides the original error;
- AGENTS.md API paragraph replaced by a pointer; `docs/learn/03` traces the save transaction and migration 002; API.md lists every error, including 415 and the generic 4xx;
- the last 5MB references (PRODUCT.md, the prototype, a comment) and the sample's name on the dashboard prototype.

Accepted: FEATURES.md quotes only the upload messages, so the full wording check is against `docs/learn/API.md`, which the tests pin word for word. `noSuchPlan` repeats in four routes on purpose (one readable line each). The icon types and the 120-character limit live in both SQL and JS, each pointing at the other. Process note: the sample-plan commit didn't tick its own task, and moving API.md wasn't a task.

Teach-back (30 Nov): the dense `03` lost Vishwa (he has ADHD and reads best in short chunks). `02`, `03` and `04` were rewritten in a short shape (3-bullet summary, question headings, one idea per section, details folded away), now the rule in `docs/learn/README.md`. Vishwa said to move on; the three Gate 2 questions are asked in short form in chat, and any gap becomes an edit to the doc. Merged and tagged `step-2`.

## Step 3: PDF editor (build, design skills on) · `step-3-editor`

- [x] `AppShell.vue` and shared components copied from `docs/design/prototypes/shared/` (tokens, components, icon sprite), per DESIGN.md §9
- [x] Layout per DESIGN.md §2.1: palette and pages left, plan centre, side panel (Agent and Legend tabs) that docks under the plan at 768–1180px, top bar, readout and page/zoom controls
- [x] PDF.js rendering, page thumbnails with icon counts, zoom (fit, +/−, Ctrl+scroll), pan (Space+drag)
- [x] Konva layer sized to the rendered page; icons follow the coordinate rule; rotated pages are measured as displayed
- [x] Page rulers (0–100 across and down) marking the selected icon
- [x] Icon set: the six SVGs from the sprite; fire extinguisher and first aid per IS 16451 (ADR 0004)
- [x] Drag to place, or click an icon type then click the plan (armed until Esc); select, move, delete; the readout
- [x] Undo/redo (history in the data), keyboard shortcuts and the `?` shortcut sheet, arrow-key nudge
- [x] Legend tab: the whole-plan icon schedule and the coverage note
- [x] Below 768px the editor is view-only with its note
- [x] Check: place icons, zoom, resize the window; icons stay on the same spot of the plan
- [x] `docs/learn/05`, `06`, in the short shape
- [x] Rewrite `docs/learn/10-agents-explained.md` in the short shape, ready for Step 5 (`00`, `01`, `11` stay as they are: their gates passed, and build-step docs are overviews now)

*Gate 3 record (30 Nov 2026):* tests green: backend 90, frontend 151, e2e 13 (26/26 on a double run). Acceptance 2–5 have Playwright tests named after them; 6 and 8 need Save and moved to Step 4. Code review (standards and spec, independent) found no blockers. The design review is in `docs/design/reviews/step-3.md`: independent critique 28/40 and 6.7/10, before the fixes. Fixed:
- controls that scrolled away when zoomed;
- Enter-to-place now selects the new icon;
- visible keyboard focus on icons;
- an "Unsaved changes" status and a warning on close;
- the editor opens on the Legend tab;
- alignment guides with snapping;
- the Space/pan edge cases;
- page draw errors are shown;
- undo goes to the page it changed.

Deferred, with reasons, in the review file: pinned rulers, room names (Step 5), URL state. Teach-back (overview, Vishwa's call): he answered that zoom doesn't change the stored number; which library draws what (PDF.js the plan, Konva the icons) was new to him, and that's the first line of `docs/learn/06`, so no edit is needed. Vishwa's OK given; merged and tagged `step-3`.

## Step 4: Screens and saving (build) · `step-4-screens`

- [x] Dashboard register: thumbnail, name, pages, safety tally, dates ("29 Nov 2026"), View / Edit / ⋯; first-run (drop a PDF, or open the sample), loading and error states; dropping a PDF comes with the create flow, next
- [x] Create flow: pick or drop a PDF → name pre-filled → upload with progress → editor opens; too-big and not-a-PDF errors
- [x] Viewer: the editor read-only, with Edit plan and Back to plans
- [x] Save: status beside the title, the confirmation under Save, update without duplicates, save-failed, leave-without-saving, rename in place
- [x] Delete with confirmation
- [x] Check: icons are still in place after a browser refresh
- [x] `docs/learn/07`

*Gate 4 record (1 Dec 2026):* all the fixes below are done; tests green: backend 92, frontend 232, e2e 23. Design review in `docs/design/reviews/step-4.md`. Teach-back: an overview build step, so one optional question (Undo back to the saved list counts as saved; `docs/learn/07` §4); Vishwa moved on to Step 5. Vishwa's OK given; merged and tagged `step-4`. Earlier note: tests green (backend 92, frontend 213, e2e 23). Independent reviews: spec and standards found no blockers; design critique 29/40 and 6.95/10. Fixed so far: dashboard rename uses a new name-only `PATCH /api/plans/:id`, so it can't undo an editor's save. **Still to fix before the gate closes:**
- [x] Editor: no "Leave site?" before the plan has loaded; reload the plan when switching to the viewer, and reset `mayLeave` after leaving; disable the leave dialog's buttons while saving (double click on Save and leave throws); Ctrl+S while renaming commits the name, then saves
- [x] Create dialog: a second Esc during upload cancels the upload; the server's file errors show as file errors, not name errors; checking a file disables Create until done, and a late result for an earlier file is ignored; size wording as the server's ("21.0MB", no "20MB — the limit is 20MB")
- [x] Delete: no Esc while Deleting… (`close-button`); focus goes to the heading after delete; re-sort rows after a rename; blank rename checked in the browser, field stays focusable (readonly, not disabled), error in the danger colour
- [x] Thumbnails share one PDF.js worker (`PDFWorker`), not one per row
- [x] Disabled primary button made readable in the prototype's `ui.css` first, then copied; remove the two component overrides
- [x] Copy: "Couldn’t load your plans: the server didn’t answer. They’re stored on the server, so nothing has been lost."; "Couldn’t save: the server didn’t answer. Your changes are still here." (offline) else "Couldn’t save. <sentence>"; "Plan saved · N icons on P pages" counting pages that have icons; "Sep" not "Sept" (format.js); leave dialog says "since it was created" for a never-saved plan, and a format.js helper instead of `slice(7)`; curly ’ in the API's 404 sentences (tests and API.md); "Try it on a sample plan" without "Or" on phones; the button stays "Save plan" while saving
- [x] Focus and a11y: focus the name field after a file error is replaced; ⋯ menu arrow keys and close on Tab; editor rename hint via aria-describedby; progress row not a chatty live region; a ✕ on the save-failed note so it can be cleared from the side panel tabs
- [x] Tests: beforeunload before load, failed and double-clicked Save and leave, viewer → editor through the router; PlansView test reads MAX_UPLOAD_MB instead of "20MB"
- Deferred, with reasons: the phone's tap-to-zoom view (phones are view-only, and the browser's own pinch zoom works because the viewport doesn't block scaling) → Step 6; the page count in the New plan dialog (needs PDF.js to parse the file before upload) → Step 6; the drop overlay can't name the file (browsers hide it until the drop).

## Step 5: AI agent (build mode; Vishwa reads the agent code to learn it) · `step-5-agent`

- [x] (build) Free NVIDIA key; quick test of candidate models (image input plus a tool call); pick the default for `.env` (ADR 0003) · #1: Nemotron 3.5 VL stays the default, Step 5 preview is the backup; grounding with room labels fixed the positions
- [x] (build) The model adapter: one function, provider and model set in `.env` (`nim` or `ollama`) · #2: `createChat(config.model)` in `backend/src/model/chat.js`
- [x] (build) Current page to an image; room labels with positions from the PDF text layer (ADR 0002) · #3: `readPage(pdfBytes, page)` in `backend/src/pages/read-page.js`
- [x] Tools `place_icon(icon_type, page, x, y)` and `ask_user(question)` · #4: in `backend/src/agent/tools.js`, with a `room` input added; on the sample, "kitchen" gave KITCHEN 65, 60 and "gym" gave a question naming the closest rooms
- [x] Agent loop by hand: call, run tools, stop when done, turn limit (ADR 0001) · #5: `runAgent()` in `backend/src/agent/loop.js`, 5 turns, and `POST /api/plans/:id/agent`; on the sample, two- and three-icon instructions finished in 2 turns
- [x] Validation: known icon type, x and y within 0–100, current page only, ask instead of guessing · #6: `checkPlacement()` in `backend/src/agent/validate.js`; a refusal goes back to the model as the tool result, and a room not on the page is refused so it asks
- [x] Swap the hand-written loop for the SDK's tool runner and compare · #7: `runAgentWithSdk()` in `backend/src/agent/loop-sdk.js` (OpenAI SDK 7.59, a dev dependency) passes the same scenarios and gave the same suggestions live; we keep our own loop (`docs/learn/12-agent-code.md` §4)
- [x] Panel UI (build): room labels list, progress steps, suggestions dashed until accepted, Accept all / Reject all, "Accept all and save", one-step undo of a reply, error and scanned-page states · #8: `AgentPanel.vue`; a suggestion is an icon with `suggested: true` in the history; labels from `GET /api/plans/:id/pages/:page/labels`. Anti-slop gate: lint 0/0, inspect 0 FAIL (2 WARN: dev server, the thread's scroll space), impeccable 0
- [x] Where in the room: an optional `location` on each suggestion (spec §11.3), decided by Vishwa on 5 Dec · #20: "KITCHEN · at the entrance" in the Agent tab and the save dialog. The spec's example instruction found a silent failure: the reasoning model spent its 2,048 tokens thinking and was cut off before any tool call; now 8,192 tokens, 2 minutes a call, and a cut-off is an error, never an empty "done". Rooms and other page text go to the model as separate lists, and a title-block value (the project name) is no longer a room. Anti-slop gate: lint 0 FAIL (2 WARN, the floating bars' shadows, as before), inspect 0 FAIL (2 WARN as #8), impeccable 0
- [x] The agent reads every page of the PDF, not just the one on screen (spec §11.2, "the currently uploaded floor plan"; Vishwa, 5 Dec) · #21: a third tool, `look_at_page`; the room names of every page in the first message; an icon only on a page it has seen; the Agent tab keeps one exchange per plan and the editor goes to the page of the agent's icons. Eval 26/26 (agent `4ee1893`)
- [x] The built-in sample is a plan from online (spec: "Use any 2D Home plan from online"): the Wikimedia Commons 2BHK, credited · #22: `POST /api/plans/sample` makes it by default; `{"sample": "drawn"}` gives the drawn 2-page plan the tests read
- [x] On a picture-only plan the model sometimes thought past its token limit (1 run in 3 of the spec example on the online sample): a reply cut off with no answer is asked again once · #27
- [x] ~~Optional RAG stretch: placement notes from NBC 2016 Part 4 and IS 2190, labelled as good practice~~ · #9: skipped for now (Vishwa, 6 Dec 2026); not built
- [x] Room name in the editor readout (deferred from Gate 3; needs #3) · #10: "near KITCHEN" under the selected icon's name, from the nearest room label within 15% of the page (`editor/page-text.js`); nothing when no label is near. Anti-slop gate: lint 0/0, inspect 0 FAIL (2 WARN as #8), impeccable 0

**Gate 5 also needs:** the agent eval (below) run on every candidate model, with scores recorded.

*Gate 5 record (9 Dec 2026):* tests green: backend 229, frontend 290, e2e 32; eval 24/26 (Nemotron 3.5 VL). The small fixes deferred from earlier gates are done (#16 phone zoom, #17 page count, #18 rulers kept in view, #19 page in the address). Vishwa's OK given; merged and tagged `step-5`. The in-depth teach-back on `docs/learn/12` and `15` comes after submission (Vishwa's call): every "Check yourself" question, and gaps become edits to the docs.

## Step 6: Quality and delivery (alongside)

- [x] Sample plans in `samples/` (the 2-page `2bhk-sample.pdf` exists since Step 2): one free-to-use plan from online (licence noted) plus three drawn to IS 962 (text labels; scanned with no text; multi-page) · #11: `house-3bhk.pdf`, `duplex-3floor.pdf` (3 pages), `flat-1bhk-scan.pdf` (picture only) drawn from data in `samples/plans/`, and `commons-2bhk.pdf` (Jithurad4539, CC BY-SA 4.0); `samples/plans/index.mjs` is the eval's answer key, a box per room, checked against the printed labels by `backend/test/sample-plans.test.js`
- [x] Playwright tests for every item on the spec's acceptance criteria list (built up step by step in `docs/ACCEPTANCE.md`) · #12: all 10 rows have a browser test; the last, "works without critical errors", in `e2e/errors.spec.js` walks the whole app watching for script errors, console errors and 5xx answers
- [x] Agent eval set: a box per room on each test plan, instructions with expected rooms; a placement passes inside the right box; a question about a room that doesn't exist passes. Results per model in `docs/evals/agent-scores.md`; re-run whenever the prompt, tools or model change · #13: 26 cases on the 5 sample plans (`backend/evals/`), run with `scripts/eval-agent.mjs`. 6 Dec, agent `e165c73` (after the Gate 5 reviews): Nemotron 3.5 VL **24/26** (median 8.7 s; both misses passed on re-run), Step 5 preview 17/26 (median 42.2 s). Ollama `qwen3-vl:4b` isn't downloaded on this laptop yet, so it has no score
- [x] README, `docs/learn/API.md`, a short demo video · #14: the README shows the app (a 53 s demo GIF and full WebM recorded from the real app with the live model, five screenshots in `docs/images/`), diagrams of the parts and the agent loop, run and test; `API.md` checked against every route, field and error message; no broken links in the docs
- [x] `docs/learn/08` (the four kinds of tests, and testing an AI) and `09` (the pitch, three decisions, interview questions) · #15
- [x] Deferred from Gates 3–4: ~~phone tap-to-zoom · #16~~ (done: tap the plan for a full-screen view at the tapped spot, pinch to zoom, Close or Esc); ~~page count in the New plan dialog · #17~~ (done: "1.2MB · 2 pages", counted in the browser; a PDF it can't open is refused before uploading); ~~rulers kept in view when zoomed · #18~~ (done: they slide to the edges of the plan area as you scroll); ~~current page in the URL · #19~~ (done: `?page=2`, kept by Edit plan, replaced rather than pushed)

## Step 7: Extras beyond the spec (after Gate 5) · `step-7-extras`

Vishwa's call on 5 Dec 2026, after re-reading the spec PDF together: the spec is met, and these make the app richer. Same task loop and gate as the other steps.

- [x] The whole app in Docker: `docker compose up` runs the app and Postgres, PDFs kept in a volume (Vishwa, 9 Dec: Docker rather than Vercel, whose function limits don't fit 20MB uploads or PDFs on disk) · #28: a two-stage `Dockerfile` (345MB image), Express serves the built pages when `STATIC_DIR` is set, `compose.yaml` runs `app` on :8080 beside `db` (developing now starts only the database: `podman compose up -d db`), its own database `plancreator_app`; checked in Podman with the sample plan, a PDF in the volume and a live agent call (`docs/learn/16-docker.md`)
- [x] 16 more icon types: safety signs (emergency exit, fire alarm call point, smoke detector, assembly point), furniture (bed, dining table, wardrobe, plant), kitchen and utility (fridge, washing machine, sink, water heater), bathroom and services (WC, shower, AC unit, electrical board) · #23: 16 symbols drawn in the icon set's line style (red tiles for the alarm and smoke detector, green for exit and assembly, ink for the rest); migration `003` widens the CHECK; the palette has five headings, a find box and its own scroll, with Pages kept in view; the icon schedule lists only the types on the plan (Show all for 22); keys 1–6 keep the spec's six. Prototype first. Eval with 3 new cases: **29/29** (agent `c0219f4`). Tests: backend 236, frontend 296, e2e 33. Anti-slop gate: lint 0 FAIL (2 WARN, the floating bars' shadows, as before), inspect 0 FAIL (1 WARN, dev server), impeccable 0
- [x] Your own icon types: asked for something no icon type covers ("a piano"), the agent creates a new icon type, a labelled tile, saved and shown in the sidebar for every plan (Vishwa, 9 Dec) · #29: migration `004` makes the icon types a table (the 22 seeded, a foreign key from each icon); `GET/POST/DELETE /api/icon-types`; the agent's fourth tool `create_icon_type` (at most 3 per instruction; a built-in name is pointed back); the find box makes one too, and each has a remove ×, refused while any plan or this plan's Undo has one. Drawn as up to 3 letters on a white square. Prototype first. Eval with 2 new cases (a piano is made, a couch is a sofa): **31/31** (agent `199b093`). Tests: backend 262, frontend 306, e2e 34. Anti-slop gate: lint 0 FAIL (6 WARN, all shadows from before), inspect 0 FAIL (2 WARN: dev server; and a 50px band in the canvas, which is the PDF page fitted to its frame, as any PDF viewer does), impeccable 0
- [x] Export the plan as a PDF with its icons: a new copy, the stored original never changed (the spec's §8 lists export as not required) · #24: `GET /api/plans/:id/export` draws the saved icons onto a copy with pdf-lib (`@cantoo/pdf-lib`, the maintained fork), as vector shapes from the editor's sprite, upright on pages saved turned (tests read the PDF back with PDF.js at 0°, 90°, 180°, 270°, and with an offset crop box); about 3% of the page's longer side. Download PDF in the viewer and the editor; unsaved changes ask first (Save and download / Download the saved plan). Prototype first. Checked in the Docker image too. Tests: backend 276, frontend 310, e2e 35
- [x] Design taste pass: an independent critique of every screen, then the fixes, prototype first · #25: 31/40 on wide screens; the P0 (the viewer squeezed on a tablet), three P2s and five P3s fixed, each with a test (`docs/design/reviews/step-7.md`). Tests: frontend 315, e2e 35
- [x] Bigger agent eval: ~30 varied plans from CubiCasa5K (CC BY-NC), answer boxes from their room outlines, every model re-run · #26: 30 plans, ten per style, picked by a fixed shuffle and checked by eye (five swapped: neighbouring flats, repeats); rooms scored by their real outlines (polygons); 30 cases made from each plan's rooms. Main model (nemotron) 48/61: 30/31 drawn, 18/30 real; step-5-preview 31/61 with 21 timeouts on the free tier (`docs/evals/agent-scores.md`). Found on the way: 9 of the PDFs printed an empty second page; fixed and tested. Tests: backend 278

*Gate 7 record (10 Dec 2026):* every task above passed its own gate (tests, the anti-slop gate on each UI change, an independent critique for #25: 31/40). Vishwa tested the app himself, in dev and in Podman on :8080 (Download PDF, the tablet viewer, the palette keys), and gave his OK to merge. Final counts: backend 278, frontend 315, e2e 35; eval 48/61 on the main model. The teach-back is deferred to after submission. Merged and tagged `step-7`.


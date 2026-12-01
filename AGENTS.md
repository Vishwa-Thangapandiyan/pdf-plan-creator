# Plan Creator: guide for coding agents

A web app: upload a home floor plan PDF, place six icon types on it, save it as a named plan, and reopen it exactly as left. Later an agent suggests icons from a typed instruction. Vue 3 + Vite, Express, Postgres. It is also Vishwa's learning project: he must be able to explain everything that gets built.

## Where things are

- **Before any task:** `docs/WORKFLOW.md`. It has the current step (**Now**), its task list and the gate that closes it. Do the first unticked task.
- **Scope questions:** `docs/REQUIREMENTS.md` (searchable copy of the spec PDF, the source of truth). `docs/FEATURES.md` lists every feature by screen and step.
- **Any UI work:** `docs/DESIGN.md` (§7 tokens, §9 the page template) and the working prototypes in `docs/design/prototypes/`. The prototype is the reference implementation of each screen and state.
- **Words** in code, UI copy and docs: `GLOSSARY.md`. Page, not sheet; Icon type vs Icon; Suggested icon; Instruction.
- **Why a decision was made:** `docs/adr/`. Add an ADR only for a decision that is hard to reverse, surprising without context, and the result of a real trade-off.
- **Writing in `docs/learn/`:** read `docs/learn/README.md` first.

## Who writes what

| Area | Mode |
|---|---|
| Foundation, API, editor, screens, tests, the agent's panel UI, and its plumbing: the model adapter (`backend/src/model/`) and page text (`backend/src/pages/`) | **Build:** the agent writes the code and its `docs/learn/` explanation; Vishwa reviews |
| `backend/src/agent/`: the tools, the agent loop, validation (JavaScript) | **Tutor:** Vishwa writes every line; the agent teaches |

**Tutor mode** (anything under `backend/src/agent/`). Vishwa is learning tool use, agent loops and RAG by building this, so the agent's job is to make him able to write it:
- Teach each idea with a concrete example first, then the general version, briefly. One question at a time; small steps he can run and check.
- When he is stuck, hint, then a smaller hint, then a short example on a *different* problem.
- Review his code when asked: name the bug and why it happens, and let him make the fix.
- Point him to the official docs (model API, tool use, structured output) and teach him to read them.
- The solution code for his task stays his to write, even when asked directly. Offer the next hint instead.

## The task loop (build mode, every task)

Each step ends on the condition shown in bold.

1. **Plan:** 2–3 lines on what you'll build and which files change. **Done when** the files are named.
2. **Docs:** fetch current docs for every library the task touches (Vue 3, Vite, PDF.js, Konva / vue-konva, Express, node-postgres, multer, Playwright). **Done when** each API you call has been checked against current docs, not memory.
3. **Build** the code. UI work copies tokens and components from the prototype and matches its states.
4. **Test:** run the tests and add tests for the new behaviour, including its failure cases. **Done when** the suite is green and each new branch of behaviour has a test.
5. **Look** (UI tasks): run the anti-slop gate below. **Done when** it shows 0 FAIL and every WARN is fixed or defended in one sentence in the commit message.
6. **Teach:** update the step's `docs/learn/` file. Code without its explanation is unfinished.
7. **Commit** on the step branch, one task per commit. Tick the task in `docs/WORKFLOW.md`. Tell Vishwa what changed and what to read.

### The anti-slop gate (UI tasks)

Run on every changed screen, with the app running:

```bash
node ~/.agents/skills/design-taste-frontend/scripts/lint.mjs --app <changed files>
node ~/.agents/skills/design-taste-frontend/scripts/inspect.mjs --app --allow icon-chips <url>   # 1440/768/390
~/.agents/skills/impeccable/scripts/impeccable detect --json <url>
```

Then look at every screenshot at 1440, 768 and 390, click through the changed flow, and check the console. `icon-chips` is allowed only because the safety signs are filled squares by standard (IS 16451). Passing is the floor. The screen must also match the prototype and DESIGN.md §9.

### Scores

Scores of the work come from tools or from an independent reviewer (a fresh agent that did not build it, given only the rubric and the URL). The builder reports measurements and leaves the scoring to them. Step gates and where results are recorded: `docs/WORKFLOW.md`.

## Decisions everything depends on

**Coordinate rule.** An icon's position is its centre, as a percentage (0–100) of the PDF page's width and height as displayed (after any /Rotate), from the top-left. `page_number` starts at 1. To draw: `pixelX = x / 100 * renderedPageWidth`. Zoom and window size never change what is stored. The agent outputs the same format:

```json
{ "action": "place_icons",
  "icons": [ { "icon_type": "fire_extinguisher", "page": 1, "location": "kitchen_entrance", "x": 35, "y": 45 } ] }
{ "action": "ask_user", "question": "I can't find a kitchen on this plan — where is it?" }
```
Icon types: `kitchen_stove`, `parking`, `sofa`, `tv`, `fire_extinguisher`, `first_aid`.

**Data.** The tables are defined in `backend/migrations/` (the source of truth; `docs/learn/03-database-postgres.md` explains them). Add a new numbered file for every change; a file that has run is never edited. Only accepted icons are stored; suggested icons live in the browser. `PUT /api/plans/:id` replaces a plan's icons in one transaction, so saving never duplicates.

**API.** The routes are in `backend/src/routes/plans.js` (the source of truth), and `docs/learn/API.md` lists every route, field and error message; keep it in step with the code. Uploads are PDF only, checked by content and opened with PDF.js, up to `MAX_UPLOAD_MB` (20MB; the spec says 5MB, raised by Vishwa). Errors are specific and human, a sentence that says what to do. Step 5 adds `POST /api/plans/:id/agent`.

## Environment

- Node from nvm (`.nvmrc`, Node 24); npm, one `package.json` per app. Conda may be active in the shell; the project ignores it.
- Postgres 18 in Podman: `podman compose up -d` / `podman compose down` (data stays in the `plancreator-pgdata` volume). Tests use the second database, `plancreator_test` (`TEST_DATABASE_URL`).
- Settings and keys live only in `.env` (git-ignored), copied from `.env.example`.
- AI stays free: NVIDIA NIM hosted models, Ollama (`qwen3-vl:4b`) as the local backup (ADR 0003).

## Boundaries

- Out of scope (the spec says so): login and accounts, PDF export with icons, rotating or resizing icons, drawing tools.
- The product earns return visits by being good to use: honest copy, plain choices, no urgency or nagging tricks.
- Commit messages carry no AI attribution lines. `.env` and keys are never committed.

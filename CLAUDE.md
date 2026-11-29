# PDF Plan Creator — project guide for Claude Code

Read these before starting any step:
- `docs/Home_Plan_Creator_MVP_Requirements.pdf`: the full spec (the source of truth for scope). `docs/REQUIREMENTS.md` is a searchable text copy with the same section numbers.
- `docs/DESIGN.md`: design direction, features, UX and motion rules (required reading for any frontend work)
- `docs/FEATURES.md`: every planned feature by screen, with its source (spec, expected, ours, agent) and build step.
- `PRODUCT.md`: who it's for and the product principles (read by the impeccable skill).
- `GLOSSARY.md` and `docs/adr/`: the project's words and the record of hard-to-reverse decisions (built during the grill-with-docs session). Use the glossary's words in code, UI copy and docs.

This file covers how we work, what's been decided, and the order we build in.

## What we're building

A web app where a user uploads a home floor plan (PDF), drags icons onto it (stove, parking, sofa, TV, fire extinguisher, first aid), and saves the plan. Saved plans reopen with every icon in the same place. After the core app works, we add an AI chat panel: the user types an instruction and an agent places icons by looking at the plan.

It's a **work tool**. People open it to mark up a plan correctly and quickly. Every design decision serves that: the plan stays the focus, the tool feels fast and precise, and it's pleasant enough that people want to come back.

## Who codes what (important)

| Area | Mode |
|---|---|
| Foundation, backend API, frontend editor, screens, tests | **Build mode**: Claude writes the code, explains it in `docs/learn/`, and Vishwa reviews |
| AI agent (`backend/src/agent/`) | **Tutor mode**: Vishwa writes the code and Claude teaches |
| Chat panel UI (frontend) | Build mode |

### Tutor mode rules (anything under `backend/src/agent/`)
- Do NOT write the solution code for Vishwa. He is learning agents, tool use and RAG by building this one.
- Explain each idea with a concrete example first, then the general version. Keep it short.
- Ask one question at a time. Break each task into small steps he can run and check.
- When he's stuck: give a hint, then a smaller hint, then a short example on a *different* problem. Never give his exact answer.
- Review his code when he asks: point out bugs and explain why, but let him make the fix.
- Teach him to read the official docs (model API, tool use, structured output) instead of summarising them for him.

### Build mode rules
- **Check current docs before writing code.** Use Context7 (or the official site) for Vue 3, Vite, PDF.js, Konva / vue-konva, Express, node-postgres, multer, GSAP and motion-v. Don't rely on memory for APIs.
- **Frontend work follows `docs/DESIGN.md`.** Use the design skills listed below; don't produce generic AI-looking UI.
- **Do one task at a time**, following the task loop below.
- Don't build anything the spec lists as out of scope.
- No dark patterns: no fake urgency, no nagging, no tricks to keep people on the page. People should come back because the tool is good to use.

## Dev environment (set up 2026-11-29)

- **No conda.** This is a Node project; conda's `base` env may be active in the shell, but it isn't used. Node comes from **nvm**, pinned in `.nvmrc` (Node 24). Run `nvm use` in the repo.
- **npm** is the package manager (plain npm, no workspaces yet; `frontend/` and `backend/` each have their own `package.json` from Step 1).
- **Postgres 18** runs in Podman from `compose.yaml`: `podman compose up -d` to start, `podman compose down` to stop (data stays in the `plancreator-pgdata` volume). `podman-compose` is installed with `uv tool`. A second database, `plancreator_test`, is created on first start for automated tests.
- **Secrets and settings** go in `.env` (git-ignored), copied from `.env.example`. Never put real keys anywhere else.
- **Ollama** is installed on the laptop (RTX 4060, 8GB) as the offline AI backup. Pull `qwen3-vl:4b` only when Step 5 needs it.
- **Playwright MCP** uses the system Chromium (`/usr/bin/chromium-browser`), configured in `.mcp.json`. **Context7** is configured at user level by its own installer (OAuth). Both load only after Claude Code restarts.

## Tools to have installed

All of these were installed on 2026-11-29. The design skills live in `~/.agents/skills` and are symlinked into `~/.claude/skills` so Claude Code loads them. emil-design-eng is installed in `~/.claude/skills`. The MCP servers are configured for this project in `.mcp.json` (approve them when Claude Code asks). If any are missing, tell Vishwa. Install only from the official repos listed, and read a skill's SKILL.md before trusting it.

| Tool | What it's for | Install |
|---|---|---|
| frontend-design (Anthropic) | Picking the design direction before any UI code | `npx skills add anthropics/skills --skill frontend-design` |
| taste-skill | Craft rules against generic "AI slop" UI | `npx skills add Leonxlnx/taste-skill` |
| impeccable | Design vocabulary plus `/audit` and `/polish` passes | `npx skills add pbakaus/impeccable --skill impeccable --agent claude-code` |
| emil-design-eng | Whether to animate, and with what timing and easing | `npx skills add emilkowalski/skills --skill emil-design-eng` |
| web-design-guidelines (Vercel) | Accessibility and UX review checklist | `npx skills add vercel-labs/agent-skills --skill web-design-guidelines` |
| gsap-frameworks (GreenSock) | Correct GSAP setup and cleanup in Vue | `npx skills add greensock/gsap-skills --skill gsap-frameworks` |
| Playwright MCP | Lets Claude open the app, take screenshots and click through it | `claude mcp add --scope project playwright -- npx @playwright/mcp@latest --executable-path /usr/bin/chromium-browser` |
| Context7 MCP | Current, version-specific library docs | `npx ctx7@latest setup --claude --mcp --oauth --yes` (user-level, OAuth; then `/mcp` → context7 → Authenticate). Also installs `~/.claude/rules/context7.md` and the `context7-mcp` skill |

How they fit together: use **frontend-design** to set the direction, then **taste** and **impeccable** to enforce craft while building. Use **emil-design-eng** for any motion decision, and finish with **impeccable `/audit`** plus **web-design-guidelines** as the review pass.

**The anti-slop gate (every UI task, before screenshots go to Vishwa).** The UI is an app screen, so taste runs with `--app`:
1. `node ~/.claude/skills/design-taste-frontend/scripts/lint.mjs --app <files>`: source scan.
2. `node ~/.claude/skills/design-taste-frontend/scripts/inspect.mjs --app --allow icon-chips <url>`: real-browser measurement at 1440/768/390, with screenshots in `.taste-skill/`. `icon-chips` is allowed only because the safety signs are filled squares by standard (IS 16451).
3. `~/.claude/skills/impeccable/scripts/impeccable detect <url-or-file>`: anti-pattern detector.
4. Look at every screenshot, then click through with Playwright and check the console.

0 FAIL is the floor, not the grade. The accepted direction and its rules are in `docs/design/step0-review.md`.

## The task loop (build mode, every task)

1. **Plan:** say in 2–3 lines what you'll build and which files change.
2. **Docs:** fetch the current docs for any library you're about to use.
3. **Build:** write the code.
4. **Test:** run the tests and add tests for new behaviour.
5. **Look at it** (UI tasks): open the running app with Playwright MCP and take screenshots at 375, 768 and 1440px wide. Check the browser console for errors. Fix anything that looks off and screenshot again.
6. **Review** (UI tasks): run the impeccable `/audit` and the web-design-guidelines review, then fix what they find.
7. **Teach:** update `docs/learn/` (see "Learning docs" below).
8. **Commit** with a clear message, then tell Vishwa what changed and what to read.

## Learning docs (`docs/learn/`), required in build mode

Vishwa needs to *understand* everything Claude builds: enough to explain it to whoever reviews the project, and enough to understand how backends, frontends and full-stack apps work in general. So every build-mode task updates these docs. **Code without its explanation doc is not done.**

### Files (create as they become relevant)
```
docs/learn/
  00-big-picture.md        whole-system map: browser → Vue → API → Express → Postgres + uploads folder
  01-how-the-web-works.md  HTTP, requests/responses, REST, JSON, status codes, CORS, ports
  02-backend-express.md    routes, middleware, controllers, error handling, env vars
  03-database-postgres.md  tables, keys, foreign keys, migrations, transactions, SQL vs ORM
  04-file-uploads.md       multipart forms, multer, validation, storing files vs storing paths
  05-frontend-vue.md       components, reactivity, props/emits, router, state, calling the API
  06-pdf-and-canvas.md     how PDF.js renders, how the Konva layer sits on top, the coordinate math
  07-design-and-motion.md  the design choices made and why, how the animations are wired
  08-testing.md            unit vs API vs end-to-end tests, what each one catches
  09-explain-this-project.md  a 2-minute pitch, the architecture in one diagram, key decisions and trade-offs, likely questions with answers
  10-agents-explained.md   model call, tool, loop, harness, orchestration, workflow vs agent, framework, grounding vs RAG (written; Step 5 builds on it)
  11-dev-environment.md    nvm and .nvmrc, why not conda, containers and Podman, compose, .env files (written)
```
Decisions are recorded in `docs/adr/` (numbered, one per hard-to-reverse decision), not in a separate log. Add an ADR when a decision is hard to reverse, surprising without context, and the result of a real trade-off.

### How to write them (Vishwa's learning style)
- **Example first, theory second.** Start with "when you click Save, here's exactly what happens…" and then name the concept.
- **Short sections**, 5–8 lines each. No walls of text.
- **At least one diagram per file** (Mermaid), e.g. a sequence diagram of a request going from the browser to the database and back.
- **Trace real code:** link to the actual files and functions in this repo (`backend/src/routes/plans.js`, `uploadPlan()`), not made-up snippets.
- **Explain the why:** why Express rather than something else, why a transaction, why store percentages.
- End each file with **"Check yourself"** (3 short questions, answers hidden in a `<details>` block) and **"Try it"** (one small exercise, like adding a field or breaking something on purpose to see the error).
- Use a plain-words glossary for new terms the first time they appear.

## Stack (decided)

- Frontend: Vue 3 + Vite, PDF.js, vue-konva; motion with CSS first, then motion-v, then GSAP (see DESIGN.md)
- Backend: Node + Express REST API, multer for uploads
- AI: free NVIDIA NIM models (OpenAI-style API), local Ollama as backup, one adapter (see ADR 0003)
- Database: PostgreSQL with migration files, run in Podman
- Files: local `backend/uploads/`
- Tests: Vitest (unit), Supertest (API), Playwright (end-to-end)

## Decided in the grill-with-docs session (2026-11-29)

Details and reasons are in `docs/adr/`; the agreed words are in `GLOSSARY.md`.
- **Creating a plan:** Create New Plan → pick a PDF → a name box (pre-filled from the file name) → `POST /api/plans` creates the plan → the editor opens. Every Save after that is a `PUT` to the same plan.
- **Editor layout:** icon types and page thumbnails on the left, the plan in the centre, and on the right a collapsible panel with **Agent** and **Legend** tabs. A top bar holds the name, save status, undo/redo, the panel toggle and Save. Floating controls at the foot of the canvas show the selected icon (type, room, position) and the page and zoom controls (DESIGN.md §2.1).
- **Suggested icons:** the agent's icons stay suggested (dashed) until accepted, either one at a time or with Accept all / Reject all. Only accepted icons are saved; the save dialog offers "Accept all and save" when some are still pending. A whole agent reply undoes in one step.
- **Screens:** built for tablet and desktop (768px and up). On a phone, the dashboard and viewer work but editing does not; phone editing is v2.
- **Postgres:** runs in a Podman container from a compose file (`podman compose up -d`).
- **AI model:** free only. NVIDIA NIM's hosted models, with local Ollama as a backup, behind one adapter set in `.env` (ADR 0003). The agent loop is written by hand first, then swapped for the SDK's tool runner (ADR 0001). The agent gets room labels from the PDF text as well as the image (ADR 0002). In v1 it only places icons and asks questions, only on the current page, and the chat isn't saved.
- **Indian official formats:** ISO 7010 / IS 16451 safety icons, IS 962 sample drawings, NBC 2016 Part 4 and IS 2190 for placement rules, Indian English dates (ADR 0004).
- **Sample plans:** one free-to-use plan found online for the demo, plus three we draw ourselves (with text labels, scanned with no text, multi-page) for testing.
- **Agent accuracy:** each test plan has a box for every room. A placement passes if it lands inside the right room's box; a question back counts as a pass when the room really doesn't exist. Every model gets a score.
- **Design direction:** **D · Framed sheet**, locked 29 Nov 2026. Every screen follows the page template in DESIGN.md §9; tokens in DESIGN.md §7.

## Coordinate rule (decided, everything depends on this)

- An icon's position is stored as **percentages of the PDF page**, 0–100, measured from the **top-left** corner.
- The stored point is the icon's **centre**. `page_number` starts at 1.
- To draw an icon: `pixelX = x / 100 * renderedPageWidth`. Zoom and window size never change what's stored.
- The AI agent outputs this same format, so its results go straight into the editor.

**Handoff contract between the agent and the editor:**
```json
{ "action": "place_icons",
  "icons": [ { "icon_type": "fire_extinguisher", "page": 1, "location": "kitchen_entrance", "x": 35, "y": 45 } ] }
```
or, when the agent can't find a location:
```json
{ "action": "ask_user", "question": "I can't find a kitchen on this plan — where is it?" }
```
Icon types: `kitchen_stove`, `parking`, `sofa`, `tv`, `fire_extinguisher`, `first_aid`.

## Database

- `plans`: id, name (required; two plans may share a name), pdf_file_path, created_at, updated_at
- `plan_icons`: id, plan_id (FK, cascade delete), page_number (≥ 1), icon_type (one of the six), position_x, position_y, created_at, updated_at
- Positions are decimals, `NUMERIC(7,4)` with a check that each is between 0 and 100. Never use whole numbers, because 1% of a big plan is visibly off.
- Only accepted icons are stored. Suggested icons live in the browser and are never sent to the API.
- `PUT /api/plans/:id` replaces all of a plan's icons in **one transaction**, so updating never creates duplicates.

## API

- `POST /api/plans`: multipart form with the PDF and the plan `name` (the name box pre-fills it from the file name). PDF only, max 5MB, checked by file content (the `%PDF-` signature) and size, not just the extension. Returns the new plan; from then on the editor saves with `PUT`.
- Error messages are specific and human, e.g. "This file is 7.2MB — the limit is 5MB" or "This isn't a PDF".
- `GET /api/plans`: list plans (name, created date, icon count)
- `GET /api/plans/:id`: one plan with its icons
- `PUT /api/plans/:id`: update the name and icons
- `DELETE /api/plans/:id`: delete the plan and its file
- (Step 5) `POST /api/plans/:id/agent`: send a chat instruction to the agent

## Build order and tasks

**Step 0: Design direction** (build, before any UI code)
- [x] Dev environment, design skills and MCP servers set up (see "Dev environment")
- [x] Layout and direction artboard published (three options side by side); link in `docs/DESIGN.md` §8
- [x] Senior review of options A–C (all read as generated) and new option D (framed sheet), built as a working prototype in `docs/design/prototypes/editor/` and checked in a real browser; see `docs/design/step0-review.md`
- [x] Vishwa picks an option: **D · Framed sheet** (29 Nov 2026)
- [x] Independent critique of D (impeccable dual-agent + taste rubric: 25/40, 6.6/10) and its fixes; see `docs/design/step0-review.md`
- [x] One page template for every screen: `docs/design/prototypes/shared/` (tokens, components, icon sprite) with dashboard, editor and viewer prototypes and all their states (DESIGN.md §9)
- [x] `PRODUCT.md` written (impeccable init) and tokens in `docs/DESIGN.md` §7
- [ ] Re-run the independent critique on the fixed prototypes and get Vishwa's OK on the template

**Step 1: Foundation** (build)
- [ ] `frontend/` (Vue 3 + Vite) and `backend/` (Express) folders, each with its own `package.json`
- [ ] Root README: setup with nvm, `podman compose up -d`, copying `.env`, running both apps
- [ ] Backend connects to Postgres from `DATABASE_URL`; `GET /api/health` reports the API and database status
- [ ] `docs/learn/00-big-picture.md`, `01-how-the-web-works.md` (`11-dev-environment.md` is written; extend it with the npm scripts)

**Step 2: Backend API** (build, Vishwa reviews)
- [ ] Migrations for `plans` and `plan_icons` (decimal positions with 0–100 checks, icon_type limited to the six)
- [ ] `POST /api/plans` takes the PDF and the name together; checks file content and size; the original PDF is never modified
- [ ] List / get / update / delete routes with specific error messages; delete removes the file too
- [ ] API tests for every route, including the failure cases, run against `TEST_DATABASE_URL`
- [ ] `docs/learn/02`, `03`, `04`, and API docs in `docs/API.md`

**Step 3: PDF editor** (build, design skills on)
- [ ] `AppShell.vue` and the shared components from `docs/design/prototypes/shared/` (copy `tokens.css`; one primary per screen; states in their panel), per DESIGN.md §9
- [ ] Layout per `docs/DESIGN.md` §2.1: icon types and page thumbnails on the left, plan in the centre, collapsible side panel (Agent and Legend tabs) that docks under the plan at 768–1180px, top bar, floating readout and page/zoom controls
- [ ] PDF.js page rendering, page thumbnails with icon counts, zoom (fit-to-width, +/−, Ctrl+scroll), pan (Space+drag)
- [ ] Konva layer sized to the rendered page; icons use the coordinate rule; rotated pages are measured as displayed
- [ ] Icon set: six custom SVGs drawn as one family; fire extinguisher and first aid follow ISO 7010 / IS 16451 (ADR 0004)
- [ ] Drag from the sidebar to place, or click an icon type then click the plan (stays armed until Esc); select, move, delete; the readout shows the type, room and position ("34.52% across · 72.39% down")
- [ ] Undo/redo (history kept in the data, not the canvas), keyboard shortcuts, arrow-key nudge
- [ ] Legend tab: the whole-plan icon schedule (a column per page plus Total) and the coverage note
- [ ] Below 768px the editor is read-only with a short note ("Editing needs a larger screen"); phone editing is v2
- [ ] Check: place icons, zoom, resize the window, and confirm the icons stay on the same spot of the plan
- [ ] `docs/learn/05`, `06`

**Step 4: Screens and saving** (build)
- [ ] Dashboard: Create New Plan, the plan register (page-1 thumbnail, name, pages, safety tally, created and last-saved dates like "29 Nov 2026", View / Edit / ⋯), empty, loading and error states
- [ ] Create flow: pick a PDF → name box pre-filled from the file name → upload creates the plan → editor opens
- [ ] Saved plan viewer: the editor in read-only mode, with Edit Plan and Back to Dashboard
- [ ] Save: success moment, update-without-duplicate, unsaved-changes dot, warning before leaving with unsaved changes, rename from the top bar
- [ ] Delete plan with confirmation
- [ ] Check: icons are still in place after a browser refresh
- [ ] `docs/learn/07`

**Step 5: AI agent** (TUTOR MODE; Vishwa codes the agent, Claude builds the chat panel UI)
- [ ] Get a free NVIDIA key and run a quick test on the candidate models (image input plus a tool call); pick the default for `.env` (ADR 0003)
- [ ] The model adapter: one function, provider and model set in `.env` (`nim` or `ollama`)
- [ ] Turn the current PDF page into an image, and read the room labels with their positions from the PDF text layer (ADR 0002)
- [ ] Tools: `place_icon(icon_type, page, x, y)` and `ask_user(question)`
- [ ] Agent loop written by hand: call the model, run tools, stop when done, with a turn limit (ADR 0001)
- [ ] Validation: known icon type, x and y within 0–100, current page only, ask instead of guessing
- [ ] Swap the hand-written loop for the SDK's tool runner and compare the two
- [ ] Chat panel UI (Claude builds it): right-panel Agent tab, suggested icons dashed until accepted (one at a time, or Accept all / Reject all), "Accept all and save" in the save dialog, a whole agent reply undoes in one step, chat not saved
- [ ] Optional RAG stretch: placement notes written in our own words from NBC 2016 Part 4 and IS 2190, retrieved per instruction and labelled as good practice, not legal requirements

**Step 6: Quality and delivery** (shared, alongside the other steps)
- [ ] Sample plans in `samples/`: one free-to-use plan from online (licence noted) plus three drawn by us to IS 962 (text labels; scanned, no text; multi-page)
- [ ] Playwright end-to-end tests covering every item on the spec's acceptance criteria list
- [ ] Agent test set (Vishwa): each test plan gets a box for every room, plus instructions; a placement passes if it lands in the right room's box; questions about rooms that don't exist count as passes; score each model
- [ ] README (setup), `docs/API.md`, a short demo video
- [ ] `docs/learn/08`, `09`

## Out of scope (don't build)
Login/registration, PDF export with icons, icon rotation/resizing, drawing tools.

# PDF Plan Creator — project guide for Claude Code

Read these before starting any step:
- `docs/Home_Plan_Creator_MVP_Requirements.pdf`: the full spec (the source of truth for scope). `docs/REQUIREMENTS.md` is a searchable text copy with the same section numbers.
- `docs/DESIGN.md`: design direction, features, UX and motion rules (required reading for any frontend work)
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

## Tools to have installed

Check these are installed before frontend work and tell Vishwa if any are missing. Install only from the official repos listed, and read a skill's SKILL.md before trusting it.

| Tool | What it's for | Install |
|---|---|---|
| frontend-design (Anthropic) | Picking the design direction before any UI code | `npx skills add anthropics/skills --skill frontend-design` |
| taste-skill | Craft rules against generic "AI slop" UI | `npx skills add Leonxlnx/taste-skill` |
| impeccable | Design vocabulary plus `/audit` and `/polish` passes | `npx skills add pbakaus/impeccable --skill impeccable --agent claude-code` |
| emil-design-eng | Whether to animate, and with what timing and easing | `npx skills add emilkowalski/skills --skill emil-design-eng` |
| web-design-guidelines (Vercel) | Accessibility and UX review checklist | `npx skills add vercel-labs/agent-skills --skill web-design-guidelines` |
| gsap-frameworks (GreenSock) | Correct GSAP setup and cleanup in Vue | `npx skills add greensock/gsap-skills --skill gsap-frameworks` |
| Playwright MCP | Lets Claude open the app, take screenshots and click through it | `claude mcp add playwright npx @playwright/mcp@latest` |
| Context7 MCP | Current, version-specific library docs | `claude mcp add --transport http context7 https://mcp.context7.com/mcp` |

How they fit together: use **frontend-design** to set the direction, then **taste** and **impeccable** to enforce craft while building. Use **emil-design-eng** for any motion decision, and finish with **impeccable `/audit`** plus **web-design-guidelines** as the review pass.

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
  decisions.md             a log: date, decision, why, alternatives considered
```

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
- **Editor layout:** icon types and page thumbnails on the left, the plan in the centre, and on the right a collapsible panel with **Agent** and **Legend** tabs. A top bar holds the name, unsaved dot, undo/redo, zoom and Save; a status bar shows the page number and the selected icon's position.
- **Suggested icons:** the agent's icons stay suggested (dashed) until accepted, either one at a time or with Accept all / Reject all. Only accepted icons are saved; the save dialog offers "Accept all and save" when some are still pending. A whole agent reply undoes in one step.
- **Screens:** built for tablet and desktop (768px and up). On a phone, the dashboard and viewer work but editing does not; phone editing is v2.
- **Postgres:** runs in a Podman container from a compose file (`podman compose up -d`).
- **AI model:** free only. NVIDIA NIM's hosted models, with local Ollama as a backup, behind one adapter set in `.env` (ADR 0003). The agent loop is written by hand first, then swapped for the SDK's tool runner (ADR 0001). The agent gets room labels from the PDF text as well as the image (ADR 0002). In v1 it only places icons and asks questions, only on the current page, and the chat isn't saved.
- **Indian official formats:** ISO 7010 / IS 16451 safety icons, IS 962 sample drawings, NBC 2016 Part 4 and IS 2190 for placement rules, Indian English dates (ADR 0004).
- **Sample plans:** one free-to-use plan found online for the demo, plus three we draw ourselves (with text labels, scanned with no text, multi-page) for testing.
- **Agent accuracy:** each test plan has a box for every room. A placement passes if it lands inside the right room's box; a question back counts as a pass when the room really doesn't exist. Every model gets a score.
- **Design direction:** shown as three options side by side on one artboard page; Vishwa picks one in Step 0.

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

- `plans`: id, name, pdf_file_path, created_at, updated_at
- `plan_icons`: id, plan_id (FK, cascade delete), page_number, icon_type, position_x, position_y, created_at, updated_at
- `PUT /api/plans/:id` replaces all of a plan's icons in **one transaction**, so updating never creates duplicates.

## API

- `POST /api/plans`: upload the PDF (PDF only, max 5MB, checked by file type and size, not just the extension) and create a plan
- `GET /api/plans`: list plans (name, created date, icon count)
- `GET /api/plans/:id`: one plan with its icons
- `PUT /api/plans/:id`: update the name and icons
- `DELETE /api/plans/:id`: delete the plan and its file
- (Step 5) `POST /api/plans/:id/agent`: send a chat instruction to the agent

## Build order and tasks

**Step 0: Design direction** (build, before any UI code)
- [ ] Run the frontend-design process and the impeccable setup for this project. Use `docs/DESIGN.md` as the brief.
- [ ] Write the chosen direction into `docs/DESIGN.md` (fonts, colour tokens, spacing scale, motion tokens), then get Vishwa's OK

**Step 1: Foundation** (build)
- [ ] `frontend/` and `backend/` folders, root README skeleton, `.env.example` (no real secrets)
- [ ] Postgres running; `GET /api/health` responds
- [ ] `docs/learn/00-big-picture.md` and `01-how-the-web-works.md`

**Step 2: Backend API** (build, Vishwa reviews)
- [ ] Migrations for `plans` and `plan_icons`
- [ ] Upload route with type and size checks; the original PDF is never modified
- [ ] List / get / update / delete routes with clear error messages
- [ ] API tests for every route, including the failure cases
- [ ] `docs/learn/02`, `03`, `04`, and API docs in `docs/API.md`

**Step 3: PDF editor** (build, design skills on)
- [ ] PDF.js page rendering, page thumbnails, zoom (fit-to-width, +/-), pan
- [ ] Konva layer sized to the rendered page; icons use the coordinate rule
- [ ] Icon sidebar (six custom SVG icons, see DESIGN.md)
- [ ] Drag from the sidebar to place; select, move, delete
- [ ] Undo/redo (history kept in the data, not the canvas), keyboard shortcuts, arrow-key nudge
- [ ] Legend panel with per-page icon counts
- [ ] Check: place icons, zoom, resize the window, and confirm the icons stay on the same spot of the plan
- [ ] `docs/learn/05`, `06`

**Step 4: Screens and saving** (build)
- [ ] Dashboard: Create New Plan, plan cards (thumbnail, name, date, icon count), empty state
- [ ] Saved plan viewer: read-only, Edit Plan, Back to Dashboard
- [ ] Save: name dialog, success moment, update-without-duplicate, unsaved-changes indicator, warning before leaving with unsaved changes
- [ ] Check: icons are still in place after a browser refresh
- [ ] `docs/learn/07`

**Step 5: AI agent** (TUTOR MODE; Vishwa codes)
- [ ] Turn the current PDF page into an image for the model
- [ ] Vision call that lists rooms and their rough positions as JSON
- [ ] Tools: `place_icon(icon_type, page, x, y)` and `ask_user(question)`
- [ ] Agent loop: call the model, run tools, stop when done
- [ ] Validation: known icon type, x and y within 0–100, ask instead of guessing
- [ ] Chat panel UI (Claude builds it): AI-placed icons show as "suggested" until accepted, and a whole AI batch undoes in one step
- [ ] Optional RAG stretch: the agent looks up placement guidelines from a small document set

**Step 6: Quality and delivery** (shared, alongside the other steps)
- [ ] Playwright end-to-end tests covering every item on the spec's acceptance criteria list
- [ ] Agent test set: floor plans plus instructions, with a check of whether icons land in the right room (Vishwa)
- [ ] README (setup), `docs/API.md`, a short demo video
- [ ] `docs/learn/08`, `09`

## Out of scope (don't build)
Login/registration, PDF export with icons, icon rotation/resizing, drawing tools.

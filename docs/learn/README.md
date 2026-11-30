# Learning docs: what goes here and how to write it

Vishwa needs to understand everything that gets built: well enough to explain it to whoever reviews the project, and well enough to understand how backends, frontends and full-stack apps work in general. Every build-mode task updates the file for its topic.

## The files (create each when its step needs it)

| File | Topic | Step |
|---|---|---|
| `00-big-picture.md` | Whole-system map: browser → Vue → API → Express → Postgres + uploads folder | 1 |
| `01-how-the-web-works.md` | HTTP, requests and responses, REST, JSON, status codes, CORS, ports | 1 |
| `02-backend-express.md` | Routes, middleware, controllers, error handling, env vars | 2 |
| `03-database-postgres.md` | Tables, keys, foreign keys, migrations, transactions, SQL vs ORM | 2 |
| `04-file-uploads.md` | Multipart forms, multer, validation, storing files vs storing paths | 2 |
| `05-frontend-vue.md` | Components, reactivity, props and emits, router, state, calling the API | 3 |
| `06-pdf-and-canvas.md` | How PDF.js renders, the Konva layer on top, the coordinate maths | 3 |
| `07-design-and-motion.md` | The design choices and why, how the animations are wired | 4 |
| `08-testing.md` | Unit vs API vs end-to-end tests, what each one catches | 6 |
| `09-explain-this-project.md` | A 2-minute pitch, the architecture in one diagram, key decisions and trade-offs, likely questions with answers | 6 |
| `10-agents-explained.md` | Model call, tool, loop, harness, workflow vs agent, grounding vs RAG (written) | 5 |
| `11-dev-environment.md` | nvm and `.nvmrc`, containers and Podman, compose, `.env` files (written) | 1 |
| `API.md` | Reference, not a lesson: every route, its fields and every error it can return (a spec deliverable) | 2 |

## How to write them (Vishwa's learning style)

- **Example first, theory second.** Start with "when you click Save, here's exactly what happens…", then name the concept.
- **Short sections**, 5–8 lines each.
- **At least one Mermaid diagram per file**, e.g. a sequence diagram of a request going from the browser to the database and back.
- **Trace real code:** link the actual files and functions in this repo (`backend/src/routes/plans.js`, `uploadPlan()`).
- **Explain the why:** why Express, why a transaction, why store percentages.
- **Plain-words glossary** for each new term the first time it appears.
- End each file with **"Check yourself"** (3 short questions, answers in a `<details>` block) and **"Try it"** (one small exercise, like adding a field or breaking something on purpose to see the error).

**Done when** the file traces the code that was just written, has its diagram, and its "Check yourself" questions can be answered from the file alone. The teach-back at each step's gate (`docs/WORKFLOW.md`) tests exactly that.

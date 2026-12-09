# Learning docs

Everything Vishwa reads to understand the project is in this one folder. Read a file when its step comes up, or come back to one whenever you need it.

**How deep to go (Vishwa's call, 30 Nov 2026):** the main learning is the **AI agent** (Step 5, `10-agents-explained.md`). Docs for the build steps (Vue, PDF, the API, the database) are **overviews**: know what each part does and why, not every line. Skim them; go deep on the agent.

## 📚 Start here

| Read | What you'll understand | Time |
|---|---|---|
| `13-node-for-python-people.md` | **New to Node? Start here.** Each package's Python cousin, JS syntax beside Python | 5 min |
| `14-one-instruction-traced.md` | One agent instruction through the code, and the whole agent in Python | 5 min |
| `00-big-picture.md` | The five programs and how they talk | 5 min |
| `01-how-the-web-works.md` | Requests, replies, status codes, CORS | 5 min |
| `02-backend-express.md` | How the server answers a Save | 5 min |
| `03-database-postgres.md` | Tables, migrations, all-or-nothing saves | 5 min |
| `04-file-uploads.md` | How a PDF gets to the server safely | 5 min |
| `05-frontend-vue.md` | Components, props, slots: how a screen is built | 5 min |
| `06-pdf-and-canvas.md` | How the plan is drawn, zoomed and moved | 5 min |
| `07-design-and-motion.md` | Why it looks this way, and how Save and upload work | 5 min |
| `11-dev-environment.md` | nvm, Podman, `.env` | 5 min |
| `16-docker.md` | The whole app in one command: images, containers, volumes | 5 min |
| `10-agents-explained.md` | What an AI agent is, before Step 5 | 5 min |
| `12-agent-code.md` | The agent's code: tools, loop, checks, with Python beside each idea | 5 min |
| `15-agent-at-work.md` | The agent at work: the Agent tab, every page, the eval | 5 min |
| `08-testing.md` | The four kinds of tests, and how to test an AI | 5 min |
| `09-explain-this-project.md` | The 30-second pitch, three decisions, likely interview questions | 5 min |
| `API.md` | Look-up list of every address and error. Search it; don't read it straight through | — |

---

## ✍️ For whoever writes these docs

Vishwa has ADHD. A long page full of text loses him, even when every line is correct. Every file follows this shape, and `03-database-postgres.md` is the model to copy:

1. **Title + one line:** `⏱ About N minutes · Code: <the main files>`. Five minutes or less; split a longer topic into two files.
2. **🧭 In short:** three bullets, one sentence each. Someone who reads only these gets the idea.
3. **Numbered sections (6 at most)**, each headed by a question ("What happens when I click Save?"), split by `---`. Each section carries one idea in 5 lines of prose or fewer.
4. **A concrete example first, then the name.** Start from this app ("you upload Sai Residency…") or everyday life (a bank transfer, an office queue). Name the concept after that.
5. **Pictures over paragraphs:** a small Mermaid `flowchart LR` with 3–5 boxes, or a table. A list beats a sentence with commas.
6. **Bold the one key phrase** in each section, and only that one.
7. **Detail goes behind `<details><summary>More: …</summary>`.** The main page holds only what the gate questions need.
8. **End with:** 📖 Words (a two-column table), ✅ Check yourself (3 one-line questions, answers in `<details>`), 🧪 Try it (optional, 2 minutes).

Writing rules: short sentences in plain words, and every term explained the first time it appears. Link the real files and functions (`backend/src/plan-store.js`, `save()`), and say why each decision was made.

**Done when** the file traces the code that was just written, fits the shape above, and its Check yourself questions can be answered from the main page alone (not the `<details>`). The teach-back at each step's gate (`docs/WORKFLOW.md`) tests exactly that, asked one short question at a time in chat.

| File | Topic | Step |
|---|---|---|
| `00-big-picture.md` | Whole-system map: browser → Vue → API → Express → Postgres + uploads folder | 1 |
| `01-how-the-web-works.md` | HTTP, requests and responses, REST, JSON, status codes, CORS, ports | 1 |
| `02-backend-express.md` | Routes, middleware, error handling, env vars | 2 |
| `03-database-postgres.md` | Tables, keys, migrations, transactions, SQL vs ORM | 2 |
| `04-file-uploads.md` | Multipart forms, multer, checking files, storing files vs paths | 2 |
| `05-frontend-vue.md` | Components, reactivity, props and emits, router, state, calling the API | 3 |
| `06-pdf-and-canvas.md` | How PDF.js renders, the Konva layer on top, the coordinate maths | 3 |
| `07-design-and-motion.md` | The design choices and why, the little motion there is, how Save and upload work | 4 |
| `08-testing.md` | Unit vs API vs end-to-end tests, what each one catches | 6 |
| `09-explain-this-project.md` | A 2-minute pitch, the architecture in one diagram, key decisions, likely questions | 6 |
| `10-agents-explained.md` | Model call, tool, loop, harness, workflow vs agent, grounding vs RAG | 5 |
| `16-docker.md` | Images, containers, compose, volumes; Express serving the built pages; why not Vercel | 7 |
| `11-dev-environment.md` | nvm and `.nvmrc`, containers and Podman, compose, `.env` files | 1 |
| `12-agent-code.md` | The agent's code (tools, loop, validation, rooms), with the Python equivalent beside it | 5 |
| `15-agent-at-work.md` | The Agent tab, reading every page, a model that thinks first, the eval | 5 |
| `13-node-for-python-people.md` | Node vs Python, every package and its Python cousin, a JS syntax table | 5 |
| `14-one-instruction-traced.md` | One instruction from the Agent tab to the model and back; the agent in Python | 5 |
| `API.md` | Reference, not a lesson: every route, its fields and every error (a spec deliverable) | 2 |

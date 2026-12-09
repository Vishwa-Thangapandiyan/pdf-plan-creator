# PDF Plan Creator

**Mark up a home floor plan in the browser.** Upload a plan as a PDF, place icons on it (fire extinguisher, first aid, kitchen stove, sofa, TV, parking), save it, and open it later with every icon exactly where you left it. Or type what you want, like *"a fire extinguisher at the kitchen entrance"*, and an AI agent reads the plan and suggests where the icons go.

![Demo: upload a plan, place icons by clicking and dragging, save, refresh, ask the agent, accept its suggestions, then view the plan](docs/images/demo.gif)

<sub>53 seconds of the real app: upload → place and move icons → save → refresh → the agent suggests two icons → accept → view. The agent's thinking time (about 50 s) is played at 12× speed. [Full video (WebM)](docs/images/demo.webm)</sub>

Vue 3 · Express 5 · PostgreSQL 18 · PDF.js · Konva · an agent loop with tool calls

---

## What it does

- **Upload a plan.** Drop a PDF anywhere on the Plans screen, or choose one. It is checked as a real PDF (up to 20MB) and stored unchanged.
- **Place icons.** Click or drag an icon type onto the plan, then move, nudge or delete it. Zoom, rulers, undo and redo, keyboard shortcuts.
- **Save and reopen.** Positions are stored as a percentage of the page, so icons land in the same spot at any zoom or window size, even after a refresh.
- **View.** A read-only viewer with an icon schedule: how many of each icon, per page. On a phone, the plan sits above the schedule; tap it to read it up close, full screen, and pinch to zoom.

![The editor: a floor plan with icons placed on it, the icon palette on the left and the Agent tab on the right](docs/images/editor.png)

| The Plans screen | The viewer |
|---|---|
| ![The Plans screen: saved plans with thumbnails, icon counts and dates](docs/images/plans.png) | ![The viewer: the plan with its icons and the icon schedule](docs/images/viewer.png) |

### The agent

Type an instruction in the Agent tab. The agent looks at the plan (the picture and the room labels printed on it), places each icon in the room you meant, and says where in that room. **Nothing joins the plan until you accept it.** If it can't tell which room you mean, it asks instead of guessing.

![The Agent tab: the instruction, two suggested icons drawn dashed on the plan, each with Accept and Reject](docs/images/agent.png)

<p align="center"><img src="docs/images/phone.png" alt="The viewer on a phone: the plan above its icon schedule" width="260"></p>

---

## How it works

```mermaid
flowchart LR
  subgraph Browser["Browser · Vue 3 + Vite"]
    UI["Plans screen<br/>Editor · Viewer"]
    PDF["PDF.js draws the page"]
    K["Konva draws the icons"]
  end
  subgraph Server["Express API · Node 24"]
    R["/api/plans routes"]
    A["Agent loop"]
  end
  DB[("PostgreSQL 18<br/>plans · plan_icons")]
  F[["PDF files<br/>stored unchanged"]]
  M{{"Vision model<br/>NVIDIA NIM (free)"}}

  UI -- "JSON over HTTP" --> R
  R --> DB
  R --> F
  R --> A
  A -- "page image + room labels" --> M
  M -- "tool calls" --> A
```

An icon is stored as its **centre, in percent of the page** (0–100, from the top-left), with its page number. That one rule is why icons never drift when you zoom or resize.

The agent is a hand-written loop around three tools:

```mermaid
sequenceDiagram
  participant You
  participant Loop as Agent loop
  participant Model as Vision model
  You->>Loop: "Put a fire extinguisher at the kitchen entrance"
  Loop->>Model: the page image, room labels, the instruction, 3 tools
  Model->>Loop: place_icon { fire_extinguisher, room: KITCHEN, x: 55, y: 82 }
  Loop->>Loop: check it: known icon? page it has seen? 0–100? near that room?
  Loop->>Model: "OK" (or what to fix, so it can correct itself)
  Model->>Loop: done
  Loop->>You: 1 suggestion, drawn dashed, waiting for Accept
```

| Tool | What the model uses it for |
|---|---|
| `place_icon` | Suggest one icon: type, page, room, where in the room, x and y |
| `look_at_page` | See another page of a multi-page plan before placing icons there |
| `ask_user` | Ask a question when the room or the request is unclear |

Every tool call is checked before it becomes a suggestion. A wrong one goes back to the model as a sentence saying what to fix. On our test set of 29 instructions over 5 plans, the default model gets **29 of 29** right (its last run, 9 Dec; an earlier agent scored 24 of 26) (`docs/evals/agent-scores.md`).

---

## Run it with one command (Docker)

**You need:** [Docker](https://docs.docker.com/get-docker/), or [Podman](https://podman.io/) with `podman-compose`. Nothing else: Node, the packages and Postgres all come inside the containers.

```bash
git clone https://github.com/Vishwa-Thangapandiyan/pdf-plan-creator.git
cd pdf-plan-creator
docker compose up --build          # or: podman compose up --build
```

Open **http://localhost:8080**. The first build takes a minute or two; later starts take seconds.

- **The agent** needs a free key from [build.nvidia.com](https://build.nvidia.com): `cp .env.example .env`, put the key in `NVIDIA_API_KEY`, and run the command again. Everything else works without it.
- **To stop:** `Ctrl+C`, then `docker compose down`. Your plans and their PDFs stay in two volumes; `docker compose down -v` deletes them.
- **Port 5432 already taken** by another Postgres? Add `DB_PORT=5433` to `.env`.

How it's built: `Dockerfile`, `compose.yaml`, and `docs/learn/16-docker.md`.

## Run it for development

**You need:** Node 24 ([nvm](https://github.com/nvm-sh/nvm)), [Podman](https://podman.io/) with `podman-compose` for the database, and Chromium or Chrome for the browser tests. For the agent, a free API key from [build.nvidia.com](https://build.nvidia.com).

```bash
git clone https://github.com/Vishwa-Thangapandiyan/pdf-plan-creator.git
cd pdf-plan-creator
nvm install                        # Node 24, from .nvmrc
cp .env.example .env               # then put your NVIDIA key in NVIDIA_API_KEY (only the agent needs it)
podman compose up -d db            # only the database: Postgres 18 on localhost:5432

npm install
npm install --prefix backend
npm install --prefix frontend
npm run migrate --prefix backend   # creates the tables
```

Then, in two terminals:

```bash
npm run dev --prefix backend       # API on http://localhost:3000
npm run dev --prefix frontend      # app on http://localhost:5173
```

Open **http://localhost:5173**. No PDF to hand? On the first visit the Plans screen offers **Open the sample**, a real 2BHK plan; the PDFs in `samples/` work too.

To stop: `Ctrl+C` in each terminal, then `podman compose down`. Your plans stay in the `plancreator-pgdata` volume.

## Test it

```bash
npm test             # everything: backend, frontend, then the browser tests
npm run test:unit    # backend and frontend only (fast)
npm run test:e2e     # browser tests; starts both servers if they aren't running
```

| Suite | Tests | What it covers |
|---|---|---|
| Backend (Vitest) | 278 | every API route and error message, the database, the agent's checks and loop with a scripted model, the PDF export on turned pages |
| Frontend (Vitest) | 315 | screens, the editor, undo and redo, the Agent tab |
| Browser (Playwright) | 35 | every acceptance criterion of the spec, in a real browser against the real API (`docs/ACCEPTANCE.md`) |
| Agent eval | 61 cases | the live model on 5 sample plans and 30 real Finnish plans (CubiCasa5K): right room, or a question when there is no such room. Main model: 48/61 (30/31 drawn, 18/30 real) |

The backend tests use a separate `plancreator_test` database, so they never touch your plans.

---

## What's where

```
frontend/            Vue 3 app: src/views/ (screens), src/components/editor/, src/editor/ (icon history, maths)
backend/             Express API: src/routes/plans.js, src/agent/ (loop, tools, checks), src/model/ (the model adapter)
backend/migrations/  numbered SQL files that create the tables
backend/evals/       the agent eval: instructions and expected rooms
e2e/                 Playwright browser tests
samples/             sample plans (one from online, four drawn) and the answer key for the eval
docs/learn/          how every part works, step by step, with Python beside the JavaScript for the agent
docs/learn/API.md    every route, field and error message
docs/adr/            why the big decisions were made
```

## Read more

- [`docs/learn/00-big-picture.md`](docs/learn/00-big-picture.md): how the pieces fit, then one guide per part
- [`docs/learn/12-agent-code.md`](docs/learn/12-agent-code.md) and [`15-agent-at-work.md`](docs/learn/15-agent-at-work.md): the agent, line by line
- [`docs/learn/API.md`](docs/learn/API.md): the API reference
- [`docs/FEATURES.md`](docs/FEATURES.md): every feature, by screen
- [`docs/DESIGN.md`](docs/DESIGN.md): the design system

## Credits

The online sample plan is [*2 bhk Bungalow floor plan*](https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg) by Jithurad4539, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via Wikimedia Commons, placed unchanged on a PDF page. The other sample plans are drawn for this project.

The code is open source under the [MIT License](LICENSE), © 2026 Vishwa Thangapandiyan.

# PDF Plan Creator

Upload a home floor plan (PDF), place icons on it (kitchen stove, parking, sofa, TV, fire extinguisher, first aid), save it, and reopen it with every icon in the same place. Later, an agent can also suggest icons from a typed instruction.

Status: Step 1 (foundation) of the build. The steps and their progress are listed in `docs/WORKFLOW.md`.

## Requirements
- **Node 24** via [nvm](https://github.com/nvm-sh/nvm). The version is pinned in `.nvmrc`.
- **[Podman](https://podman.io/)** with `podman-compose` (`uv tool install podman-compose`), to run Postgres in a container.
- **Chromium or Chrome** for the end-to-end tests. They use `/usr/bin/chromium-browser` if it exists; otherwise run `npx playwright install chromium` once.
- For the agent (Step 5 only): a free NVIDIA API key from build.nvidia.com, or [Ollama](https://ollama.com/) for a local model.

## Set up (once)
```bash
git clone <this repo>     # then cd into the folder it made
nvm install               # installs Node 24 from .nvmrc if you don't have it, then uses it
cp .env.example .env      # your local settings; the defaults work as they are
podman compose up -d      # starts Postgres 18 on localhost:5432 (and creates the test database)
until podman exec plancreator-db pg_isready -U plancreator -q; do sleep 1; done   # wait until it's ready

npm install               # root: Playwright, for end-to-end tests
npm install --prefix backend
npm install --prefix frontend
npm run migrate --prefix backend   # creates the tables (run again whenever backend/migrations/ gets a new file)
```

## Run it
Use two terminals (run `nvm use` in each first):

```bash
npm run dev --prefix backend    # API on http://localhost:3000 (restarts when you save a file)
npm run dev --prefix frontend   # app on http://localhost:5173
```

Open http://localhost:5173. The Plans screen should say **"Server running · database connected"**. If it says the database isn't reachable, run `podman compose up -d`.

To check the API on its own, open http://localhost:3000/api/health. It should return `{"status":"ok","api":"running","database":"connected"}`.

## Test it
```bash
npm test             # from the root: backend tests, frontend tests, then end-to-end tests
npm run test:unit    # only the backend and frontend tests (fast)
npm run test:e2e     # only the browser tests; starts both servers itself if they aren't running (Postgres must be up)
```

Backend tests use the separate `plancreator_test` database (`TEST_DATABASE_URL`), so they never touch your plans.

## What's where
```
backend/            Express API (src/app.js builds the app, src/server.js starts it)
frontend/           Vue 3 + Vite app (src/views/ are the screens, src/styles/ is the design template)
e2e/                Playwright end-to-end tests, run from the root
backend/migrations/ numbered SQL files that create and change the tables (npm run migrate)
samples/            the sample plan PDF (and the script that builds it)
db/init/            SQL that runs the first time the database volume is created
compose.yaml        the Postgres container
docs/               the spec, design, workflow, decisions (adr/) and how-it-works guides (learn/)
```

Code style: Prettier, one config for the whole repo (`npm run format` at the root for the backend and tests, `npm run format --prefix frontend` for the app).

## Stop it
`Ctrl+C` in each terminal, then `podman compose down`. Your data stays in the `plancreator-pgdata` volume; only `podman compose down -v` deletes it.

## Project docs
- `docs/WORKFLOW.md`: the build order, the current step and what closes each step
- `docs/REQUIREMENTS.md`: the spec (a text copy of the PDF in `docs/`)
- `docs/FEATURES.md`: every feature by screen and step
- `docs/DESIGN.md`: the design direction and the page template
- `GLOSSARY.md`: the words this project uses
- `docs/adr/`: why the big decisions were made
- `docs/learn/`: how everything works, explained step by step (start with `00-big-picture.md`), and `API.md`, the API reference
- `AGENTS.md`: instructions for AI coding agents working on this repo

# 11 · The dev environment

## Start with what you type

```bash
cd ~/Documents/BizFury-Project
nvm use                  # switch to the Node version in .nvmrc (24)
podman compose up -d db  # start Postgres in a container, in the background
cp -n .env.example .env  # first time only: your local settings
```

After that, the database is listening on `localhost:5432`, and the apps read their settings from `.env`. Start the apps with `npm run dev --prefix backend` and `npm run dev --prefix frontend` (the full list is under "The npm scripts" below).

```mermaid
flowchart LR
    subgraph Laptop
        nvm["nvm → Node 24<br/>(.nvmrc)"] --> FE["frontend/<br/>Vue + Vite :5173"]
        nvm --> BE["backend/<br/>Express :3000"]
        ENV[".env<br/>(secrets, settings)"] -.read by.-> BE
        subgraph Podman
            DB[("Postgres 18<br/>container plancreator-db :5432")]
            VOL[["volume<br/>plancreator-pgdata"]]
            DB --- VOL
        end
        BE -->|DATABASE_URL| DB
        BE -->|Step 5| NIM["NVIDIA NIM<br/>(internet)"]
        BE -.backup.-> OLL["Ollama<br/>localhost:11434"]
    end
```

## Why nvm and not conda
Conda is made for Python projects (and data science libraries). This project is **JavaScript on Node**, so conda adds nothing. **nvm** (Node Version Manager) installs and switches between Node versions. `.nvmrc` holds `24`, so anyone running `nvm use` in this folder gets the same Node. Conda's `base` env may still be active in your terminal; it doesn't get in the way, because nvm's Node comes first on your `PATH`.

## What a container is
A **container** is a small, isolated box that runs one program with everything it needs, without installing that program on your laptop. Our Postgres runs inside one. If you delete the container, your laptop stays clean. **Podman** is the tool that runs containers (like Docker, but it doesn't need a background service or root).

## What compose does
`compose.yaml` describes the containers this project needs: which image (`postgres:18-alpine`), which port (`127.0.0.1:5432`, so it's reachable only from this laptop), the username and password, and where to keep the data. `podman compose up -d db` reads that file and starts only the database; `podman compose down` stops it. (The same file also describes the whole app in a container, `app`, for `docker compose up`: `docs/learn/16-docker.md`.)

## Where your data lives
Containers are throwaway, but your plans shouldn't be. The **volume** `plancreator-pgdata` is a storage area that survives the container being stopped or recreated. `db/init/01-test-database.sql` runs only the first time the volume is created. It makes a second database, `plancreator_test`, so automated tests never touch your real plans.

## Why `.env`
Settings that change between machines (database address, API keys) go in `.env`, which git ignores, so keys never end up on GitHub. `.env.example` is the committed template with no real secrets. The backend reads `.env` when it starts (`node --env-file=../.env`), and `backend/src/config.js` checks the settings it needs: without `DATABASE_URL` it stops at once and tells you to copy `.env.example`.

## Handy commands
| You want to… | Run |
|---|---|
| See if the database is running | `podman ps` |
| Open a SQL prompt | `podman exec -it plancreator-db psql -U plancreator` |
| Stop the database | `podman compose down` |
| Wipe the database completely (deletes all plans!) | `podman compose down -v` |

## The npm scripts (from Step 1)
Each `package.json` has a `scripts` section: short names for longer commands. `npm run <name>` runs one, and `npm test` is short for `npm run test`.

| Where | Script | What it really runs | Why it's written that way |
|---|---|---|---|
| `backend/` | `dev` | `node --watch --env-file=../.env src/server.js` | `--env-file` loads `.env` (built into Node 24, so there's no dotenv package); `--watch` restarts the server when you save a file |
| `backend/` | `start` | the same, without `--watch` | for running it normally |
| `backend/` | `test` | `vitest run` | `vitest.config.js` loads `../.env` itself, so the tests find `TEST_DATABASE_URL` |
| `frontend/` | `dev` | `vite` | the dev server on 5173, with instant reload and the `/api` proxy |
| `frontend/` | `build` | `vite build` | the files a real server would host, in `frontend/dist/` |
| `frontend/` | `test` | `vitest run` | unit tests in a fake browser (jsdom) |
| `frontend/` | `lint` | oxlint, then eslint | catches mistakes such as unused variables and Vue misuse |
| root | `test` | `test:unit` then `test:e2e` | everything in one command |
| root | `test:e2e` | `playwright test` | starts both servers if they aren't running (`playwright.config.js`, `webServer`) |

`--prefix backend` runs a script in another folder without `cd`-ing there: `npm run dev --prefix backend`.

## Plain-words glossary
- **Image:** the recipe for a container (here, "Postgres 18 on Alpine Linux").
- **Port:** a numbered door on your computer that a program listens on (Postgres uses 5432).
- **Environment variable:** a named setting a program reads at start-up, like `DATABASE_URL`.

## Check yourself
1. Why is Postgres bound to `127.0.0.1:5432` and not just `5432`?
2. If you run `podman compose down` and then `up -d db`, are your saved plans still there?
3. Why is `.env` git-ignored but `.env.example` committed?

<details><summary>Answers</summary>

1. `127.0.0.1` means only programs on this laptop can connect; other devices on your Wi-Fi can't.
2. Yes. The data is in the `plancreator-pgdata` volume, which `down` keeps (only `down -v` deletes it).
3. `.env` holds real secrets for your machine; `.env.example` shows everyone which settings exist, with no secrets.
</details>

## Try it
Run `podman exec -it plancreator-db psql -U plancreator -c '\l'` and find `plancreator` and `plancreator_test` in the list (`plancreator_app` is the Docker app's, `docs/learn/16-docker.md`). Then run `podman compose down`, check `podman ps` (it's gone), and bring it back with `podman compose up -d db`.

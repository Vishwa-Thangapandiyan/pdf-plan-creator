# 00 · The big picture

## Start with what happens
You open http://localhost:5173 and the Plans screen says **"Server running · database connected"**. To get that one line, five programs worked together in under a second:

1. **The browser** asked Vite for the page.
2. **Vite** (the frontend dev server) sent back the Vue app.
3. **The Vue app** asked for `/api/health`, sending the request to Vite.
4. **Vite** passed it on to **Express** (the backend) on port 3000.
5. **Express** asked **Postgres** `SELECT 1`, got an answer, and replied `{"status":"ok", …}`.

The Vue app turned that reply into the words on screen.

```mermaid
sequenceDiagram
    participant B as Browser
    participant V as Vite :5173
    participant E as Express :3000
    participant P as Postgres :5432 (Podman)
    B->>V: GET /  (the page)
    V-->>B: index.html + the Vue app
    B->>V: GET /api/health
    V->>E: GET /api/health  (proxy)
    E->>P: SELECT 1
    P-->>E: 1
    E-->>V: 200 {"status":"ok","database":"connected"}
    V-->>B: same reply
    Note over B: PlansView shows "Server running · database connected"
```

## The parts, and where they live
| Part | Folder | Its one job |
|---|---|---|
| **Frontend** (Vue 3 + Vite) | `frontend/` | Everything you see and click. Runs in the browser. |
| **Backend** (Express) | `backend/` | Answers requests at `/api/...`: reads and writes plans, stores PDFs. Runs on your laptop in Node. |
| **Database** (Postgres 18) | runs in Podman, set up by `compose.yaml` | Keeps plans and icon positions safe between visits. |
| **Uploads folder** (Step 2) | `backend/uploads/` | Keeps the PDF files themselves. The database stores only the path to each one. |
| **End-to-end tests** (Playwright) | `e2e/` | Drives a real browser through the whole chain to prove it works. |

## Follow the health check through the code
- `frontend/src/views/PlansView.vue`: when the screen appears (`onMounted`), it calls `fetchHealth()`.
- `frontend/src/api/health.js`: `fetchHealth()` requests `/api/health`, and `describeHealth()` turns the reply into words.
- `frontend/vite.config.js`: the `proxy` setting sends `/api/...` on to port 3000.
- `backend/src/server.js`: start-up. It reads settings, opens the database pool, builds the app and listens on port 3000.
- `backend/src/app.js`: `createApp({ db })` puts the pieces of Express in order.
- `backend/src/routes/health.js`: the route itself. It runs `SELECT 1` and answers 200, or 503 if Postgres doesn't reply within 2 seconds.

## Why it's split this way
- **The frontend and backend are separate programs** because they run in different places (the browser and your laptop), and the browser must never hold the database password.
- **The backend never touches the screen, and the frontend never touches the database.** Each side can change without breaking the other, as long as the `/api` contract stays the same.
- **The database runs in a container**, so it is the same Postgres 18 on every machine and leaves no install behind (see `11-dev-environment.md`).
- **`createApp` is separate from `server.js`** so tests can build the app and hand it a test database or a fake one, without opening a port (see `backend/test/health.test.js`).

## Plain-words glossary
- **Frontend / backend:** the part that runs in the browser / the part that runs on the server.
- **API:** the list of addresses (`/api/health`, later `/api/plans`) the frontend may ask the backend for, and what each one answers.
- **Proxy:** a middleman that passes requests on. Vite passes `/api` requests on to Express.
- **Pool:** a few database connections kept open and lent out to each query (`backend/src/db.js`).

## Check yourself
1. Which program actually talks to Postgres: the browser, Vite or Express?
2. Why does the frontend ask for `/api/health` and not `http://localhost:3000/api/health`?
3. Why does `server.js` exist when `app.js` already builds the app?

<details><summary>Answers</summary>

1. Only Express. The browser can't reach the database, and that's on purpose, because the password stays on the server.
2. So the browser only ever talks to one site (port 5173). Vite's proxy forwards it, which avoids cross-site (CORS) rules. Details in `01-how-the-web-works.md`.
3. `app.js` builds the app without starting it, so tests can use it directly. `server.js` is the one place that opens the real database and listens on a port.
</details>

## Try it
Stop the database with `podman compose down`, then reload http://localhost:5173. Which words appear, and which file chose them? Open http://localhost:3000/api/health too, and note its status code in the browser's Network tab. Start the database again with `podman compose up -d db`.

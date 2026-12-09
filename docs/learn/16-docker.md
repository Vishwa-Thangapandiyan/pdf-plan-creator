# 16 · The app in Docker

> ⏱ About 5 minutes · Code: `Dockerfile`, `compose.yaml`, `.dockerignore`, `serveFrontend()` in `backend/src/app.js`

## 🧭 In short

- **An image is the whole app frozen in a box:** the operating system, Node 24, the packages, the built pages and the server. A **container** is that box running.
- `compose.yaml` runs **two containers side by side**, the app and Postgres, so `docker compose up` starts everything.
- Uploaded PDFs and the database live in **volumes**, folders that outlive the containers.

---

## 1 · What problem does Docker solve?

Without Docker, someone who clones the repo needs the right Node, two `npm install`s, a `.env`, Postgres, a migration and two terminals. Seven steps, and each can fail on their computer ("wrong Node version").

With Docker it's one step:

```bash
docker compose up --build     # then open http://localhost:8080
```

**In Python terms:** a `venv` plus `requirements.txt` pins your *libraries*. An image pins *everything*, down to the operating system. "Works on my machine" becomes "works on every machine".

---

## 2 · What does the Dockerfile do?

It's a recipe, read top to bottom. Each line adds a layer to the image:

```dockerfile
FROM node:24-slim AS frontend     # stage 1: start from Linux + Node 24
COPY frontend/package*.json ./
RUN npm ci                         # install packages
COPY frontend/ ./
RUN npm run build                  # Vue → plain HTML/CSS/JS in dist/

FROM node:24-slim                  # stage 2: a fresh, clean box
RUN npm ci --omit=dev              # only what the server needs to run
COPY --from=frontend /app/frontend/dist /app/frontend/dist
CMD node scripts/migrate.js && exec node src/server.js
```

**Two stages:** stage 1 builds the pages with Vite, and stage 2 keeps only the result. The tools that built the pages never ship, so the image is smaller and safer (345MB).

<details><summary>More: why the package files are copied before the code</summary>

Docker caches each layer. While `package.json` hasn't changed, `npm ci` comes from the cache and only the layers after it run again. So editing a `.vue` file rebuilds in seconds, not minutes. In Python it's the same trick: `COPY requirements.txt` and `pip install` before `COPY . .`.
</details>

---

## 3 · How do two containers work together?

```mermaid
flowchart LR
    B["Your browser<br/>localhost:8080"] --> A["app container<br/>Express :3000"]
    A -- "db:5432" --> D[("db container<br/>Postgres")]
    A --> U[["volume<br/>plancreator-uploads"]]
    D --> P[["volume<br/>plancreator-pgdata"]]
```

- **Ports:** inside, the server listens on 3000. `"127.0.0.1:8080:3000"` in `compose.yaml` connects your laptop's 8080 to it.
- **Names:** compose puts both containers on one private network, so the app finds the database at the address **`db`**, the service's name, not `localhost`.
- **Order:** `depends_on: condition: service_healthy` makes the app wait until Postgres answers.

---

## 4 · Why does Express serve the pages now?

In development there are two servers: Vite (pages, :5173) and Express (API, :3000). In the image there's no Vite, only the built files. So **one Express serves both** (`serveFrontend()` in `backend/src/app.js`, switched on by `STATIC_DIR`):

| Address | Answer |
|---|---|
| `/assets/index-a1b2.js` | the file, as it is |
| `/plans/3/edit` | `index.html`; the Vue router then shows the editor |
| `/api/...` | the API, as before; unknown ones still get the JSON 404 |

```python
# the same idea in Flask
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def page(path):
    if path.startswith("api/"): abort(404)
    if os.path.exists(f"dist/{path}"): return send_from_directory("dist", path)
    return send_from_directory("dist", "index.html")
```

---

## 5 · Where do my plans live?

A container is thrown away and made fresh on every rebuild. Anything written inside it is lost, unless it's in a **volume**:

| Volume | Holds |
|---|---|
| `plancreator-pgdata` | the database: plans and icon positions |
| `plancreator-uploads` | the uploaded PDFs (`/data/uploads` inside the app) |

`docker compose down` keeps both; `down -v` deletes them. The app in Docker uses its own database, **`plancreator_app`**, so the plans you make while developing (whose PDFs sit in `backend/uploads/`, not in the volume) never show up there with their PDFs missing.

<details><summary>More: why your laptop needed one extra command</summary>

`db/init/02-app-database.sql` creates `plancreator_app`, but scripts in `db/init/` run **only the first time a volume is created**. Your volume is from Step 1, so it was created once by hand: `podman exec plancreator-db createdb -U plancreator plancreator_app`. Someone cloning the repo today gets it automatically.
</details>

---

## 6 · Why Docker and not Vercel?

Vercel runs small functions that start and stop per request. Two things in this app don't fit: **a request body is capped at about 4.5MB** (our PDFs go up to 20MB), and **files written to disk vanish** (our PDFs are kept on disk). Fixing that means a hosted database plus file storage, a rewrite. Docker runs the app as it is. For a public link, a host that runs containers (Render, Railway, Fly.io) takes this same image.

---

## 📖 Words

| Word | Means |
|---|---|
| Image | The app and everything it needs, frozen; built from the `Dockerfile` |
| Container | An image, running |
| Volume | A folder kept outside the container, so data survives rebuilds |
| Compose | Runs several containers together from `compose.yaml` |
| Multi-stage build | Build in one box, ship only the result in a second |
| Podman | Docker's open-source twin; the same commands, no background service |

## ✅ Check yourself

1. Inside the app container, why is the database's address `db` and not `localhost`?
2. You run `docker compose down`, then `up`. Are your plans still there? And after `down -v`?
3. Why does Express answer `/plans/3/edit` with `index.html`?

<details><summary>Answers</summary>

1. Each container is its own little computer, so `localhost` is the app's own box. Compose names the database container `db` on their shared network.
2. Yes, they're in volumes. After `down -v`, no: `-v` deletes the volumes.
3. That address is a page of the Vue app, not a file. `index.html` loads Vue, and the Vue router reads the address and shows the editor.
</details>

## 🧪 Try it (optional, 2 minutes)

Run `podman compose up -d`, open http://localhost:8080 and make a plan. Run `podman compose down` and `podman compose up -d` again: the plan is still there. Then `podman exec -it plancreator-app sh` and `ls /data/uploads`: there's your PDF, inside the container.

# Node for a Python person

⏱ About 5 minutes · Code: `backend/package.json`, `frontend/package.json`

## 🧭 In short
- Node is to JavaScript what `python` is to Python: the program that runs the code.
- Every package here has a Python cousin you've probably heard of (Flask, psycopg, pytest).
- JavaScript syntax is about 80% Python with braces; a 10-row table covers the rest.

---

## 1. What are Node and npm, in Python words?

| Python | This project (JavaScript) |
|---|---|
| `python app.py` | `node src/server.js` |
| `pip install flask` | `npm install express` |
| `requirements.txt` | `package.json` (the `dependencies` list) |
| `venv/` / `site-packages` | `node_modules/` (one per app, never committed) |
| `pyenv` / picking a Python version | `nvm` (`.nvmrc` says Node 24) |
| `python -m pytest` | `npm test` |

There are **two apps, each with its own `package.json`**: `backend/` (the server) and `frontend/` (what runs in the browser).

---

## 2. What does each package do?

**Backend** (`backend/package.json`):

| Package | What it does here | Python cousin |
|---|---|---|
| `express` | Answers web requests: `POST /api/plans/7/agent` → a function | Flask |
| `pg` | Talks to Postgres | psycopg |
| `multer` | Receives an uploaded PDF | Flask's `request.files` |
| `pdfjs-dist` | Opens a PDF: reads its text, draws a page | PyMuPDF |
| `@napi-rs/canvas` | The surface PDF.js draws the page on, saved as a PNG | Pillow |
| `vitest` · `supertest` | Tests · fake requests to the server in tests | pytest · Flask's `test_client()` |
| `openai` | Only for the comparison in `loop-sdk.js`; the real agent doesn't use it | `openai` |

**Frontend** (`frontend/package.json`):

| Package | What it does here | Python cousin |
|---|---|---|
| `vue` | Builds the screens from components (`AgentPanel.vue`) | none: like Jinja templates that update themselves |
| `vue-router` | Which screen shows for which address (`/plans/7/edit`) | Flask's `@app.route`, but in the browser |
| `konva` · `vue-konva` | Draws the icons on top of the plan, draggable | matplotlib patches you can drag |
| `pdfjs-dist` | Draws the PDF page in the browser | PyMuPDF |
| `vite` | Runs the dev server and bundles the app | `flask run --reload` |

**The agent uses no AI library at all.** It calls NVIDIA's model with plain `fetch`, which is JavaScript's `requests.post`.

---

## 3. What does JavaScript look like next to Python?

| Python | JavaScript |
|---|---|
| `x = 5` | `const x = 5` (never changes) · `let x = 5` (can change) |
| `def add(a, b): return a + b` | `function add(a, b) { return a + b }` |
| `lambda a: a * 2` | `(a) => a * 2` |
| `f"Page {n}"` | `` `Page ${n}` `` |
| `{"page": 1}` (dict) | `{ page: 1 }` (object) |
| `[i.room for i in icons]` | `icons.map((i) => i.room)` |
| `[i for i in icons if i.suggested]` | `icons.filter((i) => i.suggested)` |
| `page, text = x["page"], x["text"]` | `const { page, text } = x` |
| `a.b if a else None` | `a?.b` |
| `x if x is not None else 5` | `x ?? 5` |

`async` / `await` mean the same as in Python's `asyncio`: wait here for the network, without freezing everything else.

<details><summary>More: import and export</summary>

`export function runAgent()` in `loop.js` makes the function importable. `import { runAgent } from './agent/loop.js'` is Python's `from agent.loop import run_agent`. The `./` means "next to this file".
</details>

---

## 4. Which folders matter?

```mermaid
flowchart LR
  A[frontend/src<br/>the screens] -->|fetch| B[backend/src/routes<br/>the addresses]
  B --> C[backend/src/agent<br/>the agent]
  B --> D[(Postgres<br/>the plans)]
  C -->|fetch| E[NVIDIA model]
```

- `backend/src/agent/`: **the part you're here to learn**. Four small files (§5).
- `backend/src/routes/plans.js`: every web address the server answers.
- `frontend/src/components/editor/AgentPanel.vue`: the Agent tab you type into.
- `*/test/`, `__tests__/`, `e2e/`: tests. Skip them at first.

---

## 5. What's in the agent folder?

| File | One line | Python cousin |
|---|---|---|
| `tools.js` | The two tools described as JSON: `place_icon`, `ask_user` | the `tools=[...]` list you'd pass to OpenAI |
| `loop.js` | **The agent loop**: ask the model, run its tools, repeat | a `while` loop around `requests.post` |
| `validate.js` | Checks every `place_icon` before trusting it | an `if` that rejects bad input |
| `rooms.js` | Which text on the page is a room, and which room a name means | a helper module |

Plus `backend/src/model/chat.js`: the one function that sends a request to the model.

**Next:** `14-one-instruction-traced.md` follows one instruction through these files, with the whole agent written in Python.

---

## 📖 Words

| Word | Meaning |
|---|---|
| Node | The program that runs JavaScript outside the browser |
| npm | Installs packages, like pip |
| `package.json` | The app's package list and commands, like `requirements.txt` plus a Makefile |
| Package | A library someone published, like a PyPI package |
| `fetch` | Sends a web request, like `requests.get/post` |
| Component | A piece of a screen in its own `.vue` file |

## ✅ Check yourself
1. Which package answers web requests on the server?
2. What is `icons.map((i) => i.room)` in Python?
3. Which file holds the agent loop?

<details><summary>Answers</summary>

1. `express` (Flask's cousin).
2. `[i.room for i in icons]`.
3. `backend/src/agent/loop.js`.
</details>

## 🧪 Try it
Open `backend/package.json` and find `"test"` under `"scripts"`. That's what `npm test` runs.

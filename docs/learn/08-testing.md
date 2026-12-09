# 08 · How the tests work

> ⏱ About 5 minutes · Code: `backend/test/`, `frontend/src/**/__tests__/`, `e2e/`, `backend/scripts/eval-agent.mjs`

## 🧭 In short

- A test is **a tiny program that uses the app and checks the answer**, so a machine notices when something breaks, not a person three days later.
- There are four kinds, from small and fast to big and slow: **unit, API, browser, eval**.
- Each kind catches a different mistake, so the project needs all four.

---

## 1 · What is a test, really?

You change the zoom maths. Did you break anything? Without tests you'd open the app, zoom in, zoom out, squint. With a test, the computer does it in a millisecond:

```js
// frontend/src/pdf/__tests__/view-maths.spec.js
it('rounds and keeps zoom within 25–400%', () => {
  expect(clampZoom(137.6)).toBe(138)
  expect(clampZoom(900)).toBe(400)
})
```

```python
# the same test in Python (pytest)
def test_rounds_and_keeps_zoom_within_25_to_400():
    assert clamp_zoom(137.6) == 138
    assert clamp_zoom(900) == 400
```

`it(...)` is one test, `expect(a).toBe(b)` is `assert a == b`, and **Vitest** is our pytest. The test's name is a sentence, so a failure reads like a bug report.

---

## 2 · What are the four kinds?

```mermaid
flowchart LR
    U["Unit<br/>one function"] --> A["API<br/>server + real database"]
    A --> B["Browser<br/>the whole app, clicked"]
    B --> E["Eval<br/>the live AI model"]
```

| Kind | Tool | Count | Runs in | Example from this app |
|---|---|---|---|---|
| **Unit** | Vitest | 296 frontend + 111 backend | milliseconds | `clampZoom(900)` gives 400 |
| **API** | Vitest + supertest | 125 backend | seconds | saving twice keeps 2 icons, not 4 |
| **Browser** (end-to-end) | Playwright | 33 | about 2 minutes | upload, place, save, refresh: the icon is still there |
| **Eval** | our own script | 29 cases | about 10 minutes | "a sofa in the hall" lands in the living room |

**Small tests are many and fast; big tests are few and slow.** A unit test tells you exactly which function broke. A browser test tells you the user would notice.

---

## 3 · How does an API test check the server and database?

It sends real requests to the real Express app and looks at the real database, without opening a browser:

```js
// backend/test/plans-routes.test.js
it('saving the same plan twice never duplicates its icons', async () => {
  const plan = await createPlan()
  await save(plan.id, { name: plan.name, icons: [sofa, stove] })
  await save(plan.id, { name: plan.name, icons: [sofa, stove] })
  const res = await request(app).get(`/api/plans/${plan.id}`)
  expect(res.body.icons).toHaveLength(2)
})
```

`request(app)` comes from **supertest**, the cousin of Flask's `app.test_client()`. It runs against a separate database, **`plancreator_test`**, wiped before each file. The wipe refuses any database whose name doesn't end in `_test` (`backend/test/helpers/test-db.js`), so your real plans are safe.

---

## 4 · How does a browser test work?

**Playwright** opens Chromium and uses the app like a person: it clicks, drags, types and reloads. Then it checks what's on screen, even the colour of a pixel:

- `e2e/saving.spec.js`: places icons, saves, **reloads the page**, and checks each icon is drawn at the same spot.
- `e2e/errors.spec.js`: runs a full visit and fails on any script error, console error or server error (500).

Each spec in `docs/ACCEPTANCE.md` has one browser test **named after it**. That's how we prove the app does what the spec asks. `playwright.config.js` starts both servers by itself if they aren't running.

---

## 5 · How do you test an AI that answers differently each time?

Two ways, for two questions:

1. **"Does our code handle every answer?"** A **fake model** replies from a script (`scriptedModel()` in `backend/test/agent-loop.test.js`). The model asks for a tool, then gets cut off, then names a page that doesn't exist. Same answers every run, free and instant. The browser tests fake the agent too, with `page.route`.
2. **"Is the real model any good?"** The **eval** (`backend/scripts/eval-agent.mjs`) sends 29 instructions to the live model. It scores each one: did the icon land inside the right room's box? Score: **29/29** on its last run (the agent before it: 24/26) (`docs/evals/agent-scores.md`).

A test must give the same result every time; the live model doesn't. **So tests check our code, and the eval measures the model.**

<details><summary>More: why the eval stamps a fingerprint on each score</summary>

Each score row has an **Agent** column, a short hash of everything in `backend/src/agent/`. Change the prompt or a tool, and the hash changes, so an old score can't pass for the new agent. Re-run the eval after any change to the agent.
</details>

---

## 6 · When do I run what?

```bash
npm run test:unit    # backend + frontend, about a minute: after every change
npm run test:e2e     # browser tests, about 2 minutes: before every commit
npm test             # both
```

The eval costs model calls (free tier, but slow), so it runs only when the prompt, the tools or the model change. **A new feature isn't done until it has a test, including the case where it fails** (the task loop in `AGENTS.md`, step 4).

<details><summary>More: one test while you work, and what to do when one fails</summary>

- Run one file: `npx vitest run src/pdf/__tests__/view-maths.spec.js` (inside `frontend/`).
- Keep tests running as you edit: `npm run test:watch --prefix frontend`.
- Run one browser test: `npx playwright test e2e/saving.spec.js`.
- A failing browser test keeps a **trace** (a replay of every step). `npx playwright show-trace test-results/<folder>/trace.zip` shows what the browser saw.
</details>

---

## 📖 Words

| Word | Means |
|---|---|
| Unit test | Checks one function on its own |
| API test | Checks the server and database through real requests |
| End-to-end (browser) test | Uses the whole app in a real browser, as a person would |
| Eval | Scores a live AI model on a fixed set of cases |
| Fake (mock) | A stand-in that gives scripted answers, here for the model |
| Vitest / Playwright | Our pytest / our robot browser |

## ✅ Check yourself

1. You change the SQL in `save()`. Which kind of test tells you first if saving twice now makes duplicates?
2. Why do the agent's tests use a fake model instead of the real one?
3. All the tests pass. Does that prove the agent puts sofas in the right room?

<details><summary>Answers</summary>

1. The API test, "saving the same plan twice never duplicates its icons" in `backend/test/plans-routes.test.js`.
2. A test must give the same result every time, fast and free. The real model answers differently each time, is slow, and has a daily limit.
3. No. The tests prove our code handles every answer. Whether the model chooses the right room is measured by the eval (29/29 on its last run).
</details>

## 🧪 Try it (optional, 2 minutes)

In `frontend/src/pdf/__tests__/view-maths.spec.js`, change `toBe(400)` to `toBe(500)`. Run `npm test --prefix frontend` and read the red message: it shows what was expected and what came back. Change it back.

# 02 · The backend: Express, routes and how a save works

## Start with one click on Save
You've placed a sofa on page 1 and a stove on page 2 of plan 7, and you click Save. The browser sends:

```
PUT /api/plans/7
Content-Type: application/json

{"name":"Sai Residency","icons":[
  {"page_number":1,"icon_type":"sofa","position_x":35.1234,"position_y":45},
  {"page_number":2,"icon_type":"kitchen_stove","position_x":70,"position_y":20.5}]}
```

Express passes it through these pieces, in this order:

1. **`express.json()`** (`backend/src/app.js`) reads the body text and turns it into `req.body`, a JavaScript object.
2. **The router** finds the route whose method and path match: `router.put('/plans/:id', ...)` in `backend/src/routes/plans.js`. `:id` is a **route parameter**, so `req.params.id` is `"7"`.
3. **The route** does three things:
   - `idOf(req)` turns `"7"` into the number 7, or answers 404 for something like `abc`.
   - `checkSave(req.body)` (`backend/src/plan-input.js`) checks the name and every icon. A problem stops here with a sentence like "Icon 2 is off the page…".
   - `plans.save(7, ...)` (`backend/src/plan-store.js`) runs the SQL.
4. **`res.json(plan)`** sends back the saved plan with status 200.

```mermaid
sequenceDiagram
    participant B as Browser
    participant J as express.json()
    participant R as PUT /plans/:id (routes/plans.js)
    participant C as checkSave (plan-input.js)
    participant S as plans.save (plan-store.js)
    participant P as Postgres
    B->>J: PUT /api/plans/7 + JSON
    J->>R: req.body, req.params.id = "7"
    R->>C: is this a valid save?
    C-->>R: cleaned name + icons (or a 400 sentence)
    R->>S: save(7, {name, icons})
    S->>P: BEGIN, UPDATE plans, DELETE icons, INSERT icons, COMMIT
    S-->>R: the saved plan
    R-->>B: 200 {"id":7,"icons":[...]}
```

## Middleware: functions in a line
Middleware is a function `(req, res, next)` that Express runs on every request, in the order of `app.use(...)`. Each one either answers (`res.json(...)`) or calls `next()` to hand on to the next one. In `backend/src/app.js` the line is: `express.json()`, then the routes, then `notFound` (no route matched: 404), then `errorHandler`. The upload route adds one of its own just for itself, `receivePdf`, which runs multer before the route (`docs/learn/04-file-uploads.md`).

## Errors: throw, and one place answers
A route that finds a problem throws: `throw new HttpError(400, 'Give the plan a name.')`. In Express 5 an error thrown in an `async` route goes straight to the **error handler**. That's the middleware with four arguments, `errorHandler(err, req, res, next)` in `backend/src/middleware/errors.js`. It answers `HttpError`s with their own status and sentence. It answers anything unexpected (a bug, the database gone) with a calm 500 and logs the details for you in the terminal. So no route needs its own `try/catch` just to send an error, and every error reaches the browser as the same shape: `{"error": "..."}`.

## Three files, three jobs
The plans API is split so each file has one job, and you can read or test each on its own:

| File | Job | Knows about |
|---|---|---|
| `routes/plans.js` | HTTP: addresses, methods, status codes | Express, `req`/`res` |
| `plan-input.js` | Is this input acceptable? Which sentence if not? | the rules (names, icon types, 0–100) |
| `plan-store.js` | Every SQL query, in one place | Postgres |
| `pdf-files.js` | Checking and keeping the PDF files | the uploads folder |

Because the store doesn't know about HTTP, the test "is all or nothing" in `backend/test/plans-routes.test.js` can call `store.save()` directly with an icon only the database refuses, and check that the old icons survive.

## Why "replace all the icons" on save
The editor sends **every** icon each time, and the server replaces what's stored. The alternative would be sending only changes (this one moved, that one deleted), which means keeping track of icon ids in the browser and getting every case right. Replacing is simple and can't duplicate: saving twice leaves exactly the icons you sent. The cost is that icon ids change on every save, so nothing should keep them. The transaction (`docs/learn/03-database-postgres.md`) makes replacing safe. If inserting the new icons fails, the delete of the old ones is undone too.

## REST, for this API
| You want to | Method and address | Answer |
|---|---|---|
| See all plans | `GET /api/plans` | 200 + list |
| Create one (upload) | `POST /api/plans` | 201 + the plan + `Location` |
| Open one | `GET /api/plans/7` | 200 + plan with icons |
| Save it | `PUT /api/plans/7` | 200 + the saved plan |
| Delete it | `DELETE /api/plans/7` | 204, no body |

Every route, field and error message is in `API.md` in this folder.

## Settings from the environment
`backend/src/config.js` reads `.env` once at start-up: `DATABASE_URL`, `PORT`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`. A bad value stops the server with a sentence that names it ("MAX_UPLOAD_MB must be a number of megabytes above 0 (it is "big")."), instead of failing halfway through someone's upload. `server.js` passes the settings into `createApp()`. The tests pass their own (a temporary uploads folder, a 1MB limit), so the same app code runs in both.

## Plain-words glossary
- **Route:** a method + path (`PUT /plans/:id`) and the function that answers it.
- **Route parameter:** the `:id` part of a path, available as `req.params.id` (always a string).
- **Middleware:** a function on the way in, `(req, res, next)`.
- **Error handler:** the middleware with four arguments that answers every thrown error.
- **204 No Content:** "done, and there's nothing to send back" (after a delete).

## Check yourself
1. Someone sends `PUT /api/plans/7` with an icon at `position_x: 140`. Which file refuses it, and does the database ever see it?
2. Why is `req.params.id` turned into a number by `planIdFrom()` instead of being passed to SQL as it is?
3. You save plan 7 with 3 icons, then save it again with the same 3. How many rows are in `plan_icons` for plan 7, and why?

<details><summary>Answers</summary>

1. `checkIcon()` in `backend/src/plan-input.js`, with 400 "Icon 1 is off the page: position_x must be a number from 0 to 100 (it is 140)." The database never sees it. It would refuse it too, with its own check.
2. It's a string from the address bar and could be `abc` or `0`. Checking it first gives a clear 404 "There's no plan abc" instead of a Postgres type error, which would surface as a 500.
3. Three. Each save deletes the plan's icons and inserts the ones sent, in one transaction.
</details>

## Try it
With the backend running, create a plan, then save icons to it from the terminal:

```bash
curl -F name=Test -F pdf=@some-plan.pdf localhost:3000/api/plans        # note the "id"
curl -X PUT localhost:3000/api/plans/1 -H 'Content-Type: application/json' \
  -d '{"name":"Test","icons":[{"page_number":1,"icon_type":"tv","position_x":50,"position_y":50}]}'
curl localhost:3000/api/plans/1
```

Run the `PUT` twice and check that there's still one icon. Then change `"tv"` to `"lamp"` and read the error.

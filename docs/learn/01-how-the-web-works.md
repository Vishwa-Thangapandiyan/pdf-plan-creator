# 01 · How the web works (the parts this project uses)

## Start with one request
Open http://localhost:3000/api/health. Your browser sends this to Express:

```
GET /api/health HTTP/1.1
Host: localhost:3000
Accept: text/html,...
```

Express answers:

```
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok","api":"running","database":"connected"}
```

That's all HTTP is: a **request** (a method, an address, some headers, sometimes a body) and a **response** (a status code, headers, a body). Every feature in this app is built from these.

```mermaid
sequenceDiagram
    participant C as Client (browser, Playwright, curl)
    participant S as Server (Express)
    C->>S: method + path + headers (+ body)
    Note right of S: a route matches the method + path,<br/>does the work, picks a status
    S-->>C: status code + headers + body (JSON)
```

## Ports: which program answers
One laptop runs several servers, each listening on its own numbered **port**: Vite on 5173, Express on 3000, Postgres on 5432. `localhost` means "this computer". So `localhost:3000` means "the program on this computer that listens on door 3000", which is Express (`backend/src/server.js`, `app.listen(config.port)`).

## Methods: what you want done
| Method | Meaning | In this project |
|---|---|---|
| `GET` | Read something; changes nothing | `GET /api/health`; `GET /api/plans` (Step 2) |
| `POST` | Create something new | `POST /api/plans` uploads a PDF and creates a plan |
| `PUT` | Replace something with this version | `PUT /api/plans/:id` saves the plan's name and all its icons |
| `DELETE` | Remove it | `DELETE /api/plans/:id` |

Organising an API as **things** (plans) and **methods** on them is called **REST**. The address names the thing; the method says what to do with it.

## Status codes: how it went
The first digit tells you the kind of result:
- **2xx, it worked:** `200 OK`, `201 Created` (Step 2, a new plan).
- **4xx, the request has a problem the user can fix:** `400` bad input (try `curl -X POST localhost:3000/api/health -H 'Content-Type: application/json' -d '{"name":'` and you get "The request body isn't valid JSON."), `404` nothing there (`/api/nope`), `413` file too big (Step 2).
- **5xx, the server has a problem:** `500` a bug, and `503` "can't do it right now", which our health check returns when Postgres doesn't answer.

Errors come back as JSON with a sentence a person can act on, `{"error": "..."}`, written in one place: `backend/src/middleware/errors.js`. Errors we raise on purpose use `HttpError` (`backend/src/http-error.js`) so the status and the sentence travel together. The health check is the one exception: its 503 is a status report (`{"status":"degraded","database":"unreachable"}`), not an error message.

## JSON: the shape of the data
Request and response bodies are **JSON**, text that looks like JavaScript objects. Express turns incoming JSON into `req.body` (`app.use(express.json())` in `backend/src/app.js`) and sends objects out with `res.json(...)`. The frontend reads them with `await res.json()` (`frontend/src/api/health.js`).

## CORS, and why we don't need it yet
**The rule, with a story.** You're logged in to your bank in one tab. In another tab you open a random site, and its JavaScript runs `fetch('https://yourbank.com/statement')`. If the browser let that page read the answer, any site could read your bank statement. So browsers have a rule: **a page may only read answers from its own origin.** An **origin** is scheme + host + port. `http://localhost:5173` and `http://localhost:3000` are different origins, because the port differs, even though both are your laptop. A server can lift the rule for chosen origins by sending permission headers. That permission system is **CORS**. Express doesn't send them.

**What would go wrong here.** The Plans screen is a page from `localhost:5173` (Vite gave it to the browser). If its code asked Express directly with `fetch('http://localhost:3000/api/health')`, the request would reach Express and Express would answer, but the browser would refuse to hand the answer to the page. The console would say "blocked by CORS policy".

**What we do instead.** The page asks its own origin: `fetch('/api/health')`, which goes to Vite on 5173. Vite's **proxy** (`frontend/vite.config.js`) passes the request on to Express on 3000 and passes the answer back. The rule exists only inside browsers. Vite is an ordinary program on your laptop, so it can ask any port it likes. The browser only ever talks to 5173, so there is nothing for it to block.

```mermaid
sequenceDiagram
    participant B as Browser (page from :5173)
    participant V as Vite :5173
    participant E as Express :3000
    participant P as Postgres :5432
    B->>V: GET /api/health (same origin, allowed)
    V->>E: GET /api/health (proxy, not a browser, no rule)
    E->>P: SELECT 1
    P-->>E: one row
    E-->>V: 200 {"status":"ok",...}
    V-->>B: 200 {"status":"ok",...}
```

When the app is deployed, one server will hand out both the page and the API from one origin, so the same holds and CORS still isn't needed.

**Try it.** With both servers running, open http://localhost:5173, open the browser's console (F12) and run each line:
```js
fetch('http://localhost:3000/api/health').then(r => r.json())   // blocked by CORS policy
fetch('/api/health').then(r => r.json())                         // works, through the proxy
```

## Plain-words glossary
- **Request / response:** the question the client sends, and the server's answer.
- **Header:** a labelled detail on a request or response (`Content-Type: application/json`).
- **Body:** the payload: JSON, or a file for an upload.
- **Origin:** scheme + host + port. `http://localhost:5173` and `http://localhost:3000` are different origins.
- **Middleware:** a function Express runs on every request before (or after) the route, such as `express.json()` and the error handler.

## Check yourself
1. Saving a plan for the second time: which method, and why not `POST`?
2. The health check returns 503 when the database is down. Why not 500?
3. Without Vite's proxy, what would the browser block, and why?

<details><summary>Answers</summary>

1. `PUT /api/plans/:id`: it replaces that plan's icons. `POST` would create a new plan each time, which is the duplicate the spec forbids.
2. 500 means a bug in our code. 503 means the server is fine but something it depends on isn't available right now, so trying again later may work.
3. Reading the response from `localhost:3000`, because it's a different origin from the page (`localhost:5173`) and Express doesn't send CORS permission headers.
</details>

## Try it
In a terminal, run `curl -i localhost:3000/api/nope`. Find the status line, the `Content-Type` header and the JSON body. Then change the 404 message in `backend/src/middleware/errors.js`, run `npm test --prefix backend`, and watch the test that checks that message fail. Change it back.

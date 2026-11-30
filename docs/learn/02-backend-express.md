# 02 · The backend (Express)

> ⏱ About 5 minutes · Code: `backend/src/app.js`, `backend/src/routes/plans.js`

## 🧭 In short

- Express is the program that **answers the browser's requests**: "give me the plans", "save this plan".
- A request passes along a **line of small functions** until one of them answers.
- When something is wrong, the code **throws an error**, and **one place** turns it into a friendly message.

---

## 1 · What happens when I click Save?

The browser sends this to the server:

```
PUT /api/plans/7
{"name":"Sai Residency","icons":[{"page_number":1,"icon_type":"sofa","position_x":35,"position_y":45}]}
```

It makes four stops:

```mermaid
flowchart LR
    A["1 · express.json()<br/>text → object"] --> B["2 · router<br/>finds PUT /plans/:id"]
    B --> C["3 · the route<br/>checks, then saves"]
    C --> D["4 · reply<br/>200 + the saved plan"]
```

At stop 3 the route checks the input with `checkSave()`. Then `plans.save()` writes it to the database.

---

## 2 · What is middleware?

Think of a queue of counters at an office. At each counter, someone either **helps you** (sends a reply) or **sends you to the next one** (`next()`).

In `backend/src/app.js` the counters are, in order:

1. `express.json()` reads the body.
2. The routes answer `/api/plans…`.
3. `notFound` answers 404 if no route matched.
4. `errorHandler` answers every error.

---

## 3 · What happens when something is wrong?

The route **throws** an error:

```js
throw new HttpError(400, 'Give the plan a name.')
```

Express sends every thrown error to **`errorHandler`** (`backend/src/middleware/errors.js`). It replies `{"error": "Give the plan a name."}`.

If something unexpected breaks, like a bug or the database being down, it replies with a calm 500 and prints the details in your terminal. So the browser always gets errors in the same shape.

---

## 4 · Why is the code split into four files?

Each file has **one job**, like staff at a front desk:

| File | Job | Like a… |
|---|---|---|
| `routes/plans.js` | Addresses, methods, status codes | Receptionist |
| `plan-input.js` | Is this input OK? If not, which sentence? | Form checker |
| `plan-store.js` | Every SQL query | Filing clerk |
| `pdf-files.js` | Checks and keeps the PDF files | Mail room |

Because of the split, each one can be read and tested on its own.

---

## 5 · Which addresses does the API have?

| You want to | Send | You get back |
|---|---|---|
| See all plans | `GET /api/plans` | 200 + the list |
| Upload a new plan | `POST /api/plans` | 201 + the new plan |
| Open one plan | `GET /api/plans/7` | 200 + the plan and its icons |
| Save it | `PUT /api/plans/7` | 200 + the saved plan |
| Delete it | `DELETE /api/plans/7` | 204 (nothing to send back) |

Every route and error message is in `API.md` in this folder. Use it to look things up, not to read top to bottom.

---

## 6 · Where do settings come from?

From `.env`, read once when the server starts (`backend/src/config.js`): the database address, the port, the uploads folder and the size limit.

If a setting is bad, the server **won't start**. It prints a sentence naming the problem, for example: "MAX_UPLOAD_MB must be a number of megabytes above 0". That's better than failing halfway through someone's upload.

---

## 📖 Words

| Word | Means |
|---|---|
| Route | A method + address (`PUT /plans/:id`) and the function that answers it |
| Route parameter | The `:id` part of the address, read as `req.params.id` |
| Middleware | One counter in the queue: `(req, res, next)` |
| Error handler | The last counter, which answers every error |
| 204 No Content | "Done, nothing to send back" |

## ✅ Check yourself

1. A save has an icon at `position_x: 140`. Which file refuses it? Does the database ever see it?
2. Someone opens `/api/plans/abc`. Why do they get a 404 and not a crash?
3. Which one function sends every error message to the browser?

<details><summary>Answers</summary>

1. `plan-input.js`, with "Icon 1 is off the page…". The database never sees it, though it would refuse it too.
2. `planIdFrom()` checks that the id is a number first, so "abc" gets "There's no plan abc." Sent to Postgres as it is, "abc" would cause a type error, which shows up as a 500.
3. `errorHandler` in `backend/src/middleware/errors.js`.
</details>

## 🧪 Try it (optional, 2 minutes)

With the backend running, save an icon from the terminal, then break it on purpose:

```bash
curl -X PUT localhost:3000/api/plans/1 -H 'Content-Type: application/json' \
  -d '{"name":"Test","icons":[{"page_number":1,"icon_type":"lamp","position_x":50,"position_y":50}]}'
```

`lamp` isn't an icon type, so read the error. Change it to `tv`, run it twice, and check that `curl localhost:3000/api/plans/1` still shows one icon.

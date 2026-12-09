# 04 · File uploads

> ⏱ About 5 minutes · Code: `backend/src/routes/plans.js`, `backend/src/pdf-files.js`

## 🧭 In short

- A file travels in a **multipart form**: one request, cut into parts (the name, then the file).
- The server checks the file's **first bytes**, not its name, to know it's really a PDF.
- The PDF goes in a **folder** under a random name. The database stores only that name.

---

## 1 · What does an upload look like?

You pick `sai-residency.pdf` and type "Sai Residency". The browser sends one request in two parts (shortened):

```
POST /api/plans
Content-Type: multipart/form-data

--- part 1: name = "Sai Residency"
--- part 2: pdf  = sai-residency.pdf  (%PDF-1.7 … the file's bytes)
```

**Why not JSON?** JSON is made for text, so it can't carry a file's raw bytes. Multipart can.

The same upload from a terminal:

```bash
curl -F name="Sai Residency" -F pdf=@sai-residency.pdf localhost:3000/api/plans
```

---

## 2 · What does the server do with it?

```mermaid
flowchart LR
    A["1 · multer<br/>splits the parts"] --> B["2 · checks<br/>is it a PDF? a name?"]
    B --> C["3 · save the file<br/>random-name.pdf"]
    C --> D["4 · add a row<br/>to plans"]
    D --> E["5 · reply 201<br/>+ the new plan"]
```

1. **multer** splits the form. The file waits **in memory**, so nothing is written to disk until it passes the checks.
2. **`checkPdf()`** checks that it's a real PDF and counts its pages. **`checkName()`** checks the name: 1 to 120 characters.
3. The file is saved in `backend/uploads/`, exactly as sent.
4. A row is added to `plans`. If that fails, the file is deleted again, so no stray files pile up.
5. The reply is **201 Created** with the new plan.

---

## 3 · How do we know it's really a PDF?

A file name can lie. Rename `photo.jpg` to `photo.pdf` and the browser calls it a PDF.

A file's **first bytes** can't lie that way. Every PDF starts with `%PDF-`, and a PNG starts with `‰PNG`. This fixed start is called a **signature**. It's like opening a parcel to see what's inside instead of trusting the label.

A file can start with `%PDF-` and still be broken or locked with a password. So the server also opens it with **PDF.js**, the same library that will draw it in the editor. If PDF.js can't open it, you're told now, not shown a blank page later.

The New plan dialog does the same in your browser before anything is sent (`countPages()` in `frontend/src/pdf/pdf.js`). That's how it can say **"42KB · 3 pages"** under the file name, and refuse a broken PDF without a wasted upload. The server still checks again: the browser's check is a courtesy, the server's is the rule.

---

## 4 · Why save it under a random name?

The file is saved as something like `3f2a8c1e-….pdf`, never as `sai-residency.pdf`:

- Two people uploading `plan.pdf` can't overwrite each other.
- A sneaky name like `../../server.js` can't choose where the file is written.

The browser never sees that name. It gets an address the API answers: `/api/plans/7/pdf`.

---

## 5 · How big can a file be?

**20MB.** The spec says 5MB, but you raised it because floor plans, especially scans, are often big. The limit is `MAX_UPLOAD_MB` in `.env`.

multer **stops reading** at the limit, so a 2GB file can't fill the server's memory. The message names the size: "This file is 23.8MB — the limit is 20MB."

---

## 6 · What is the sample plan?

"Try it on a sample plan" calls `POST /api/plans/sample`. The server copies `samples/commons-2bhk.pdf` (a real plan from Wikimedia Commons, as the spec asks: "Use any 2D Home plan from online") into the uploads folder under a new random name and makes a plan from it. Every try gets its own copy, so deleting a sample plan never deletes the sample. The tests send `{"sample": "drawn"}` for our own drawn plan instead, because they check its room labels, and a picture has none.

```python
SAMPLES = {"online": "commons-2bhk.pdf", "drawn": "2bhk-sample.pdf"}
sample = (request.json or {}).get("sample", "online")
if sample not in SAMPLES:
    abort(400, f'There’s no sample called "{sample}". Use "online" or "drawn".')
```

---

## 📖 Words

| Word | Means |
|---|---|
| multipart/form-data | A request body cut into parts: fields and files |
| multer | The Express helper that reads those parts into `req.file` and `req.body` |
| Signature | The fixed bytes a file type starts with (`%PDF-`) |
| UUID | A long random id, used as a file name nobody can guess |
| 201 Created | "I made a new thing", sent with where it now lives |

## ✅ Check yourself

1. Someone renames `kitchen.png` to `kitchen.pdf` and uploads it. What refuses it, and what does it look at?
2. Why is the file saved as `3f2a….pdf` and not `sai-residency.pdf`?
3. The file is saved, then adding the database row fails. What happens to the file?

<details><summary>Answers</summary>

1. `checkPdf()` in `backend/src/pdf-files.js`. It looks for `%PDF-` at the start of the file. A PNG starts with `‰PNG`, so the reply is "This isn’t a PDF, even though its name ends in .pdf…".
2. So uploads with the same name can't overwrite each other, and a name sent by the browser can never choose a place on the server.
3. It's deleted again, so the uploads folder doesn't fill with files no plan points to.
</details>

## 🧪 Try it (optional, 2 minutes)

With the backend running, upload a fake PDF and read the reply:

```bash
echo "not a pdf" > fake.pdf
curl -i -F name=Test -F pdf=@fake.pdf localhost:3000/api/plans
```

# 04 · File uploads: getting a PDF from the browser to the server

## Start with one upload
You choose `sai-residency.pdf` and type "Sai Residency". The browser sends one request:

```
POST /api/plans HTTP/1.1
Content-Type: multipart/form-data; boundary=----XyZ
Content-Length: 1234567

------XyZ
Content-Disposition: form-data; name="name"

Sai Residency
------XyZ
Content-Disposition: form-data; name="pdf"; filename="sai-residency.pdf"
Content-Type: application/pdf

%PDF-1.7 ... (the file's bytes) ...
------XyZ--
```

That's **multipart/form-data**: one body split into **parts** by a **boundary** line that the browser picks. Each part has its own little headers (its field name, and for a file, its file name). JSON can't carry a file's raw bytes, so file uploads use this format instead. You can send the same thing from a terminal:

```bash
curl -F name="Sai Residency" -F pdf=@sai-residency.pdf localhost:3000/api/plans
```

## What the server does with it
`router.post('/plans', receivePdf, ...)` in `backend/src/routes/plans.js`:

1. **multer reads the form.** `receivePdf` runs multer, which splits the parts: the file goes to `req.file` (`originalname`, `size`, and the bytes in `buffer`), text fields go to `req.body`. It keeps the file **in memory**, so nothing touches the disk until the file has passed its checks. It stops reading at the size limit, so a 2GB file can't fill the server's memory.
2. **Check the file** (`checkPdf()` in `backend/src/pdf-files.js`): there is one, it isn't empty, it really is a PDF, and PDF.js can open it. Opening it also counts its pages, which are stored as `page_count`.
3. **Check the name** (`checkName()`): trimmed, 1 to 120 characters.
4. **Save the file** (`pdfs.save()`) under a random name like `3f2a…e9.pdf` in `backend/uploads/`, exactly as sent.
5. **Add the plan to the database**, storing only that file name. If the database fails, the file is removed again, so no orphan file is left behind.
6. **Answer 201 Created** with the plan as JSON and `Location: /api/plans/7`.

```mermaid
sequenceDiagram
    participant B as Browser
    participant M as multer (receivePdf)
    participant R as Route (POST /plans)
    participant D as Disk (backend/uploads)
    participant P as Postgres
    B->>M: multipart form: name + pdf
    M->>R: req.file (bytes in memory), req.body.name
    R->>R: checkPdf(), checkName()
    R->>D: write <random>.pdf
    R->>P: INSERT INTO plans (name, pdf_file_path)
    P-->>R: the new row (id 7)
    R-->>B: 201 {"id":7,"name":"Sai Residency","pdf_url":"/api/plans/7/pdf",...}
```

## How we know it's a PDF
The browser sends a file name (`sai.pdf`) and a type (`application/pdf`), but both come from the person's computer and can say anything: rename `photo.jpg` to `photo.pdf` and the browser happily calls it a PDF. The file's own first bytes can't lie that way. Every PDF begins with `%PDF-` (then the version, like `1.7`). A recognisable start like this is called a **signature** or **magic number**. PNGs start with `\x89PNG`, ZIP files with `PK`. We look for `%PDF-` in the first 1KB because PDF readers accept a few stray bytes before it.

A file can start with `%PDF-` and still be broken (cut off halfway) or locked with a password. So the server then opens it with **PDF.js**, the same library the browser will use to draw it (`countPages()`). If PDF.js can't open it, the answer is "This PDF can’t be opened: it may be damaged or protected by a password…", now, rather than a blank page in the editor later.

## Storing files vs storing paths
The PDF goes on disk, and the database stores only its file name (`pdf_file_path`). Databases are built for small facts you search and join; a folder is simpler and faster for large files that are only ever read whole. The file gets a **random name** (`randomUUID()`), never the name the browser sent. Two people uploading `plan.pdf` can't overwrite each other, and a name like `../../server.js` can never steer where the file is written. The API never sends that file name out either. The browser gets `pdf_url` (`/api/plans/7/pdf`), an address the API answers itself.

## The size limit
The spec says 5MB. Real floor plans, especially scans, are often bigger, so the project allows **20MB**, set by `MAX_UPLOAD_MB` in `.env` (`backend/src/config.js`). Past the limit multer stops reading and raises `LIMIT_FILE_SIZE`. It never read the whole file, so it doesn't know the file's size. The request's `Content-Length` header does (the file plus a few hundred bytes of form), so the message can still name it: "This file is 23.8MB — the limit is 20MB." In Step 4 the browser will check the size before sending anything, so people see that message instantly instead of after a long upload.

## The sample plan
"Or try it on a sample plan first" sends `POST /api/plans/sample` with no body. The server copies `samples/2bhk-sample.pdf` into the uploads folder under a new random name and creates a plan for it, by the same `createPlan()` an upload uses. Each try gets its own copy, so deleting a sample plan never deletes the sample. The PDF is built from the design drawings by `node samples/make-sample-pdf.mjs`. Chromium prints the drawings to PDF and keeps the room labels as real text, which the agent will read in Step 5.

## Plain-words glossary
- **multipart/form-data:** a request body made of parts (fields and files), split by a boundary line.
- **multer:** the Express middleware that reads multipart bodies into `req.file` and `req.body`.
- **Signature (magic number):** the fixed bytes a file format starts with (`%PDF-`).
- **UUID:** a random 128-bit id (`3f2a8c1e-…`), used here as a file name nobody can guess or collide with.
- **201 Created / Location:** the status for "made a new thing", and the header that says where it now lives.

## Check yourself
1. Someone renames `kitchen.png` to `kitchen.pdf` and uploads it. Which line refuses it, and what does it look at?
2. Why does the server save the file as `3f2a…e9.pdf` instead of `sai-residency.pdf`?
3. The PDF is saved, then the database insert fails. What happens to the file, and why does it matter?

<details><summary>Answers</summary>

1. `checkPdf()` in `backend/src/pdf-files.js`: it looks for `%PDF-` in the file's first 1KB. A PNG starts with `\x89PNG`, so the answer is 400 "This isn’t a PDF, even though its name ends in .pdf…".
2. So two uploads with the same name can't overwrite each other, and a name sent by the browser can never become a path on the server.
3. The route removes it (`pdfs.remove(fileName)` in the `catch`) before answering 500. Otherwise the uploads folder would fill with files that no plan points to.
</details>

## Try it
With the backend running (`npm run dev --prefix backend`), upload a file that isn't a PDF and read the answer:

```bash
echo "not a pdf" > fake.pdf
curl -i -F name=Test -F pdf=@fake.pdf localhost:3000/api/plans
```

Then upload a real PDF from your computer and find its random-named copy in `backend/uploads/`.

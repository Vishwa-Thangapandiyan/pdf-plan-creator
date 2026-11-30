# Plan Creator API

The backend's HTTP API, served by Express on port 3000 under `/api`. In development the app reaches it through Vite's proxy (`docs/learn/01-how-the-web-works.md`). Request and response bodies are JSON unless a route says otherwise. Every error is `{"error": "<a sentence a person can act on>"}`.

A plan, as every route returns it:

```json
{
  "id": 7,
  "name": "Sai Residency",
  "pdf_url": "/api/plans/7/pdf",
  "created_at": "2026-11-30T09:10:00.000Z",
  "updated_at": "2026-11-30T09:12:00.000Z",
  "icons": []
}
```

Field names match the database columns (`backend/migrations/`). Times are ISO 8601 in UTC. Where the PDF is kept on the server is never sent; `pdf_url` is the address to load it from.

## GET /api/health
Is the API up, and can it reach the database?

| Status | Body |
|---|---|
| 200 | `{"status":"ok","api":"running","database":"connected"}` |
| 503 | `{"status":"degraded","api":"running","database":"unreachable"}`, when Postgres doesn't answer within 2 seconds |

## POST /api/plans
Create a plan from a PDF. The body is `multipart/form-data` (a form with a file):

| Field | Required | Rule |
|---|---|---|
| `pdf` | yes | One file. It must be a PDF (checked by its content: `%PDF-` in the first 1KB, whatever its name says), not empty, and at most `MAX_UPLOAD_MB` (20MB by default; the spec says 5MB). Stored byte for byte, never changed. |
| `name` | yes | Trimmed; 1 to 120 characters. Names don't have to be unique. |

```bash
curl -F name="Sai Residency" -F pdf=@sai-residency.pdf localhost:3000/api/plans
```

**201 Created**, with the new plan (no icons yet) and `Location: /api/plans/<id>`.

| Status | `error` |
|---|---|
| 400 | `Choose a PDF to upload.` (no file, or the body isn't a form) |
| 400 | `This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.` |
| 400 | `This isn’t a PDF. Choose a floor plan saved as a PDF.` (and its name doesn't end in .pdf) |
| 400 | `This file is empty. Choose the PDF again.` |
| 400 | `Give the plan a name.` (missing or blank) |
| 400 | `Keep the name to 120 characters or fewer (this one has 134).` |
| 400 | `Send one PDF, in the form field "pdf".` (two files, or the file in another field) |
| 400 | `The upload was cut off or couldn’t be read. Try again.` |
| 413 | `This file is 23.8MB — the limit is 20MB. Saving the PDF again at a lower image quality usually brings it under.` |
| 500 | `Something went wrong on the server. Your work in the browser is unchanged; try again.` (the saved file is removed again) |

## Still to come in Step 2
`GET /api/plans`, `GET /api/plans/:id`, `GET /api/plans/:id/pdf`, `PUT /api/plans/:id`, `DELETE /api/plans/:id`.

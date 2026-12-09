# Plan Creator API

The backend's HTTP API, served by Express on port 3000 under `/api`. In development the app reaches it through Vite's proxy (`01-how-the-web-works.md`). Request and response bodies are JSON unless a route says otherwise. Every error is `{"error": "<a sentence a person can act on>"}`.

A plan, as every route returns it:

```json
{
  "id": 7,
  "name": "Sai Residency",
  "page_count": 2,
  "pdf_url": "/api/plans/7/pdf",
  "created_at": "2026-11-30T09:10:00.000Z",
  "updated_at": "2026-11-30T09:12:00.000Z",
  "icons": []
}
```

Field names match the database columns (`backend/migrations/`). `page_count` is counted when the PDF is uploaded; it is `null` only for plans made before pages were counted. Times are ISO 8601 in UTC. Where the PDF is kept on the server is never sent; `pdf_url` is the address to load it from.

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
| `pdf` | yes | One file. It must be a PDF (checked by its content: `%PDF-` in the first 1KB, whatever its name says) that PDF.js can open, not empty, and at most `MAX_UPLOAD_MB` (20MB by default; the spec says 5MB). Stored byte for byte, never changed. |
| `name` | yes | Trimmed; 1 to 120 characters. Names don't have to be unique. |

```bash
curl -F name="Sai Residency" -F pdf=@sai-residency.pdf localhost:3000/api/plans
```

**201 Created**, with the new plan (its `page_count`, no icons yet) and `Location: /api/plans/<id>`.

| Status | `error` |
|---|---|
| 400 | `Choose a PDF to upload.` (no file, or the body isn't a form) |
| 400 | `This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.` |
| 400 | `This isn’t a PDF. Choose a floor plan saved as a PDF.` (and its name doesn't end in .pdf) |
| 400 | `This PDF can’t be opened: it may be damaged or protected by a password. Open it, save a fresh copy without a password, and upload that.` |
| 400 | `This file is empty. Choose the PDF again.` |
| 400 | `Give the plan a name.` (missing or blank) |
| 400 | `Keep the name to 120 characters or fewer (this one has 134).` |
| 400 | `Send one PDF, in the form field "pdf".` (two files, or the file in another field) |
| 400 | `A form field is too long. Send the plan's "name" (up to 120 characters) and the "pdf".` |
| 400 | `The form has too many fields. Send just "name" and "pdf".` |
| 400 | `The upload was cut off or couldn’t be read. Try again.` |
| 413 | `This file is 23.8MB — the limit is 20MB. Saving the PDF again at a lower image quality usually brings it under.` |
| 500 | `Something went wrong on the server. Your work in the browser is unchanged; try again.` (the saved file is removed again) |

## POST /api/plans/sample
Create a plan from a sample PDF. Each call makes a new plan with its own copy of the file. The body is optional JSON, `{"sample": "online"}` or `{"sample": "drawn"}`:

| `sample` | File | Plan |
|---|---|---|
| `online` (the default; the dashboard's "Open the sample") | `samples/commons-2bhk.pdf`: a real plan from Wikimedia Commons, by Jithurad4539, CC BY-SA 4.0. One page, a picture with no text | `2BHK bungalow (sample)`, `page_count` 1 |
| `drawn` (the tests use it) | `samples/2bhk-sample.pdf`: a 2BHK house drawn to IS 962, ground and first floor, with room labels as real text | `2BHK Residence (sample)`, `page_count` 2 |

| Status | `error` |
|---|---|
| 400 | `There’s no sample called "garage". Use "online" or "drawn".` |

**201 Created**, as for an upload.

## GET /api/plans
Every plan, the most recently saved first (the dashboard). Each entry is a plan without its icons, plus how many it has of each type:

```json
[
  {
    "id": 7, "name": "Sai Residency", "page_count": 2, "pdf_url": "/api/plans/7/pdf",
    "created_at": "...", "updated_at": "...",
    "icon_count": 4,
    "icon_counts": { "fire_extinguisher": 2, "fire_alarm": 0, "smoke_detector": 0, "first_aid": 0, …, "parking": 0 }
  }
]
```

**200**, an empty list `[]` when there are no plans.

## GET /api/plans/:id
One plan with all its icons, sorted by page (opening it in the editor):

```json
{
  "id": 7, "name": "Sai Residency", "page_count": 2, "pdf_url": "/api/plans/7/pdf",
  "created_at": "...", "updated_at": "...",
  "icons": [
    { "id": 31, "page_number": 1, "icon_type": "sofa", "position_x": 35.1234, "position_y": 45 }
  ]
}
```

`position_x` and `position_y` are the icon's centre as a percentage (0 to 100) of the page's width and height, from the top-left, to 4 decimal places. Icon ids change on every save (see PUT), so don't keep them.

| Status | `error` |
|---|---|
| 404 | `There’s no plan 7. It may have been deleted.` (also for an id that can't be a plan, like `abc` or `0`) |

## GET /api/plans/:id/pdf
The plan's original PDF, byte for byte, as `application/pdf`.

| Status | `error` |
|---|---|
| 404 | `There’s no plan 7. It may have been deleted.` |
| 404 | `The PDF for plan 7 is missing from the server. Upload it again as a new plan.` |

## PUT /api/plans/:id
Save a plan: its name and **all** its icons. The icons sent replace the ones stored, in one transaction, so saving the same plan twice never duplicates icons, and a failed save changes nothing. The body is JSON:

```json
{
  "name": "Sai Residency",
  "icons": [
    { "page_number": 1, "icon_type": "sofa", "position_x": 35.1234, "position_y": 45 },
    { "page_number": 2, "icon_type": "fire_extinguisher", "position_x": 12, "position_y": 80 }
  ]
}
```

| Field | Rule |
|---|---|
| `name` | Trimmed; 1 to 120 characters |
| `icons` | A list (it may be empty), at most 2,000 icons |
| `icon_type` | One of the 22 or one of your own icon types (`GET /api/icon-types`). The 22 (`backend/src/icon-types.js`): `fire_extinguisher`, `fire_alarm`, `smoke_detector`, `first_aid`, `emergency_exit`, `assembly_point`, `sofa`, `tv`, `bed`, `dining_table`, `wardrobe`, `plant`, `kitchen_stove`, `fridge`, `sink`, `washing_machine`, `water_heater`, `wc`, `shower`, `ac_unit`, `electrical_board`, `parking` |
| `page_number` | A whole number from 1 to the plan's `page_count` |
| `position_x`, `position_y` | Numbers from 0 to 100 (stored to 4 decimal places) |

**200**, with the saved plan as GET returns it (new icon ids, new `updated_at`).

| Status | `error` (icons are counted from 1, in the order sent) |
|---|---|
| 400 | `Send the plan as JSON: {"name": "...", "icons": [...]}.` |
| 400 | `Give the plan a name.` / `Keep the name to 120 characters or fewer (this one has 134).` |
| 400 | `Send the icons as a list, even if it is empty: "icons": [].` |
| 400 | `A plan can hold up to 2,000 icons (this one has 2,001).` |
| 400 | `Icon 2 isn't an icon.` |
| 400 | `Icon 1 has an unknown icon type ("lamp"). Use one of: fire_extinguisher, fire_alarm, … (all 22 in palette order, then your own).` |
| 400 | `Icon 1 needs an icon_type: one of fire_extinguisher, fire_alarm, … (all 22).` |
| 400 | `Icon 1 needs a page_number, counting pages from 1.` |
| 400 | `Icon 2 needs a page_number that is a whole number from 1 (it is 0).` |
| 400 | `Icon 2 is on page 3, but this plan has 2 pages.` |
| 400 | `Icon 1 needs a position_y: a number from 0 to 100.` |
| 400 | `Icon 1 needs a position_x that is a number from 0 to 100 (it is "40").` |
| 400 | `Icon 1 is off the page: position_x must be from 0 to 100 (it is 140).` |
| 404 | `There’s no plan 7. It may have been deleted.` |

## PATCH /api/plans/:id
Rename a plan and leave its icons as they are (the dashboard's Rename). The body is JSON: `{"name": "Sai Residency, final"}`.

**200**, the renamed plan with its icons. The errors are the name errors of `PUT` (`Give the plan a name.`, `Keep the name to 120 characters or fewer…`) and its 404.

## DELETE /api/plans/:id
Delete the plan, its icons and its PDF file. **204 No Content**, with no body.

| Status | `error` |
|---|---|
| 404 | `There’s no plan 7. It may have been deleted.` (also on a second delete) |

## GET /api/plans/:id/export
The plan as a PDF with its **saved** icons drawn on: a new copy, made each time it's asked for (#24). The stored PDF is only read, never changed. Suggested icons and unsaved changes aren't in it; the editor asks before downloading when there are unsaved changes.

**200**, `Content-Type: application/pdf`, as a download named after the plan: `Content-Disposition: attachment; filename="Sai Residency with icons.pdf"` (characters a file name can't have, like `/` or `?`, become `-`; a name with letters outside ASCII also gets `filename*=UTF-8''…`).

Each icon is drawn at its saved position, measured on the page as displayed (after `/Rotate`, from the crop box), upright, about 3% of the page's longer side: the same pictures as the editor, as vector shapes (`backend/src/icon-pictures.js`). Your own icon types are their letters on a white square.

| Status | `error` |
|---|---|
| 404 | `There’s no plan 7. It may have been deleted.` |
| 404 | `The PDF for plan 7 is missing from the server. Upload it again as a new plan.` |
| 422 | `This plan’s PDF couldn’t be copied with its icons. The plan itself is fine and still opens in the editor.` (a PDF pdf-lib can't read) |

## GET /api/plans/:id/pages/:page/labels
The text printed on one page, with the centre of each line in percent from the top-left. `labels` is everything the agent is told; `rooms` is the subset it may place icons in, without the title block ("GROUND FLOOR PLAN", "SCALE", "1 OF 2"), and is what the Agent tab lists. A scanned page has neither.

**200**: `{ "labels": [ { "text": "KITCHEN", "x": 63.7, "y": 58.1 }, { "text": "SCALE", … } ], "rooms": [ { "text": "KITCHEN", "x": 63.7, "y": 58.1 } ] }`

| Status | `error` |
|---|---|
| 404 | `That page isn’t in this plan. It has pages 1 to 2.` (page 0, 3 or `abc`) |
| 404 | `There’s no plan 7. It may have been deleted.` |

## POST /api/plans/:id/agent
Ask the agent for suggested icons, on any page of the plan. The body is JSON: `{"page": 1, "instruction": "put a fire extinguisher in the kitchen"}`. `page` is the page on screen: the agent sees it first, is told the room labels on every other page, and looks at another page (its picture) before placing an icon there, at most 4 pages per instruction. **Nothing is saved**: the person accepts or rejects each suggestion, then saves with `PUT`. Takes a few seconds (one model call per turn, up to 5, each allowed two minutes). Closing the request (Stop in the editor) stops the model calls too.

| Field | Rule |
|---|---|
| `page` | The page on screen: a whole number from 1 to the plan's page count |
| `instruction` | Trimmed; 1 to 500 characters |
| `follow_up` | Optional, when answering the agent's question: `{ "question": "…", "answer": "…", "placed": [ { "icon_type": "tv", "room": "KITCHEN" } ] }`. `question` is the agent's question as it asked it (up to 1000 characters), `answer` what the person said (1 to 500), `placed` the icons already suggested for this instruction (up to 30), so the agent doesn't place them again. The agent keeps no memory between requests; this is how it knows what happened. |

**200**:

```json
{ "suggestions": [ { "icon_type": "fire_extinguisher", "page_number": 1, "position_x": 65, "position_y": 60, "room": "KITCHEN", "location": "at the entrance" } ],
  "question": null,
  "answers": [],
  "reply": "I placed a fire extinguisher in the kitchen.",
  "new_icon_types": [],
  "stopped_at_limit": false,
  "turn_limit": 5 }
```

`page_number` can be any page, not only `page`. `room` is the room's label as printed on that page. `location` is where in the room, in a few words ("at the entrance"), or null. `question` is set (and `reply` is null) when the agent asks instead of placing; `answers` then holds up to 3 short answers the person can click ("BEDROOM 1"), or none. Suggestions placed before the question are kept. `new_icon_types` lists the icon types the agent made for this instruction because none fitted ("a piano"), as `GET /api/icon-types` lists them: `[{ "key": "piano", "label": "Piano", "short": "PNO" }]`. Unlike the icons, these **are saved** at once, so they join the palette of every plan; at most 3 per instruction. `stopped_at_limit` is true when it was still working after `turn_limit` turns; the suggestions so far are kept.

| Status | `error` |
|---|---|
| 400 | `Type an instruction, like “put a fire extinguisher in the kitchen”.` |
| 400 | `Keep the instruction to 500 characters or fewer (this one has 612).` |
| 400 | `Send the page on screen, where the agent starts, as a number from 1 (this plan has 2 pages).` |
| 400 | `Send the agent’s question with the answer, as it asked it.` |
| 400 | `Type an answer to the agent’s question.` |
| 400 | `Keep the answer to 500 characters or fewer (this one has 612).` |
| 400 | `Send the icons already suggested as a list of up to 30, each with an icon type and a room.` |
| 404 | `There’s no plan 7. It may have been deleted.` |
| 499 | `Stopped.` when the person presses Stop: the browser has already closed the request, so nobody reads it (nginx's code for "client closed request"; `backend/src/model/chat.js`) |
| 502–504 | The model's errors, each saying what to do: no key, key refused, model unavailable, request too large for the model, limit reached, busy, no answer within two minutes (`backend/src/model/chat.js`); and 502 "The model ran out of room while thinking and didn't answer…" when it is cut off twice in a row before placing anything (one cut-off is asked again; `backend/src/agent/loop.js`) |
| 503 | `The agent isn’t set up on this server.` |

## Icon types of your own (#29)
The 22 icon types come with the app. Your own ("Piano") are made by the agent when no icon type fits an instruction, or from the editor's find box, and are drawn as a square with up to 3 letters (`short`). They are kept in the `icon_types` table (migration 004) for every plan.

### GET /api/icon-types
**200**: your own icon types, the oldest first. `{ "icon_types": [ { "key": "piano", "label": "Piano", "short": "PNO" } ] }`. The 22 aren't listed: they never change while the app runs.

### POST /api/icon-types
Make an icon type. The body is JSON: `{"label": "piano", "short": "pno"}`.

| Field | Rule |
|---|---|
| `label` | Trimmed, spaces squeezed; 1 to 40 characters; letters of any language, digits, spaces and `- ' & / ( ) .`; at least one letter. A first lower-case letter becomes a capital ("piano" → "Piano") |
| `short` | Optional: up to 3 letters or digits, made capital. Without it: the first letters of the words ("Water tank" → "WT"), else the first three letters ("PIA") |

The `key` is made from the label: `water_tank`; a label with no Latin letters gets `own_` and 8 characters of its fingerprint.

**201** when it's new; **200** when the name is taken (any case, so "PIANO" finds Piano, and "sofa" finds the built-in Sofa), with the type that has it: `{ "icon_type": { "key": "piano", "label": "Piano", "short": "PNO", "builtin": false }, "made": true }`.

| Status | `error` |
|---|---|
| 400 | `Name the icon type in 1 to 40 letters, like “Piano” or “Water tank”.` |
| 409 | `There are 100 icon types of your own, the most there can be. Remove one you don’t use, then try again.` |

### DELETE /api/icon-types/:key
Remove one of your own icon types. **204**, no body.

| Status | `error` |
|---|---|
| 400 | `Sofa is one of the 22 icon types that come with the app, so it can’t be removed.` |
| 404 | `There’s no such icon type. It may already be removed.` |
| 409 | `Piano is on 2 plans, so it stays. Delete those icons and save, then remove it.` (also `on a plan`) |

## Any route
| Status | `error` |
|---|---|
| 404 | `There’s nothing at GET /api/nope.` |
| 400 | `The request body isn't valid JSON.` |
| 415 | `The request body's text encoding isn't supported. Send UTF-8.` |
| 4xx | `The server couldn't read this request.` (any other unreadable request) |
| 413 | `The request body is larger than the 1MB limit.` (JSON bodies; a save of 2,000 icons is about 200KB) |
| 500 | `Something went wrong on the server. Your work in the browser is unchanged; try again.` |

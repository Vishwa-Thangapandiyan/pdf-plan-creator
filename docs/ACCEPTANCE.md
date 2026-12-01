# Acceptance criteria → tests

Each acceptance criterion from the spec (`docs/REQUIREMENTS.md` §9 and §11), and the tests that prove it. A criterion counts as covered only when a **Playwright** test named after it passes in a real browser. The API tests underneath prove the backend half first.

| # | Criterion (spec wording) | API tests (Step 2) | Playwright test | Step |
|---|---|---|---|---|
| 1 | A user can upload a valid PDF successfully. | `backend/test/plans-create.test.js`: "creates a plan from a PDF and a name, and keeps the PDF byte for byte", "counts the pages of the PDF", and every refusal | `e2e/dashboard.spec.js`: "A user can upload a valid PDF successfully" (pick → name → upload → the editor opens with the PDF drawn; on the dashboard first) | 4 |
| 2 | The PDF renders correctly in the browser. | `plans-routes.test.js`: "sends the original PDF, byte for byte" | `e2e/editor.spec.js`: "The PDF renders correctly in the browser" (both pages and their thumbnails drawn, page shape kept) | 3 |
| 3 | At least six predefined icons are available. | `plans-routes.test.js`: "an unknown icon type" refusal lists the six; `migrations.test.js`: "accepts all six icon types" | `e2e/icons.spec.js`: "At least six predefined icons are available" (the palette lists six, and each can be placed and drawn) | 3 |
| 4 | Users can place, move, and delete icons. | `plans-routes.test.js`: "replaces the icons: moved, removed and added icons all come back as saved" | `e2e/icons.spec.js`: "Users can place, move, and delete icons" (click to place, drag to move, delete; colour checked at each spot) | 3 |
| 5 | Multiple icons can be placed on the same page. | `plans-routes.test.js`: "keeps several icons on the same page" | `e2e/icons.spec.js`: "Multiple icons can be placed on the same page" (three by clicks while armed, one dragged from the palette) | 3 |
| 6 | Icon positions can be saved to the database. | `plans-routes.test.js`: "saves the name and the icons", "saving the same plan twice never duplicates its icons", "is all or nothing" | `e2e/saving.spec.js`: "Icon positions can be saved to the database" (place and nudge, Save, the stored positions equal the editor\'s in full precision; a second save keeps 2 icons, not 4) | 4 |
| 7 | A saved plan can be viewed successfully. | `plans-routes.test.js`: "returns the plan with its icons, in page order, positions exactly as saved" | `e2e/viewer.spec.js`: "A saved plan can be viewed successfully" (View from the dashboard; the PDF and saved icons drawn, nothing editable; page 2; Edit plan and Back to plans) | 4 |
| 8 | Saved icons appear in the same positions, including after browser refresh. | `plans-routes.test.js`: "returns the plan with its icons … positions exactly as saved"; `migrations.test.js`: "stores positions exactly, to 4 decimal places" | `e2e/saving.spec.js`: "Saved icons appear in the same positions, including after browser refresh" (icons on two pages, saved, reloaded: stored values equal to full precision and drawn at the same spots, then the viewer at another size); with `e2e/icons.spec.js` for zoom and resizing | 4 |
| 9 | The application works without critical frontend or backend errors. | every API failure case answers a 4xx with a sentence, never a crash; `health.test.js` | `e2e/smoke.spec.js` (no page errors), more to come | 1–6 |
| 10 | The agent places icons from a typed instruction (§11). | — | to come | 5 |

Error wording: every message in the API tests matches `docs/learn/API.md`, and the upload messages match the prototype (`docs/design/prototypes/dashboard/`) and `docs/FEATURES.md`.

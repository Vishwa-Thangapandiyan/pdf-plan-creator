# Features

Every feature planned for Plan Creator, grouped by screen. **Source** says why it's here:
- **Spec**: required by the spec, so it must ship.
- **Expected**: people notice when a canvas editor lacks it (DESIGN.md §2).
- **Ours**: specific to floor plans or to Indian drawings.
- **Agent**: Step 5.
- **Stretch**: only if time allows.

**Step** is when it gets built (`docs/WORKFLOW.md`). The prototype for every screen is in `docs/design/prototypes/`.

## Dashboard: the plan register
| Feature | Source | Step |
|---|---|---|
| **Create new plan** button | Spec | 4 |
| List of saved plans showing name and creation date | Spec | 4 |
| **View** button on each plan, opening the viewer | Spec | 4 |
| Each row also shows a page-1 thumbnail, page count, last-saved date, and a safety tally (extinguishers, first aid, total icons) | Ours | 4 |
| **Edit** button straight into the editor | Expected | 4 |
| ⋯ menu with Rename and Delete plan (delete asks first and says what goes: the plan, its PDF and its icons) | Expected | 4 |
| First run: the register's frame with "Drop a floor plan PDF on this page" and Choose a PDF where the rows will be | Expected | 4 |
| **Sample plan:** "Or try it on a sample plan first" opens a real 2BHK plan from online (Wikimedia Commons, credited beside the button: by Jithurad4539, CC BY-SA 4.0) as a new plan, as the spec asks ("Use any 2D Home plan from online") | Spec / Ours | 2, 4, 5 |
| Loading skeleton of the real rows, and a "couldn't load" error inside the panel with Try again | Expected | 4 |
| Drop a PDF anywhere on the page to start a plan (the whole panel becomes the target); the register ends on a drop line saying so | Expected | 4 |
| Rename a plan in its row (⋯ → Rename) | Expected | 4 |
| Phone: the list and View work; Create and Edit are hidden (editing is v2) | Ours | 4 |

## Creating a plan
| Feature | Source | Step |
|---|---|---|
| Upload a PDF only, up to 20MB, checked by the file's content (`%PDF-`) as well as its size. The spec says 5MB; floor plans are often bigger, so Vishwa raised it (30 Nov 2026). One setting: `MAX_UPLOAD_MB` | Spec (raised) | 2, 4 |
| Name box pre-filled from the file name; you can rename later | Spec (name) / Ours | 4 |
| The file's size and page count before uploading ("1.2MB · 2 pages"), read in the browser with PDF.js; a PDF it can't open is refused there, in the server's words | Ours | 6 (#17) |
| Errors that say what to do: "This file is 23.8MB — the limit is 20MB…", "This isn’t a PDF, even though its name ends in .pdf…" | Expected | 2, 4 |
| Upload progress at its true ratio ("0.7 of 1.2MB") with Cancel upload | Expected | 4 |
| The uploaded PDF is never changed | Spec | 2 |

## Editor
| Feature | Source | Step |
|---|---|---|
| Show the PDF with page navigation (‹ Page 1 of 2 ›, page thumbnails with icon counts) | Spec | 3 |
| Six icon types in a sidebar: fire extinguisher and first aid (safety), kitchen stove, sofa, TV, parking | Spec | 3 |
| 16 more, 22 in all, under five headings with a find box: safety signs (fire alarm call point, smoke detector, emergency exit, assembly point), furniture (bed, dining table, wardrobe, plant), kitchen and utility (fridge, sink, washing machine, water heater), bathroom (WC, shower), services (AC unit, electrical board). The agent can place every one | Ours | 7 (#23) |
| **Your own icon types**: asked for something none of the 22 covers ("a piano"), the agent makes an icon type and places it; the find box makes one too ("Make “Harmonium” an icon type"). Kept for every plan under "Your icon types", drawn as up to 3 letters on a square, removable while no plan uses it | Ours (Vishwa, 9 Dec) | 7 (#29) |
| Drag an icon onto the plan; see it immediately | Spec | 3 |
| Move and delete icons | Spec | 3 |
| Positions stored as % of the page, so zoom and window size never move an icon | Spec | 3 |
| **Click-to-place:** click an icon type, then click the plan; it stays armed until Esc, with guide lines and the position under the cursor (the room name joins in Step 5, from the PDF text layer, ADR 0002) | Expected (from the critique) | 3 |
| Keyboard: Enter places at the centre of the view, arrows nudge (Shift for further), Delete removes, Esc deselects | Expected | 3 |
| Keyboard shortcuts sheet (`?`, or the link under the icon types); keys 1–6 choose the spec's six icon types | Expected | 3 |
| Undo / redo (Ctrl+Z, Ctrl+Shift+Z), kept in the data | Expected | 3 |
| Zoom (−, %, +, fit page, Ctrl+scroll) and pan (Space+drag) | Expected | 3 |
| Selection readout: icon type, "34.52% across · 72.39% down", delete (the room joins in Step 5) | Ours | 3 |
| **Page rulers**, 0–100 across and down on the page edges, marking the selected icon or the one being placed; zoomed in and scrolled, they slide to the edges of the plan area so they stay in view | Ours | 3; kept in view 6 (#18) |
| Alignment guides near other icons (Ctrl turns snapping off) | Expected | 3 |
| Safety icons in IS 16451 colours; everyday icons as plain ink | Ours | 3 |
| **Icon schedule** (Legend tab): whole plan, per page and total, like the legend on a drawing; it lists the icon types the plan uses, and Show all lists all 22 | Ours | 3; used types only 7 (#23) |
| Gentle coverage note computed from the counts: "Pages 1 and 2 have a kitchen stove but no fire extinguisher"; hiding it lasts until the counts change | Ours | 3 |
| Collapsible side panel; on tablets it docks under the plan instead of covering it | Expected | 3 |
| Under 768px: view-only with a note | Ours | 3 |

## Saving
| Feature | Source | Step |
|---|---|---|
| **Save plan** button | Spec | 4 |
| Success message: "✓ Saved at 14:32" beside the name, and a confirmation under Save: "Plan saved · 11 icons on 2 pages · Back to plans" | Spec | 4 |
| Saving again updates the same plan, never a duplicate (one transaction replaces the icons) | Spec | 2, 4 |
| "● Unsaved changes" beside the name, and a warning before leaving with unsaved changes | Expected | 4 |
| Save failed: work stays on screen, Try again | Expected | 4 |
| Rename from the top bar: the name is a button (pencil on hover and focus, F2) | Expected | 4 |

## Viewer
| Feature | Source | Step |
|---|---|---|
| Show the saved PDF with all icons in their exact places | Spec | 4 |
| **Edit plan** and **Back to plans** buttons | Spec | 4 |
| The page is in the address (`/plans/3?page=2`, `/plans/3/edit?page=2`): a refresh or a shared link opens the same page, Edit plan keeps it, and turning pages doesn't fill the Back button | Ours | 6 (#19) |
| No left panel: the pages list sits above the icon schedule in the side panel, and the plan gets the width | Ours | 4 |
| "Back to plans" is the spec's "Back to Dashboard" button (the dashboard's title is Plans) | Spec | 4 |
| Phone layout: page buttons, plan, schedule underneath; tap the plan for a full-screen pinch-zoom view (zoomed in on the tapped spot) | Ours | 4; the full-screen view 6 (#16) |
| **Download PDF** (viewer and editor): a new copy of the PDF with the saved icons drawn on, upright on pages saved turned, named "<plan> with icons.pdf"; the stored PDF never changes. With unsaved changes the editor asks first: Save and download, or Download the saved plan | Ours (spec §8 doesn't require it; Vishwa, 5 Dec) | 7 (#24) |

## Agent (Step 5)
| Feature | Source | Step |
|---|---|---|
| Type an instruction ("Add fire extinguishers by the kitchen door and the main entrance") | Spec | 5 |
| Before the first instruction: the room labels the agent can read on this page; click one to add it to the instruction | Ours | 5 |
| While it works: its steps ("Read 20 labels on page 1… Choosing where each icon goes…") and Stop, which also stops the model on the server. (No "Found KITCHEN" step: the answer comes in one piece, not streamed) | Ours | 5 |
| When it fails: "didn't answer within 120 seconds… your plan hasn't changed", Try again. On a scanned page: a note that it reads the drawing only | Expected | 5 |
| The agent reads every page: the page on screen (image plus the PDF's room labels), the room names on the others, and the picture of any page it needs (#21). From page 1, "a TV in the home office" lands on page 3, and the editor goes there | Spec | 5 |
| The Agent tab keeps one exchange for the whole plan; a suggestion on another page says so ("HOME OFFICE · page 3") and a click goes there | Ours | 5 |
| Each suggestion says where in the room it goes ("KITCHEN · at the entrance"): where the instruction said, or the usual spot for that icon (spec §11.3's `location`) | Spec | 5 |
| Suggested icons are dashed until accepted: accept or reject each one, or all at once; hovering a suggestion points at it on the plan | Spec (review before saving) / Ours | 5 |
| Review on the plan: select a suggested icon and the readout offers Accept and Reject (keys A and R); on tablet the panel opens when suggestions are waiting | Ours (Gate 0) | 5 |
| The agent asks instead of guessing: "I can't find a gym on page 1. Did you mean…", with up to 3 answers to click; the answer goes back with the first instruction and what it already suggested | Ours | 5 |
| Save dialog when suggestions are waiting: "Accept all and save" or "Save without them" | Ours | 5 |
| A whole agent reply undoes in one step; the chat isn't saved | Ours | 5 |
| Free models (NVIDIA NIM, Ollama backup) behind one adapter; a hand-written loop first, then the SDK's tool runner | Agent | 5 |
| Accuracy test set: a box per room on each test plan; every model gets a score (`docs/evals/agent-scores.md`) | Agent | 5 |
| Placement notes from NBC 2016 Part 4 and IS 2190, retrieved per instruction (RAG) | Stretch | 5 |

## Quality and delivery (Step 6, alongside)
Sample plans (one free-to-use from online, three drawn to IS 962), Playwright tests for every acceptance criterion, README and API docs, a short demo video, and the learning docs.

## Running it
| Feature | Source | Step |
|---|---|---|
| `docker compose up` runs the whole app (the server with the built pages, and Postgres) on http://localhost:8080; plans and PDFs kept in volumes; the agent's key read from `.env` when present | Ours (spec §10 asks for setup instructions) | 7 (#28) |

## Later (v2)
Editing on a phone; saving the chat; search and sort on the dashboard once there are more than about 12 plans.

## Not building (out of scope in the spec)
Login and accounts, rotating or resizing icons, drawing tools. (PDF export with icons was out of scope in the spec; it came back as a Step 7 extra, #24.)

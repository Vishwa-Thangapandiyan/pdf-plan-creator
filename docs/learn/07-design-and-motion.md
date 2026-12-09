# 07 · How it looks, and how Save works

> ⏱ About 5 minutes · Code: `frontend/src/styles/`, `frontend/src/views/PlansView.vue`, `frontend/src/editor/use-saving.js`

## 🧭 In short

- Every screen copies one **frozen template** (`docs/design/prototypes/`), so the app looks exactly like the design that was reviewed.
- **The plan is the main thing on screen**: grey frame, white page, quiet tools, colour only where it means something.
- **Save knows when something changed** by comparing the icon list with the one last saved.

---

## 1 · Where does the look come from?

In Step 0 the screens were designed as plain HTML prototypes and reviewed. Their CSS was then **copied byte for byte** into `frontend/src/styles/` (`tokens.css`, `ui.css`, `editor.css`, `dashboard.css`). The Vue components only use those classes and tokens.

So a design change starts in the prototype, never in a Vue file. That keeps the app and the design from drifting apart.

---

## 2 · Why so plain?

It's a measuring tool, like a drafting table:

| Choice | Why |
|---|---|
| Grey frame, white page | **The plan stands out**; the tools sit around it |
| Red and green squares only for safety icons | The Indian safety-sign standard IS 16451 (ADR 0004). Colour means "safety": red for fire equipment and alarms, green for first aid and escape |
| Words for status ("● Unsaved changes") | Plain to read, no coloured pills to decode |
| The icon schedule (Legend tab) | It's how drawings list their symbols, so it feels familiar. Like a printed legend, it lists only the icon types the plan uses |

<details><summary>More: 22 icon types, and how you find one</summary>

The spec asks for six; Step 7 added 16 (#23). Twenty-two rows don't fit on a laptop screen, so the left panel changed in three ways:

- **Headings:** Safety, Furniture, Kitchen and utility, Bathroom, Services and outside (`ICON_GROUPS` in `frontend/src/icon-types.js`).
- **A find box:** type "wash" and only Washing machine is left. In Python it's `[t for t in types if words in t.label.lower()]` (`iconTypesIn()`).
- **The list scrolls on its own**, so the Pages list below it stays in view.

Keys 1–6 still choose the spec's six, so nothing you learned moved. One list in `backend/src/icon-types.js` feeds the database check (`003_more_icon_types.sql`), the save checks and the agent's `enum`, and a test makes sure the frontend's list matches it.
</details>

---

## 3 · What moves, and why so little?

**Things you do hundreds of times don't animate**: placing, nudging, zooming. Animation there would slow you down.

Only rare moments get a short fade or scale (under 0.3 seconds): a dialog opening, the "Plan saved" note. If your computer asks for less motion (an accessibility setting), every animation switches off (`ui.css`, `prefers-reduced-motion`).

---

## 4 · How does Save know there are changes?

Every edit makes a **new list** of icons and keeps the old one for Undo (`editor/icon-history.js`). Save remembers which list it last sent.

```mermaid
flowchart LR
    A[open the plan:<br/>list A saved] --> B[place an icon:<br/>list B]
    B --> C{"is the list on screen<br/>the saved one?"}
    C -- no --> D["● Unsaved changes"]
    C -- yes --> E["✓ Saved at 14:32"]
```

Undo back to list A, and it counts as saved again. Save sends the name and **all** icons in one request, and the server replaces the old ones, so saving twice never duplicates.

---

## 5 · What stops me losing work?

- Leaving through **Plans** or the logo asks **"Leave without saving?"**, with Save and leave.
- Closing the tab gets the browser's own "Leave site?" question.
- A failed save says why and keeps your changes on screen, with Try again.

---

## 6 · How does an upload show real progress?

`fetch` can't tell you how much of a file has been sent, so the upload uses the older **XMLHttpRequest**, which can (`uploadPlan()` in `frontend/src/api/plans.js`). The bar shows the true amount: "0.7 of 1.2MB".

The browser also checks the file first (size, and that it starts like a PDF), so you don't wait for an upload the server would refuse. **The server still checks again**: it has the final say.

---

## 📖 Words

| Word | Means |
|---|---|
| Design token | A named value like `--ink-blue` or `--s-4`, used instead of raw colours and sizes |
| Prototype | The HTML mock-up each screen copies |
| Unsaved | The icons or name on screen differ from what's stored |
| XMLHttpRequest | The browser's older way to send requests; it reports upload progress |

## ✅ Check yourself

1. You want the Save button a different blue. Which file do you change first?
2. You place an icon, then press Undo. Does it say "Unsaved changes"?
3. Why does the browser check the PDF if the server checks it anyway?

<details><summary>Answers</summary>

1. The prototype (`docs/design/prototypes/shared/`), then copy it into `frontend/src/styles/`.
2. No. The list on screen is the saved one again.
3. So you hear "too big" at once instead of after waiting for the upload. The server's check is the one that counts.
</details>

## 🧪 Try it (optional, 2 minutes)

Open a plan, place an icon, and watch the status beside the title. Press Ctrl+Z and watch it change back. Then place one again and click **Plans** at the top, to see the leave question.

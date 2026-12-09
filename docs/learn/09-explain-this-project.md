# 09 · Explaining this project

> ⏱ About 5 minutes · For interviews, demos and your README · Code: the whole repo; `README.md` has the diagrams

## 🧭 In short

- Say it in **one line first**: a web app to mark up a home floor plan, with an AI agent that places icons from a typed instruction.
- Then show **one diagram** and tell **three decisions**, each with its reason.
- Most questions are "why did you do it this way?", and the answers are in `docs/adr/` and below.

---

## 1 · What's the 30-second pitch?

Say this out loud until it feels like yours:

> "PDF Plan Creator lets you upload a home floor plan as a PDF, place safety and furniture icons on it, and save it. When you reopen it, every icon is exactly where you left it, at any zoom. Or you type *'a fire extinguisher at the kitchen entrance'* and an AI agent reads the plan and suggests where the icons go. Nothing is added until you accept it. It's Vue, Express and Postgres, with a hand-written agent loop, and the agent gets all 29 test instructions right on its last run."

**What it is, what's special, how you know it works.** That's the order every time.

---

## 2 · How do the parts fit?

```mermaid
flowchart LR
    B["Browser<br/>Vue · PDF.js · Konva"] -- JSON --> S["Express API"]
    S --> D[("Postgres<br/>plans · plan_icons")]
    S --> F[["PDF files"]]
    S -- "page image + room labels" --> M{{"Vision model<br/>NVIDIA NIM"}}
```

Walk it left to right: **the browser draws, the server checks and stores, the model only suggests.** PDF.js draws the page, Konva draws the icons on top, Express saves to two tables, and the PDF itself sits in a folder, unchanged.

---

## 3 · Which three decisions should I tell?

| Decision | Why |
|---|---|
| **Positions in percent of the page**, not pixels | A pixel spot changes with zoom and screen size; 35% across is 35% everywhere. So icons never drift, even after a refresh on a phone. |
| **The agent suggests, the person accepts** | Models make mistakes. A suggestion is drawn dashed and saved only when accepted, so a bad guess costs one click, not a wrong plan. |
| **Room labels from the PDF's text, beside the picture** | A vision model guesses where things are in an image; the PDF's text says exactly where "KITCHEN" is printed. The agent works from real positions (ADR 0002). |

Pick the one that fits the job you're interviewing for: the first for frontend roles, the second for product, the third for AI.

---

## 4 · How does the agent work, in four sentences?

1. The server sends the model the page image, the room labels with their positions, your instruction and three tools: `place_icon`, `look_at_page`, `ask_user`.
2. The model calls a tool; **our code checks every call** (a known icon? a page it has seen? 0–100? a room printed on that page, and the icon near it?) and sends back "OK" or what to fix.
3. This repeats until the model says it's done or asks you a question.
4. Each checked `place_icon` comes back to the browser as a suggested icon.

**It's a loop we wrote by hand, about 300 lines with its comments, no framework** (ADR 0001), so every step can be read and explained. `docs/learn/14-one-instruction-traced.md` follows one instruction through it.

---

## 5 · What will they ask?

<details><summary>"How do you know it works?"</summary>

Four kinds of tests (`docs/learn/08-testing.md`): 236 backend, 296 frontend, 33 browser tests (at least one per spec item, listed in `docs/ACCEPTANCE.md`), and an eval of the live model, 29/29 on its last run.
</details>

<details><summary>"How do you stop the AI making things up?"</summary>

Three guards: it gets real room positions instead of guessing (grounding); every tool call is checked, and a wrong one goes back as a sentence so it can fix itself; and nothing joins the plan until a person accepts it. If the room doesn't exist, it asks instead of guessing (5 of the 6 "ask" cases in the eval).
</details>

<details><summary>"Why not LangChain or an agent framework?"</summary>

Three tools and one loop don't need one, and the point was to understand what frameworks do. The same agent also runs on the OpenAI SDK's tool runner (`backend/src/agent/loop-sdk.js`), for comparison.
</details>

<details><summary>"Why a free model, and what if it's retired?"</summary>

Every model call goes through one function (`backend/src/model/chat.js`), and the model is a setting in `.env`. Switching models is a config change, and the eval decides which one wins: two were scored, 24/26 against 17/26 on the same cases (ADR 0003).
</details>

<details><summary>"What happens if two saves race, or a save fails halfway?"</summary>

Saving replaces the plan's icons inside one database transaction: delete the old icons, insert the new ones, all or nothing. So a failed save changes nothing and saving twice never duplicates (`save()` in `backend/src/plan-store.js`).
</details>

<details><summary>"Is the upload safe?"</summary>

The file is checked by its content, not its name: it must start like a PDF and open in PDF.js, up to 20MB. It's stored under a random name, and SQL values are always sent separately from the SQL (`$1`, `$2`), so a plan name can't run as code.
</details>

<details><summary>"What would you do next?"</summary>

The Step 7 list in `docs/WORKFLOW.md`: more icon types, exporting the plan as a PDF with its icons, and testing the agent on a large public set of floor plans (CubiCasa5K).
</details>

---

## 6 · How do I answer a question I didn't prepare for?

Use the same three beats: **what I did, why, how I checked it.** "I stored positions in percent, because pixels change with zoom, and a browser test reloads the page and checks the icon's colour at the same spot."

If you don't know: say so, then say where you'd look. "I'd have to check, but it would be in `backend/src/agent/validate.js`, where every tool call is checked." That's a strong answer, not a weak one.

---

## 📖 Words

| Word | Means |
|---|---|
| Pitch | What it is, what's special, how you know it works, in 30 seconds |
| Grounding | Giving the model real facts (here: room label positions) instead of letting it guess |
| Suggested icon | An icon the agent proposed, drawn dashed, not saved until accepted |
| ADR | A short note on why a big decision was made (`docs/adr/`) |
| Eval | A fixed set of cases that scores the live model |

## ✅ Check yourself

1. Say the pitch's three parts in order.
2. Why are icon positions stored in percent, not pixels?
3. The model suggests a sofa in a room the plan doesn't have. Name two things that stop it reaching the saved plan.

<details><summary>Answers</summary>

1. What it is, what's special, how you know it works.
2. Pixels change with zoom and screen size; a percent of the page is the same at any size, so icons never drift.
3. Our check refuses a `place_icon` whose room isn't printed on that page, and tells the model to ask instead. Anything that does get through is only a suggestion until a person accepts it.
</details>

## 🧪 Try it (optional, 2 minutes)

Set a 2-minute timer and explain the project out loud, using only the diagram in section 2. Then open the README's demo GIF and narrate it as if to an interviewer.

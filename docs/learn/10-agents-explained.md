# 10 · Agents, explained with this app

> ⏱ About 8 minutes · Code: `backend/src/agent/` (walked through in `12-agent-code.md`). This page gives you the words first, so the code has somewhere to land.

## 🧭 In short

- A model can only **read text (and images) and write text back**. It can't click, save or place anything by itself.
- An **agent** is a short loop in *our* code: call the model, run the tool it asks for, send back the result, repeat until it answers in plain words.
- Everything around that loop (the checks, the turn limit, what goes into each request) is the **harness**, and that's where most of the real work is.

---

## 1 · What happens when I type an instruction?

You type *"Put a fire extinguisher by the kitchen door."*

```mermaid
flowchart LR
    A["1 · our code sends<br/>page image + room labels<br/>+ tools + your words"] --> B["2 · model replies:<br/>'please run place_icon<br/>(fire_extinguisher, 1, 33, 44)'"]
    B --> C["3 · our code checks it,<br/>runs it, sends back<br/>'placed'"]
    C --> D["4 · model replies in words:<br/>'Placed 1 by the kitchen door'<br/>→ done"]
```

The icon shows up **dashed (a suggested icon)** until you click Accept.

---

## 2 · What is a tool?

A tool is a function we **describe** to the model: its name, what it does, and its inputs as JSON. Ours:

| Tool | Inputs | Used when |
|---|---|---|
| `place_icon` | `icon_type, page, x, y` | it knows where something goes |
| `ask_user` | `question` | it can't find the room, so it asks instead of guessing |

**The model only asks for a tool; our code runs it.** That's why we can check every request first.

---

## 3 · So what exactly is "the agent"?

The loop in step 1 → 2 → 3 → back to 2, until the model answers in plain words. **This loop is the agent.** It's short, about 30 lines.

```mermaid
flowchart LR
    Call[call the model] --> Q{asked for a tool?}
    Q -- yes --> Run[check it, run it,<br/>add the result] --> Call
    Q -- no, plain words --> Done[done]
```

---

## 4 · What is the harness?

Think of a car: **the model is the engine, the harness is the rest of the car.** The harness is all our code around the model:

- the loop, and the tool code
- the **checks** (a known icon type? x and y between 0 and 100? the current page?)
- a **turn limit** ("stop after 5 rounds") so a confused model can't loop forever
- deciding what goes into each request (the image, the room labels, your instruction)

Claude Code, the tool building this project with you, is itself a harness.

---

## 5 · Agent, workflow, orchestration, framework: what's the difference?

| Word | Who decides the steps | In this app |
|---|---|---|
| **Workflow** | our code, always A → B → C | render the page, then read room labels, then start the loop |
| **Agent** | the model, each turn | place icons, or ask you a question first |
| **Orchestration** | — | the fixed steps *around* the loop (the workflow row) |
| **Framework** | a library gives you the loop | the loop is written by hand, then compared with the SDK's tool runner: we kept our own (`12-agent-code.md` §4) |

So ours is **a small workflow with an agent inside it**.

<details><summary>More: why the model sits behind one "adapter" function</summary>

Free models on NVIDIA NIM come and go, and none is clearly best. So the model call lives in one function, and `.env` says which provider and model to use (ADR 0003). Changing models means editing `.env`; the agent test set (Step 6) scores which one places icons best.
</details>

---

## 6 · Grounding or RAG?

- **Grounding:** give the model real facts from the source so it doesn't guess. Sending the room labels read from the PDF ("KITCHEN at x 30, y 40") is grounding (ADR 0002).
- **RAG** (retrieval-augmented generation): **search** a collection of notes for the pieces relevant to *this* request, and add only those. Our optional stretch: placement notes from the fire-safety codes.

**The difference is the search step.** Grounding always sends the same kind of facts; RAG picks which ones per request.

---

## 7 · What did real models do? (1 Dec 2026)

We asked two free models to "put a fire extinguisher in the kitchen" on the sample plan. The kitchen label is at **63.6, 58.1**.

| | Image only | Image **plus room labels** |
|---|---|---|
| Nemotron 3.5 VL (default) | Once `640, 610`: **pixels, not percent** | `63.6, 58.1` ✅ |
| Step 5 preview (backup) | `78, 63`: outside the kitchen | `63.6, 58.1` ✅ |

Asked for "a TV in the gym", both called `ask_user`: there's no gym.

**Two lessons for your code:**
- **Grounding works.** Give the model the facts, and it stops guessing.
- **Never trust the arguments.** `640` is a real answer a model gave. Your validation (#6) has to catch it.

---

## 8 · What's ready for you to call?

Two functions do the plumbing, so your code only does the agent part:

| Function | Give it | You get back |
|---|---|---|
| `createChat(config.model)` in `backend/src/model/chat.js` | Once: the settings from `.env`. Then `chat({ messages, tools })` | `{ message, finishReason, usage }` |
| `readPage(pdfBytes, page)` in `backend/src/pages/read-page.js` | The PDF and a page number | `{ image, labels }`, e.g. `{ text: 'KITCHEN', x: 63.7, y: 58.1 }` |

- `finishReason` is `'stop'` (it answered) or `'tool_calls'` (it wants tools run). That one word drives your loop.
- `labels` holds **every** line of text with two or more letters, so title-block words like "GROUND FLOOR PLAN" are in it too. A scanned page gives an empty list.
- When something fails, both throw an error whose message says what to do (no key, the model is busy, there's no such page).

---

## 📖 Words

| Word | Means |
|---|---|
| Model call | One request, one response |
| Tool call | The model asking us to run a tool, with inputs |
| Tool result | What our code sends back after running it |
| Context | Everything the model can see in one call. It knows nothing else |
| Hallucination | The model stating something untrue, like a kitchen that isn't there. `ask_user` and grounding are our defences |

## ✅ Check yourself

1. Who actually runs `place_icon`: the model or our code?
2. When does the loop stop?
3. Is sending the room labels RAG? Why or why not?

<details><summary>Answers</summary>

1. Our code. The model only asks.
2. When the model answers in plain words instead of asking for a tool, or when the turn limit is hit.
3. No, it's grounding. RAG needs a search that picks which facts to send.
</details>

## 🧪 Try it (optional, 2 minutes)

Open NVIDIA NIM's API docs and find the "function calling" (tool use) page. It follows the OpenAI chat format. Find two names and write them down for Step 5: the field where the model asks for a tool, and the message role you use to send a tool's result back.

# The agent's code, with Python beside it

> ⏱ About 5 minutes per part · Code: `backend/src/agent/`. Read `10-agents-explained.md` first for the words. This page grows as each part is built.

## 🧭 In short

- The agent is three small pieces: **tools** (what the model may ask for), **the loop** (asks, acts, repeats) and **validation** (refuses bad requests).
- The JavaScript here is short, and each idea is shown again in Python, so you can rebuild it in a Python project.
- Ideas carry over unchanged. Only the spelling differs: `const` vs nothing, `{}` vs `dict`, `import { x } from './y.js'` vs `from y import x`.

---

## 1 · What is a tool, in code? (`tools.js`, #4)

You say *"put a fire extinguisher in the kitchen"*. The model can't touch the plan. It can only reply **"please call `place_icon` with these inputs"**. A tool is the description that makes that reply possible: a name, when to use it, and its inputs as JSON Schema.

| JavaScript (`tools.js`) | Python |
|---|---|
| `import { ICON_TYPES } from '../icon-types.js'` | `from icon_types import ICON_TYPES` |
| `export const placeIcon = { type: 'function', function: {...} }` | `place_icon = {"type": "function", "function": {...}}` |
| `export const tools = [placeIcon, askUser]` | `tools = [place_icon, ask_user]` |

The tool itself is plain data, the same in both languages:

```python
place_icon = {
    "type": "function",
    "function": {
        "name": "place_icon",
        "description": "Suggest one icon on the plan. Call it once for each icon...",
        "parameters": {                      # JSON Schema: the inputs
            "type": "object",
            "properties": {
                "icon_type": {"type": "string", "enum": ICON_TYPES},  # only these six
                "page": {"type": "integer", "minimum": 1},
                "room": {"type": "string"},
                "location": {"type": "string", "maxLength": 60},  # optional: "at the entrance"
                "x": {"type": "number", "minimum": 0, "maximum": 100,
                      "description": "The icon's centre, across: percent (0–100)... Not pixels."},
                "y": {"type": "number", "minimum": 0, "maximum": 100, "description": "..."},
            },
            "required": ["icon_type", "page", "room", "x", "y"],
        },
    },
}
```

**The descriptions are the instructions.** `enum` limits a value to a list; `integer` rules out 1.5; the x/y wording ("centre", "percent", "Not pixels", "same unit as the room labels") is what fixed a model that sent pixels.

<details><summary>More: what the model sent back (3 Dec 2026, Nemotron)</summary>

"put a fire extinguisher in the kitchen" →
`place_icon {"icon_type":"fire_extinguisher","page":1,"room":"KITCHEN","x":65,"y":60}` (the KITCHEN label is at 63.7, 58.1).

"put a TV in the gym" → `ask_user {"question":"I can't find a gym on this page. Did you mean the Living / Dining room or Drawing room?"}`. "Drawing room" came from the title block's DRAWING heading; since 5 Dec the model gets room names and other text as separate lists (§6), and now offers real rooms.

Note `arguments` arrives as a **string** of JSON, not an object: the loop must parse it (`JSON.parse` / `json.loads`), and parsing can fail.
</details>

---

## 2 · What does the loop do? (`loop.js`, #5)

You type *"put a sofa and a TV in the living room"*. Turn 1: the model asks for two `place_icon` calls. We run both and answer each. Turn 2: it says *"I placed a sofa and a TV."* No tool calls means **it's done**.

```mermaid
flowchart LR
  A[Send messages + tools] --> B{Tool calls?}
  B -- no --> D[Done: return reply]
  B -- yes --> C[Run each, add answers to messages]
  C --> A
```

The same loop in Python, line for line with `runAgent()`:

```python
def run_agent(chat, image, labels, page_number, instruction, turn_limit=5):
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": [
            {"type": "text", "text": describe_page(labels, page_number, instruction)},
            {"type": "image_url", "image_url": {"url": image}},
        ]},
    ]
    suggestions = []
    for turn in range(turn_limit):
        message = chat(messages=messages, tools=TOOLS, temperature=0)["message"]
        calls = message.get("tool_calls") or []
        messages.append({"role": "assistant", "content": message.get("content") or "",
                         **({"tool_calls": calls} if calls else {})})
        if not calls:                                   # answered in words: finished
            return {"suggestions": suggestions, "question": None, "reply": message.get("content")}
        question = None
        for call in calls:
            outcome = run_tool(call, page_number)
            if "icon" in outcome: suggestions.append(outcome["icon"])
            if "question" in outcome: question = outcome["question"]
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": outcome["result"]})
        if question:                                    # ask the person: stop here
            return {"suggestions": suggestions, "question": question, "reply": None}
    return {"suggestions": suggestions, "stopped_at_limit": True}   # turn limit
```

**`messages` grows every turn**: the model has no memory, so each call resends the whole conversation, its own requests included. Every tool call gets an answer with the same `tool_call_id`, even a failed one ("Error: …"), so the model can correct itself.

| JavaScript | Python |
|---|---|
| `for (let turn = 1; turn <= turnLimit; turn++)` | `for turn in range(turn_limit):` |
| `message.tool_calls ?? []` | `message.get("tool_calls") or []` |
| `messages.push(x)` | `messages.append(x)` |
| `await chat(...)` | `chat(...)` (or `await` with `async def`) |
| `try { JSON.parse(s) } catch { … }` | `try: json.loads(s)` / `except json.JSONDecodeError:` |

<details><summary>More: around the loop (the route)</summary>

`POST /api/plans/:id/agent` in `backend/src/routes/plans.js` does the fixed steps around it (the workflow part): check `{page, instruction}`, read the PDF, `readPage()` for the picture and labels, `runAgent()`, send back the suggestions. Nothing is saved: the person accepts each suggestion first. Try the whole thing with `node --env-file=../.env scripts/try-agent.mjs "put a sofa and a TV in the living room"` from `backend/`.
</details>

---

## 3 · Why check what the model sends? (`validate.js`, #6)

On 1 Dec a model sent **x: 640**, in pixels, for a page measured in percent. Saved as it was, that icon would sit far off the page. So **the harness never trusts the model's inputs**: `checkPlacement()` checks every `place_icon` before it becomes a suggestion.

| Check | Refusal sent back to the model |
|---|---|
| One of the six icon types | `"gym_mat" isn't an icon type. Use one of: …` |
| The page it was shown | `You can only place icons on page 1…` |
| x and y are numbers, 0–100 | `x is 640, but positions are percent… It looks like pixels` |
| The room is on this page | `There's no room called "GYM"… call ask_user` |
| …and is only one room | `"bedroom" could be any of: BEDROOM 1, BEDROOM 2…` |
| `location`, if given, is a few words of text | `Keep location to 60 characters…` |

A refusal isn't a crash. It goes back as the tool's result (`Error: …`), so **the model reads it and fixes itself** next turn. A model that never gets it right stops at the turn limit with nothing placed.

```python
def check_placement(args, page_number, labels):
    icon_type, page = args.get("icon_type"), args.get("page", page_number)
    x, y, room = args.get("x"), args.get("y"), args.get("room")
    if icon_type not in ICON_TYPES:
        return {"error": f"{icon_type!r} isn't an icon type. Use one of: {', '.join(ICON_TYPES)}."}
    if page != page_number:
        return {"error": f"You can only place icons on page {page_number}."}
    for axis, value in (("x", x), ("y", y)):
        if not isinstance(value, (int, float)) or not 0 <= value <= 100:
            return {"error": f"{axis} is {value}, but positions are percent from 0 to 100."}
    rooms = room_labels(labels)            # rooms.js: the labels, minus the title block
    if rooms:
        matches = find_room(rooms, room)   # by the label, or whole words of it
        if len(matches) != 1:
            return {"error": f"There's no single room called {room!r} on this page. Call ask_user."}
        room = matches[0]["text"]          # "living" → "LIVING / DINING", as printed
    return {"icon": {"icon_type": icon_type, "page_number": page,
                     "position_x": x, "position_y": y, "room": room}}
```

**Which room?** `rooms.js` decides, for the checks and for the panel's chips alike. Whole words only: "living" finds LIVING / DINING, but "BED" finds nothing, and "bedroom" finds two, so the model is told to choose. Title-block text ("SCALE", "1 OF 2") is never a room, and neither is a value printed just below a title-block heading (the project name "2BHK RESIDENCE" under "PROJECT").

<details><summary>More: why check when the tool's schema already says 0–100?</summary>

The schema is a **request**, not a guarantee: models mostly follow it, sometimes don't. Some APIs can enforce a schema strictly ("structured outputs"), but the free NIM models here don't promise it. Our check is the one that can't be skipped. The editor and the database check the same rules again when the person saves.
</details>

---

## 4 · Our loop or the SDK's? (`loop-sdk.js`, #7)

The OpenAI SDK has the loop built in: `client.chat.completions.runTools()`. You give each tool a `function` to run, and it calls the model, runs them, answers each, and repeats. NIM speaks the same API, so it works with our model. We ran both on the same tests and the same sample plan, and they gave the same suggestions.

| | Our loop (`runAgent`) | SDK (`runAgentWithSdk`) |
|---|---|---|
| Lines (no comments) | 65 | 58 |
| `messages` and tool answers | we build them, you can read every step | the runner builds them (`runner.messages`) |
| Stop on a question | `return` | `runner.abort()`, then catch the abort error it throws |
| Turn limit | returns `stoppedAtLimit: true` | `maxChatCompletions`; ends **quietly**, so we inspect the last reply to know |
| Broken JSON, unknown tool | our sentences | the SDK's own wording (`Invalid tool_call: …`) |
| Errors and retries | `chat.js`: one sentence per error, no hidden retries | its own error classes; retries twice by default |

**We keep our own loop.** With two tools, the SDK saves about 7 lines, and stopping on a question or at the limit gets harder to see. A framework earns its place with many tools, streaming, or parallel calls. Python SDKs have similar runners, and §2 is what they do inside.

---

## 5 · What does the person see? (the Agent tab, #8)

You open a plan. The **Agent** tab lists the rooms it can read (`KITCHEN`, `BEDROOM 1`…); click one to add it to your instruction. You type *"put a fire extinguisher in the kitchen"* and press Enter. It shows its steps and a Stop button. The answer comes back, and the icon appears **dashed** on the plan.

```mermaid
flowchart LR
  A[Type, Send] --> B[POST /agent]
  B --> C[Suggestions: dashed]
  C -- Accept --> D[Ordinary icons]
  C -- Reject --> E[Gone]
  D --> F[Save]
```

**A suggestion is an ordinary icon with `suggested: true`** in the editor's icon history (`frontend/src/editor/icon-history.js`). That one flag gives everything else:

| Because of the flag… | Where |
|---|---|
| it's drawn in a dashed box | `IconLayer.vue` |
| Save leaves it out, and it isn't an "unsaved change" | `api/plans.js`, `use-saving.js` |
| Accept clears the flag; Reject removes it; one Ctrl+Z undoes either, or a whole reply | `icon-history.js` |
| Save with suggestions waiting asks: "Accept all and save" or "Save without them" | `EditorView.vue` |

The panel itself is `frontend/src/components/editor/AgentPanel.vue`. There's no Python version of this part: it's the browser side, and in a Python project it would be whatever UI you build. The idea carries over, though: **the model only ever suggests, and a person decides.**

<details><summary>More: answering the agent's question, and Stop</summary>

The agent remembers nothing between requests. So when it asks *"Did you mean CAR PARKING?"* and you answer *"yes"*, the panel sends a `follow_up` with the first instruction: its question, your answer, and the icons it already suggested, so it doesn't place them twice. `describePage()` turns that into lines for the model. Python:

```python
lines = [f"Instruction: {instruction}"]
if follow_up:
    lines += [f"You asked the person: {follow_up['question']}",
              f"Their answer: {follow_up['answer']}"]
```

The agent can also offer up to 3 answers to click (`ask_user`'s `answers`).

**Stop** cancels the browser's request. The route notices the request closing (`res.on('close')`) and aborts the model call through an `AbortSignal`, so a stopped run doesn't keep using the free quota. Python's `asyncio` does the same with `task.cancel()`.
</details>

---

## 6 · Where in the room, and a model that thinks first (#20)

You type the spec's own example: *"Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance."* The panel shows **Fire extinguisher · KITCHEN · at the entrance** and **Parking · CAR PARKING · near the main entrance**.

**Where in the room** is a new optional input on `place_icon`: `location`, a few words. The room is still checked against the page (§3); the location is free text, checked only for length. The tool's description tells the model to fill it in when you say where, or to pick the usual spot for that icon itself (a fire extinguisher by the door).

```python
"location": {"type": "string", "maxLength": 60,
             "description": 'Optional: where in the room, like "at the entrance"...'}
```

**The bug this example found.** The first try returned nothing: no tool call, no words, 0 suggestions. The default model *reasons* before it answers, and its reasoning counts against `max_tokens`. We allowed 2,048 tokens per reply; it spent all 2,048 thinking and was cut off before the tool call. The reply said why, if you looked:

```json
{ "finish_reason": "length",
  "usage": { "completion_tokens": 2048, "completion_tokens_details": { "reasoning_tokens": 2048 } } }
```

The loop saw "no tool calls" and called it done: **a silent failure**. Three fixes in `loop.js`:

| Fix | Code |
|---|---|
| Room to think: 8,192 tokens per reply (the example used 3,728) | `AGENT_MAX_TOKENS` |
| Two minutes per model call instead of one (thinking takes time) | `TWO_MINUTES` in `model/chat.js` |
| "Cut off" is never "done": an error if nothing was placed, or keep what was and say it didn't finish | `finishReason === 'length'` |
| Cut off with no answer? Ask the same question once more first: how long it thinks varies, and on the online plan 1 try in 3 ran out of room (#27) | `askModel()` |

```python
reply = chat(messages, tools=TOOLS, max_tokens=8192)
if not reply["message"].get("tool_calls") and reply["finish_reason"] == "length":
    if suggestions:   # keep what it placed, and say it didn't finish
        return {"suggestions": suggestions, "reply": CUT_OFF_REPLY}
    raise HttpError(502, "The model ran out of room while thinking and didn't answer...")
```

```python
def ask_model(chat, request):            # #27: one more try after a cut-off
    reply = chat(request)
    cut_off = reply["finish_reason"] == "length" and not reply["message"].get("tool_calls")
    return chat(request) if cut_off else reply
```

**Lesson for any agent:** check *why* the model stopped (`finish_reason`), not just what it sent.

<details><summary>More: rooms and other text, sent apart</summary>

`describePage()` used to send all the page's text as one list, so the model once offered "Drawing room" (from the title block's DRAWING heading). Now it sends `Room names: KITCHEN at 63.7, 58.1; …` and `Other text (title block and notes, not rooms): DRAWING at 80.8, 66.5; …`, split by the same `roomLabels()` the checks use. Python: `rooms = room_labels(shown); other = [l for l in shown if l not in rooms]`.
</details>

---

## 7 · How good is it? The eval (#13)

You change one word in the prompt. Did the agent get better or worse? Trying two instructions by hand can't tell you. An **eval** can: a fixed set of cases, each with the right answer, scored the same way every time.

| Piece | File | Python cousin |
|---|---|---|
| The plans, and a box per room (the answer key) | `samples/plans/index.mjs` | a dict of `{room: (left, top, right, bottom)}` |
| 26 cases: instruction, page, what a good agent does | `backend/evals/agent-cases.mjs` | a list of dicts, like pytest's `parametrize` |
| Scoring one case | `backend/evals/score.mjs` | a pure function you unit-test |
| Running every case on one model | `backend/scripts/eval-agent.mjs` | a script with `argparse` |
| The scores, one column per model | `docs/evals/agent-scores.md` | a report the script writes |

**A placement is right when it lands inside the right room's box.** The position decides, not the room name the model wrote, so "KITCHEN at 40, 60" (which is in the living room) fails. An "ask" case passes when it asks and places nothing.

```python
def inside(x, y, box):
    left, top, right, bottom = box
    return left <= x <= right and top <= y <= bottom

def score_case(case, result, rooms):
    if case["expect"] == "ask":
        return not result["suggestions"] and bool(result["question"])
    placed = list(result["suggestions"])
    for want in case["expect"]:
        boxes = [r["box"] for r in rooms if r["name"] in want["rooms"]]
        hit = next((p for p in placed if p["icon_type"] == want["icon_type"]
                    and any(inside(p["position_x"], p["position_y"], b) for b in boxes)), None)
        if hit is None:
            return False          # something asked for is missing
        placed.remove(hit)
    return not placed             # and nothing extra
```

**The agent's version is part of the score.** The script fingerprints `backend/src/agent/` (a hash of its files), and the scores page shows it beside each model. Change the prompt, and an old score no longer counts; run it again.

Run it from `backend/`: `node --env-file=../.env scripts/eval-agent.mjs` (the model in `.env`), or add `--model stepfun-ai/step-5-preview`, or `--only house-3bhk` for one plan's cases.

<details><summary>More: where the right answers come from</summary>

The plans drawn for testing are data: each room a rectangle (`samples/plans/house-3bhk.mjs`). One script draws the PDF from those rectangles, and the eval uses the same rectangles as boxes, so the picture and the answer key can't disagree. `backend/test/sample-plans.test.js` checks it anyway: every room name printed on a page must sit inside its own box. The online plan's boxes were measured on the picture by hand.
</details>

---

## 8 · Every page: the agent looks before it places (#21)

You're on page 1 of the 3-floor duplex and type *"a TV in the home office"*. The home office is on page 3. Before this change the agent asked *"I can't find a home office on this page"*. Now:

```
turn 1  model → look_at_page {"page": 3}          (it read "Page 3: HOME OFFICE, …" in the list)
        loop  → tool answer: "Page 3 is in the next message."
        loop  → a user message: page 3's text + its picture
turn 2  model → place_icon {"page": 3, "room": "HOME OFFICE", …}
turn 3  model → "I placed a TV in the HOME OFFICE on page 3."
```

The editor goes to page 3, and the Agent tab says **Suggested 1 TV on page 3.**

**Three pieces:**

| Piece | What it does | File |
|---|---|---|
| The room names of every page, in the first message | so the model knows *where to look* (names only: cheap, no pictures) | `otherPages()` in `loop.js` |
| A third tool, `look_at_page(page)` | the model asks to see a page | `tools.js` |
| "Seen" pages | an icon may go only on a page the model has seen | `checkPlacement()` in `validate.js` |

**The surprise: a tool's answer can't carry a picture.** In the chat API, a `tool` message is text only (checked in the API reference). So the loop answers the tool in words, then sends the picture in a *user* message right after:

```python
for call in reply["tool_calls"]:
    outcome = run_tool(call, seen=seen, looking=looking)
    if outcome.get("look"):
        looking.append(outcome["look"])
    messages.append({"role": "tool", "tool_call_id": call["id"], "content": outcome["result"]})

for n in looking:                          # pictures go after ALL the tool answers
    messages.append({"role": "user", "content": [
        {"type": "text", "text": f"Page {n}, as you asked. " + page_text(labels_of_each[n - 1])},
        {"type": "image_url", "image_url": {"url": look_at(n)}},
    ]})
    seen[n] = labels_of_each[n - 1]
```

This is also why the SDK version (§4) stays on one page: its runner turns each tool's return value into a tool message, and there's nowhere to put the picture.

**Rules that keep it honest:**
- Placing on a page it hasn't seen → refused: *"You haven't seen page 3 yet. Call look_at_page for page 3…"* Even in the same reply as the look: the picture only arrives next turn.
- At most **4 pages** per instruction (each picture costs time and quota).
- A one-page plan gets exactly the same first message as before, so its eval scores still compare.

**Eval:** 4 new cases where the room is on another page, and 1 where it's on no page (it should ask). Default model: 26/26; each other-page case looked at the right page.

---

## 📖 Words

| Word | Meaning |
|---|---|
| Tool | A description of an action the model may request; our code does the action |
| JSON Schema | A standard way to describe the shape of data: types, lists, ranges, required fields |
| `enum` | "Only one of these values" |
| Tool call | The model's request: a tool name plus its inputs as a JSON string |
| Turn | One model call and the tools it asked for |
| Turn limit | The most turns per instruction (5), so a confused model can't loop forever |
| Harness | Our code around the model: the loop, the checks, what goes into each request |
| Validation | Checking inputs before acting on them; here, every tool call the model sends |
| Suggested icon | An icon the agent proposed, dashed on the plan until a person accepts it |
| Reasoning tokens | The words a reasoning model "thinks" before it answers; they count against `max_tokens` |
| Eval | A fixed set of cases with right answers, scored the same way every run, to compare models and prompts |
| `look_at_page` | Our third tool: the model asks to see another page; the picture comes in the next message |
| `finish_reason` | Why the model stopped: `stop` (answered), `tool_calls` (wants tools), `length` (cut off) |

## ✅ Check yourself

1. Who runs `place_icon`: the model or our code?
2. Why is `icon_type` an `enum` and not just a `string`?
3. The model's inputs arrive as a string. What must the loop do before using them?
4. How does the loop know the model has finished?
5. The model sends x: 640. What happens next?
6. Name one thing the SDK's runner hides that our loop shows.
7. Why doesn't a suggested icon get saved?
8. When you answer the agent's question, why does the panel send your first instruction again?
9. The model replies with no tool calls and no words, and `finish_reason` is `length`. Is it done?
10. The model places a TV at 40, 60 and says it's in the KITCHEN, but 40, 60 is in the living room. Does the eval pass it?
11. Why does the picture of page 3 go in a user message, not in the tool's answer?

<details><summary>Answers</summary>

1. Our code. The model only asks.
2. So it can only pick one of the six types the database accepts.
3. Parse the JSON (`JSON.parse` / `json.loads`), and handle it failing.
4. Its reply has no tool calls: it answered in words. (Unless it was cut off by the token limit: §6.)
5. `checkPlacement()` refuses it; the refusal goes back as the tool result, and the model tries again next turn.
6. That it hit the turn limit (it ends quietly), or the messages it builds, or its retries.
7. It still has `suggested: true`; Save sends only accepted icons, so a person decides first.
8. The agent keeps no memory between requests, so the follow-up must carry the whole story: instruction, question, answer, and what it already placed.
9. No: it was cut off, usually mid-thought. The loop says so (an error, or keeps what it placed) instead of returning an empty "done".
10. No. The position decides: it landed in the living room's box, not the kitchen's.
11. A tool message can hold only text. So the loop answers the tool in words, then sends the picture as a user message after all the tool answers.
</details>

## 🧪 Try it

From `backend/`: `node --env-file=../.env scripts/try-agent.mjs "put a sofa in bedroom 2"`. It prints each turn: what the model asked for, then its closing sentence.

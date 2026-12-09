# The agent at work: the Agent tab, every page, the eval

> ⏱ About 5 minutes · Code: `frontend/src/components/editor/AgentPanel.vue`, `backend/src/agent/loop.js`, `backend/evals/`. Part 1, the agent's code (tools, loop, checks): `12-agent-code.md`.

## 🧭 In short

- The model only suggests: a suggested icon is dashed on the plan until you accept it, and only accepted icons are saved.
- The agent reads every page: it gets the room labels of all pages, and looks at another page with a third tool before placing an icon there.
- An eval scores the agent on 61 fixed cases (30 of them real Finnish homes from CubiCasa5K), so a change to the prompt or the model is measured, not guessed.

---

## 1 · What does the person see? (the Agent tab, #8)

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
| the pages list says "1 suggestion" under the page it waits on | `PageList.vue` |
| moving it drops the agent's room and "at the entrance": they no longer describe it | `icon-history.js` |

**Asked for something no icon type covers** (*"a piano"*), the agent makes one (`12-agent-code.md` §5). The reply carries it as `new_icon_types`; the panel adds it to the palette under **Your icon types** before drawing the suggestion, and says *"Piano is a new icon type, in Your icon types."* The type stays even if you reject the piano: remove it with its × in the palette (refused while this plan, its Undo, or any saved plan still has one).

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

## 2 · Every page: the agent looks before it places (#21)

You're on page 1 of the 3-floor duplex and type *"a TV in the home office"*. The home office is on page 3. Before this change the agent asked *"I can't find a home office on this page"*. Now:

```
turn 1  model → look_at_page {"page": 3}          (it read "Page 3: HOME OFFICE, …" in the list)
        loop  → tool answer: "Page 3 is in the next message."
        loop  → a user message: page 3's text + its picture
turn 2  model → place_icon {"page": 3, "room": "HOME OFFICE", …}
turn 3  model → "I placed a TV in the HOME OFFICE on page 3."
```

The editor goes to page 3, and the Agent tab says **Suggested 1 TV on page 3.**

Three pieces:

| Piece | What it does | File |
|---|---|---|
| The room labels of every page, in the first message | so the model knows *where to look* (names only: cheap, no pictures) | `otherPages()` in `loop.js` |
| A third tool, `look_at_page(page)` | the model asks to see a page | `tools.js` |
| "Seen" pages | an icon may go only on a page the model has seen | `checkPlacement()` in `validate.js` |

**A tool's answer can't carry a picture.** In the chat API, a `tool` message is text only (checked in the API reference). So the loop answers the tool in words, then sends the picture in a *user* message right after:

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

This is also why the SDK version (`12-agent-code.md` §4) stays on one page: its runner turns each tool's return value into a tool message, and there's nowhere to put the picture.

Rules that keep it honest:
- Placing on a page it hasn't seen → refused: *"You haven't seen page 3 yet. Call look_at_page for page 3…"* Even in the same reply as the look: the picture only arrives next turn.
- At most 4 pages per instruction (each picture costs time and quota).
- A one-page plan gets exactly the same first message as before, so its eval scores still compare.

**Eval:** 4 new cases where the room is on another page, and 1 where it's on no page (it should ask). Default model: 26/26; each other-page case looked at the right page.

---

## 3 · Where in the room, and a model that thinks first (#20)

You type the spec's own example: *"Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance."* The panel shows **Fire extinguisher · KITCHEN · at the entrance** and **Parking · CAR PARKING · near the main entrance**.

Where in the room is a new optional input on `place_icon`: `location`, a few words. The room is still checked against the page (`12-agent-code.md` §3); the location is free text, checked only for length. The tool's description tells the model to fill it in when you say where, or to pick the usual spot for that icon itself (a fire extinguisher by the door).

```python
"location": {"type": "string", "maxLength": 60,
             "description": 'Optional: where in the room, like "at the entrance"...'}
```

The bug this example found: the first try returned nothing: no tool call, no words, 0 suggestions. The default model *reasons* before it answers, and its reasoning counts against `max_tokens`. We allowed 2,048 tokens per reply; it spent all 2,048 thinking and was cut off before the tool call. The reply said why, if you looked:

```json
{ "finish_reason": "length",
  "usage": { "completion_tokens": 2048, "completion_tokens_details": { "reasoning_tokens": 2048 } } }
```

The loop saw "no tool calls" and called it done: a silent failure. Four fixes in `loop.js`:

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

**Check *why* the model stopped** (`finish_reason`), not just what it sent.

<details><summary>More: rooms and other text, sent apart</summary>

`describePage()` used to send all the page's text as one list, so the model once offered "Drawing room" (from the title block's DRAWING heading). Now it sends `Room labels: KITCHEN at 63.7, 58.1; …` and `Other text (title block and notes, not rooms): DRAWING at 80.8, 66.5; …`, split by the same `roomLabels()` the checks use. Python: `rooms = room_labels(shown); other = [l for l in shown if l not in rooms]`.
</details>

---

## 4 · How good is it? The eval (#13)

You change one word in the prompt. Did the agent get better or worse? Trying two instructions by hand can't tell you. An **eval** can: a fixed set of cases, each with the right answer, scored the same way every time.

| Piece | File | Python cousin |
|---|---|---|
| The plans, and a box per room (the answer key) | `samples/plans/index.mjs` | a dict of `{room: (left, top, right, bottom)}` |
| 61 cases: instruction, page, what a good agent does | `backend/evals/agent-cases.mjs` (31 written by hand) and `cubicasa-cases.mjs` (30 made from the plans' rooms) | a list of dicts, like pytest's `parametrize` |
| Scoring one case | `backend/evals/score.mjs` | a pure function you unit-test |
| Running every case on one model | `backend/scripts/eval-agent.mjs` | a script with `argparse` |
| The scores, one column per model | `docs/evals/agent-scores.md` | a report the script writes |

**A placement is right when it lands inside the right room's box.** The position decides, not the room the model named, so "KITCHEN at 40, 60" (which is in the living room) fails. An "ask" case passes when it asks and places nothing. A case can also expect a **made** icon type (`{ made: 'piano', rooms: [...] }`: a new type whose name has "piano" in it), and any case that doesn't expect one fails if the agent made one anyway (*"a couch"* must be a sofa). The eval keeps made types in memory, so it never writes to your database.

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

The agent's version is part of the score: the script fingerprints `backend/src/agent/` (a hash of its files), and the scores page shows it beside each model. Change the prompt, and an old score no longer counts; run it again.

Run it from `backend/`: `node --env-file=../.env scripts/eval-agent.mjs` (the model in `.env`), or add `--model stepfun-ai/step-5-preview`, or `--only house-3bhk` for one plan's cases, or `--only cubicasa` for the 30 real ones.

<details><summary>More: where the right answers come from</summary>

The plans drawn for testing are data: each room a rectangle (`samples/plans/house-3bhk.mjs`). One script draws the PDF from those rectangles, and the eval uses the same rectangles as boxes, so the picture and the answer key can't disagree. `backend/test/sample-plans.test.js` checks it anyway: every room name printed on a page must sit inside its own box. The online plan's boxes were measured on the picture by hand.
</details>

### Real plans: 30 Finnish homes (#26)

Plans we drew ourselves are easy in a way real ones aren't: clean lines, English names, one flat per page. So 30 cases use real plans from **CubiCasa5K**, a research dataset of 5,000 Finnish homes (CC BY-NC: free with credit, not for selling). Ten each of three styles: colour, black and white, and architectural drawings.

What makes them hard: the rooms say **K**, **OH**, **MH**, **KH** (Finnish for kitchen, living room, bedroom, bathroom), or nothing at all, and there is no text layer, so the agent reads the picture alone. The instruction is still English: *"put a fire extinguisher in the kitchen"*.

The right answers come with the dataset: every room's outline, drawn over each picture by people. So these rooms aren't boxes but real shapes (polygons). An L-shaped living room's box would also cover the bathroom tucked into its corner; its outline doesn't.

```python
def inside_polygon(x, y, points):
    # ray casting: a line from the point going right crosses the outline
    # an odd number of times when the point is inside
    inside = False
    j = len(points) - 1
    for i, (xi, yi) in enumerate(points):
        xj, yj = points[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside
```

`samples/make-cubicasa.mjs` picks the 30 (a fixed shuffle, so the same 30 every time), makes their PDFs and writes the outlines. Each picked plan was looked at with the outlines drawn over it, and five were swapped out: three showed neighbouring flats (so "the kitchen" could be someone else's), two repeated a plan. Each plan gets one instruction that fits its rooms; "the bedroom" on a plan with two bedrooms expects a question, as on the drawn plans.

**What it showed (9 Dec 2026):** the main model passes 30 of the 31 drawn cases but only **18 of the 30 real ones**. The misses are real mistakes, checked by drawing each placement over its plan: a fridge in the bathroom, a TV in the bedroom, a wardrobe placed in one of two bedrooms instead of asking which. Reading a Finnish plan from the picture alone is hard, and now there's a number to improve. Two things the eval caught in itself: "a first aid kit *at* the entrance" was answered just outside the front door, a fair reading, so the instruction became "*in the entrance hall*"; and nine PDFs had an empty second page, so the agent was told those plans had two pages.

---

## 📖 Words

| Word | Meaning |
|---|---|
| Suggested icon | An icon the agent proposed, dashed on the plan until a person accepts it |
| `look_at_page` | Our third tool: the model asks to see another page; the picture comes in the next message |
| Reasoning tokens | The words a reasoning model "thinks" before it answers; they count against `max_tokens` |
| `finish_reason` | Why the model stopped: `stop` (answered), `tool_calls` (wants tools), `length` (cut off) |
| Eval | A fixed set of cases with right answers, scored the same way every run, to compare models and prompts |

## ✅ Check yourself

1. Why doesn't a suggested icon get saved?
2. Why does the picture of page 3 go in a user message, not in the tool's answer?
3. The model replies with no tool calls and no words, and `finish_reason` is `length`. Is it done?

<details><summary>Answers</summary>

1. It still has `suggested: true`; Save sends only accepted icons, so a person decides first.
2. A tool message can hold only text. So the loop answers the tool in words, then sends the picture as a user message after all the tool answers.
3. No: it was cut off, usually mid-thought. The loop asks once more; cut off again, it says so (an error, or keeps what it placed) instead of returning an empty "done".
</details>

<details><summary>More questions (the Step 5 teach-back goes deeper)</summary>

4. When you answer the agent's question, why does the panel send your first instruction again?
5. The model places a TV at 40, 60 and says it's in the KITCHEN, but 40, 60 is in the living room. Does the eval pass it?
6. Why do the CubiCasa rooms need outlines, when the drawn plans make do with boxes?

Answers: 4. The agent keeps no memory between requests, so the follow-up must carry the whole story: instruction, question, answer, and what it already placed. 5. No. The position decides: it landed in the living room's box, not the kitchen's. 6. Real rooms aren't rectangles: an L-shaped room's box also covers whatever sits in its corner, so a sofa placed in the bathroom there would wrongly pass.
</details>

## 🧪 Try it

From `backend/`: `node --env-file=../.env scripts/try-agent.mjs "a TV in the home office" 1` uses the 2-page sample; for the 3-floor duplex, open it in the app and ask from page 1. Then run the eval on one plan: `node --env-file=../.env scripts/eval-agent.mjs --only duplex-3floor`.

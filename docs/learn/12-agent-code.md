# The agent's code, with Python beside it

> ⏱ About 5 minutes · Code: `backend/src/agent/`. Read `10-agents-explained.md` first for the words. Part 2, the agent at work (the Agent tab, every page, the eval): `15-agent-at-work.md`.

## 🧭 In short

- The agent is four small files: **tools** (what the model may ask for), **the loop** (asks, acts, repeats), **validation** (refuses bad requests) and **rooms** (which text on a page is a room).
- One tool changes something: `create_icon_type` makes a new icon type when none fits (§5).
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
                "icon_type": {"type": "string", "enum": ICON_TYPES},  # only these 22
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

"put a TV in the gym" → `ask_user {"question":"I can't find a gym on this page. Did you mean the Living / Dining room or Drawing room?"}`. "Drawing room" came from the title block's DRAWING heading; since 5 Dec the model gets room labels and other text as separate lists (`15-agent-at-work.md` §3), and now offers real rooms.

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

`POST /api/plans/:id/agent` in `backend/src/routes/plans.js` does the fixed steps around it (the workflow part): check `{page, instruction}`, read the PDF, `readPage()` for the picture of the page on screen, `readAllLabels()` for every page's text, `runAgent()` (with `lookAt`, which draws another page when the model asks), send back the suggestions. Nothing is saved: the person accepts each suggestion first. Try the whole thing with `node --env-file=../.env scripts/try-agent.mjs "put a sofa and a TV in the living room"` from `backend/`.
</details>

---

## 3 · Why check what the model sends? (`validate.js`, #6)

On 1 Dec a model sent **x: 640**, in pixels, for a page measured in percent. Saved as it was, that icon would sit far off the page. So **the harness never trusts the model's inputs**: `checkPlacement()` checks every `place_icon` before it becomes a suggestion.

| Check | Refusal sent back to the model |
|---|---|
| One of the 22 icon types | `"gym_mat" isn't an icon type. Use one of: …` |
| The page it was shown | `You can only place icons on page 1…` |
| x and y are numbers, 0–100 | `x is 640, but positions are percent… It looks like pixels` |
| The room is on this page | `There's no room called "GYM"… call ask_user` |
| …and is only one room | `"bedroom" could be any of: BEDROOM 1, BEDROOM 2…` |
| …and the icon is near it: within 35% of the page from the room's label | `KITCHEN is labelled at x 64, y 58, but you placed the icon at x 10, y 10, too far away…` |
| `location`, if given, is a few words of text | `Keep location to 60 characters…` |

A refusal isn't a crash. It goes back as the tool's result (`Error: …`), so **the model reads it and fixes itself** next turn. A model that never gets it right stops at the turn limit with nothing placed.

```python
def check_placement(args, seen):
    icon_type, page = args.get("icon_type"), args.get("page")
    x, y, room = args.get("x"), args.get("y"), args.get("room")
    if icon_type not in ICON_TYPES:
        return {"error": f"{icon_type!r} isn't an icon type. Use one of: {', '.join(ICON_TYPES)}."}
    if page not in seen:                   # seen: {page number: its labels}
        return {"error": f"You haven't seen page {page} yet. Call look_at_page for page {page}."}
    for axis, value in (("x", x), ("y", y)):
        if not isinstance(value, (int, float)) or not 0 <= value <= 100:
            return {"error": f"{axis} is {value}, but positions are percent from 0 to 100."}
    rooms = room_labels(seen[page])        # rooms.js: the labels, minus the title block
    if rooms:
        found = find_room(rooms, room)     # by the label, or whole words of it
        if "label" not in found:
            return {"error": f"There's no single room called {room!r} on page {page}. Call ask_user."}
        label = found["label"]
        if math.hypot(x - label["x"], y - label["y"]) > ROOM_REACH:   # 35
            return {"error": f"{label['text']} is labelled at x {label['x']:.0f}, y {label['y']:.0f}, "
                             f"but you placed the icon at x {x}, y {y}, too far away..."}
        room = label["text"]               # "living" → "LIVING / DINING", as printed
    return {"icon": {"icon_type": icon_type, "page_number": page,
                     "position_x": x, "position_y": y, "room": room}}
```

Why 35? Measured on the test plans: no point inside a room is farther than 33 from its own label (the duplex's open terrace). So a right answer is never refused; an icon thrown across the page is. A page with no text (a scan) can't be checked this way: there, only the picture guides the model.

<details><summary>More: which room? (`rooms.js`), in Python</summary>

`rooms.js` decides, for the checks and for the panel's chips alike. Whole words only: "living" finds LIVING / DINING, but "BED" finds nothing, and "bedroom" finds two, so the model is told to choose. Title-block text ("SCALE", "1 OF 2") is never a room, and neither is a value printed just below a title-block heading (the project name "2BHK RESIDENCE" under "PROJECT").

```python
import re

def plain(text):                          # "Living / Dining " → "LIVING / DINING"
    return re.sub(r"\s+", " ", re.sub(r"[.:]", "", text.upper())).strip()

def words_of(text):
    return {w for w in re.split(r"[^A-Z0-9]+", plain(text)) if w}

def find_room(rooms, name):
    wanted = plain(name)
    for label in rooms:                   # 1. the exact label
        if plain(label["text"]) == wanted:
            return {"room": label["text"], "label": label}
    words = words_of(name)                # 2. every word of the name is a word of the label
    matches = [l for l in rooms if words and words <= words_of(l["text"])]
    if len(matches) == 1:
        return {"room": matches[0]["text"], "label": matches[0]}
    return {"matches": matches}           # none, or several: the caller says which

def room_labels(labels):                  # leave out the title block
    return [l for l in labels if plain(l["text"]) not in FIELDS
            and not re.search(r"\b(PLAN|CONVENTIONS|DIMENSIONS)\b", plain(l["text"]))
            and not re.fullmatch(r"\d+ OF \d+", plain(l["text"]))]
            # (rooms.js also drops a field's value, like the project name, and repeats)
```
</details>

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

Stopping on a question shows the difference best. The runner calls our tool function, and only the runner can return, so the tool has to *jump out*: in Python, an exception.

```python
class Asked(Exception):                    # ask_user can't "return" for the runner
    pass

def ask_user(question, answers=()):
    raise Asked(question)

try:
    runner_result = run_tools(messages, tools)   # whichever runner your SDK has
except Asked as asked:
    return {"suggestions": suggestions, "question": str(asked)}
```

**We keep our own loop.** With three tools, the SDK saves about 7 lines, and stopping on a question or at the limit gets harder to see. A framework earns its place with many tools, streaming, or parallel calls. Python SDKs have similar runners, and §2 is what they do inside. (The SDK version stays on the page on screen: its runner turns each tool's return value into a text message, so `look_at_page` has nowhere to put the picture. See `15-agent-at-work.md` §2.)

---

## 5 · A tool that changes something: `create_icon_type` (#29)

You type *"a piano in the living room"*. None of the 22 icon types is a piano. Before #29 the agent had to ask. Now it has a fourth tool: it **makes** the icon type, then places it.

```
turn 1  create_icon_type {"label": "Piano", "short": "PNO"}
        → "Made the icon type piano (“Piano”). Now place it: place_icon with icon_type "piano"."
turn 2  place_icon {"icon_type": "piano", "page": 1, "room": "LIVING / DINING", "x": 40, "y": 60}
turn 3  "I placed a piano in the living room."
```

Three things are new:

1. **The tool list is built for each run.** `place_icon`'s `enum` has to include your own types ("piano"), and they change while the app runs. So the loop calls `toolsFor(types)` on every turn instead of using one fixed list. When the model makes a type, the next turn's `enum` has it.
2. **It's the one tool that writes.** `place_icon` only *suggests*, and nothing is saved until you accept. A made type **is saved at once** (the `icon_types` table, `03-database-postgres.md`), because a suggestion needs its type to exist. That's why there are limits: at most 3 per instruction (`NEW_TYPES_MAX`), 100 in all.
3. **The prompt says when not to use it.** "Use an existing type when one means the same thing: a couch is a sofa." The eval tests both ways: *a piano* must make one, and *a couch* must make none.

| JavaScript (`loop.js`, `tools.js`) | Python |
|---|---|
| `toolsFor(types, { canMake })` | `tools_for(types, can_make=False)` |
| `structuredClone(placeIcon)` | `copy.deepcopy(place_icon)` |
| `await makeType(call, {...})` | `make_type(call, ...)` (a normal call, or `await` with asyncio) |
| `if (err instanceof HttpError)` | `except HttpError as err:` |

```python
NEW_TYPES_MAX = 3

def tools_for(types, can_make=False):
    place = copy.deepcopy(place_icon)                   # never change the shared one
    place["function"]["parameters"]["properties"]["icon_type"]["enum"] = list(types)
    return [place, look_at_page, ask_user] + ([create_icon_type] if can_make else [])

def make_type(args, make_icon_type, types, new_types):
    if len(new_types) >= NEW_TYPES_MAX:
        return "Error: you've made 3 icon types for this instruction, the most at once."
    try:
        type_, made = make_icon_type(args.get("label"), args.get("short"))  # saves it
    except HttpError as err:                            # a bad name: tell the model
        return f"Error: {err}"
    if type_["builtin"]:                                # "Sofa" exists: point to it
        return f"There's already an icon type for that: {type_['key']}."
    if type_["key"] not in types:
        types.append(type_["key"])                      # place_icon accepts it from now on
    new_types.append(type_)                             # the route sends these to the editor
    return f"Made the icon type {type_['key']}. Now place it with place_icon."
```

**`makeIconType` is passed in.** The loop doesn't know about databases. The route gives it the real one (`icon-type-store.js`); the eval gives it one that keeps types in memory; the tests give it a fake. Leave it out, and the agent runs without the tool, as before.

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
| Room label | Text printed on the plan that names a room (KITCHEN); title-block text isn't one |
| Your own icon type | One made while the app runs ("Piano"), by the agent or the find box; drawn as letters on a square |

## ✅ Check yourself

1. Who runs `place_icon`: the model or our code?
2. How does the loop know the model has finished?
3. The model sends x: 640. What happens next?

<details><summary>Answers</summary>

1. Our code. The model only asks.
2. Its reply has no tool calls: it answered in words. (Unless it was cut off by the token limit: `15-agent-at-work.md` §3.)
3. `checkPlacement()` refuses it; the refusal goes back as the tool result, and the model tries again next turn.
</details>

<details><summary>More questions (the Step 5 teach-back goes deeper)</summary>

4. Why is `icon_type` an `enum` and not just a `string`?
5. The model's inputs arrive as a string. What must the loop do before using them?
6. The model says KITCHEN but places the icon at x 10, y 10, across the page from the KITCHEN label. What happens?
7. Name one thing the SDK's runner hides that our loop shows.
8. Why does the loop rebuild its tool list every turn now?
9. Suggested icons wait for you to accept them. Why is a made icon type saved straight away?

Answers: 4. So it can only pick one of the 22 types the database accepts. 5. Parse the JSON (`JSON.parse` / `json.loads`), and handle it failing. 6. It's refused (more than 35 from the label), and the model is told to place it inside the kitchen or ask. 7. That it hit the turn limit (it ends quietly), or the messages it builds, or its retries. 8. `place_icon`'s `enum` must list the icon types that exist, and `create_icon_type` adds one mid-run. 9. A suggestion points at its type, so the type must exist for the suggestion to be drawn, accepted and saved.
</details>

## 🧪 Try it

From `backend/`: `node --env-file=../.env scripts/try-agent.mjs "put a sofa in bedroom 2"`. It prints each turn: what the model asked for, then its closing sentence and the suggestions.

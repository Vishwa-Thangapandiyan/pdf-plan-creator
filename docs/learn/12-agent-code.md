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

"put a TV in the gym" → `ask_user {"question":"I can't find a gym on this page. Did you mean the Living / Dining room or Drawing room?"}`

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

## 📖 Words

| Word | Meaning |
|---|---|
| Tool | A description of an action the model may request; our code does the action |
| JSON Schema | A standard way to describe the shape of data: types, lists, ranges, required fields |
| `enum` | "Only one of these values" |
| Tool call | The model's request: a tool name plus its inputs as a JSON string |
| Turn | One model call and the tools it asked for |
| Turn limit | The most turns per instruction (5), so a confused model can't loop forever |

## ✅ Check yourself

1. Who runs `place_icon`: the model or our code?
2. Why is `icon_type` an `enum` and not just a `string`?
3. The model's inputs arrive as a string. What must the loop do before using them?
4. How does the loop know the model has finished?

<details><summary>Answers</summary>

1. Our code. The model only asks.
2. So it can only pick one of the six types the database accepts.
3. Parse the JSON (`JSON.parse` / `json.loads`), and handle it failing.
4. Its reply has no tool calls: it answered in words.
</details>

## 🧪 Try it

From `backend/`: `node --env-file=../.env scripts/try-agent.mjs "put a sofa in bedroom 2"`. It prints each turn: what the model asked for, then its closing sentence.

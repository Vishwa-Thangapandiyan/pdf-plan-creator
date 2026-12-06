# One instruction, start to finish

⏱ About 5 minutes · Code: `AgentPanel.vue` → `routes/plans.js` → `agent/loop.js` → `model/chat.js`

## 🧭 In short
- You type *"put a TV in the kitchen"*; the browser sends it to our server as JSON.
- The server gives the model a picture of the page, the room names and two tools, then loops until the model is done.
- The answer comes back as **suggested** icons, drawn dashed; nothing joins the plan until you accept.

---

## 1. What happens when I press Send?

```mermaid
flowchart LR
  A[Agent tab<br/>AgentPanel.vue] -->|POST JSON| B[Server route<br/>routes/plans.js]
  B --> C[Read the page<br/>read-page.js]
  C --> D[Agent loop<br/>loop.js]
  D <-->|fetch| E[NVIDIA model]
  D -->|suggestions| A
```

Five stops, one file each. Sections 2–6 walk through them in order.

---

## 2. What does the browser send?

`send()` in `frontend/src/components/editor/AgentPanel.vue` calls `askAgent()` in `frontend/src/api/plans.js`, which does one `fetch`:

```
POST /api/plans/7/agent
{ "page": 1, "instruction": "put a TV in the kitchen" }
```

In Python that's `requests.post(url, json={"page": 1, "instruction": "..."})`. **That's all the browser does; the agent runs on the server.**

---

## 3. What does the server do before the agent?

`router.post('/plans/:id/agent', …)` in `backend/src/routes/plans.js` is a Flask view function:

1. `checkAgentRequest()` (`plan-input.js`): is there an instruction, under 500 characters, for a real page?
2. `plans.stored(id)`: find plan 7 in Postgres (where is its PDF?).
3. `readPage(pdf, 1)` (`pages/read-page.js`): PDF.js turns page 1 into **a PNG picture and a list of text with positions**: `KITCHEN at 63.7, 58.1`.
4. `runAgent(...)`: the agent (next section).
5. `res.json(...)`: send the suggestions back, like Flask's `return jsonify(...)`.

---

## 4. What does the agent loop do?

`runAgent()` in `backend/src/agent/loop.js`. **The model never moves anything itself: it only asks us to call a tool, and we decide.**

| Turn | We send the model | The model answers |
|---|---|---|
| 1 | Rules + page picture + room list + instruction + the 2 tools | "call `place_icon` with `{tv, KITCHEN, "on the wall", x 65, y 60}`" |
| — | *we check it (`validate.js`), keep it as a suggestion* | — |
| 2 | Everything so far + "Suggested tv in KITCHEN at 65, 60." | "I placed a TV in the kitchen." (no tool call) |

No tool call means it's done. It also stops when it calls `ask_user` (a question for you), or after 5 turns. Each "we send" is one `chat()` call in `backend/src/model/chat.js`: a plain `fetch` to NVIDIA.

<details><summary>More: what the model's tool call really looks like</summary>

```json
{ "role": "assistant", "content": "",
  "tool_calls": [ { "id": "call-1", "type": "function",
    "function": { "name": "place_icon",
      "arguments": "{\"icon_type\":\"tv\",\"page\":1,\"room\":\"KITCHEN\",\"x\":65,\"y\":60}" } } ] }
```

`arguments` is a **string** of JSON, so we `JSON.parse` it (Python: `json.loads`). We answer with `{ "role": "tool", "tool_call_id": "call-1", "content": "Suggested tv in KITCHEN at 65, 60." }`; the id tells the model which call the answer belongs to.
</details>

---

## 5. What is the whole agent in Python?

The same loop as `loop.js`, with `requests` instead of `fetch`. `TOOLS` is the JSON from `tools.js` and `check_placement` is `validate.js`.

```python
import json, os, requests

URL = "https://integrate.api.nvidia.com/v1/chat/completions"

def chat(messages):                                   # model/chat.js
    r = requests.post(URL, timeout=60,
        headers={"Authorization": f"Bearer {os.environ['NVIDIA_API_KEY']}"},
        json={"model": MODEL, "messages": messages, "tools": TOOLS, "temperature": 0,
              "max_tokens": 8192})                    # room to think first (15-agent-at-work §3)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]

def run_agent(image, labels, page, instruction):      # agent/loop.js
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": [
            {"type": "text", "text": describe_page(labels, page, instruction)},
            {"type": "image_url", "image_url": {"url": image}}]},
    ]
    suggestions = []
    for turn in range(5):                             # TURN_LIMIT
        message = chat(messages)
        calls = message.get("tool_calls") or []
        messages.append({"role": "assistant", "content": message.get("content") or "",
                         **({"tool_calls": calls} if calls else {})})
        if not calls:                                 # plain words: done
            return {"suggestions": suggestions, "reply": message.get("content")}
        question = None
        for call in calls:
            name = call["function"]["name"]
            args = json.loads(call["function"]["arguments"])
            if name == "place_icon":
                icon, error = check_placement(args, page, labels)
                if error:
                    result = f"Error: {error}"        # the model reads it and tries again
                else:
                    suggestions.append(icon)
                    result = f"Suggested {icon['icon_type']} in {icon['room']}."
            else:                                     # ask_user
                question = args["question"]
                result = "The question was shown to the person."
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": result})
        if question:
            return {"suggestions": suggestions, "question": question}
    return {"suggestions": suggestions, "stopped_at_limit": True}
```

If this makes sense, you understand the agent. The JavaScript adds error handling and comments, nothing more.

---

## 6. What happens back in the browser?

1. `AgentPanel.vue` emits `suggest` with the icons; `EditorView.vue` adds them to the icon history marked `suggested: true`.
2. `IconLayer.vue` draws each one in a **dashed** box; the panel lists them with ✓ and ✕.
3. Accept removes the `suggested` mark: now it's an ordinary icon. Save (`PUT /api/plans/7`) stores only ordinary icons.

<details><summary>More: "near KITCHEN" in the readout (#10)</summary>

Select any icon and the readout under the plan says which room label is closest, like "near KITCHEN". `roomNear()` in `frontend/src/editor/page-text.js` measures the distance to each room label and picks the nearest one, if it's within 15% of the page. It says **near**, not **in**, because we know where each label is, not where the walls are. Python: `min(rooms, key=lambda r: math.hypot(r["x"] - x, r["y"] - y))`. The same page text feeds the Agent tab, so each page is read once.
</details>

---

## 📖 Words

| Word | Meaning |
|---|---|
| Route | A server function for one address, like a Flask view |
| Tool call | The model asking us to run a tool, with inputs as JSON |
| Tool result | Our one-sentence answer, sent back with the call's id |
| Turn | One request to the model and its reply |
| Suggested icon | An icon the agent proposed, dashed until you accept it |

## ✅ Check yourself
1. Does the agent run in the browser or on the server?
2. How does the loop know the model has finished?
3. What does Save do with an icon that is still suggested?

<details><summary>Answers</summary>

1. On the server (`runAgent()` in `backend/src/agent/loop.js`); the browser only sends the instruction.
2. Its reply has no tool calls, just words.
3. Leaves it out: only accepted icons are saved.
</details>

## 🧪 Try it
From `backend/` (no database needed; it reads the sample PDF): `node --env-file=../.env scripts/try-agent.mjs "put a TV in the kitchen" 1`. It prints each turn as section 4 shows.

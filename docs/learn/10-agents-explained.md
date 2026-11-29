# 10 · Agents, explained with this app

You'll build the agent yourself in Step 5 (tutor mode). This page gives you the words and the mental model first, so the code has somewhere to land.

## Start with one instruction

You type: *"Put a fire extinguisher by the kitchen door."*

Here's everything that happens, before any jargon:

1. The backend sends the model **the page image**, **the room labels** read from the PDF ("KITCHEN at x 30, y 40"), the **list of tools** it may use, and your instruction.
2. The model can't click anything. It replies in text that means *"please run `place_icon` with fire_extinguisher, page 1, x 33, y 44"*.
3. **Our code** checks that request (is it one of the six icon types? is x between 0 and 100?), runs it, and sends back "placed, id 7".
4. The model looks again and replies in plain words: *"Placed 1 fire extinguisher by the kitchen door."* That reply means it's done.
5. The editor shows the icon as a **suggested icon** (dashed) until you accept it.

```mermaid
sequenceDiagram
    participant You
    participant Editor as Editor (Vue)
    participant API as Backend (Express)
    participant Model as Model (NVIDIA NIM)
    You->>Editor: "Put a fire extinguisher by the kitchen door"
    Editor->>API: POST /api/plans/:id/agent
    API->>Model: page image + room labels + tools + instruction
    Model-->>API: call place_icon(fire_extinguisher, 1, 33, 44)
    API->>API: check it, run it
    API->>Model: result: placed, id 7
    Model-->>API: "Placed 1 fire extinguisher by the kitchen door"
    API-->>Editor: suggested icons + reply
    Editor-->>You: dashed icon + Accept / Reject
```

## The words

**Model call.** One request and one response. The model reads what you sent and writes text back. On its own, that's all it can do.

**Tool.** A function we *describe* to the model: a name, what it does, and what inputs it takes (as JSON). The model can ask for it; it never runs it. Our two tools are `place_icon(icon_type, page, x, y)` and `ask_user(question)`.

**The loop.** Keep calling the model, running the tools it asks for and sending back the results, until it answers in plain words. **This loop is the agent.** It's short, often about 30 lines.

**Harness.** Everything around the model that makes the loop safe and useful: the loop itself, the tool code, the checks on tool inputs, a turn limit ("stop after 5 rounds"), error handling, and deciding what goes into each request (image, room labels, instruction). *The model is the engine; the harness is the rest of the car.* Claude Code is itself a harness.

**Orchestration.** Deciding which steps happen, in what order, and who does each one, once there's more than one step or more than one model. Ours is light: read the room labels and render the page image first, then run the agent loop. Bigger systems have a "lead" agent handing parts of a job to helper agents.

**Workflow vs agent.** In a **workflow**, *your code* fixes the steps: always A, then B, then C. In an **agent**, *the model* decides which tool to use next and when to stop. Ours is an agent: the model decides whether to place icons or ask you a question.

**Framework.** A library that gives you a ready-made harness: LangChain, the OpenAI/Anthropic SDK "tool runners", the Claude Agent SDK. You'll write the loop by hand first, then swap in a tool runner (ADR 0001), so you can see exactly what the framework does for you.

## Grounding vs RAG

**Grounding** means giving the model real facts from the source so it doesn't guess. Sending room labels read from the PDF text is grounding (ADR 0002).

**RAG (retrieval-augmented generation)** means *searching a collection of documents* for the pieces relevant to this request and adding them to the prompt. Our optional stretch: a few notes on where safety equipment should go (written in our own words from NBC 2016 Part 4 and IS 2190). For "add safety equipment to the kitchen", a search finds the kitchen and extinguisher notes and adds them to the request.

The difference is the **search step**. Grounding always sends the same kind of facts; RAG picks *which* facts to send for each request.

## Why we use a free model through an "adapter"

Free models on NVIDIA NIM come and go, and none is clearly best. So the model call lives in **one function**, and `.env` says which provider and model to use (ADR 0003). Changing models means editing `.env`, and the agent test set (Step 6) tells you, with a score, which model places icons best.

## Plain-words glossary
- **Prompt / request:** everything sent to the model in one call.
- **Tool call:** the model's request to run a tool, with inputs.
- **Tool result:** what our code sends back after running it.
- **Context:** everything the model can see in this call. It only knows what's in here.
- **Hallucination:** the model stating something that isn't true (for example, a kitchen that doesn't exist). The `ask_user` tool and grounding are our defences.

## Check yourself
1. Who actually runs `place_icon`: the model or our code?
2. Is "always render the page, then read room labels, then call the model" orchestration, the agent loop, or both?
3. Is sending room labels from the PDF RAG? Why or why not?

<details><summary>Answers</summary>

1. Our code. The model only asks.
2. Orchestration: it's the fixed order of steps around the loop. The loop starts once the model is called.
3. No, it's grounding. RAG needs a search over a collection to pick which facts to send.
</details>

## Try it
Before Step 5, read the "Tool use" or "Function calling" page of NVIDIA NIM's API docs (it follows the OpenAI chat format). Find the field the model uses to ask for a tool, and the role our reply uses to send a tool's result back. Write both names down; you'll need them in your loop.

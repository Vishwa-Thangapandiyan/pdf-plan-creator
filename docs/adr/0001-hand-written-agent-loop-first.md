# Hand-written agent loop first, framework helper second

The agent (`backend/src/agent/`) is built as a plain loop: send the page and the instruction to the model, run whichever tool it asks for (`place_icon`, `ask_user`), send the result back, and stop when it says it's done. Once that works, the loop is swapped for the SDK's built-in tool runner. We skipped agent frameworks (LangChain and similar) and hosted agent platforms on purpose: this project exists partly so Vishwa learns what those frameworks do, and the agent only needs two tools, so a framework would hide the part worth learning.

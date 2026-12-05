# Free AI models, reached through one small adapter

The agent must run at no cost, so it uses NVIDIA NIM's free hosted endpoints (OpenAI-style API at `integrate.api.nvidia.com/v1`, about 40 requests/minute and 10,000/day), with a local Ollama model on the dev laptop (RTX 4060, 8GB) as an offline backup. Free models get retired without much notice and none is clearly best, so every model call goes through one function and the provider and model are set in `.env` (`MODEL_PROVIDER`, `MODEL_ID`). Switching models, or moving to Claude later, is then a config change, and the agent test set decides which model wins.

## Considered options
- **Claude Opus 5.5:** the most capable option, but paid. It stays a one-line switch for later.
- **A single free model hard-coded into the agent:** rejected because free models get retired (requests to a retired model return HTTP 410).

## Consequences
- Candidates to test first (Nov 2026): `nvidia/nemotron-3.5-super-vl-120b-a12b` (multimodal, tool calling) and `stepfun-ai/step-5-preview` (image input, tool calling; a preview, so likely to be retired). No Kimi or Qwen vision model is on the free list right now.
- The tool-call message format follows the OpenAI style that NIM and Ollama both use. Claude's format is different, so the adapter has to translate if we ever switch to Claude.
- **Tested 1 Dec 2026** (`backend/scripts/try-models.mjs`, page 1 of the sample plan; "fire extinguisher in the kitchen" and "TV in the gym"). The default stays **`nvidia/nemotron-3.5-super-vl-120b-a12b`**: it read the image, called `place_icon` and `ask_user` correctly, in about 3 seconds. `stepfun-ai/step-5-preview` did the same in 3–17 seconds and is the backup. `moonshotai/kimi-k3.1-pro` was overloaded (HTTP 529, minutes per call), and `google/gemma-3-12b-it` is listed but not callable on a free account (HTTP 404).
- **Without the room labels, positions are unreliable:** one run of Nemotron sent pixels (`x 640, y 610`), and Step put the kitchen icon outside the kitchen (`78, 63`; the label is at `63.6, 58.1`). With the labels in the prompt, both put it on the label. So the labels (ADR 0002) are required, and validation must refuse x or y outside 0–100.
- **The eval, 5 Dec 2026** (`docs/evals/agent-scores.md`, 22 cases on 5 sample plans, agent `8c4c68b`): Nemotron **22/22**, median 9.4 seconds, including every case on a scan or picture with no text. Step 5 preview 16/22, median 73 seconds: three runs passed the 2-minute limit and three icons landed outside their room. Nemotron stays the default, and Step stays the backup only.
- **After the agent learned to read every page (#21), 5 Dec 2026** (26 cases, agent `4ee1893`): Nemotron **26/26** in two runs, median 11.4 seconds, including the 4 cases whose room is on another page. Step 5 preview hasn't been re-run on this version. With one more try after a cut-off (#27, agent `a31ac32`): 26/26 again.

# Free AI models, reached through one small adapter

The agent must run at no cost, so it uses NVIDIA NIM's free hosted endpoints (OpenAI-style API at `integrate.api.nvidia.com/v1`, about 40 requests/minute and 10,000/day), with a local Ollama model on the dev laptop (RTX 4060, 8GB) as an offline backup. Free models get retired without much notice and none is clearly best, so every model call goes through one function and the provider and model are set in `.env` (`MODEL_PROVIDER`, `MODEL_ID`). Switching models, or moving to Claude later, is then a config change, and the agent test set decides which model wins.

## Considered options
- **Claude Opus 5.5:** the most capable option, but paid. It stays a one-line switch for later.
- **A single free model hard-coded into the agent:** rejected because free models get retired (requests to a retired model return HTTP 410).

## Consequences
- Candidates to test first (Nov 2026): `nvidia/nemotron-3.5-super-vl-120b-a12b` (multimodal, tool calling) and `stepfun-ai/step-5-preview` (image input, tool calling; a preview, so likely to be retired). No Kimi or Qwen vision model is on the free list right now.
- The tool-call message format follows the OpenAI style that NIM and Ollama both use. Claude's format is different, so the adapter has to translate if we ever switch to Claude.

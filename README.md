# PDF Plan Creator

Upload a home floor plan (PDF), place icons on it (stove, parking, sofa, TV, fire extinguisher, first aid), save it, and reopen it with every icon in the same place. An agent can also place icons from a typed instruction.

> Work in progress. The full setup and run instructions are completed in Step 1 (see `docs/WORKFLOW.md`).

## Requirements
- Node 24 via [nvm](https://github.com/nvm-sh/nvm) (`.nvmrc`)
- [Podman](https://podman.io/) with `podman-compose` (`uv tool install podman-compose`)
- For the agent (Step 5): a free NVIDIA API key from build.nvidia.com, or [Ollama](https://ollama.com/) for a local model

## Set up
```bash
nvm use
cp .env.example .env      # then fill in any keys you need
podman compose up -d      # starts Postgres 18 on localhost:5432
```

## Project docs
- `docs/REQUIREMENTS.md`: the spec (text copy of the PDF in `docs/`)
- `docs/DESIGN.md`: design direction, layout and UX rules
- `GLOSSARY.md`: the words this project uses
- `docs/adr/`: why the big decisions were made
- `docs/learn/`: how everything works, explained step by step

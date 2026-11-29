@AGENTS.md

# Claude Code specifics

Everything about the project, the task loop and the gates is in `AGENTS.md` (imported above) and `docs/WORKFLOW.md`. This part covers only the Claude Code tools.

## Skills at each stage of the task loop

| Stage | Skill |
|---|---|
| Docs (step 2) | Context7 MCP (`resolve-library-id`, then `query-docs`), else the library's official site |
| Build a screen or state | `impeccable` (with `--target <file>` on `impeccable context`) and `design-taste-frontend` (`references/app-screens.md`) to design it; prototype first, then Vue |
| Any motion | `emil-design-eng`, and `gsap-frameworks` when GSAP is used |
| Look (step 5) | Playwright MCP for screenshots at 375/768/1440 and the console |
| Step gate: design | `impeccable audit`, `web-design-guidelines`, then an independent `impeccable critique` in a fresh agent |
| Step gate: code | `/code-review` on the step branch |
| Editing AGENTS.md, CLAUDE.md or a skill | `mattpocock-skills:writing-for-agents` |

`impeccable context` reads `PRODUCT.md` and `DESIGN.md` from the root; `DESIGN.md` there is a link to `docs/DESIGN.md`.

## MCP servers and installed tools

Playwright MCP is set for this project in `.mcp.json` and uses the system Chromium (`/usr/bin/chromium-browser`). Context7 is configured at user level with OAuth (`/mcp` → context7 → Authenticate). Both load after Claude Code restarts.

The design skills live in `~/.agents/skills` and are linked into `~/.claude/skills`. If one is missing, tell Vishwa; install only from these official repos and read a skill's SKILL.md before trusting it.

| Tool | Install |
|---|---|
| frontend-design | `npx skills add anthropics/skills --skill frontend-design` |
| taste-skill | `npx skills add Leonxlnx/taste-skill` |
| impeccable | `npx skills add pbakaus/impeccable --skill impeccable --agent claude-code` |
| emil-design-eng | `npx skills add emilkowalski/skills --skill emil-design-eng` |
| web-design-guidelines | `npx skills add vercel-labs/agent-skills --skill web-design-guidelines` |
| gsap-frameworks | `npx skills add greensock/gsap-skills --skill gsap-frameworks` |
| Playwright MCP | `claude mcp add --scope project playwright -- npx @playwright/mcp@latest --executable-path /usr/bin/chromium-browser` |
| Context7 MCP | `npx ctx7@latest setup --claude --mcp --oauth --yes` |

# Plan Creator · frontend

The Vue 3 + Vite app. Set-up, running and testing are in the root `README.md`; how it works is in `docs/learn/` (start with `00-big-picture.md`).

| Command (run here, or from the root with `--prefix frontend`) | Does |
|---|---|
| `npm run dev` | dev server on http://localhost:5173; `/api` is passed on to the backend on :3000 |
| `npm test` | unit tests (Vitest, in a fake browser) |
| `npm run lint` | oxlint, then ESLint |
| `npm run format` | Prettier on `src/` (not `src/styles/`, which holds the frozen design template) |
| `npm run build` | production files in `dist/` |

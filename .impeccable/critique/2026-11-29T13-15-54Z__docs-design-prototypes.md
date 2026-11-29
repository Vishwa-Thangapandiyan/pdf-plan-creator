---
target: Plan Creator template (dashboard, editor, viewer prototypes)
total_score: 30
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:/home/vt597/Documents/BizFury-Project/docs/design/prototypes"
timestamp: 2026-11-29T13-15-54Z
slug: docs-design-prototypes
---
Method: dual-agent (A: design review · B: detector + browser), isolated.

## Design Health Score: 30/40 (Good)
| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | Save stays enabled after saving; zoom says 100% when fitted; readout drops the room for a selected suggestion |
| 2 | Match real world | 3 | "Editing needs a screen at least 768px wide", "Pg 1", "Icon schedule" are jargon to a homeowner |
| 3 | User control | 3 | A suggestion can only be accepted/rejected from the panel, not on the plan |
| 4 | Consistency | 3 | Dialog Cancel styles differ; zero is "0" on the dashboard, "–" in the schedule; file row is a box in a box |
| 5 | Error prevention | 3 | No autosave or draft recovery |
| 6 | Recognition | 3 | Rename only via a title tooltip on a non-focusable h1 |
| 7 | Flexibility | 3 | No keys for icon types, accept/reject; no multi-select |
| 8 | Minimalism | 3 | Placing hint said twice; viewer's left panel mostly empty |
| 9 | Error recovery | 4 | Specific, calm, with a fix and the work kept |
| 10 | Help | 2 | Only the shortcuts sheet and one hint |

Taste rubric: design 7 · usability 6.5 · creativity 7 · content 7 → 6.9/10.

## Specificity
Authored at the centre (rulers, readout, IS 16451 tiles, icon schedule, room-label chips, IS 962 plans), generic chrome at the edges (grey frame, white 14px panels, Plex, breadcrumb bar). Detector: URL scans and in-page overlay clean on 8 views; static file scan 16 hits, all judged false positives (closed dialogs laid out together, underline tabs) except the pulsing agent dot (defended: status, off under reduced motion). Taste: 0 FAIL; WARNs = shadows on floating things, canvas-well panel-void, first-run hero-void.

## Priority issues
- [P1] Numbers that lie: coverage note misses page 1; sample promises "no icons yet" then opens with 9; "floors 1 to 4" shown as 1 page. harden
- [P1] Suggestions can't be reviewed on the plan; tablet panel starts closed while suggestions wait. clarify
- [P2] Tablet widths cramped: register names wrap 3–4 lines; docked panel clips "Accept both". adapt
- [P2] Rename hidden (non-focusable h1 with a tooltip). harden
- [P2] Phone viewer unreadable (350px plan, 18px icons, no zoom). adapt

## Persona red flags
Alex: no 1–6 keys, no A/R keys, no multi-select, rename mouse-only. Sam: rename unfocusable; 14 tab stops before the plan; 13px extinguisher glyph. Safety officer: wrong coverage note, dismissable for good; tally lacks per-page coverage.

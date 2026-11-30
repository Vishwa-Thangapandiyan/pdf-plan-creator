# Product

<!-- impeccable:product-schema 1 -->

Written 29 Nov 2026 from the grill-with-docs answers (GLOSSARY.md, docs/adr/, CLAUDE.md "Decided in the grill-with-docs session") and the spec (docs/REQUIREMENTS.md). Nothing here was invented; open questions are marked.

## Platform

web

## Users
- **Primary:** people marking up a home floor plan in India: homeowners, property managers, safety officers and contractors. They have a floor plan PDF from an architect or builder and need to show where things are (kitchen stove, parking, sofa, TV) and where safety equipment goes (fire extinguisher, first aid).
- **Situation:** at a desk or on a tablet (768px and up). On a phone they only look at saved plans.
- **Job:** put the right icon in the right place on the right page, save it under a name, and find it again later exactly as left.
- **Secondary:** the person reviewing this project, who checks the spec's acceptance criteria.

## Product Purpose
A web tool to upload a floor plan PDF, place six icon types on it by dragging (or clicking), save it as a named plan, and reopen it with every icon in the same spot at any zoom or window size. An agent can suggest icons from a typed instruction; the user accepts or rejects each one. Success: icons land exactly where meant, saving feels safe, and a saved plan reopens identically.

## Positioning
- Positions are stored as percentages of the page, so a plan never drifts when the window or zoom changes.
- Safety icons follow IS 16451 (ISO 7010) and sample plans follow IS 962, so the marks read the way Indian drawings already do.
- The agent never places anything on its own: its icons stay suggested until accepted, and it asks when it can't find a room.

## Operating Context
- Input is a PDF floor plan, up to 20MB (the spec says 5MB; raised for large plans), often several pages (ground floor, first floor). Some are scans with no text layer.
- Plans use Indian room names in capitals (LIVING, KITCHEN, POOJA, UTILITY, CAR PARKING) and metric dimensions.
- The tool runs locally for the MVP (Vue app, Express API, Postgres, files on disk). No accounts.

## Capabilities and Constraints
- Six icon types only: kitchen stove, parking, sofa, TV, fire extinguisher, first aid.
- Out of scope: login, PDF export with icons, icon rotation or resizing, drawing tools.
- Editing needs 768px or wider; below that the plan is view-only (phone editing is v2).
- AI must be free: NVIDIA NIM hosted models with local Ollama as backup (ADR 0003).
- Words: use GLOSSARY.md (Plan, Page, Icon type, Icon, Position, Suggested icon, Instruction, Room label).
- Open: the demo plan found online (licence to be noted when chosen).

## Brand Commitments
- Name: Plan Creator. No other brand assets exist.
- Dates are written the Indian English way: "29 Nov 2026".
- No dark patterns: no fake urgency, nagging or confirm-shaming.

## Evidence on Hand
- Sample plans drawn for the prototypes: `docs/design/prototypes/shared/plans/` (2BHK ground and first floor, 1BHK flat). These are ours, not real clients.
- No users, testimonials, usage numbers or customers exist. Never invent them.

## Product Principles
1. The plan is the main thing on screen; the interface frames it.
2. Precision over speed of decoration: every number shown is real and adds up.
3. Nothing changes the plan without the user's say (suggestions wait; destructive actions confirm or can be undone).
4. Use the conventions people already read on Indian drawings before inventing new ones.

## Accessibility & Inclusion
- WCAG AA contrast, visible focus, everything reachable by keyboard (including placing icons), labels on icon buttons.
- Colour is never the only signal: safety icons also have distinct symbols.
- Respect reduced motion.

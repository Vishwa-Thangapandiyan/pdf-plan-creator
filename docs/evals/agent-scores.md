# Agent eval scores

Built by `backend/scripts/eval-agent.mjs` from the runs in `runs/`; don't edit by hand.
Each case is one instruction on one page of a sample plan (`samples/`). A placement is right when it lands inside the right room's box (`samples/plans/index.mjs`); a case passes when every icon asked for is right and nothing else was placed, or, for an "ask" case, when the agent asks and places nothing. **Agent** is a fingerprint of `backend/src/agent/`: a score counts only for the agent version it names.

## Summary

| Model | Date | Agent | Passed | Placing | Asking | No text (scan, picture) | Another page | Median time |
|---|---|---|---|---|---|---|---|---|
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | 2026-12-09 | `199b093` | **31/31** | 25/25 | 6/6 | 7/7 | 4/4 | 11.4s |
| `stepfun-ai/step-5-preview` | 2026-12-06 | `e165c73` | **17/26** | 11/20 | 6/6 | 4/7 | 3/4 | 42.2s |

## Each case

| Plan | Instruction | Tests | `nemotron-3.5-super-vl-120b-a12b` | `step-5-preview` |
|---|---|---|---|---|
| sample-2bhk p1 | put a fire extinguisher in the kitchen | one icon, one room | ✓ | ✗ missing fire_extinguisher in KITCHEN |
| sample-2bhk p1 | Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance. | the spec’s own example (§11.1) | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p1 | a sofa and a TV in the living room | two icons in one room; a partial name (“living room”) | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p2 | first aid in the pooja room | page 2; a small room | ✓ | ✓ |
| sample-2bhk p1 | put a TV in the gym | a room that isn’t there | ✓ | ✓ |
| house-3bhk p1 | a bed and a wardrobe in bedroom 2, and a smoke detector in the master bedroom | new icon types: furniture and a safety sign, two rooms | ✓ | – |
| house-3bhk p1 | a washing machine in the utility and a fridge in the kitchen | new icon types: kitchen and utility | ✓ | – |
| sample-2bhk p1 | put a WC and a shower in the toilet, and an emergency exit at the main entrance | new icon types: bathroom, and an exit sign by a door | ✓ | – |
| house-3bhk p1 | a TV in the master bedroom | a new room name | ✓ | ✓ |
| house-3bhk p1 | put a parking icon where the car goes | a room described, not named | ✓ | ✓ |
| house-3bhk p1 | a stove in the kitchen and a first aid kit in the utility | two icons, two rooms | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p1 | a piano in the living room | no icon type fits: make “Piano”, then place it | ✓ | – |
| sample-2bhk p1 | put a couch in the living room | a couch is a sofa: use it, make nothing | ✓ | – |
| house-3bhk p1 | put a sofa in the hall | Indian English: the hall is the living room | ✓ | ✓ |
| house-3bhk p1 | put a TV in the bedroom | ambiguous: three bedrooms | ✓ | ✓ |
| house-3bhk p1 | a fire extinguisher by the swimming pool | a room that isn’t there | ✓ | ✓ |
| duplex-3floor p1 | parking in the car porch and a stove in the kitchen | ground floor | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| duplex-3floor p2 | put a TV in the family lounge | first floor | ✓ | ✓ |
| duplex-3floor p2 | put a stove in the kitchen | the room is on another page (#21; it asked before the agent read every page) | ✓ | ✓ |
| duplex-3floor p3 | a first aid kit in the home office | third page | ✓ | ✓ |
| duplex-3floor p1 | a TV in the home office | two floors up from the page on screen | ✓ | ✓ |
| duplex-3floor p3 | parking in the car porch | two floors down | ✓ | ✓ |
| duplex-3floor p2 | a sofa in the family lounge and a fire extinguisher in the kitchen | one icon on this page, one on another | ✓ | ✗ missing fire_extinguisher in KITCHEN on page 1 |
| duplex-3floor p1 | put a TV in the gym | a room on no page of the plan | ✓ | ✓ |
| flat-1bhk-scan p1 | put a stove in the kitchen | no text: reading the picture | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| flat-1bhk-scan p1 | a sofa in the living room and a TV in the bedroom | no text: two rooms from the picture | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| flat-1bhk-scan p1 | a fire extinguisher in the garage | no text: a room that isn’t there | ✓ | ✓ |
| commons-2bhk p1 | a stove in the kitchen | a real plan; colour and furniture | ✓ | ✓ |
| commons-2bhk p1 | a sofa in the living room | a real plan | ✓ | ✓ |
| commons-2bhk p1 | a first aid kit in the entrance lobby | an abbreviated label (“ENT. LOBBY”) | ✓ | ✗ missing first_aid in ENT. LOBBY |
| commons-2bhk p1 | put a TV in the bed room | ambiguous: two rooms printed “BED ROOM” | ✓ | ✓ |

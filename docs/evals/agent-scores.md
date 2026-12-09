# Agent eval scores

Built by `backend/scripts/eval-agent.mjs` from the runs in `runs/`; don't edit by hand.
Each case is one instruction on one page of a sample plan (`samples/`). A placement is right when it lands inside the right room (`samples/plans/index.mjs`: a box, or for the 30 CubiCasa5K plans the room's real outline); a case passes when every icon asked for is right and nothing else was placed, or, for an "ask" case, when the agent asks and places nothing. **Agent** is a fingerprint of `backend/src/agent/`: a score counts only for the agent version it names.

## Summary

| Model | Date | Agent | Passed | Placing | Asking | No text (scan, picture) | CubiCasa (real plans) | Another page | Median time |
|---|---|---|---|---|---|---|---|---|---|
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | 2026-12-09 | `199b093` | **48/61** | 40/50 | 8/11 | 6/7 | 18/30 | 4/4 | 19.5s |
| `stepfun-ai/step-5-preview` | 2026-12-09 | `199b093` | **31/61** | 22/50 | 9/11 | 4/7 | 10/30 | 4/4 | 120s |

## Each case

| Plan | Instruction | Tests | `nemotron-3.5-super-vl-120b-a12b` | `step-5-preview` |
|---|---|---|---|---|
| sample-2bhk p1 | put a fire extinguisher in the kitchen | one icon, one room | ✓ | ✗ missing fire_extinguisher in KITCHEN |
| sample-2bhk p1 | Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance. | the spec’s own example (§11.1) | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p1 | a sofa and a TV in the living room | two icons in one room; a partial name (“living room”) | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p2 | first aid in the pooja room | page 2; a small room | ✓ | ✓ |
| sample-2bhk p1 | put a TV in the gym | a room that isn’t there | ✓ | ✓ |
| house-3bhk p1 | a bed and a wardrobe in bedroom 2, and a smoke detector in the master bedroom | new icon types: furniture and a safety sign, two rooms | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| house-3bhk p1 | a washing machine in the utility and a fridge in the kitchen | new icon types: kitchen and utility | ✓ | ✓ |
| sample-2bhk p1 | put a WC and a shower in the toilet, and an emergency exit at the main entrance | new icon types: bathroom, and an exit sign by a door | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| house-3bhk p1 | a TV in the master bedroom | a new room name | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| house-3bhk p1 | put a parking icon where the car goes | a room described, not named | ✓ | ✓ |
| house-3bhk p1 | a stove in the kitchen and a first aid kit in the utility | two icons, two rooms | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| sample-2bhk p1 | a piano in the living room | no icon type fits: make “Piano”, then place it | ✓ | ✓ |
| sample-2bhk p1 | put a couch in the living room | a couch is a sofa: use it, make nothing | ✓ | ✓ |
| house-3bhk p1 | put a sofa in the hall | Indian English: the hall is the living room | ✓ | ✓ |
| house-3bhk p1 | put a TV in the bedroom | ambiguous: three bedrooms | ✓ | ✓ |
| house-3bhk p1 | a fire extinguisher by the swimming pool | a room that isn’t there | ✓ | ✓ |
| duplex-3floor p1 | parking in the car porch and a stove in the kitchen | ground floor | ✓ | ✓ |
| duplex-3floor p2 | put a TV in the family lounge | first floor | ✓ | ✓ |
| duplex-3floor p2 | put a stove in the kitchen | the room is on another page (#21; it asked before the agent read every page) | ✓ | ✓ |
| duplex-3floor p3 | a first aid kit in the home office | third page | ✓ | ✓ |
| duplex-3floor p1 | a TV in the home office | two floors up from the page on screen | ✓ | ✓ |
| duplex-3floor p3 | parking in the car porch | two floors down | ✓ | ✓ |
| duplex-3floor p2 | a sofa in the family lounge and a fire extinguisher in the kitchen | one icon on this page, one on another | ✓ | ✓ |
| duplex-3floor p1 | put a TV in the gym | a room on no page of the plan | ✓ | ✓ |
| flat-1bhk-scan p1 | put a stove in the kitchen | no text: reading the picture | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| flat-1bhk-scan p1 | a sofa in the living room and a TV in the bedroom | no text: two rooms from the picture | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| flat-1bhk-scan p1 | a fire extinguisher in the garage | no text: a room that isn’t there | ✓ | ✓ |
| commons-2bhk p1 | a stove in the kitchen | a real plan; colour and furniture | ✓ | ✗ missing kitchen_stove in KITCHEN |
| commons-2bhk p1 | a sofa in the living room | a real plan | ✓ | ✓ |
| commons-2bhk p1 | a first aid kit in the entrance lobby | an abbreviated label (“ENT. LOBBY”) | ✓ | ✓ |
| commons-2bhk p1 | put a TV in the bed room | ambiguous: two rooms printed “BED ROOM” | ✗ placed icons instead of asking | ✓ |
| cubicasa-3134 p1 | put a fire extinguisher in the kitchen | CubiCasa, colour: the kitchen | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-3716 p1 | a sofa and a TV in the living room | CubiCasa, colour: the living room, two icons | ✓ | ✗ missing sofa in LIVING ROOM |
| cubicasa-9395 p1 | a shower in the bathroom | CubiCasa, colour: the bathroom | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-10777 p1 | a first aid kit in the entrance hall | CubiCasa, colour: the entrance hall | ✓ | ✗ missing first_aid in ENTRANCE |
| cubicasa-11191 p1 | a first aid kit in the entrance hall | CubiCasa, colour: the entrance hall | ✓ | ✓ |
| cubicasa-12560 p1 | put a TV in the garage | CubiCasa, colour: a room that isn’t there | ✓ | ✓ |
| cubicasa-12627 p1 | a fridge in the kitchen and a smoke detector in the living room | CubiCasa, colour: two rooms | ✗ missing fridge in KITCHEN, smoke_detector in LIVING ROOM | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-13258 p1 | a wardrobe in the bedroom | CubiCasa, colour: ambiguous: more than one bedroom | ✓ | ✓ |
| cubicasa-13577 p1 | a plant on the balcony | CubiCasa, colour: the balcony | ✗ error: The model ran out of room while thinking and didn’t answer. Try again, or ask for fewer icons at once. | ✗ missing plant in BALCONY |
| cubicasa-14036 p1 | put a fire extinguisher in the kitchen | CubiCasa, colour: the kitchen | ✓ | ✓ |
| cubicasa-823 p1 | put a fire extinguisher in the kitchen | CubiCasa, black and white: the kitchen | ✗ error: The model didn’t answer within 120 seconds. Try again. | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-1072 p1 | a sofa and a TV in the living room | CubiCasa, black and white: the living room, two icons | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-1081 p1 | a shower in the bathroom | CubiCasa, black and white: the bathroom | ✗ error: The model didn’t answer within 120 seconds. Try again. | ✗ missing shower in BATHROOM |
| cubicasa-5879 p1 | a first aid kit in the entrance hall | CubiCasa, black and white: the entrance hall | ✓ | ✓ |
| cubicasa-8572 p1 | a first aid kit in the entrance hall | CubiCasa, black and white: the entrance hall | ✓ | ✗ missing first_aid in ENTRANCE |
| cubicasa-8644 p1 | put a TV in the garage | CubiCasa, black and white: a room that isn’t there | ✓ | ✓ |
| cubicasa-8662 p1 | a fridge in the kitchen and a smoke detector in the living room | CubiCasa, black and white: two rooms | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-13379 p1 | a wardrobe in the bedroom | CubiCasa, black and white: ambiguous: more than one bedroom | ✗ placed icons instead of asking | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-14556 p1 | put a fire extinguisher in the kitchen | CubiCasa, black and white: the kitchen | ✓ | ✓ |
| cubicasa-20012 p1 | put a fire extinguisher in the kitchen | CubiCasa, black and white: the kitchen | ✓ | ✓ |
| cubicasa-1834 p1 | put a fire extinguisher in the kitchen | CubiCasa, architectural drawing: the kitchen | ✗ missing fire_extinguisher in KITCHEN | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-5031 p1 | a sofa and a TV in the living room | CubiCasa, architectural drawing: the living room, two icons | ✗ missing sofa in LIVING ROOM, tv in LIVING ROOM | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-5698 p1 | a bed in the bedroom | CubiCasa, architectural drawing: the only bedroom | ✓ | ✓ |
| cubicasa-8502 p1 | a shower in the bathroom | CubiCasa, architectural drawing: the bathroom | ✗ error: The model didn’t answer within 120 seconds. Try again. | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-9341 p1 | a first aid kit in the entrance hall | CubiCasa, architectural drawing: the entrance hall | ✗ missing first_aid in ENTRANCE (it asked instead) | ✓ |
| cubicasa-9524 p1 | a fridge in the kitchen and a smoke detector in the living room | CubiCasa, architectural drawing: two rooms | ✗ missing fridge in KITCHEN | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-9749 p1 | a fridge in the kitchen and a smoke detector in the living room | CubiCasa, architectural drawing: two rooms | ✗ error: The model didn’t answer within 120 seconds. Try again. | ✗ error: The model didn’t answer within 120 seconds. Try again. |
| cubicasa-10649 p1 | a wardrobe in the bedroom | CubiCasa, architectural drawing: ambiguous: more than one bedroom | ✗ placed icons instead of asking | ✗ placed icons instead of asking |
| cubicasa-11809 p1 | put a fire extinguisher in the kitchen | CubiCasa, architectural drawing: the kitchen | ✓ | ✗ missing fire_extinguisher in KITCHEN |
| cubicasa-11827 p1 | put a fire extinguisher in the kitchen | CubiCasa, architectural drawing: the kitchen | ✓ | ✗ error: The model didn’t answer within 120 seconds. Try again. |

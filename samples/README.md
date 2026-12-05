# Sample plans

Floor plans to try the app on and to test the agent with. Each one tests something different.

| File | Pages | Room names as text? | What it tests |
|---|---|---|---|
| `2bhk-sample.pdf` | 2 | Yes | The first sample (Step 2); the tests make plans from it (`{"sample": "drawn"}`) |
| `house-3bhk.pdf` | 1 | Yes | New names (GARAGE, FOYER, STUDY, MASTER BEDROOM); "bedroom" or "toilet" alone is ambiguous; "car parking" means GARAGE |
| `duplex-3floor.pdf` | 3 | Yes | One floor per page: the home office is only on page 3, the kitchen only on page 1 |
| `flat-1bhk-scan.pdf` | 1 | No, a scan | The agent reads the drawing alone |
| `commons-2bhk.pdf` | 1 | No, a picture | A plan we didn't draw: two rooms both named "BED ROOM", spellings like "W/C" and "ENT. LOBBY". The dashboard's "Open the sample" makes a plan from it, credited there (#22) |

## Where they come from

- **Drawn here** to IS 962 conventions: each plan is data in `plans/` (rooms as rectangles), and `make-samples.mjs` draws it. Run `node samples/make-samples.mjs` from the project root to rebuild them. `2bhk-sample.pdf` has its own script, `make-sample-pdf.mjs`.
- **`commons-2bhk.pdf`** is [2 bhk Bungalow floor plan](https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg) by Jithurad4539, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via Wikimedia Commons. The picture is unchanged (`sources/2_bhk_Bungalow_floor_plan.jpg`), placed on a PDF page of the same shape. The PDF is shared under the same licence.

## The answer key

`plans/index.mjs` gives every room's box on each page, in percent of the page: the unit the agent's x and y use. The agent eval (#13) scores a placement as right when it lands in the right room's box. For drawn plans the boxes come from the same rectangles that drew them. For the Commons plan they were measured on the picture and checked by drawing them over it.

`backend/test/sample-plans.test.js` checks that the two agree: every room name printed on a page must sit inside its own box.

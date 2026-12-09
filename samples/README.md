# Sample plans

Floor plans to try the app on and to test the agent with. Each one tests something different.

| File | Pages | Room names as text? | What it tests |
|---|---|---|---|
| `2bhk-sample.pdf` | 2 | Yes | The first sample (Step 2); the tests make plans from it (`{"sample": "drawn"}`) |
| `house-3bhk.pdf` | 1 | Yes | New names (GARAGE, FOYER, STUDY, MASTER BEDROOM); "bedroom" or "toilet" alone is ambiguous; "car parking" means GARAGE |
| `duplex-3floor.pdf` | 3 | Yes | One floor per page: the home office is only on page 3, the kitchen only on page 1 |
| `flat-1bhk-scan.pdf` | 1 | No, a scan | The agent reads the drawing alone |
| `commons-2bhk.pdf` | 1 | No, a picture | A plan we didn't draw: two rooms both named "BED ROOM", spellings like "W/C" and "ENT. LOBBY". The dashboard's "Open the sample" makes a plan from it, credited there (#22) |
| `cubicasa/*.pdf` (30) | 1 each | No, pictures | Real Finnish homes in three styles (colour, black and white, architectural drawing), room names in Finnish shorthand or not at all (#26) |

## Where they come from

- **Drawn here** to IS 962 conventions: each plan is data in `plans/` (rooms as rectangles), and `make-samples.mjs` draws it. Run `node samples/make-samples.mjs` from the project root to rebuild them. `2bhk-sample.pdf` has its own script, `make-sample-pdf.mjs`.
- **`commons-2bhk.pdf`** is [2 bhk Bungalow floor plan](https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg) by Jithurad4539, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via Wikimedia Commons. The picture is unchanged, placed on a PDF page of the same shape. The PDF is shared under the same licence.

- **`cubicasa/`** are 30 plans from [CubiCasa5K](https://zenodo.org/records/2613548) (Kalervo, Ylioinas, Häikiö, Karhu and Kannala, 2019), licensed [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): free to use with credit, **not for commercial use**. Each picture is unchanged, on a page of its own shape. `make-cubicasa.mjs` picks them (ten of each style, a fixed shuffle, five left out by eye for showing neighbouring flats or repeating a plan) and writes their answer key, `plans/cubicasa.mjs`. The 5.5 GB download isn't kept; to rebuild, download it from Zenodo and follow the steps at the top of the script.

## The answer key

`plans/index.mjs` gives every room's box on each page, in percent of the page: the unit the agent's x and y use. The agent eval (#13) scores a placement as right when it lands in the right room's box. For drawn plans the boxes come from the same rectangles that drew them. For the Commons plan they were measured on the picture and checked by drawing them over it. For the CubiCasa plans each room also has its real outline (`polygon`), from the room shapes that come with the dataset, so an L-shaped room doesn't claim its neighbour's corner; `make-cubicasa.mjs --preview <folder>` draws them over the pictures.

`backend/test/sample-plans.test.js` checks that the two agree: every room name printed on a page must sit inside its own box.

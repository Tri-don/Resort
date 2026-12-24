# How the model is built

Read this before changing furniture or structure. Units are feet; x runs left to right, z from the back wall to the front, y up.

| File | Holds |
|---|---|
| `config.js` | The measurements. The only file that differs between rooms. |
| `styles.js` | Every choice (layouts, verandas, floors, colours) and the six styles that combine them. |
| `fit.js` | Decides where each piece goes. No 3D code, so it can be run alone. |
| `room.js` | Walls, furniture shapes, lights, cameras and controls. |
| `vendor/three.bundle.js` | three.js 0.170 with the few add-ons used, as the global `Lib3D`. |

## Furniture is drawn in a reference room

Pieces are drawn where they stand in a 16'6" x 17'4" bedroom: bathroom wall at z 6.5, bed wall at x 17.2, glass at z 23.83, veranda front at z 35.83. `fitUnit` then hands their boxes to `RoomFit.solve`, which:

1. shifts each piece with the wall it belongs to (bed wall, outer wall, bathroom wall, glass or veranda edge);
2. places pieces in order of importance (`ORDER`), trying small moves, and shorter lengths for made-to-measure ones (`CUT`);
3. accepts a place only if it overlaps nothing and the bathroom, glass doors, veranda and every bed can still be walked to;
4. leaves a piece out otherwise, together with whatever belongs to it (`BELONGS`: a chair goes with its table).

The left room is solved once per layout and veranda; the right room is its mirror image. In the reference room nothing should move, which makes it the quickest test after a change.

## Adding furniture

- Create it with `piece("Name", true)`; `true` means people cannot walk through it. Its size label is measured from the shape.
- Draw it at its reference-room position. For something tied to the bathroom or entrance, use `setPiece` and real positions (`OUT`, `IN`, `BZ`, `BATH_D`), which the fitting step will not move.
- Bed positions come from `bedZ()` and `besideZ()`, since shorter rooms move them or drop to one bed.
- Add the name to `ORDER` in `fit.js`, and to `BELONGS` if it goes with another piece. Otherwise it is placed near the end, on its own.
- A plant or tree sets `userData.core` to its pot or trunk, so leaves may overhang.
- Lights follow furniture through `spots()`. A new layout needs an entry there for its sitting-area light.

Then run `check.py --verbose` on a reference room, a small one (11 x 11 with a 5 x 5 bathroom) and a large one (24 x 26 with 12 x 8).

## Bathroom

`bathPlan()` sets basin, toilet and shower in a row: along the front wall when the bathroom is wide, along the side wall when it is narrow and deep, and as a wet room without a glass screen when neither side reaches 6'7".

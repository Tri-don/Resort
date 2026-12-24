---
name: room-3d-planner
description: Turns room and bathroom dimensions into a furnished, to-scale, interactive 3D room page (overview, plan, front and walk-through views, six decor styles, mix and match, furniture sizes, light plan, veranda, 3D file download). Use this whenever the user gives room dimensions, bathroom dimensions or a floor plan sketch and wants a 3D model, a room layout, a furniture arrangement, interior or decor styles, lighting positions, or to know whether beds and furniture will fit, for a homestay, hotel, guest room or bedroom, even if they do not say "3D" or name this skill. Also use it to change the size of a room page made earlier with it.
---

# Room 3D planner

Makes a folder with a web page that opens by double-click. The model is ready-made in `assets/template`; a script writes the measurements into it, and the page fits the furniture to the room by itself. Do not write a new 3D model or edit coordinates by hand: beds and sofas stay at true size, and the fitting step moves, shortens or leaves out pieces so that doors, walkways and walls stay correct.

## 1. Get the two sizes

Needed: **bedroom** width x depth and **bathroom** width x depth, both clear inside the walls.

```
        back wall
 ┌──────────┬───────────┐
 │ entrance │ bathroom  │  bathroom depth
 door       │           │
 │          └───────────┤
 │                      │
 │  bedroom        beds │  bedroom depth
 │                      │
 └──── glass doors ─────┘
        veranda
     bedroom width
```

- **Width** runs along the glass doors. **Depth** runs from the bathroom wall to the glass.
- The bedroom depth leaves out the bathroom strip. If the user's room size is the whole rectangle with the bathroom inside it, add `--room-includes-bath`.
- If the user gives only one of the two sizes, ask for the other. If they gave both, do not ask anything else: use the defaults and say what was assumed.
- If it is unclear which number is width, or whether the bathroom is inside the room size, take the first number as width and the bathroom as separate, and say so in the answer, because either changes the result.
- From a sketch or photo, read the numbers out, and tell the user which ones you used.

## 2. Make the page

`<skill>` is the folder holding this file. Put the page in the user's project, in a new folder.

```bash
python <skill>/scripts/make_room.py --room "16ft6in x 17ft4in" --bath "9ft x 6ft" --out room-3d
```

| Option | Default | Use it when the user mentions |
|---|---|---|
| `--height 10ft` | 9ft | ceiling height |
| `--veranda 8ft` | 12ft | veranda or balcony depth; `0` for none |
| `--rooms 1` | 2, the second mirrored | a single room |
| `--style 1`…`6` | 1 | a look: 1 Hill classic, 2 Fibre glow, 3 Indigo dusk, 4 Golden bronze, 5 Forest calm, 6 Rose terracotta |
| `--title "..."` | Room plan in 3D | a property or room name |
| `--units m` | ft | bare numbers in metres (`ft`, `in`, `m`, `cm`, `mm`) |
| `--room-includes-bath` | off | an overall size that contains the bathroom |
| `--force` | off | redoing a page made earlier by this script |

Write sizes as `16ft6in`, `16.5`, `5.03m` or `503cm`. Avoid `'` and `"` in the command, since shells treat them as quotes. Note that 16.6 means 16.6 feet, which is 16'7"; people often write it for 16'6", so confirm the reading in your answer.

If the script says the plan cannot be built, pass on its reason and suggestion and let the user choose. Do not change their dimensions to make it work.

## 3. Check it

```bash
python <skill>/scripts/check.py room-3d --shots <temporary folder> --styles 1 4
```

It opens the page in a hidden browser, walks through every style, and reports overlaps, blocked doors, and what each style left out. Look at the saved pictures too, since a layout can pass and still look odd. Include the style the user asked for in `--styles`.

If it reports a problem, fix that in the page's `fit.js` or `room.js` and check again before handing over. If no browser is found, say the page was not checked.

## 4. Tell the user

Give the link to `index.html`, then briefly:

- the sizes used, and the ones assumed
- how many queen beds fit, and which style fits the most furniture
- anything notable left out in the style shown first (the page lists it under "Left out, no room")

## Changing things later

- **Another size:** edit `config.js` in the page folder (feet) and reload, or run the script again with `--force`. `--force` replaces the page's other files too, so if `styles.js` or `room.js` was customised, edit `config.js` instead.
- **Colours or a new style:** add a line to `styles.js`; the panel builds itself from that file.
- **A new piece of furniture or layout:** read [references/how-it-works.md](references/how-it-works.md) first.

## Limits worth saying when they matter

The plan shape is fixed: bathroom in the back right corner, beds on the right wall, glass along the front. Bedrooms from 9' x 8'6" to 40' x 40' work. Beds are always queen size, two at most, so very large rooms look sparse. This is for choosing layout and decor, not for construction.

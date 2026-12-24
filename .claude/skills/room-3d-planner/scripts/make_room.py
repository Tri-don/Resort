#!/usr/bin/env python3
"""Make an interactive 3D room page from room and bathroom dimensions.

  python make_room.py --room "16ft6in x 17ft4in" --bath "9x6" --out room-3d

Sizes are WIDTH x DEPTH, clear inside the walls. Width runs along the glass front; depth runs from the bathroom
wall to the glass. Accepted: 16.5  16'6"  16ft 6in  16-6  198in  5.03m  503cm. A bare number is feet
(or the unit given with --units).
"""
import argparse, json, re, shutil, sys
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template"
PER_FOOT = {"ft": 1, "in": 1 / 12, "m": 3.280839895, "cm": 0.03280839895, "mm": 0.003280839895}


def length(text, units="ft"):
    s = str(text).strip().lower()
    for a, b in (("′", "'"), ("’", "'"), ("″", '"'), ("”", '"'), ("''", '"')):
        s = s.replace(a, b)
    s = re.sub(r"\s*(feet|foot|ft)\.?\s*", "'", s)
    s = re.sub(r"\s*(inches|inch|in)\.?\s*$", '"', s)
    num = r"(\d+(?:\.\d+)?)"
    m = re.fullmatch(num + r"\s*'\s*(?:" + num + r'\s*"?)?', s) or re.fullmatch(r"(\d+)-(\d+(?:\.\d+)?)", s)
    if m:
        inches = float(m[2] or 0)
        if inches >= 12:
            raise ValueError(f"'{text}' has 12 or more inches")
        return float(m[1]) + inches / 12
    m = re.fullmatch(num + r'\s*"', s)
    if m:
        return float(m[1]) / 12
    m = re.fullmatch(num + r"\s*(m|cm|mm|metres?|meters?)?", s)
    if m:
        u = (m[2] or units)
        return float(m[1]) * PER_FOOT["m" if u.startswith("met") else u]
    raise ValueError(f"cannot read '{text}' as a length")


def pair(text, units):
    parts = re.split(r"\s*(?:x|×|\*|\bby\b)\s*", str(text).strip().lower())
    if len(parts) != 2:
        raise ValueError(f"'{text}' should be two sizes, like 16ft6in x 17ft4in")
    # "5 x 4 m" and "300 x 400cm": the unit at the end counts for both
    tail = re.search(r"(mm|cm|m)$", parts[1])
    if tail and re.fullmatch(r"\d+(\.\d+)?", parts[0]):
        parts[0] += tail[1]
    return tuple(length(p, units) for p in parts)


def feet(n):
    f, i = divmod(round(n * 12), 12)
    return f"{f}'" + (f'{i}"' if i else "")


def problems(room, bath, height, veranda):
    """Returns reasons the plan cannot be built, each with a way out."""
    (w, d), (bw, bd), out = room, bath, []
    if w < 9 or d < 8.5:
        out.append(f"The bedroom is {feet(w)} x {feet(d)}. A queen bed with space to walk past needs at least 9' x 8'6\".")
    if w > 40 or d > 40:
        out.append(f"The bedroom is {feet(w)} x {feet(d)}. The model covers rooms up to 40'. Check the units.")
    if min(bw, bd) < 4.2 or bd < 4.5 or (bw < 5 and bd < 6.6):
        out.append(f"The bathroom is {feet(bw)} x {feet(bd)}. A basin, toilet and shower need at least 5' x 4'6\", or 4'3\" wide if it is 6'8\" or deeper.")
    if bw > 20 or bd > 20:
        out.append(f"The bathroom is {feet(bw)} x {feet(bd)}. The model covers bathrooms up to 20'.")
    # Entrance passage beside the bathroom: what the bathroom, its wall and half the partition leave free
    passage = w + 0.5 - 0.1875 - 0.5 - bw
    if passage < 3.75:
        widest = w - 0.1875 - 3.75
        hint = f" Turned round, {feet(bd)} wide x {feet(bw)} deep, it fits." if bd <= widest and bw >= 4.5 else ""
        out.append(f"A {feet(bw)} wide bathroom leaves a {feet(max(passage, 0))} passage for the entrance door, which needs 3'9\". "
                   f"The widest bathroom here is {feet(int(widest * 12) / 12)}.{hint}")
    if not 7.75 <= height <= 16:
        out.append(f"A ceiling height of {feet(height)} is outside what the model covers (7'9\" to 16').")
    if veranda and not 3 <= veranda <= 30:
        out.append(f"A {feet(veranda)} veranda is outside what the model covers (3' to 30', or 0 for none).")
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--room", required=True, help="bedroom WIDTH x DEPTH, without the bathroom")
    p.add_argument("--bath", required=True, help="bathroom WIDTH x DEPTH")
    p.add_argument("--out", required=True, help="folder to create")
    p.add_argument("--units", choices=PER_FOOT, default="ft", help="unit for bare numbers (default ft)")
    p.add_argument("--room-includes-bath", action="store_true", help="the room depth given covers the bathroom strip too")
    p.add_argument("--height", help="floor to ceiling (default 9ft)")
    p.add_argument("--veranda", help="veranda depth, 0 for none (default 12ft)")
    p.add_argument("--rooms", type=int, choices=(1, 2), help="2 adds the same room mirrored on the right (default 2)")
    p.add_argument("--style", type=int, choices=range(1, 7), default=1, help="style shown first, 1-6")
    p.add_argument("--title", default="Room plan in 3D")
    p.add_argument("--force", action="store_true", help="replace the page files in a folder made earlier by this script")
    a = p.parse_args()

    try:
        room, bath = pair(a.room, a.units), pair(a.bath, a.units)
        height = length(a.height, a.units) if a.height else 9
        veranda = length(a.veranda, a.units) if a.veranda is not None else 12
    except ValueError as e:
        sys.exit(f"Error: {e}")
    if a.room_includes_bath:
        room = (room[0], room[1] - bath[1] - 0.5)   # 6 inch bathroom wall
    bad = problems(room, bath, height, veranda)
    if bad:
        sys.exit("Cannot build this plan:\n" + "\n".join("- " + b for b in bad))

    assumed = []
    if not a.height:
        assumed.append("Ceiling height, set to 9′")
    if a.veranda is None:
        assumed.append("Veranda depth, set to 12′")
    if a.rooms is None:
        assumed.append("Two rooms side by side")

    out = Path(a.out)
    if out.exists() and any(out.iterdir()):
        if not a.force:
            sys.exit(f"Error: {out} already has files in it. Choose another folder, or add --force to replace a page made earlier.")
        if not ((out / "config.js").exists() and (out / "fit.js").exists()):
            sys.exit(f"Error: {out} was not made by this script, so it will not be overwritten.")
    shutil.copytree(TEMPLATE, out, dirs_exist_ok=True)
    config = {
        "title": a.title,
        "room": {"width": round(room[0], 4), "depth": round(room[1], 4)},
        "bath": {"width": round(bath[0], 4), "depth": round(bath[1], 4)},
        "height": round(height, 4), "veranda": round(veranda, 4), "rooms": a.rooms or 2, "style": a.style, "assumed": assumed,
    }
    (out / "config.js").write_text(
        "/* The room, in feet. Written by make_room.py; edit a number and reload to try another size. */\n"
        "window.RoomConfig = " + json.dumps(config, indent=2, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"Made {out / 'index.html'}")
    print(f"Bedroom {feet(room[0])} x {feet(room[1])}, bathroom {feet(bath[0])} x {feet(bath[1])}, ceiling {feet(height)}, "
          + (f"veranda {feet(veranda)}" if veranda else "no veranda") + f", {a.rooms or 2} room(s)")
    for line in assumed:
        print("Assumed: " + line)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    main()

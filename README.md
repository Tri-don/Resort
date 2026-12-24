# Resort room planner

- **`room-3d/`** is the interactive 3D room website. Download the repository and open `room-3d/index.html`; there is nothing to install. Keep the `assets` folder beside it, since it holds the font and icon.
- **`.claude/skills/room-3d-planner/`** is a Claude Code skill that makes the same kind of page for any room and bathroom size. It loads by itself when Claude Code is opened in this folder. To use it in every project, copy it to `~/.claude/skills/`.

Making a page without Claude (needs Python 3):

```
python .claude/skills/room-3d-planner/scripts/make_room.py --room "16ft6in x 17ft4in" --bath "9ft x 6ft" --out my-room
```

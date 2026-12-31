#!/usr/bin/env python3
"""Builds the Isekai Zero app from the game's source files.

The game's rules live in ship.js, game.js and story.js at the top of this repository, where the tests run them.
This copies them into backend/lib as modules the platform's server can import. Nothing in them is changed.
Run it after any change to those three files or to media.js:  python3 build.py
"""
import pathlib
root = pathlib.Path(__file__).parent
lib = root / "backend" / "lib"; lib.mkdir(parents=True, exist_ok=True)
def module(name, imports, export):
    src = (root / name).read_text()
    (lib / name).write_text("// Built from /" + name + " by build.py. Change that file, not this one.\n" + imports + src.rstrip() + "\nexport default " + export + ";\n")
module("ship.js", "", "Ship")
module("game.js", 'import Ship from "./ship.js";\n', "Game")
module("media.js", "", "MEDIA")
module("story.js", 'import Ship from "./ship.js";\nimport Game from "./game.js";\nimport MEDIA from "./media.js";\n', "Story")
(root / "frontend" / "media.js").write_text((root / "media.js").read_text())
print("built backend/lib and frontend/media.js")

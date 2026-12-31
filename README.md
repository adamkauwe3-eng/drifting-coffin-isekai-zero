# Drifting Coffin: Isekai Zero version

The working copy of Drifting Coffin for Isekai Zero. It starts as the full game exactly as it stood on December 31, 2026, and gets cut down from there to what the platform needs.

Designed and directed by Adam Kauwe.

## What is here

- `ship.js`, `game.js`, `story.js`: the game itself. The ship generator, the rules and the prompts. These are the files to change.
- `media.js`: which picture, sprite and music file goes with what.
- `build.py`: copies those four into `backend/lib` as modules the platform's server can import. Run it after changing any of them.
- `backend/`: what runs on Isekai Zero's server, out of the player's reach. `functions/play.js` plays a turn, `config.js` picks the models, `tables.sql` is the one table that holds each player's run.
- `frontend/`: what the player's browser gets. The page, the pictures and music, and a small `engine.js` that sends the typed move to the server and shows what comes back. No rules, no ship and no prompts.
- `tests/`: run each with `node tests/<name>`. Each should end with `bad 0`. `server.mjs` plays the server's turn function against a stand-in platform.

## How it differs from the standalone game

- The models are Isekai Zero's, paid for by the player in Arcane. There is no key to paste and no Connection screen.
- The run is kept on the server for each signed-in player.
- The ship screen is gone. The page only ever knows what the player has seen.
- Nothing links out to GitHub or to the write-up.

## History

The first commit is the untouched starting copy. Everything removed or changed for Isekai Zero comes after it, one step at a time, so any step can be undone.

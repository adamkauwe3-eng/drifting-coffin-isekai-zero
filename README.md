# Drifting Coffin: Isekai Zero version

The working copy of Drifting Coffin for Isekai Zero. It starts as the full game exactly as it stood on December 31, 2026, and gets cut down from there to what the platform needs.

Designed and directed by Adam Kauwe.

## What is here

- `index.html`: the page and the interface.
- `ship.js`: builds the ship from a seed.
- `game.js`: the rules. Decides what every move does.
- `story.js`: the prompts and the hand-offs between the code and the models.
- `connect.js`, `engine.js`: how the game reaches a model. This is the part to replace with the platform's own calls.
- `media.js` and `media/`: pictures, the opening video and the music.
- `tests/`: run each with `node tests/<name>.js`. Each should end with `bad 0`.

## History

The first commit is the untouched starting copy. Everything removed or changed for Isekai Zero comes after it, one step at a time, so any step can be undone.

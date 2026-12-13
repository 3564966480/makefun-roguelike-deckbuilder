# Emberfall Descent

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/3564966480/makefun-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/3564966480/makefun-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder. You are the Ember Knight, climbing nine floors of a
burning mountain to put out the Ashbound King. Pick your path on the room
map — battles, elites, rests, strange events, treasure — fight turn-based
card battles against enemies whose intents are shown above their heads, and
draft one of three cards after every victory. Build a deck of ember strikes,
burn, block and powers, gather relics, upgrade at campfires, and try not to
die: death ends the run.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static server. The game runs offline in
a desktop browser — no network requests, no build step, no image or audio
files (every figure, card and sound is drawn or synthesized in code).
`main.ts` (Node 22+) hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **Map** — click a glowing room to travel there. The King waits at the summit.
- **Combat** — you draw 5 cards and gain 3 Energy each turn. **Click** a card
  to play it; attacks then ask you to click a target. **1–9** plays cards,
  **Space** ends the turn, **D** views your deck, **M** peeks at the map,
  **Esc** closes overlays, **R** restarts after a run ends.
- **Intents** — the bubble over each enemy shows its next move: ⚔ attack
  (exact damage), ⛨ block, ▲ buff, ✦ hex. Plan around them.
- **Block** absorbs damage, then fades at the start of your next turn.
  **Vulnerable** takes +50% damage, **Weak** deals −25%, **Burn** ticks at
  turn start, **Strength** adds to every hit.
- **Deckbuilding** — 24 cards across attacks, skills and powers, every one
  upgradeable at rest sites; 8 relics with lasting effects; elites drop
  relics and better drafts. Runs are seeded (`?seed=1234`), so the same seed
  always deals the same mountain.

## What it is

An original game: own idea, names, art (procedural vector figures and card
motifs on one canvas) and sounds (tiny WebAudio synth, no audio files).
Plain HTML canvas + ES modules, no libraries. The screenshots in
`screenshots/` are real frames of the game (`?shot=battle|map|reward|boss`),
built through the same engine the player uses.

---

<sub>Entered on [make.fun](https://make.fun/?ref=b8gh4req&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>

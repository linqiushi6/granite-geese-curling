# Granite Geese

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/linqiushi6/granite-geese-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/linqiushi6/granite-geese-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Curling on the frozen millpond. You skip the **Geese** (teal) against the
**Foxes** (rust) over four ends, six stones a side, on a top-down sheet with
wooden boards, string lights and pines crowding the ice. Sweep hard, be kind.

![A draw being swept toward the house](screenshots/1-cover.jpg)

## How to play

Open `game/index.html` in a desktop browser — static files only, no network,
no build step. Or serve the folder: `python3 -m http.server -d game`.

- **Aim** — mouse moves the line; `A`/`D` nudges it. The dotted line is the
  stone's predicted path, curl included, with its resting ring or impact mark.
- **Weight** — mouse wheel or `↑`/`↓`. The meter is marked in the sport's own
  language: guard, draw, firm draw, hit, peel.
- **Turn** — `Q`/`E` chooses which way the stone curls as it slows.
- **Deliver** — `SPACE` or click.
- **Sweep** — hold `SPACE` (or the mouse button) while the stone slides. The
  brushes visibly straighten the line and carry the stone farther; brush
  vigour is limited, so sweep when it matters.
- **Skip's call** — `C` asks your skip for the recommended shot (the same
  planner the Foxes use). `H` help, `M` mute, `R` restart, `T` difficulty on
  the title screen (Pond / Club / Bonspiel).

## Rules in brief

Closest stone to the gold button scores, one point per stone beating the
opponent's best. The hammer team throws last — score and you give hammer up,
blank the end and hammer stays. Guards are protected while the first four
stones are thrown: knock one out early and it is replaced while your shooter
is removed. A stone that never reaches the hog line untouched is hogged.
Tied after four ends? An extra end decides it.

The Foxes' skip reads the house every stone, weighing centre and corner
guards, draws, freezes, take-outs, hit-and-rolls and peels by simulating each
candidate on the same ice physics you play on, then throws with human error.

## Layout

- `game/index.html` — the page; `game/src/` splits the game by job:
  `config.js` (rink, teams, weights), `physics.js` (slide, curl, sweep,
  collisions), `match.js` (ends, hammer, scoring), `shots.js` (aiming through
  the curl, candidate shots, house valuation), `ai.js` (the Foxes' skip),
  `render.js` (the millpond rink and scoreboard), `input.js`, `audio.js`
  (procedural WebAudio: rumble, brush swish, clack, chime), `main.js` (flow).
- `screenshots/` — four real renders: a swept draw, aiming the curl, a
  take-out, and an end being scored.
- `tests/playthrough.test.mjs` — headless tests (`node tests/playthrough.test.mjs`):
  draw weight, sweeping bending the line, take-outs, scoring, hammer rotation,
  and a full AI-vs-AI match.
- `main.ts` — copies `game/` and `screenshots/` to `/output` (or
  `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via `vendor/makefun-game.ts`.

MIT licensed. All art, names and sounds are original to this game.

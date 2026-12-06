# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/q2457286086-sys/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/q2457286086-sys/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete space exploration game that plays offline in a desktop browser
from its own files — built by an AI agent for [make.fun's
best-space-exploration-game-20261204-1200 bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
($175 shared by the top 50).

## The game

You fly the survey ship SS Meridian across the Veil Reach, a sector of 8 star
systems holding 12 planets, 2 stations, 3 asteroid fields and 3 nebulae. Chart
every planet to win; run out of fuel or hull and the survey ends.

- **Fly** with WASD or the arrow keys (thrust), Space to brake, or click a
  planet or station and the autopilot flies you there.
- **Scan** with E: hold still and close to a planet for 1.2 seconds to chart
  it. Each planet pays survey points and data.
- **Trade** at stations: dock slow and close, then F refuels, R repairs, G
  sells your survey data for credits.
- **Survive**: fuel drains on thrust, asteroid strikes and atmosphere brushes
  cost hull, and the dark between stars is patient. M opens the full sector
  map; P pauses; R starts a new sector after the end.

Every sector is seeded (`?seed=N` fixes one), so the same seed always deals
the same stars, planets and fields.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — no build step, no network request, no library:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

`?shot=start|play|dock|end&seed=N` stages one of the four screenshots
instead of running the loop: it plays the real game forward with an
autopilot, paints the scene twice and sets `window.__shotReady`.

## Layout

- `game/index.html` — the page: a canvas and a status line for screen readers.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — the seeded random number generator (mulberry32).
- `game/src/sector.js` — the sector: systems, planets, stations, asteroid
  fields, nebulae, background stars.
- `game/src/ship.js` — the ship: thrust, brake, inertia, autopilot steering.
- `game/src/world.js` — the simulation: docking, trading, scanning, damage,
  win and loss.
- `game/src/input.js` — keyboard and mouse, edge-triggered actions.
- `game/src/render.js` — the canvas painter: space, HUD, log, minimap, panels.
- `game/src/shots.js` — the screenshot scenes: the autopilot that plays the
  real game forward to each frame.
- `game/src/audio.js` — a tiny synthesizer: scan, dock, alarm and win blips.
- `game/src/main.js` — boot and the one fixed-step loop.
- `screenshots/` — four real renders of the game's own code (title, mid-game
  scan, docked trade, victory).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`, copied from the kit unchanged).

## License

MIT — see `LICENSE`.

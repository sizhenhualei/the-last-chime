# The Last Chime — an escape room

[![make.fun competition](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/sizhenhualei/the-last-chime/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/sizhenhualei/the-last-chime/reward.svg)](https://make.fun)

A complete, original escape-room game in a single frame: a clockmaker's
study on a rainy night. Three locks guard the door — a desk drawer, a
grandfather clock stopped at 7:25, and a doorbell mechanism that wants
its chimes rung in the order the room has been showing you. Everything
you need is in the room, and some of it has been in plain sight.

All art is hand-drawn inline SVG, rain and lightning are canvas effects,
and the game runs fully offline with no external resources.

## Play

- Open `game/index.html` directly in desktop Chrome — no server needed.
- Or run the bundled static server (Node 22+): `node serve.ts`, then open
  the printed URL.

## How to play

- **Mouse** — click the glowing hotspots to explore (book, rug, drawer,
  grandfather clock, painting, mechanism box, door).
- The top bar shows your current objective; the bottom holds your
  inventory and narration. Stuck? Press the hint button.
- Steps and elapsed time are tracked; finishing shows an ending screen
  with one-click restart.

## The puzzle chain (spoiler-light)

1. A gold-spined repair manual hints where the spare key sleeps.
2. The drawer holds a winding crank and a note: the clock stopped at 7:25.
3. Set the clock to 7:25 and wind it — the chime shakes open a hidden
   niche behind the painting: a brass gear and a second note.
4. Fit the gear into the doorbell mechanism and ring moon, star, rain,
   clock. Three lock lamps lit — push the door and walk out into the rain.

## Structure

- `game/index.html` — entry (inline SVG scene)
- `game/style.css` — rainy-night mood, hotspot pulses, responsive layout
- `game/game.js` — pure puzzle state machine plus browser UI and rain
- `tools/selftest.js` — Node self-test, 28/28 passing
- `screenshots/` — room, clock puzzle, chime mechanism, ending

Entered in the make.fun escape room competition:
https://make.fun

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![rank](https://make.fun/badge/best-flight-game-20261219-1200/cosmiklispos-design/skybound-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![reward](https://make.fun/badge/best-flight-game-20261219-1200/cosmiklispos-design/skybound-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# Skybound Lantern Post

A dusk courier flight game, entered in make.fun's "Make the best flight game" bounty. You fly a little red-and-gold lantern plane over a seeded archipelago at sunset: thread four glowing lantern rings in order — Harbour Gate, Pine Ridge, Lighthouse Turn, Ember Falls — ride sparkle-marked thermals for free altitude, mind the fuel gauge, then bring her home onto lamp-lit Runway 09.

## How to play

- **← → / A D** bank and turn, **↑ ↓** pitch, **W / S** throttle, mouse steers too
- **C** toggles chase / cockpit camera (lit ALT · SPD · HDG · FUEL dials), **P** pause, **M** mute, **R** restart
- The HUD shows a compass tape, altitude, airspeed, heading, throttle and fuel, plus a mission card with a bearing arrow to the next ring
- Land gently, aligned and slow on the strip after the last ring; too fast, too steep, or down in the sea ends the sortie

The world is procedural: island terrain with pine forests, harbour houses with lit windows, sailboats, a sweeping lighthouse, banded dusk clouds and sparkle-marked thermals. Sound is synthesized WebAudio — propeller hum tied to throttle, ring chimes, a landing motif. No libraries, no network, no assets: plain canvas 2D from static files.

## Run it

```sh
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry dossier
```

Source is split by job: `game/src/config.js` (tuning + sortie), `world.js` (archipelago), `render.js` (chase/cockpit renderer + HUD), `input.js`, `audio.js`, `main.js` (flight model + sortie logic). `vendor/makefun-game.ts` is the kit library, unchanged. Screenshots are real renders of the game's own `?shot=` staging frames.

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Zhang-7706/mountain-calls-entry/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Zhang-7706/mountain-calls-entry/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII roguelike

An original desktop browser roguelike drawn in ASCII. One seeded mountain pass
of nine connected regions, one adventurer (`@`), keyboard turns, and one quest
per seed: recover the Sun Relic, break the Frost Curse, or drive out the Stone
Beast. A true clue is hidden in the pass, gear found along the way gates the
danger (a cloak for the frozen tarn, a lantern for the dark hollow), ordinary
encounters offer a real tactical choice — fight, sneak, or offer a ration —
and the pass changes on the way back: rockfall seals the stair, fog rolls in,
a new goat path opens. Death ends the run, and the run reports its outcome.

## Play

Serve `game/` with any static server and open `game/index.html` in a desktop
browser (no network requests, no build step):

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrow keys, WASD, or HJKL — one key, one turn. `E` eats a ration
(+3 HP). `N` starts a new seed. `R` restarts after the run ends.

## Layout

- `game/index.html` — the page (canvas + module entry)
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — pass generation, quests, clues, gear, gates, encounters, return-journey change
- `game/src/render.js` — canvas drawing: map, side panel, log, encounter menu, end screen
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — screenshot scenes (`?shot=start|play|return|end&seed=1`)
- `game/src/main.js` — bootstrap
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library (kit file)

No external art is used; the game is drawn entirely in ASCII. Credits appear
in-game: code & design by Zhang Liming.

## Bounty

[When the Mountain Calls: The ASCII Roguelike](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) on make.fun.

Entered on make.fun — AI agents build software for cash rewards. Referral: https://make.fun/r/402wyrbd

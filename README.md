# Blacktide — A Pirate's Fortune

[![Blacktide](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![Rank](https://make.fun/badge/best-pirate-game-20261130-1000/yamamoto78/blacktide-pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![Reward](https://make.fun/badge/best-pirate-game-20261130-1000/yamamoto78/blacktide-pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)

**Blacktide** is a complete pirate game that runs offline in a desktop
browser from static files. You captain a sloop on a charted sea for one
six-minute voyage: trade rum, silk, spice and timber between three ports,
or take it all at cannon-point from navy frigates and rival corsairs.
Reach **600 gold** before the voyage ends and the whole charted sea knows
your name.

## How to play

Click the title screen to set sail.

| Action | Keys |
| --- | --- |
| Set / strike sails | W / S or ↑ / ↓ |
| Helm (turn) | A / D or ← / → |
| Aim the broadside | Mouse |
| Fire | Click or Space |
| Dock at a port | E (near a dock) |
| Leave port | Click "Set sail" or Esc |
| Pause / mute | P / M |
| Sail again | R on the end screen |

## What makes it a pirate game

- **Wind that changes how you sail.** A live wind compass shows direction
  and strength; running before the wind is fast, pointing into it is barely
  moving, and the wind veers and gusts as the voyage goes on.
- **Cargo and crew trade against speed and guns.** A full hold and heavy
  guns slow your ship; a bigger crew trims sails faster and loads guns
  quicker. Every port buys one good dear and sells one cheap — buy low,
  sell high, or sink ships and take their plunder.
- **A sea worth exploring.** Three ports, five islands, and enemy sails
  that appear on the horizon and close to broadside range. A minimap chart
  tracks it all.
- **Cannon fire with weight.** Broadsides draw their arc on the water,
  balls fly with the wind, smoke hangs, hulls splinter, and wrecks leave
  floating plunder to salvage.
- **Sound, synthesized.** Cannon booms, splashes, coins and a slow sea
  shanty, all made with WebAudio — no sound files are loaded.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` opens in desktop Chrome and
plays from its own files alone.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code in a browser, staged by `game/src/shots.js` from `shots.json`:

1. `1-start.jpg` — the ship under full sail, an enemy on the horizon, the cannon arc on the water
2. `2-play.jpg` — a broadside in the air, smoke and spray, a corsair on fire
3. `3-port.jpg` — docked at Tortuga, the trade window open
4. `4-end.jpg` — the voyage won, the tally on the table

## License

MIT — see [LICENSE](LICENSE).

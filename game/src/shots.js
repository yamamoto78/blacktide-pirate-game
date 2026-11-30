// Blacktide — A Pirate's Fortune: staged scenes for screenshots.
// One file, one job: given ?shot=start|play|port|end&seed=N, arrange the
// game into one fixed, readable frame — the same frame every time — so the
// screenshots show the game at its best: a ship under sail on a charted
// sea, the crew and cargo panel, an enemy sail on the horizon, and a
// cannon arc drawn on the water.

import { CONFIG } from './config.js';
import { createEnemy } from './enemy.js';
import { fireBroadside } from './cannon.js';
import { puffSmoke, puffSplash, puffFire } from './particles.js';
import { addMessage } from './messages.js';

/** Place the camera squarely on the player. */
function centerCamera(game) {
  game.camera.x = Math.max(0, Math.min(
    CONFIG.worldWidth - CONFIG.viewWidth,
    game.player.x - CONFIG.viewWidth / 2,
  ));
  game.camera.y = Math.max(0, Math.min(
    CONFIG.worldHeight - CONFIG.viewHeight,
    game.player.y - CONFIG.viewHeight / 2,
  ));
}

/** Step the sea a little so waves, smoke and spray have settled. */
function settle(game, steps = 45) {
  for (let i = 0; i < steps; i++) {
    game.world.time += 1 / 30;
  }
}

/** The cover: the ship under full sail, an enemy on the horizon, the arc. */
function shotStart(game) {
  game.state = 'play';
  game.player.x = 2050;
  game.player.y = 1600;
  game.player.heading = -0.5;
  game.player.sail = 3;
  game.player.speed = 120;
  game.ledger.gold = 128;
  game.ledger.cargo = { rum: 6, spice: 4 };
  game.ledger.crew = 12;
  // An enemy frigate closing from the horizon, and a corsair far off.
  const frigate = createEnemy(1, 2500, 1350, Math.PI * 0.9, 'frigate', game.rng);
  frigate.state = 'approach';
  game.enemies.push(frigate);
  const corsair = createEnemy(2, 1150, 2100, -0.4, 'corsair', game.rng);
  game.enemies.push(corsair);
  game.aimSide = 'starboard';
  game.aimPoint = { x: game.player.x + 200, y: game.player.y + 200 };
  game.timeLeft = 301;
  addMessage(game, 'A sail on the horizon — a navy frigate!');
  addMessage(game, 'The wind is with us, captain.');
  centerCamera(game);
  settle(game);
}

/** The fight: a broadside in the air, smoke, spray, and a hull on fire. */
function shotPlay(game) {
  game.state = 'play';
  game.player.x = 2050;
  game.player.y = 1600;
  game.player.heading = 0.35;
  game.player.sail = 3;
  game.player.speed = 130;
  game.player.hull = 72;
  game.ledger.gold = 214;
  game.ledger.cargo = { rum: 8, silk: 5, spice: 2 };
  game.ledger.crew = 16;
  const corsair = createEnemy(1, 2320, 1780, Math.PI * 0.75, 'corsair', game.rng);
  corsair.ship.hull = 22;
  corsair.state = 'broadside';
  game.enemies.push(corsair);
  const frigate = createEnemy(2, 1300, 1200, 0.2, 'frigate', game.rng);
  game.enemies.push(frigate);
  game.aimSide = 'starboard';
  game.aimPoint = { x: corsair.ship.x, y: corsair.ship.y };
  game.timeLeft = 214;
  // Fire the broadside, then let the balls fly a short way.
  fireBroadside(game.cannon, game.player, 'starboard', 4, game.world, true, game.world.time);
  for (const ball of game.cannon.balls) {
    ball.x += ball.vx * 0.25;
    ball.y += ball.vy * 0.25;
  }
  puffSmoke(game.particles, game.player.x + 40, game.player.y + 60, game.world.windDir, 14);
  puffSplash(game.particles, 2260, 1700, 12);
  puffFire(game.particles, corsair.ship.x, corsair.ship.y, 8);
  addMessage(game, 'Sunk The Red Gull! Plunder floats at the wreck.');
  addMessage(game, 'Starboard guns — FIRE!');
  centerCamera(game);
  settle(game, 20);
}

/** The port: docked at Tortuga with the trade window open. */
function shotPort(game) {
  game.state = 'port';
  game.player.x = 700;
  game.player.y = 700;
  game.player.heading = 1.2;
  game.player.sail = 0;
  game.player.speed = 0;
  game.ledger.gold = 342;
  game.ledger.cargo = { rum: 10, timber: 6, silk: 3 };
  game.ledger.crew = 14;
  game.ledger.cannonTier = 1;
  game.dockedPort = game.world.ports[0];
  game.timeLeft = 402;
  centerCamera(game);
  settle(game);
}

/** The legend: the voyage won, the tally on the table. */
function shotEnd(game) {
  game.state = 'over';
  game.won = true;
  game.player.x = 2050;
  game.player.y = 1600;
  game.player.heading = -0.5;
  game.player.sail = 3;
  game.player.speed = 110;
  game.ledger.gold = 642;
  game.ledger.shipsSunk = 3;
  game.ledger.traded = 268;
  game.ledger.plundered = 214;
  game.ledger.cargo = { rum: 4, spice: 6 };
  game.ledger.crew = 18;
  game.ledger.cannonTier = 2;
  const corsair = createEnemy(1, 2600, 1300, Math.PI, 'corsair', game.rng);
  game.enemies.push(corsair);
  game.timeLeft = 96;
  centerCamera(game);
  settle(game);
}

/** Arrange one staged scene. Unknown names fall back to the cover. */
export function setupShotScene(game, shot, seed) {
  game.world.time = 12;
  if (shot === 'play') shotPlay(game);
  else if (shot === 'port') shotPort(game);
  else if (shot === 'end') shotEnd(game);
  else shotStart(game);
}

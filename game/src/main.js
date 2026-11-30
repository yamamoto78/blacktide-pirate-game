// Blacktide — A Pirate's Fortune: the game itself.
// One file, one job: the loop and the rules — helm, guns, trade, enemies,
// the voyage clock and the win. It owns the game state; render paints it.

import { CONFIG } from './config.js';
import { mulberry32, clamp, wrapAngle } from './random.js';
import { createWorld, updateWorld, portInRange } from './world.js';
import { createShip, updateShip, damageShip, shipDistance, bearingTo } from './ship.js';
import { createCannon, fireBroadside, updateCannon, reloadTime, sideOf } from './cannon.js';
import { createEnemy, spawnEnemy, updateEnemy, sinkEnemy, enemyName } from './enemy.js';
import {
  createLedger, cargoLoad, buyCargo, sellCargo, sellAllCargo, hireCrew,
  buyCannonTier, buyHold, repairHull, broadsideBalls,
} from './cargo.js';
import {
  createParticles, puffSmoke, puffSplash, puffFire, puffGold, updateParticles,
} from './particles.js';
import {
  createAudio, unlockAudio, setMuted, soundCannon, soundSplash, soundHit,
  soundCoin, soundSail, soundSink, soundFanfare, updateMusic,
} from './audio.js';
import { createInput, keyDown, keyPressed, mouseClicked, endFrameInput } from './input.js';
import { render, layoutTradePanel } from './render.js';
import { setupShotScene } from './shots.js';
import { addMessage } from './messages.js';

/** A fresh voyage: ship, ledger, sea and a six-minute clock. */
export function createGame(seed) {
  const rng = mulberry32(seed);
  const world = createWorld(seed);
  const player = createShip(2050, 1400, -Math.PI / 2);
  player.isPlayer = true;
  player.sail = 2;
  return {
    seed,
    rng,
    world,
    player,
    ledger: createLedger(),
    cannon: createCannon(),
    particles: createParticles(),
    enemies: [],
    plunder: [],
    camera: { x: player.x - CONFIG.viewWidth / 2, y: player.y - CONFIG.viewHeight / 2 },
    state: 'title', // title | play | port | over
    timeLeft: CONFIG.voyageSeconds,
    spawnTimer: 8,
    nextEnemyId: 1,
    messages: [],
    nearPort: null,
    dockedPort: null,
    aimSide: null,
    aimPoint: { x: 0, y: 0 },
    won: false,
    overReason: null,
    shake: 0,
    paused: false,
    shotMode: false,
    stats: { shotsFired: 0, hits: 0 },
  };
}

/** Steer the camera after the player, with a little shake after gunfire. */
function updateCamera(game, dt) {
  const targetX = game.player.x - CONFIG.viewWidth / 2;
  const targetY = game.player.y - CONFIG.viewHeight / 2;
  game.camera.x += (targetX - game.camera.x) * Math.min(1, 5 * dt);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, 5 * dt);
  game.camera.x = clamp(game.camera.x, 0, CONFIG.worldWidth - CONFIG.viewWidth);
  game.camera.y = clamp(game.camera.y, 0, CONFIG.worldHeight - CONFIG.viewHeight);
  if (game.shake > 0) {
    game.camera.x += (Math.random() - 0.5) * game.shake;
    game.camera.y += (Math.random() - 0.5) * game.shake;
    game.shake = Math.max(0, game.shake - 40 * dt);
  }
}

/** Fire the player's broadside toward the mouse, if the guns are loaded. */
function tryFire(game, audio) {
  if (game.cannon.reload > 0) return;
  const side = game.aimSide ?? 'starboard';
  const balls = fireBroadside(
    game.cannon, game.player, side,
    broadsideBalls(game.ledger), game.world, true, game.world.time,
  );
  if (balls.length === 0) return;
  game.cannon.reload = reloadTime(game.ledger.crew, game.ledger.maxCrew);
  game.stats.shotsFired += balls.length;
  game.shake = 7;
  soundCannon(audio);
  const muzzleX = game.player.x + Math.cos(game.player.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2)) * 40;
  const muzzleY = game.player.y + Math.sin(game.player.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2)) * 40;
  puffSmoke(game.particles, muzzleX, muzzleY, game.world.windDir, 12);
}

/** Pick up floating plunder by sailing over it. */
function collectPlunder(game, audio) {
  const kept = [];
  for (const loot of game.plunder) {
    if (shipDistance(game.player, loot) < 46) {
      game.ledger.gold += loot.gold;
      game.ledger.plundered += loot.gold;
      const room = game.ledger.holdCapacity - Object.values(game.ledger.cargo).reduce((s, n) => s + n, 0);
      const taken = Math.min(loot.cargo, Math.max(0, room));
      if (taken > 0) game.ledger.cargo.spice = (game.ledger.cargo.spice ?? 0) + taken;
      puffGold(game.particles, loot.x, loot.y, 10);
      soundCoin(audio);
      addMessage(game, `Salvaged ${loot.gold} gold from the wreck!`);
    } else {
      kept.push(loot);
    }
  }
  game.plunder = kept;
}

/** One simulation step of the voyage, dt seconds. */
export function updateGame(game, input, audio, dt) {
  if (game.state === 'title') {
    updateWorld(game.world, dt);
    updateParticles(game.particles, dt);
    updateCamera(game, dt);
    return;
  }
  if (game.state === 'over') {
    updateWorld(game.world, dt);
    updateParticles(game.particles, dt);
    updateCamera(game, dt);
    if (keyPressed(input, 'KeyR')) {
      const fresh = createGame(game.seed + 1);
      Object.assign(game, fresh, { state: 'play' });
      addMessage(game, 'A new voyage begins. The sea is yours.');
    }
    return;
  }
  if (game.state === 'port') {
    updateWorld(game.world, dt);
    updateParticles(game.particles, dt);
    return;
  }

  // --- play state ---
  updateWorld(game.world, dt);
  game.timeLeft -= dt;

  // Helm and sails.
  const ship = game.player;
  ship.turnInput = 0;
  if (keyDown(input, 'KeyA') || keyDown(input, 'ArrowLeft')) ship.turnInput = -1;
  if (keyDown(input, 'KeyD') || keyDown(input, 'ArrowRight')) ship.turnInput = 1;
  if (keyPressed(input, 'KeyW') || keyPressed(input, 'ArrowUp')) {
    ship.sailInput = 1;
    soundSail(audio);
  }
  if (keyPressed(input, 'KeyS') || keyPressed(input, 'ArrowDown')) {
    ship.sailInput = -1;
    soundSail(audio);
  }
  updateShip(ship, game.world, dt, {
    load: cargoLoad(game.ledger),
    guns: game.ledger.cannonTier,
    crewFactor: 0.8 + 0.4 * (game.ledger.crew / game.ledger.maxCrew),
  });
  if (ship.grounded && !game.wasGrounded) {
    addMessage(game, 'Aground! Mind the chart — the rocks bite.');
    soundHit(audio);
  }
  game.wasGrounded = ship.grounded;

  // Aim: the mouse picks a broadside; click or SPACE fires it.
  game.aimPoint = { x: input.mouse.x + game.camera.x, y: input.mouse.y + game.camera.y };
  game.aimSide = sideOf(ship, game.aimPoint.x, game.aimPoint.y);
  if (mouseClicked(input) || keyPressed(input, 'Space')) tryFire(game, audio);

  // Cannonballs in flight.
  const ships = [ship, ...game.enemies.map((e) => e.ship)];
  ships.forEach((s) => { s.isPlayer = s === ship; });
  const hits = updateCannon(game.cannon, dt, ships, (x, y) => {
    puffSplash(game.particles, x, y, 10);
    soundSplash(audio);
  });
  for (const hit of hits) {
    const sunk = damageShip(hit.ship, hit.damage);
    game.stats.hits += 1;
    puffFire(game.particles, hit.ball.x, hit.ball.y, 6);
    soundHit(audio);
    if (sunk) {
      const enemy = game.enemies.find((e) => e.ship === hit.ship);
      if (enemy) {
        const loot = sinkEnemy(enemy, game.rng);
        game.plunder.push(loot);
        game.ledger.shipsSunk += 1;
        puffSmoke(game.particles, loot.x, loot.y, game.world.windDir, 22);
        puffFire(game.particles, loot.x, loot.y, 16);
        soundSink(audio);
        addMessage(game, `Sunk ${enemyName(enemy, game.rng)}! Plunder floats at the wreck.`);
      }
    }
  }

  // Enemies: new sails on the horizon, then the hunt.
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0 && game.enemies.filter((e) => !e.dead).length < CONFIG.enemy.maxAlive) {
    const enemy = spawnEnemy(game.nextEnemyId, ship, game.world, game.rng);
    game.nextEnemyId += 1;
    game.enemies.push(enemy);
    game.spawnTimer = CONFIG.enemy.spawnInterval;
    addMessage(game, `A sail on the horizon — ${enemy.kind === 'frigate' ? 'a navy frigate' : 'a rival corsair'}!`);
  }
  for (const enemy of game.enemies) {
    if (enemy.dead) continue;
    updateEnemy(enemy, ship, game.world, game.cannon, dt, {
      onEnemyFire: () => {},
      onRam: () => { game.shake = 10; soundHit(audio); },
    });
  }
  game.enemies = game.enemies.filter((e) => !e.dead || e.state === 'flee');
  collectPlunder(game, audio);
  updateParticles(game.particles, dt);
  updateCamera(game, dt);
  updateMusic(audio, dt);

  // Docking.
  game.nearPort = portInRange(game.world, ship.x, ship.y);
  if (game.nearPort && keyPressed(input, 'KeyE')) {
    game.dockedPort = game.nearPort;
    game.state = 'port';
    soundCoin(audio);
    addMessage(game, `Docked at ${game.dockedPort.name}.`);
    return;
  }

  // The voyage ends in legend or in wreckage.
  if (game.ledger.gold >= CONFIG.goldTarget) {
    game.won = true;
    game.state = 'over';
    soundFanfare(audio);
  } else if (ship.hull <= 0) {
    game.won = false;
    game.overReason = 'sunk';
    game.state = 'over';
    soundSink(audio);
  } else if (game.timeLeft <= 0) {
    game.won = false;
    game.overReason = 'time';
    game.state = 'over';
  }
}

/** Handle clicks on the trade panel's buttons. */
function handleTradeClick(game, input, audio) {
  if (!mouseClicked(input)) return;
  const { buttons } = layoutTradePanel(game);
  const mx = input.mouse.x;
  const my = input.mouse.y;
  for (const b of buttons) {
    if (mx < b.x || mx > b.x + b.w || my < b.y || my > b.y + b.h) continue;
    const port = game.dockedPort;
    const ledger = game.ledger;
    const [action, goodId] = b.id.split(':');
    const good = CONFIG.goods.find((g) => g.id === goodId);
    if (action === 'sail') {
      game.state = 'play';
      game.dockedPort = null;
      addMessage(game, 'Cast off! The sea is waiting.');
    } else if (action === 'buy' && good) {
      const n = buyCargo(ledger, port, good, 1);
      if (n > 0) { soundCoin(audio); addMessage(game, `Bought ${n} ${good.name}.`); }
    } else if (action === 'buy5' && good) {
      const n = buyCargo(ledger, port, good, 5);
      if (n > 0) { soundCoin(audio); addMessage(game, `Bought ${n} ${good.name}.`); }
    } else if (action === 'sell' && good) {
      const earned = sellCargo(ledger, port, good, ledger.cargo[good.id] ?? 0);
      if (earned > 0) { soundCoin(audio); addMessage(game, `Sold ${good.name} for ${earned} gold.`); }
    } else if (action === 'hire') {
      const n = hireCrew(ledger, 2);
      if (n > 0) { soundCoin(audio); addMessage(game, `Hired ${n} sailors.`); }
    } else if (action === 'repair') {
      const fixed = repairHull(ledger, game.player);
      if (fixed > 0) { soundCoin(audio); addMessage(game, `Hull patched: +${fixed}.`); }
    } else if (action === 'cannon') {
      if (buyCannonTier(ledger)) { soundCoin(audio); addMessage(game, 'More guns! Broadsides hit harder.'); }
    } else if (action === 'hold') {
      if (buyHold(ledger)) { soundCoin(audio); addMessage(game, 'Hold enlarged.' ); }
    }
    return;
  }
}

/** Boot the game: canvas, input, audio, loop, and the shot scenes. */
export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') ?? 20261130) || 20261130;
  const game = createGame(seed);
  const input = createInput(canvas);
  const audio = createAudio();
  // Debug handle for playtests: the live game state, read-only by convention.
  window.__blacktide = game;

  // Scale the 1280x800 canvas to the window while keeping its shape.
  function fitCanvas() {
    const scale = Math.min(window.innerWidth / CONFIG.viewWidth, window.innerHeight / CONFIG.viewHeight);
    canvas.style.width = `${Math.floor(CONFIG.viewWidth * scale)}px`;
    canvas.style.height = `${Math.floor(CONFIG.viewHeight * scale)}px`;
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  // A click anywhere unlocks sound; title click sets sail.
  canvas.addEventListener('mousedown', () => unlockAudio(audio), { once: true });
  window.addEventListener('keydown', () => unlockAudio(audio), { once: true });

  // Screenshot scenes: ?shot=start|play|port|end&seed=1 renders one fixed
  // frame and stops, so a screenshot is the same every time it is taken.
  const shot = params.get('shot');
  if (shot) {
    game.shotMode = true;
    setupShotScene(game, shot, seed);
    render(ctx, game);
    window.__shotReady = true;
    document.title = `Blacktide — shot ${shot}`;
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (keyPressed(input, 'KeyP') && game.state === 'play') game.paused = !game.paused;
    if (keyPressed(input, 'KeyM')) setMuted(audio, !audio.muted);

    if (game.state === 'title' && mouseClicked(input)) {
      game.state = 'play';
      unlockAudio(audio);
      soundSail(audio);
      addMessage(game, 'The Blacktide sets sail. Mind the wind, captain.');
    } else if (game.state === 'port') {
      handleTradeClick(game, input, audio);
      if (keyPressed(input, 'Escape')) {
        game.state = 'play';
        game.dockedPort = null;
      }
    }

    if (!game.paused) updateGame(game, input, audio, dt);
    render(ctx, game);
    endFrameInput(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

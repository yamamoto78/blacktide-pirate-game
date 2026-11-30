// Blacktide — A Pirate's Fortune: everything the eye sees.
// One file, one job: drawing — the charted sea, the ships, the cannon arc
// on the water, the crew and cargo panels, the trade window and the menus.
// It reads the game state and paints it; it changes nothing.

import { CONFIG, PORTS } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { broadsideArc } from './cannon.js';
import { cargoUsed, priceAt, buyPriceAt } from './cargo.js';
import { particleAlpha } from './particles.js';

const TAU = Math.PI * 2;

/** Draw the whole game: sea, ships, effects, then the HUD and menus. */
export function render(ctx, game) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  ctx.clearRect(0, 0, W, H);
  drawSea(ctx, game);
  drawIslandsAndPorts(ctx, game);
  drawPlunder(ctx, game);
  drawCannonArcs(ctx, game);
  drawShips(ctx, game);
  drawBalls(ctx, game);
  drawParticles(ctx, game);
  drawHorizonSails(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else drawHud(ctx, game);
  if (game.state === 'port') drawTradePanel(ctx, game);
  if (game.state === 'over') drawGameOver(ctx, game);
}

// ---------------------------------------------------------------- sea

function drawSea(ctx, game) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  const cam = game.camera;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, CONFIG.palette.seaShallow);
  grad.addColorStop(1, CONFIG.palette.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Chart grid: the sea is charted, with faint latitude and longitude lines.
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= CONFIG.worldWidth; x += 200) {
    ctx.moveTo(x - cam.x, -cam.y);
    ctx.lineTo(x - cam.x, CONFIG.worldHeight - cam.y);
  }
  for (let y = 0; y <= CONFIG.worldHeight; y += 200) {
    ctx.moveTo(-cam.x, y - cam.y);
    ctx.lineTo(CONFIG.worldWidth - cam.x, y - cam.y);
  }
  ctx.stroke();

  // Swell: small wave marks drifting across the sea, never long streaks.
  ctx.strokeStyle = 'rgba(191, 232, 216, 0.20)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let m = 0; m < 22; m++) {
    const mx = ((m * 397 + game.world.time * 14) % (W + 120)) - 60;
    const my = (m * 173 + 40) % (H + 40);
    const wobble = Math.sin(game.world.time * 1.3 + m * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(mx - 14, my + wobble);
    ctx.quadraticCurveTo(mx, my - 5 + wobble, mx + 14, my + wobble);
    ctx.stroke();
  }

  // Compass rose painted on the chart, off the main sailing lanes.
  drawCompassRose(ctx, 1000 - cam.x, 2200 - cam.y, 100, game.world.time * 0.02);

  // Sun glint: a slow golden shimmer that drifts across the water.
  const glintX = ((game.world.time * 12) % (W + 400)) - 200;
  const glint = ctx.createRadialGradient(glintX, 90, 4, glintX, 90, 180);
  glint.addColorStop(0, 'rgba(242, 183, 5, 0.20)');
  glint.addColorStop(1, 'rgba(242, 183, 5, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(glintX - 180, -40, 360, 260);
}

function drawCompassRose(ctx, x, y, r, drift) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(drift);
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.28)';
  ctx.fillStyle = 'rgba(242, 227, 192, 0.20)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(242, 227, 192, 0.5)';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 16);
  ctx.restore();
}

// ------------------------------------------------------- islands & ports

function drawIslandsAndPorts(ctx, game) {
  const cam = game.camera;
  for (const island of game.world.islands) {
    const x = island.x - cam.x;
    const y = island.y - cam.y;
    if (x < -260 || x > CONFIG.viewWidth + 260 || y < -260 || y > CONFIG.viewHeight + 260) continue;
    // Shallow water ring, then sand, then green heart.
    ctx.fillStyle = 'rgba(20, 96, 110, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, island.r + 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8d5a3';
    ctx.beginPath();
    ctx.arc(x, y, island.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5d8a4a';
    ctx.beginPath();
    ctx.arc(x, y, island.r * 0.72, 0, TAU);
    ctx.fill();
    // Palms: a trunk and five fronds, drawn as strokes.
    ctx.strokeStyle = '#3d5a2e';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const px = x + Math.cos(i * 1.9 + 1) * island.r * 0.4;
      const py = y + Math.sin(i * 2.3) * island.r * 0.35;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 14);
      ctx.stroke();
      for (let f = 0; f < 5; f++) {
        const fa = (f / 5) * TAU + i;
        ctx.beginPath();
        ctx.moveTo(px, py - 14);
        ctx.lineTo(px + Math.cos(fa) * 12, py - 14 + Math.sin(fa) * 6);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(43, 33, 24, 0.8)';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(island.name, x, y + island.r + 22);
  }

  for (const port of game.world.ports) {
    const x = port.x - cam.x;
    const y = port.y - cam.y;
    if (x < -260 || x > CONFIG.viewWidth + 260 || y < -260 || y > CONFIG.viewHeight + 260) continue;
    // Dock: wooden planks reaching into the water.
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 8, y - 8, 150, 16);
    ctx.strokeStyle = 'rgba(43, 33, 24, 0.6)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 19, y - 8);
      ctx.lineTo(x + i * 19, y + 8);
      ctx.stroke();
    }
    // Town: three rooftops and a flag.
    ctx.fillStyle = '#f2e3c0';
    ctx.fillRect(x - 70, y - 58, 46, 40);
    ctx.fillRect(x - 16, y - 66, 52, 48);
    ctx.fillRect(x + 42, y - 52, 40, 34);
    ctx.fillStyle = '#a34a2e';
    ctx.beginPath();
    ctx.moveTo(x - 70, y - 58);
    ctx.lineTo(x - 47, y - 78);
    ctx.lineTo(x - 24, y - 58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 66);
    ctx.lineTo(x + 10, y - 88);
    ctx.lineTo(x + 36, y - 66);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 42, y - 52);
    ctx.lineTo(x + 62, y - 70);
    ctx.lineTo(x + 82, y - 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 88);
    ctx.lineTo(x + 10, y - 112);
    ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 112);
    ctx.lineTo(x + 34, y - 106 + Math.sin(game.world.time * 3) * 2);
    ctx.lineTo(x + 10, y - 100);
    ctx.closePath();
    ctx.fill();
    // Port name on the chart.
    ctx.fillStyle = '#f2e3c0';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(port.name, x + 10, y + 34);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = 'rgba(242, 227, 192, 0.75)';
    ctx.fillText('⚓ dock: press E', x + 10, y + 52);
  }
}

// ---------------------------------------------------------------- plunder

function drawPlunder(ctx, game) {
  const cam = game.camera;
  for (const loot of game.plunder) {
    const x = loot.x - cam.x;
    const y = loot.y - cam.y + Math.sin(game.world.time * 2 + loot.x) * 3;
    if (x < -40 || x > CONFIG.viewWidth + 40 || y < -40 || y > CONFIG.viewHeight + 40) continue;
    // A floating barrel of gold, bobbing on the swell.
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 12, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 12, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = CONFIG.palette.gold;
    ctx.beginPath();
    ctx.arc(x - 4, y - 3, 4, 0, TAU);
    ctx.arc(x + 5, y + 2, 4, 0, TAU);
    ctx.arc(x + 1, y - 6, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e3c0';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`+${loot.gold}g`, x, y - 22);
  }
}

// -------------------------------------------------------------- cannon arcs

function drawCannonArcs(ctx, game) {
  if (game.state !== 'play' && game.state !== 'port') return;
  const cam = game.camera;
  const player = game.player;
  const aim = game.aimSide;
  for (const side of ['port', 'starboard']) {
    const arc = broadsideArc(player, side);
    const active = side === aim;
    ctx.save();
    ctx.translate(arc.x - cam.x, arc.y - cam.y);
    ctx.rotate(arc.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, arc.range, -arc.spread, arc.spread);
    ctx.closePath();
    ctx.fillStyle = active
      ? 'rgba(242, 183, 5, 0.10)'
      : 'rgba(242, 183, 5, 0.035)';
    ctx.fill();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = active ? 'rgba(242, 183, 5, 0.75)' : 'rgba(242, 183, 5, 0.25)';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, arc.range, -arc.spread, arc.spread);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // Enemy arcs, faint red, only when they are about to fire.
  for (const enemy of game.enemies) {
    if (enemy.dead || enemy.state !== 'broadside') continue;
    const arc = broadsideArc(enemy.ship, 'port');
    ctx.save();
    ctx.translate(arc.x - cam.x, arc.y - cam.y);
    ctx.rotate(arc.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, arc.range, -arc.spread, arc.spread);
    ctx.closePath();
    ctx.fillStyle = 'rgba(192, 57, 43, 0.10)';
    ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------- ships

function drawShips(ctx, game) {
  const cam = game.camera;
  for (const enemy of game.enemies) {
    if (enemy.dead) continue;
    drawShip(ctx, enemy.ship, enemy.kind, cam, game.world.time, false);
  }
  drawShip(ctx, game.player, 'player', cam, game.world.time, true);
  // Hull smoke when badly hurt.
  if (game.player.hull < 40 && game.state === 'play') {
    if (Math.random() < 0.3) {
      game.particles.list.push({
        kind: 'smoke',
        x: game.player.x + (Math.random() - 0.5) * 20,
        y: game.player.y + (Math.random() - 0.5) * 20,
        vx: 0, vy: -20, life: 1.2, maxLife: 1.2, size: 12,
      });
    }
  }
}

function drawShip(ctx, ship, kind, cam, time, isPlayer) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  if (x < -120 || x > CONFIG.viewWidth + 120 || y < -120 || y > CONFIG.viewHeight + 120) return;
  const sailColor = kind === 'player' ? '#2e2a33' : kind === 'frigate' ? '#f2e8d5' : '#7a1f1f';
  const trimColor = kind === 'player' ? '#c0392b' : kind === 'frigate' ? '#1f3a5f' : '#f2b705';
  const scale = kind === 'frigate' ? 1.25 : 1;

  // Wake: white water trailing the stern.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.heading);
  ctx.fillStyle = 'rgba(191, 232, 216, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-34 * scale, 0, 26 * scale * (0.4 + ship.speed / 200), 7 * scale, 0, 0, TAU);
  ctx.fill();

  // Hull: a long dark shape, bow to starboard (east) at heading 0.
  ctx.fillStyle = kind === 'player' ? '#3a2415' : '#4a3220';
  ctx.beginPath();
  ctx.moveTo(34 * scale, 0);
  ctx.quadraticCurveTo(18 * scale, -13 * scale, -22 * scale, -11 * scale);
  ctx.quadraticCurveTo(-32 * scale, 0, -22 * scale, 11 * scale);
  ctx.quadraticCurveTo(18 * scale, 13 * scale, 34 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Deck stripe and gun ports.
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24 * scale, 7 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1c1a1e';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * 14 * scale, -10 * scale, 2.2, 0, TAU);
    ctx.arc(i * 14 * scale, 10 * scale, 2.2, 0, TAU);
    ctx.fill();
  }

  // Sails: two masts, billowing canvas across the beam.
  const billow = Math.sin(time * 2.2 + x * 0.01) * 3;
  for (const mastX of [-8 * scale, 12 * scale]) {
    ctx.fillStyle = sailColor;
    ctx.beginPath();
    ctx.moveTo(mastX, -16 * scale);
    ctx.quadraticCurveTo(mastX - 6 * scale, 0, mastX, 16 * scale);
    ctx.quadraticCurveTo(mastX + 6 * scale + billow, 0, mastX, -16 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 227, 192, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mastX, -16 * scale);
    ctx.quadraticCurveTo(mastX + 6 * scale + billow, 0, mastX, 16 * scale);
    ctx.stroke();
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mastX - 18 * scale, 0);
    ctx.lineTo(mastX + 18 * scale, 0);
    ctx.stroke();
  }

  // Flag at the stern, waving.
  const wave = Math.sin(time * 5) * 3;
  ctx.fillStyle = trimColor;
  ctx.beginPath();
  ctx.moveTo(-30 * scale, -2);
  ctx.lineTo(-46 * scale, -8 + wave);
  ctx.lineTo(-46 * scale, 4 + wave);
  ctx.lineTo(-30 * scale, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Player marker: a small golden ring, so the eye finds its captain.
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(242, 183, 5, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 44 + Math.sin(time * 2) * 3, 0, TAU);
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ balls

function drawBalls(ctx, game) {
  const cam = game.camera;
  for (const ball of game.cannon.balls) {
    const x = ball.x - cam.x;
    const y = ball.y - cam.y;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - ball.vx * 0.03, y - ball.vy * 0.03);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, TAU);
    ctx.fill();
  }
}

// -------------------------------------------------------------- particles

function drawParticles(ctx, game) {
  const cam = game.camera;
  for (const p of game.particles.list) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const a = particleAlpha(p);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(138, 143, 150, ${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'fire') {
      ctx.fillStyle = `rgba(230, 120, 40, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'gold') {
      ctx.fillStyle = `rgba(242, 183, 5, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, TAU);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------- horizon sails

function drawHorizonSails(ctx, game) {
  const cam = game.camera;
  const { viewWidth: W, viewHeight: H } = CONFIG;
  for (const enemy of game.enemies) {
    if (enemy.dead) continue;
    const x = enemy.ship.x - cam.x;
    const y = enemy.ship.y - cam.y;
    if (x > -40 && x < W + 40 && y > -40 && y < H + 40) continue;
    // An enemy sail on the horizon: a small white triangle at the screen edge.
    const cx = clamp(x, 30, W - 30);
    const cy = clamp(y, 30, H - 76);
    const angle = Math.atan2(y - H / 2, x - W / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = enemy.kind === 'frigate' ? '#f2e8d5' : '#7a1f1f';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-9, 10);
    ctx.lineTo(9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 57, 43, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(enemy.kind === 'frigate' ? 'NAVY' : 'PIRATE', cx, cy + 26);
  }
}

// -------------------------------------------------------------------- HUD

function drawHud(ctx, game) {
  const { viewWidth: W } = CONFIG;
  const ledger = game.ledger;
  // Top bar: gold, hull, time, and the voyage goal.
  ctx.fillStyle = 'rgba(20, 26, 30, 0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = CONFIG.palette.gold;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🪙 ${ledger.gold} gold`, 18, 24);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`of ${CONFIG.goldTarget} to become a legend`, 170, 24);
  // Hull bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 470, 14, 180, 18);
  ctx.fillStyle = game.player.hull > 50 ? '#5d8a4a' : game.player.hull > 25 ? '#d98a2b' : '#c0392b';
  ctx.fillRect(W - 470, 14, 180 * clamp(game.player.hull / game.player.maxHull, 0, 1), 18);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HULL ${Math.ceil(game.player.hull)}`, W - 380, 24);
  // Voyage clock.
  const mins = Math.floor(game.timeLeft / 60);
  const secs = Math.floor(game.timeLeft % 60);
  ctx.fillStyle = game.timeLeft < 60 ? '#e06a4d' : '#f2e3c0';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, W - 250, 24);
  drawWindCompass(ctx, game, W - 130, 24);

  drawCrewPanel(ctx, game);
  drawMinimap(ctx, game);
  drawMessages(ctx, game);
  if (game.state === 'play') {
    ctx.fillStyle = 'rgba(242, 227, 192, 0.75)';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('W/S sails · A/D helm · mouse aims · click fires · E dock · P pause · M sound', 18, CONFIG.viewHeight - 14);
    if (game.nearPort) {
      ctx.fillStyle = CONFIG.palette.gold;
      ctx.font = 'bold 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚓ Press E to dock at ${game.nearPort.name}`, W / 2, 78);
    }
    if (game.cannon.reload > 0) {
      ctx.fillStyle = 'rgba(242, 227, 192, 0.8)';
      ctx.font = '14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Loading guns… ${game.cannon.reload.toFixed(1)}s`, W / 2, 102);
    }
  }
}

function drawWindCompass(ctx, game, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(242, 227, 192, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.stroke();
  // The arrow points where the wind blows toward.
  ctx.rotate(game.world.windDir);
  ctx.fillStyle = '#f2e3c0';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -5);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#f2e3c0';
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`wind ${Math.round(game.world.windStrength * 10)}`, cx + 24, cy + 4);
}

function drawCrewPanel(ctx, game) {
  const ledger = game.ledger;
  const x = 14;
  const y = 60;
  const w = 218;
  const cargoLines = Object.entries(ledger.cargo).length;
  const h = 132 + cargoLines * 20;
  ctx.fillStyle = 'rgba(20, 26, 30, 0.78)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = CONFIG.palette.parchment;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚓ CREW & CARGO', x + 12, y + 18);
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`👥 Crew ${ledger.crew}/${ledger.maxCrew}`, x + 12, y + 44);
  ctx.fillText(`🔫 Guns tier ${ledger.cannonTier} (${['3', '4', '6'][ledger.cannonTier]} balls)`, x + 12, y + 66);
  const used = cargoUsed(ledger);
  ctx.fillText(`📦 Hold ${used}/${ledger.holdCapacity}`, x + 12, y + 88);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 12, y + 100, w - 24, 8);
  ctx.fillStyle = CONFIG.palette.gold;
  ctx.fillRect(x + 12, y + 100, (w - 24) * clamp(used / ledger.holdCapacity, 0, 1), 8);
  let lineY = y + 122;
  for (const good of CONFIG.goods) {
    const n = ledger.cargo[good.id] ?? 0;
    if (n <= 0) continue;
    ctx.fillStyle = '#f2e3c0';
    ctx.fillText(`${good.icon} ${good.name} × ${n}`, x + 12, lineY);
    lineY += 20;
  }
  if (cargoLines === 0) {
    ctx.fillStyle = 'rgba(242, 227, 192, 0.6)';
    ctx.fillText('Hold empty — trade at a port!', x + 12, lineY);
  }
}

function drawMinimap(ctx, game) {
  const mw = 220;
  const mh = 158;
  const x = CONFIG.viewWidth - mw - 14;
  const y = CONFIG.viewHeight - mh - 14;
  ctx.fillStyle = 'rgba(20, 26, 30, 0.72)';
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.35)';
  ctx.stroke();
  const sx = mw / CONFIG.worldWidth;
  const sy = mh / CONFIG.worldHeight;
  for (const island of game.world.islands) {
    ctx.fillStyle = '#5d8a4a';
    ctx.beginPath();
    ctx.arc(x + island.x * sx, y + island.y * sy, Math.max(3, island.r * sx), 0, TAU);
    ctx.fill();
  }
  for (const port of game.world.ports) {
    ctx.fillStyle = CONFIG.palette.gold;
    ctx.beginPath();
    ctx.arc(x + port.x * sx, y + port.y * sy, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e3c0';
    ctx.font = '10px Georgia, serif';
    const labelX = x + port.x * sx;
    const labelY = y + port.y * sy + 3;
    if (labelX > x + mw - 78) {
      ctx.textAlign = 'right';
      ctx.fillText(port.name, labelX - 7, labelY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(port.name, labelX + 7, labelY);
    }
  }
  for (const enemy of game.enemies) {
    if (enemy.dead) continue;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(x + enemy.ship.x * sx, y + enemy.ship.y * sy, 4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = CONFIG.palette.gold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 7, 0, TAU);
  ctx.stroke();
  // Wind arrow on the chart.
  ctx.save();
  ctx.translate(x + 18, y + 18);
  ctx.rotate(game.world.windDir);
  ctx.fillStyle = '#f2e3c0';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMessages(ctx, game) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let y = CONFIG.viewHeight - 96;
  const now = game.world.time;
  for (const msg of game.messages.slice(-4)) {
    const age = now - msg.t;
    if (age > 6) continue;
    const alpha = clamp(1 - (age - 4) / 2, 0, 1);
    ctx.fillStyle = `rgba(242, 227, 192, ${alpha})`;
    ctx.font = '15px Georgia, serif';
    ctx.fillText(msg.text, 18, y);
    y -= 22;
  }
}

// ------------------------------------------------------------- trade panel

/** The trade panel's layout: panel rect and every clickable button. */
export function layoutTradePanel(game) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  const panel = { x: W / 2 - 330, y: H / 2 - 260, w: 660, h: 520 };
  const buttons = [];
  const port = game.dockedPort;
  let rowY = panel.y + 150;
  for (const good of CONFIG.goods) {
    buttons.push({ id: `buy:${good.id}`, label: `Buy 1`, x: panel.x + 430, y: rowY - 11, w: 64, h: 22 });
    buttons.push({ id: `buy5:${good.id}`, label: `Buy 5`, x: panel.x + 500, y: rowY - 11, w: 64, h: 22 });
    buttons.push({ id: `sell:${good.id}`, label: `Sell all`, x: panel.x + 570, y: rowY - 11, w: 70, h: 22 });
    rowY += 34;
  }
  const crewY = panel.y + 330;
  buttons.push({ id: 'hire', label: 'Hire 2 sailors (24g)', x: panel.x + 24, y: crewY, w: 190, h: 30 });
  buttons.push({ id: 'repair', label: 'Repair hull (1g / point)', x: panel.x + 230, y: crewY, w: 210, h: 30 });
  buttons.push({ id: 'cannon', label: `More guns (${game.ledger.cannonTier < 2 ? [60, 120][game.ledger.cannonTier] + 'g' : 'MAX'})`, x: panel.x + 24, y: crewY + 40, w: 190, h: 30 });
  buttons.push({ id: 'hold', label: 'Bigger hold (70g)', x: panel.x + 230, y: crewY + 40, w: 210, h: 30 });
  buttons.push({ id: 'sail', label: '⚓ Set sail', x: panel.x + 220, y: panel.y + 462, w: 220, h: 36 });
  return { panel, buttons, port };
}

function drawTradePanel(ctx, game) {
  const { panel, buttons } = layoutTradePanel(game);
  const port = game.dockedPort;
  const ledger = game.ledger;
  ctx.fillStyle = 'rgba(10, 14, 16, 0.6)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.fillStyle = CONFIG.palette.parchment;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 3;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 12);
  ctx.stroke();
  ctx.fillStyle = CONFIG.palette.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`⚓ ${port.name}`, panel.x + 24, panel.y + 34);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = 'rgba(43, 33, 24, 0.8)';
  ctx.fillText(port.blurb, panel.x + 24, panel.y + 62);
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = CONFIG.palette.ink;
  ctx.fillText(`Gold: ${ledger.gold}  ·  Crew: ${ledger.crew}/${ledger.maxCrew}  ·  Hold: ${cargoUsed(ledger)}/${ledger.holdCapacity}`, panel.x + 24, panel.y + 94);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Good', panel.x + 24, panel.y + 126);
  ctx.fillText('Buys at', panel.x + 150, panel.y + 126);
  ctx.fillText('Sells at', panel.x + 250, panel.y + 126);
  ctx.fillText('You hold', panel.x + 350, panel.y + 126);
  let rowY = panel.y + 150;
  for (const good of CONFIG.goods) {
    const buyPrice = buyPriceAt(port, good);
    const sellPrice = priceAt(port, good);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = CONFIG.palette.ink;
    ctx.fillText(`${good.icon} ${good.name}`, panel.x + 24, rowY);
    ctx.fillText(`${buyPrice}g`, panel.x + 150, rowY);
    ctx.fillStyle = port.buys === good.id ? '#1d6b34' : CONFIG.palette.ink;
    ctx.fillText(`${sellPrice}g${port.buys === good.id ? ' ★' : ''}`, panel.x + 250, rowY);
    ctx.fillStyle = CONFIG.palette.ink;
    ctx.fillText(`${ledger.cargo[good.id] ?? 0}`, panel.x + 350, rowY);
    rowY += 34;
  }
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(43, 33, 24, 0.75)';
  ctx.fillText('★ marks the good this port pays dearly for. Buy cheap where it is sold, sell dear where it is wanted.', panel.x + 24, panel.y + 300);
  for (const b of buttons) {
    const disabled = b.id === 'cannon' && ledger.cannonTier >= 2;
    ctx.fillStyle = b.id === 'sail' ? '#1d6b34' : disabled ? 'rgba(43,33,24,0.25)' : '#2b2118';
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.fillStyle = '#f2e3c0';
    ctx.font = b.id === 'sail' ? 'bold 18px Georgia, serif' : '13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ title

function drawTitle(ctx, game) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  ctx.fillStyle = 'rgba(10, 20, 26, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = CONFIG.palette.parchment;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('BLACKTIDE', W / 2, 168);
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillStyle = CONFIG.palette.gold;
  ctx.fillText('— A Pirate\'s Fortune —', W / 2, 222);
  ctx.fillStyle = CONFIG.palette.parchment;
  ctx.font = '17px Georgia, serif';
  const lines = [
    'Six minutes. Three ports. One sea full of sails that want your gold.',
    'Trade rum, silk, spice and timber — or take it all at cannon-point.',
    'Mind the wind: she decides how fast you sail, and how fast they do.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 292 + i * 30));
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = CONFIG.palette.gold;
  ctx.fillText('W/S set sails · A/D helm · mouse aims the broadside · click or SPACE fires · E docks at a port', W / 2, 402);
  ctx.fillStyle = CONFIG.palette.parchment;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Reach 600 gold before the voyage ends. Sink navy frigates and rival corsairs for plunder.', W / 2, 432);
  ctx.fillText('Cargo slows you. Guns slow you. Crew makes you faster. Choose.', W / 2, 458);
  const pulse = 0.6 + 0.4 * Math.sin(game.world.time * 3);
  ctx.fillStyle = `rgba(242, 183, 5, ${pulse})`;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('▶  CLICK TO SET SAIL', W / 2, 540);
  ctx.fillStyle = 'rgba(242, 227, 192, 0.7)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Best with sound on · M mutes · P pauses', W / 2, 586);
}

// -------------------------------------------------------------- game over

function drawGameOver(ctx, game) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  ctx.fillStyle = 'rgba(10, 14, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (game.won) {
    ctx.fillStyle = CONFIG.palette.gold;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('🏴‍☠️ PIRATE LEGEND 🏴‍☠️', W / 2, 240);
    ctx.fillStyle = CONFIG.palette.parchment;
    ctx.font = '22px Georgia, serif';
    ctx.fillText('Six hundred gold and the whole charted sea knows your name.', W / 2, 310);
  } else {
    ctx.fillStyle = '#e06a4d';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(game.overReason === 'sunk' ? 'TO THE BRINY DEEP' : 'THE VOYAGE ENDS', W / 2, 240);
    ctx.fillStyle = CONFIG.palette.parchment;
    ctx.font = '22px Georgia, serif';
    ctx.fillText(
      game.overReason === 'sunk'
        ? 'Your hull gave out under the guns. The sea keeps your gold.'
        : `Time ran out with ${game.ledger.gold} gold — ${CONFIG.goldTarget} would have made you a legend.`,
      W / 2,
      310,
    );
  }
  const ledger = game.ledger;
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = CONFIG.palette.parchment;
  ctx.fillText(`Gold: ${ledger.gold}  ·  Ships sunk: ${ledger.shipsSunk}  ·  Traded: ${ledger.traded}g  ·  Plundered: ${ledger.plundered}g`, W / 2, 380);
  const pulse = 0.6 + 0.4 * Math.sin(game.world.time * 3);
  ctx.fillStyle = `rgba(242, 183, 5, ${pulse})`;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Press R to sail again', W / 2, 460);
}

// ---------------------------------------------------------------- helpers

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Rendering: a frozen millpond rink at dusk — wooden boards, string
// lights, pines beyond the sheet — drawn top-down so the house, both
// teams' stones, the brush trail and the scoreboard read at a glance.

import { HOUSE, SHEET, SPEED_MAX, SPEED_MIN, STONE_R, TEAMS, VIEW, WEIGHTS, weightNameForSpeed } from './config.js';
import { distanceToButton, inHouse } from './match.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
let iceLayer = null;

// Deterministic speckle so the ice looks the same every load.
function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function buildIceLayer() {
  const c = document.createElement('canvas');
  c.width = VIEW.width; c.height = VIEW.height;
  const g = c.getContext('2d');
  const rnd = seededRandom(20261229);

  // Dusk beyond the boards.
  const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1d2b3a');
  sky.addColorStop(0.5, '#27394a');
  sky.addColorStop(1, '#16222e');
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  // Pine silhouettes crowding the pond.
  g.fillStyle = '#101c26';
  for (let x = -10; x < VIEW.width + 20; x += 26 + rnd() * 30) {
    pineTree(g, x, 66 + rnd() * 14, 34 + rnd() * 30);
    pineTree(g, x + 14, VIEW.height - 52 + rnd() * 10, 30 + rnd() * 26);
  }

  // Wooden boards around the sheet.
  g.fillStyle = '#5a4030';
  roundRect(g, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  g.fill();
  g.fillStyle = '#6d4f39';
  roundRect(g, SHEET.left - 8, SHEET.top - 8, SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 16, 14);
  g.fill();
  g.strokeStyle = 'rgba(40,26,16,0.55)';
  g.lineWidth = 2;
  for (let x = SHEET.left; x < SHEET.right; x += 92) {
    g.beginPath(); g.moveTo(x, SHEET.top - 8); g.lineTo(x, SHEET.top); g.stroke();
    g.beginPath(); g.moveTo(x, SHEET.bottom); g.lineTo(x, SHEET.bottom + 8); g.stroke();
  }

  // The ice itself.
  const ice = g.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, '#dcebf2');
  ice.addColorStop(0.5, '#eef6fa');
  ice.addColorStop(1, '#d4e6ef');
  g.fillStyle = ice;
  g.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Pebble speckle and old skate scratches.
  for (let i = 0; i < 2600; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,180,200,0.35)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  g.strokeStyle = 'rgba(160,190,210,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    const len = 20 + rnd() * 90;
    const a = (rnd() - 0.5) * 0.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }

  // Painted lines: hog line, tee line, back line, centre line.
  g.fillStyle = 'rgba(199,80,43,0.75)';
  g.fillRect(SHEET.hogX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
  g.fillRect(SHEET.backX - 2, SHEET.top, 4, SHEET.bottom - SHEET.top);
  g.fillStyle = 'rgba(14,124,134,0.5)';
  g.fillRect(SHEET.left, SHEET.centreY - 1.5, SHEET.right - SHEET.left, 3);
  g.fillRect(SHEET.houseX - 1.5, SHEET.top, 3, SHEET.bottom - SHEET.top);

  // The house: teal, cream, rust, cream, gold button.
  ring(g, HOUSE.outer, '#0e7c86');
  ring(g, HOUSE.middle, '#f4eedd');
  ring(g, HOUSE.inner, '#c7502b');
  ring(g, HOUSE.button + 12, '#f4eedd');
  ring(g, HOUSE.button, '#e3a81c');
  g.strokeStyle = 'rgba(30,50,60,0.35)';
  g.lineWidth = 2;
  for (const r of [HOUSE.outer, HOUSE.middle, HOUSE.inner, HOUSE.button + 12]) {
    g.beginPath(); g.arc(SHEET.houseX, SHEET.centreY, r, 0, Math.PI * 2); g.stroke();
  }

  // The hack, and a painted goose taking off down the centre line.
  g.fillStyle = '#33424e';
  roundRect(g, SHEET.hackX - 26, SHEET.centreY - 16, 14, 32, 4); g.fill();
  drawGooseMark(g, 430, SHEET.centreY, 64, 'rgba(14,124,134,0.28)');

  // Faint delivery-end rings and a shaded guard zone, painted under the ice.
  g.strokeStyle = 'rgba(14,124,134,0.16)';
  g.lineWidth = 10;
  g.beginPath(); g.arc(250, SHEET.centreY, 120, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(199,80,43,0.14)';
  g.beginPath(); g.arc(250, SHEET.centreY, 66, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(14,124,134,0.07)';
  g.fillRect(SHEET.hogX, SHEET.top, SHEET.houseX - HOUSE.outer - SHEET.hogX, SHEET.bottom - SHEET.top);
  g.save();
  g.translate(SHEET.hogX + 26, SHEET.centreY);
  g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(8,84,92,0.55)';
  g.font = `800 16px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('GUARD ZONE', 0, 0);
  g.restore();
  g.fillStyle = 'rgba(143,52,24,0.65)';
  g.font = `800 15px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('HOG LINE', SHEET.hogX, SHEET.top + 24);

  // Painted lettering on the ice, in the spirit of the sport.
  g.fillStyle = 'rgba(8,84,92,0.72)';
  g.font = `800 19px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('GRANITE GEESE CURLING CLUB · THE MILLPOND', SHEET.left + 14, SHEET.top + 30);
  g.textAlign = 'right';
  g.fillStyle = 'rgba(143,52,24,0.72)';
  g.fillText('SWEEP HARD · BE KIND', SHEET.right - 14, SHEET.bottom - 16);

  // String lights along both boards.
  for (let x = SHEET.left + 30; x < SHEET.right; x += 64) {
    bulb(g, x, SHEET.top - 20, x % 128 === 30 ? '#ffd98a' : '#ffb37a');
    bulb(g, x + 32, SHEET.bottom + 20, x % 128 === 30 ? '#ffb37a' : '#ffd98a');
  }
  return c;
}

function pineTree(g, x, baseY, h) {
  g.beginPath();
  g.moveTo(x, baseY - h);
  g.lineTo(x - h * 0.32, baseY);
  g.lineTo(x + h * 0.32, baseY);
  g.closePath();
  g.fill();
}

function bulb(g, x, y, colour) {
  const glow = g.createRadialGradient(x, y, 0, x, y, 16);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff3d6';
  g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
}

function ring(g, r, colour) {
  g.fillStyle = colour;
  g.beginPath(); g.arc(SHEET.houseX, SHEET.centreY, r, 0, Math.PI * 2); g.fill();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// A simple goose in flight, the club mark.
function drawGooseMark(g, x, y, size, colour) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = colour;
  g.lineWidth = size * 0.14;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-size, size * 0.25);
  g.quadraticCurveTo(-size * 0.35, -size * 0.55, 0, 0);
  g.quadraticCurveTo(size * 0.35, -size * 0.55, size, size * 0.25);
  g.stroke();
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(size * 0.25, -size * 0.2, size * 0.55, -size * 0.42);
  g.stroke();
  g.restore();
}

export function drawScene(g, game, time) {
  if (!iceLayer) iceLayer = buildIceLayer();
  g.drawImage(iceLayer, 0, 0);
  drawBrushTrail(g, game);
  drawStoneTrail(g, game);
  if (game.phase === 'aim' && game.predicted) drawPrediction(g, game);
  for (const s of game.match.stones) if (!s.removed) drawStone(g, s, game);
  for (const impact of game.impacts || []) {
    const t = impact.age / 0.45;
    g.strokeStyle = `rgba(227,168,28,${1 - t})`;
    g.lineWidth = 3.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r0 = 12 + t * 26;
      g.beginPath();
      g.moveTo(impact.x + Math.cos(a) * r0, impact.y + Math.sin(a) * r0);
      g.lineTo(impact.x + Math.cos(a) * (r0 + 11), impact.y + Math.sin(a) * (r0 + 11));
      g.stroke();
    }
  }
  if (game.delivered && !game.delivered.removed && game.phase === 'sliding') {
    drawSweepers(g, game, time);
  }
  if (game.phase === 'aim') drawAimStone(g, game, time);
  drawScoreboard(g, game);
  drawControlBar(g, game);
  if (game.banner) drawBanner(g, game);
  if (game.phase === 'title') drawTitle(g, game);
  if (game.phase === 'matchEnd') drawMatchEnd(g, game);
  if (game.showHelp) drawHelp(g);
}

// The swept lane: broad pale strokes where the brushes have been, fading
// slowly. This is the visible evidence that sweeping bent the line.
function drawBrushTrail(g, game) {
  for (const mark of game.brushTrail) {
    const alpha = Math.max(0, 0.42 - mark.age * 0.038);
    if (alpha <= 0) continue;
    g.save();
    g.translate(mark.x, mark.y);
    g.rotate(mark.angle);
    // A soft melted lane, then the individual brush strokes across it.
    g.fillStyle = `rgba(255,255,255,${alpha * 0.55})`;
    roundRect(g, -20, -23, 40, 46, 12);
    g.fill();
    g.strokeStyle = `rgba(255,255,255,${alpha})`;
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(-13, i * 9);
      g.lineTo(13, i * 9 + (i % 2 ? 6 : -6));
      g.stroke();
    }
    g.strokeStyle = `rgba(14,124,134,${alpha * 0.6})`;
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-15, -22); g.lineTo(15, 22); g.stroke();
    g.restore();
  }
}

function drawStoneTrail(g, game) {
  if (game.stoneTrail.length < 2) return;
  g.strokeStyle = 'rgba(70,110,130,0.45)';
  g.lineWidth = 3;
  g.setLineDash([2, 7]);
  g.beginPath();
  g.moveTo(game.stoneTrail[0].x, game.stoneTrail[0].y);
  for (const p of game.stoneTrail) g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
}

function drawPrediction(g, game) {
  const { path, rest, contact } = game.predicted;
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const t = i / Math.max(1, path.length - 1);
    g.fillStyle = `rgba(255,255,255,${0.35 + t * 0.6})`;
    g.beginPath(); g.arc(p.x, p.y, 3.5 + t * 2.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(14,84,92,0.8)';
    g.lineWidth = 1.4;
    g.stroke();
  }
  if (contact) {
    g.strokeStyle = '#c7502b';
    g.lineWidth = 4;
    const r = 13;
    g.beginPath();
    g.moveTo(contact.x - r, contact.y - r); g.lineTo(contact.x + r, contact.y + r);
    g.moveTo(contact.x + r, contact.y - r); g.lineTo(contact.x - r, contact.y + r);
    g.stroke();
  } else if (rest) {
    g.strokeStyle = 'rgba(14,124,134,0.95)';
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath(); g.arc(rest.x, rest.y, STONE_R + 3, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
  }
}

export function drawStone(g, s, game) {
  const team = TEAMS[s.team];
  const counting = game.countingIds && game.countingIds.has(s.id);
  g.save();
  g.translate(s.x, s.y);
  // Shadow, granite body, coloured band.
  g.fillStyle = 'rgba(30,50,65,0.30)';
  g.beginPath(); g.ellipse(3, 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2); g.fill();
  const body = g.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#d7e1e7');
  body.addColorStop(0.65, '#9db0ba');
  body.addColorStop(1, '#5d707a');
  g.fillStyle = body;
  g.beginPath(); g.arc(0, 0, STONE_R, 0, Math.PI * 2); g.fill();
  // The team's colour is the stone's face, so sides read at a glance.
  g.fillStyle = team.stone;
  g.beginPath(); g.arc(0, 0, STONE_R - 3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = team.stoneDark;
  g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, STONE_R - 3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.beginPath(); g.ellipse(-5, -7, 7, 4, -0.6, 0, Math.PI * 2); g.fill();
  // Handle, turned by the stone's spin, lettered for its team.
  g.rotate(s.angle);
  g.fillStyle = team.handle;
  roundRect(g, -12, -5, 24, 10, 5); g.fill();
  g.strokeStyle = 'rgba(30,40,45,0.5)';
  g.lineWidth = 1.5;
  roundRect(g, -12, -5, 24, 10, 5); g.stroke();
  g.fillStyle = team.stoneDark;
  g.font = `900 11px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(team.short, 0, 0.5);
  g.textBaseline = 'alphabetic';
  g.restore();
  if (counting) {
    g.strokeStyle = '#e3a81c';
    g.lineWidth = 3.5;
    g.beginPath(); g.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2); g.stroke();
  }
  if (game.delivered === s && game.phase === 'sliding') {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(s.x, s.y, STONE_R + 4, 0, Math.PI * 2); g.stroke();
  }
}

function drawAimStone(g, game, time) {
  const bob = Math.sin(time * 2.4) * 1.5;
  const ghost = {
    team: game.turnTeam, x: SHEET.hackX, y: SHEET.centreY + bob,
    angle: game.aim.spin * 0.5, id: 'aim',
  };
  drawStone(g, ghost, game);
  // Broom line from the hack showing the release direction.
  g.strokeStyle = 'rgba(14,124,134,0.65)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(SHEET.hackX + 24, SHEET.centreY);
  g.lineTo(SHEET.hackX + 24 + Math.cos(game.aim.angle) * 74,
           SHEET.centreY + Math.sin(game.aim.angle) * 74);
  g.stroke();
}

// Two sweepers, top-down: shoulders, head, broom handle to a brush head
// that scrubs side to side ahead of the stone while sweeping.
function drawSweepers(g, game, time) {
  const s = game.delivered;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < 8) return;
  const ux = s.vx / speed;
  const uy = s.vy / speed;
  const px = -uy;
  const py = ux;
  const team = TEAMS[s.team];
  for (const side of [-1, 1]) {
    const scrub = game.sweeping ? Math.sin(time * 26 + side * 2) * 15 : side * 6;
    const brushX = s.x + ux * 34 + px * (side * 20 + scrub * 0.4);
    const brushY = s.y + uy * 34 + py * (side * 20 + scrub * 0.4);
    const bodyX = s.x + ux * 6 + px * side * 44;
    const bodyY = s.y + uy * 6 + py * side * 44;
    // Broom handle.
    g.strokeStyle = '#7a5a3a';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(bodyX, bodyY); g.lineTo(brushX, brushY); g.stroke();
    // Brush head with bristles.
    g.save();
    g.translate(brushX, brushY);
    g.rotate(Math.atan2(uy, ux));
    g.fillStyle = team.stone;
    roundRect(g, -7, -21, 14, 42, 6); g.fill();
    g.strokeStyle = 'rgba(244,233,207,0.95)';
    g.lineWidth = 2.5;
    for (let i = -17; i <= 17; i += 5) {
      g.beginPath(); g.moveTo(5, i); g.lineTo(13, i + 2); g.stroke();
    }
    g.restore();
    // Shoulders and head.
    g.fillStyle = team.stoneDark;
    g.beginPath(); g.ellipse(bodyX, bodyY, 17, 13, Math.atan2(uy, ux), 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8c39a';
    g.beginPath(); g.arc(bodyX + ux * 5, bodyY + uy * 5, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = team.stone;
    g.beginPath(); g.arc(bodyX + ux * 5, bodyY + uy * 5, 7.5, Math.PI, Math.PI * 2); g.fill();
  }
  if (game.sweeping) {
    g.fillStyle = 'rgba(8,84,92,0.88)';
    roundRect(g, s.x - 62, s.y - 78, 124, 30, 15);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 18px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('SWEEPING!', s.x, s.y - 57);
  }
}

// Wooden club scoreboard across the top: end, hammer and score, always on.
function drawScoreboard(g, game) {
  const m = game.match;
  g.fillStyle = '#3d2b1d';
  g.fillRect(0, 0, VIEW.width, 64);
  g.fillStyle = '#543c28';
  g.fillRect(0, 60, VIEW.width, 4);

  g.textBaseline = 'middle';
  g.fillStyle = '#f4e9cf';
  g.font = `900 25px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('GRANITE GEESE', 22, 33);

  // Team scores with hammer marker.
  for (let t = 0; t < 2; t++) {
    const x = 330 + t * 300;
    g.fillStyle = TEAMS[t].stone;
    roundRect(g, x, 12, 268, 40, 9); g.fill();
    g.fillStyle = TEAMS[t].ink;
    g.font = `900 24px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(TEAMS[t].name, x + 16, 33);
    g.font = `900 34px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(String(m.score[t]), x + 252, 34);
    if (m.hammer === t) {
      g.font = `900 15px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = '#ffd98a';
      g.fillText('⚒ HAMMER', x + 118, 33);
    }
  }

  g.fillStyle = '#f4e9cf';
  g.font = `900 25px ${FONT}`;
  g.textAlign = 'right';
  const endLabel = m.extraEnd && m.end > 4 ? `EXTRA END` : `END ${m.end} / ${m.endsTotal}`;
  g.fillText(endLabel, VIEW.width - 22, 33);
  g.textBaseline = 'alphabetic';
}

function drawControlBar(g, game) {
  const y0 = 632;
  g.fillStyle = '#22303d';
  g.fillRect(0, y0, VIEW.width, VIEW.height - y0);
  g.fillStyle = '#31465a';
  g.fillRect(0, y0, VIEW.width, 3);

  // Stones still to throw, as pips for each side.
  const left = game.stonesLeft || [0, 0];
  for (let t = 0; t < 2; t++) {
    const x = 22 + t * 190;
    g.fillStyle = TEAMS[t].ink;
    g.font = `800 15px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(`${TEAMS[t].name} TO THROW`, x, y0 + 26);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i < left[t] ? TEAMS[t].stone : 'rgba(255,255,255,0.14)';
      g.beginPath(); g.arc(x + 12 + i * 27, y0 + 52, 10, 0, Math.PI * 2); g.fill();
      if (i < left[t]) {
        g.fillStyle = TEAMS[t].handle;
        g.fillRect(x + 5 + i * 27, y0 + 50, 14, 4);
      }
    }
  }

  // Weight meter with the named weights marked.
  const mx = 440, mw = 430, my = y0 + 36;
  g.fillStyle = '#f4e9cf';
  g.font = `800 15px ${FONT}`;
  g.textAlign = 'left';
  const weight = weightNameForSpeed(game.aim.speed);
  g.fillText(`WEIGHT: ${weight.name} — ${weight.hint}`, mx, y0 + 24);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(g, mx, my, mw, 16, 8); g.fill();
  const frac = (game.aim.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN);
  const grad = g.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#0e7c86');
  grad.addColorStop(0.55, '#e3a81c');
  grad.addColorStop(1, '#c7502b');
  g.fillStyle = grad;
  roundRect(g, mx, my, Math.max(16, mw * frac), 16, 8); g.fill();
  g.font = `700 11px ${FONT}`;
  g.fillStyle = 'rgba(244,233,207,0.85)';
  const shortNames = { GUARD: 'GUARD', DRAW: 'DRAW', 'FIRM DRAW': 'FIRM', HIT: 'HIT', PEEL: 'PEEL' };
  for (const w of WEIGHTS) {
    const wx = mx + ((w.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * mw;
    g.fillRect(wx - 1, my - 4, 2, 24);
    g.textAlign = 'center';
    g.fillText(shortNames[w.name] || w.name, wx, my + 32);
  }

  // Turn (curl) indicator and brush vigour.
  const cx = 920;
  g.textAlign = 'left';
  g.fillStyle = '#f4e9cf';
  g.font = `800 15px ${FONT}`;
  const turnText = game.aim.spin > 0 ? 'TURN ↷ curls down-sheet' : 'TURN ↶ curls up-sheet';
  g.fillText(turnText, cx, y0 + 24);
  g.fillText('BRUSH VIGOUR', cx, y0 + 52);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(g, cx + 128, y0 + 40, 150, 13, 6); g.fill();
  g.fillStyle = game.sweepVigor > 0.25 ? '#7fd1c0' : '#e3a81c';
  roundRect(g, cx + 128, y0 + 40, Math.max(10, 150 * game.sweepVigor), 13, 6); g.fill();

  // The skip's call / status line.
  g.fillStyle = '#ffd98a';
  g.font = `800 17px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(game.message || '', 22, y0 + 82);
  g.fillStyle = 'rgba(244,233,207,0.75)';
  g.font = `600 14px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(game.controlsHint || '', VIEW.width - 22, y0 + 82);
}

function drawBanner(g, game) {
  const b = game.banner;
  g.save();
  g.globalAlpha = Math.min(1, b.life);
  g.fillStyle = 'rgba(24,36,46,0.88)';
  roundRect(g, VIEW.width / 2 - 330, 150, 660, 104, 16); g.fill();
  g.strokeStyle = '#e3a81c';
  g.lineWidth = 3;
  roundRect(g, VIEW.width / 2 - 330, 150, 660, 104, 16); g.stroke();
  g.fillStyle = '#f4e9cf';
  g.font = `900 40px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(b.title, VIEW.width / 2, 202);
  g.font = `700 20px ${FONT}`;
  g.fillStyle = '#ffd98a';
  g.fillText(b.sub || '', VIEW.width / 2, 234);
  g.restore();
}

function drawTitle(g, game) {
  g.fillStyle = 'rgba(18,28,38,0.55)';
  g.fillRect(0, 64, VIEW.width, VIEW.height - 64);
  g.fillStyle = 'rgba(29,43,58,0.94)';
  roundRect(g, VIEW.width / 2 - 400, 128, 800, 430, 22); g.fill();
  g.strokeStyle = '#e3a81c'; g.lineWidth = 3;
  roundRect(g, VIEW.width / 2 - 400, 128, 800, 430, 22); g.stroke();
  drawGooseMark(g, VIEW.width / 2, 205, 58, '#7fd1c0');
  g.textAlign = 'center';
  g.fillStyle = '#f4e9cf';
  g.font = `900 58px ${FONT}`;
  g.fillText('GRANITE GEESE', VIEW.width / 2, 292);
  g.font = `700 21px ${FONT}`;
  g.fillStyle = '#ffd98a';
  g.fillText('Curling on the frozen millpond — Geese vs Foxes, four ends', VIEW.width / 2, 328);
  g.fillStyle = '#dfe9ee';
  g.font = `600 19px ${FONT}`;
  const lines = [
    'Mouse aims · wheel or ↑↓ sets the weight · Q / E chooses the turn',
    'SPACE or click delivers · hold SPACE to sweep and bend the line',
    'Closest stone to the gold button scores. Hammer throws last.',
    `Difficulty: ${game.difficultyName}  (T to change)   ·   M sound ${game.muted ? 'off' : 'on'}`,
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 376 + i * 34));
  g.fillStyle = '#7fd1c0';
  g.font = `900 26px ${FONT}`;
  g.fillText('Press SPACE or click to take the ice', VIEW.width / 2, 532);
}

function drawMatchEnd(g, game) {
  const m = game.match;
  g.fillStyle = 'rgba(18,28,38,0.55)';
  g.fillRect(0, 64, VIEW.width, VIEW.height - 64);
  g.fillStyle = 'rgba(29,43,58,0.95)';
  roundRect(g, VIEW.width / 2 - 360, 150, 720, 380, 22); g.fill();
  g.strokeStyle = '#e3a81c'; g.lineWidth = 3;
  roundRect(g, VIEW.width / 2 - 360, 150, 720, 380, 22); g.stroke();
  g.textAlign = 'center';
  const winner = TEAMS[m.winner];
  g.fillStyle = '#f4e9cf';
  g.font = `900 46px ${FONT}`;
  g.fillText(`${winner.name} TAKE THE POND`, VIEW.width / 2, 228);
  g.font = `900 64px ${FONT}`;
  g.fillText(`${m.score[0]} — ${m.score[1]}`, VIEW.width / 2, 302);
  // End-by-end line score, the way a club board keeps it.
  g.font = `800 20px ${FONT}`;
  m.endScores.forEach((line, i) => {
    const x = VIEW.width / 2 - (m.endScores.length - 1) * 44 + i * 88;
    g.fillStyle = '#ffd98a';
    g.fillText(`E${i + 1}`, x, 356);
    g.fillStyle = TEAMS[0].ink;
    g.fillText(String(line[0]), x, 388);
    g.fillStyle = TEAMS[1].ink;
    g.fillText(String(line[1]), x, 420);
  });
  g.fillStyle = '#7fd1c0';
  g.font = `900 24px ${FONT}`;
  g.fillText('R or click for a rematch', VIEW.width / 2, 492);
}

function drawHelp(g) {
  g.fillStyle = 'rgba(18,28,38,0.72)';
  g.fillRect(0, 64, VIEW.width, VIEW.height - 64);
  g.fillStyle = 'rgba(29,43,58,0.97)';
  roundRect(g, VIEW.width / 2 - 420, 110, 840, 500, 22); g.fill();
  g.strokeStyle = '#7fd1c0'; g.lineWidth = 3;
  roundRect(g, VIEW.width / 2 - 420, 110, 840, 500, 22); g.stroke();
  g.textAlign = 'left';
  g.fillStyle = '#f4e9cf';
  g.font = `900 34px ${FONT}`;
  g.fillText('How the pond game works', VIEW.width / 2 - 380, 168);
  g.font = `600 19px ${FONT}`;
  g.fillStyle = '#dfe9ee';
  const lines = [
    'Four ends, six stones a side. The hammer team throws last —',
    'the biggest edge in curling. Score and you give hammer up;',
    'blank the end and hammer stays where it is.',
    '',
    'AIM      mouse moves the line, A/D nudges it',
    'WEIGHT   wheel or ↑/↓ — guard, draw, hit and peel are marked',
    'TURN     Q / E picks which way the stone curls as it slows',
    'DELIVER  SPACE or click',
    'SWEEP    hold SPACE while it slides: brushes straighten the',
    '         line and carry the stone farther. Vigour is limited.',
    'HINT     C asks your skip for the call.  H help · M mute · R restart',
    '',
    'Guards are protected while the first four stones are thrown:',
    'knock one out early and it comes back, your shooter leaves.',
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.width / 2 - 380, 212 + i * 30));
}

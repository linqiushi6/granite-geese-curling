// Granite Geese — match flow: turns, ends, hammer, sweeping, scoring,
// plus the staged scenes used for the entry screenshots (?shot=cover …).

import { DIFFICULTIES, HOUSE, SHEET, SPEED_MAX, SPEED_MIN, TEAMS } from './config.js';
import { isGuard, isHogged, isOutOfPlay, makeStone, simulateDelivery, stepStones, stoneSpeed } from './physics.js';
import { createMatch, scoreEnd, settleEnd, startNextEnd, stonesRemaining, throwingOrder } from './match.js';
import { candidateShots, solveAngle } from './shots.js';
import { aiShouldSweep, chooseAiShot } from './ai.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import * as audio from './audio.js';

const canvas = document.getElementById('rink');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const game = {
  match: createMatch(),
  phase: 'title',
  turnTeam: 0,
  order: [],
  turnIndex: 0,
  stonesLeft: [6, 6],
  aim: { angle: 0, speed: 408, spin: 1 },
  aimOffset: 0,
  predicted: null,
  delivered: null,
  aiPlan: null,
  sweeping: false,
  sweepVigor: 1,
  brushTrail: [],
  stoneTrail: [],
  impacts: [],
  message: '',
  controlsHint: 'SPACE deliver & sweep · C call · H help',
  banner: null,
  countingIds: new Set(),
  difficultyIndex: 1,
  difficultyName: DIFFICULTIES[1].name,
  muted: false,
  showHelp: false,
  timer: 0,
  slideTime: 0,
  trailClock: 0,
  preShotGuards: [],
  frozen: false,
};

const heldKeys = new Set();
let mouseHeld = false;

// ---------- match flow ----------

function newMatch() {
  game.match = createMatch();
  game.brushTrail = [];
  game.banner = null;
  game.countingIds = new Set();
  startEnd();
}

function startEnd() {
  const m = game.match;
  game.order = throwingOrder(m.hammer);
  game.turnIndex = 0;
  game.countingIds = new Set();
  game.banner = {
    title: m.extraEnd && m.end > 4 ? 'EXTRA END' : `END ${m.end}`,
    sub: `${TEAMS[m.hammer].name} hold the hammer — last stone`,
    life: 2.2,
  };
  beginTurn();
}

function beginTurn() {
  const m = game.match;
  game.turnTeam = game.order[game.turnIndex];
  game.stonesLeft = stonesRemaining(m, game.order, game.turnIndex);
  game.delivered = null;
  game.sweeping = false;
  game.sweepVigor = Math.min(1, game.sweepVigor + 0.45);
  updateCountingPreview();
  if (TEAMS[game.turnTeam].human) {
    game.phase = 'aim';
    game.aim = { angle: solveAngle({ x: SHEET.houseX, y: SHEET.centreY }, 408, 1), speed: 408, spin: 1 };
    game.aimOffset = 0;
    game.message = game.stonesLeft[0] === 1 && m.hammer === 0
      ? 'Last stone, hammer in hand — make it count.'
      : 'Your stone. Aim, set the weight, deliver.';
    refreshPrediction();
  } else {
    game.phase = 'aiThink';
    game.timer = 1.5;
    game.aiPlan = chooseAiShot(m.stones, game.turnTeam, DIFFICULTIES[game.difficultyIndex], {
      stonesLeft: game.stonesLeft,
    });
    game.message = `Foxes’ skip calls: “${game.aiPlan.label}.”`;
  }
}

function deliver(plan, team) {
  const m = game.match;
  // Free-guard zone: guards may not be removed by the first four stones.
  game.preShotGuards = game.turnIndex < 4
    ? m.stones.filter((s) => !s.removed && s.team !== team && isGuard(s, SHEET.houseX, HOUSE.outer))
      .map((s) => ({ stone: s, x: s.x, y: s.y }))
    : [];
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(plan.angle) * plan.speed;
  stone.vy = Math.sin(plan.angle) * plan.speed;
  stone.spin = plan.spin;
  stone.moving = true;
  m.stones.push(stone);
  m.thrown[team] += 1;
  game.delivered = stone;
  game.phase = 'sliding';
  game.slideTime = 0;
  game.stoneTrail = [{ x: stone.x, y: stone.y }];
  game.message = TEAMS[team].human
    ? 'Away! Hold SPACE to sweep — brushes straighten the line.'
    : `Foxes deliver: ${game.aiPlan ? game.aiPlan.label.toLowerCase() : 'a stone'}.`;
  audio.playClick();
}

function settleDelivery() {
  const m = game.match;
  const stone = game.delivered;
  let note = '';
  for (const s of m.stones) {
    if (!s.removed && isOutOfPlay(s)) { s.removed = true; note = 'Through the house and gone.'; }
  }
  if (stone && !stone.removed && isHogged(stone)) {
    stone.removed = true;
    note = 'Hogged! It never reached the hog line, so it comes off.';
  }
  // A protected guard knocked out of play comes back; the shooter leaves.
  for (const guard of game.preShotGuards) {
    if (guard.stone.removed) {
      guard.stone.removed = false;
      guard.stone.x = guard.x; guard.stone.y = guard.y;
      guard.stone.vx = 0; guard.stone.vy = 0; guard.stone.moving = false;
      if (stone) stone.removed = true;
      note = 'Protected guard! It is replaced and the shooter is removed.';
    }
  }
  if (note) game.message = note;
  updateCountingPreview();
  game.phase = 'settle';
  game.timer = 1.15;
  audio.setSlideLevel(0);
  audio.setBrushLevel(false);
}

function advanceAfterSettle() {
  game.turnIndex += 1;
  if (game.turnIndex < game.order.length) {
    beginTurn();
    return;
  }
  // End complete: score it, pass the hammer, show the board.
  const m = game.match;
  const result = scoreEnd(m.stones);
  game.countingIds = new Set(result.counting.map((s) => s.id));
  const settled = settleEnd(m);
  if (settled.scorer !== null) {
    game.banner = {
      title: `${TEAMS[settled.scorer].name} SCORE ${settled.points}`,
      sub: `Hammer passes to the ${TEAMS[m.hammer].name}`,
      life: 3.4,
    };
    audio.playChime(settled.points);
  } else {
    game.banner = {
      title: 'BLANK END',
      sub: `${TEAMS[m.hammer].name} keep the hammer`,
      life: 3.4,
    };
  }
  game.message = `End ${m.end}: Geese ${m.score[0]} — ${m.score[1]} Foxes.`;
  game.phase = 'endBanner';
  game.timer = 3.4;
}

function updateCountingPreview() {
  const result = scoreEnd(game.match.stones);
  game.countingIds = new Set(result.counting.map((s) => s.id));
}

function refreshPrediction() {
  if (game.phase !== 'aim') return;
  const plan = {
    angle: game.aim.angle + game.aimOffset,
    speed: game.aim.speed,
    spin: game.aim.spin,
  };
  const sim = simulateDelivery(game.match.stones, game.turnTeam, plan);
  game.predicted = {
    path: sim.path,
    rest: sim.delivered.removed ? null : { x: sim.delivered.x, y: sim.delivered.y },
    contact: sim.firstContact,
  };
}

// ---------- update ----------

function update(dt) {
  if (game.frozen) return;
  for (const mark of game.brushTrail) mark.age += dt;
  game.brushTrail = game.brushTrail.filter((mark) => mark.age < 12);
  game.impacts = game.impacts.filter((impact) => (impact.age += dt) < 0.45);
  if (game.banner && game.phase !== 'endBanner') {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }

  if (game.phase === 'aiThink') {
    game.timer -= dt;
    if (game.timer <= 0) deliver(game.aiPlan, game.turnTeam);
  } else if (game.phase === 'sliding') {
    game.slideTime += dt;
    const stone = game.delivered;
    const humanStone = TEAMS[stone.team].human;
    const wantSweep = humanStone
      ? (heldKeys.has(' ') || mouseHeld) && game.slideTime > 0.35
      : aiShouldSweep(stone, game.aiPlan);
    game.sweeping = wantSweep && game.sweepVigor > 0.02 && stoneSpeed(stone) > 30;
    if (game.sweeping) game.sweepVigor = Math.max(0, game.sweepVigor - dt * 0.30);
    else game.sweepVigor = Math.min(1, game.sweepVigor + dt * 0.10);

    const moving = stepStones(game.match.stones, dt, {
      delivered: stone,
      sweeping: game.sweeping,
      onClack: (strength, x, y) => {
        audio.playClack(strength);
        game.impacts.push({ x, y, age: 0, strength });
      },
    });
    audio.setSlideLevel(stoneSpeed(stone));
    audio.setBrushLevel(game.sweeping);

    game.trailClock += dt;
    if (game.trailClock > 0.05) {
      game.trailClock = 0;
      game.stoneTrail.push({ x: stone.x, y: stone.y });
      if (game.sweeping) {
        const speed = Math.max(1, stoneSpeed(stone));
        game.brushTrail.push({
          x: stone.x + (stone.vx / speed) * 36,
          y: stone.y + (stone.vy / speed) * 36,
          angle: Math.atan2(stone.vy, stone.vx),
          age: 0,
        });
      }
    }
    if (!moving) settleDelivery();
  } else if (game.phase === 'settle') {
    game.timer -= dt;
    if (game.timer <= 0) advanceAfterSettle();
  } else if (game.phase === 'endBanner') {
    game.timer -= dt;
    if (game.banner) game.banner.life = Math.max(0.2, game.timer);
    if (game.timer <= 0) {
      game.banner = null;
      if (game.match.finished) {
        game.phase = 'matchEnd';
        game.message = 'Good curling. The pond is yours to defend again.';
      } else {
        startNextEnd(game.match);
        startEnd();
      }
    }
  }
}

// ---------- input ----------

function pressAction() {
  audio.initAudio();
  if (game.showHelp) { game.showHelp = false; return; }
  if (game.phase === 'title' || game.phase === 'matchEnd') newMatch();
  else if (game.phase === 'aim') {
    deliver({
      angle: game.aim.angle + game.aimOffset,
      speed: game.aim.speed,
      spin: game.aim.spin,
    }, game.turnTeam);
  }
}

attachInput(canvas, {
  onAim(point) {
    if (game.phase !== 'aim') return;
    const angle = Math.atan2(point.y - SHEET.centreY, Math.max(60, point.x - SHEET.hackX));
    game.aim.angle = Math.max(-0.24, Math.min(0.24, angle));
    game.aimOffset = 0;
    refreshPrediction();
  },
  onPress() { mouseHeld = true; pressAction(); },
  onRelease() { mouseHeld = false; },
  onWeight(dir) {
    if (game.phase !== 'aim') return;
    game.aim.speed = Math.max(SPEED_MIN, Math.min(SPEED_MAX, game.aim.speed + dir * 7));
    refreshPrediction();
  },
  onHeld(held) {
    heldKeys.clear();
    for (const key of held) heldKeys.add(key);
  },
  onKey(key) {
    audio.initAudio();
    if (key === 'm') { game.muted = audio.toggleMute(); return; }
    if (key === 'h') { game.showHelp = !game.showHelp; return; }
    if (key === 'r' && game.phase !== 'title') { newMatch(); return; }
    if (key === 't' && (game.phase === 'title' || game.phase === 'matchEnd')) {
      game.difficultyIndex = (game.difficultyIndex + 1) % DIFFICULTIES.length;
      game.difficultyName = DIFFICULTIES[game.difficultyIndex].name;
      return;
    }
    if (key === ' ') { pressAction(); return; }
    if (game.phase !== 'aim') return;
    if (key === 'q') game.aim.spin = -1;
    else if (key === 'e') game.aim.spin = 1;
    else if (key === 'a' || key === 'arrowleft') game.aimOffset -= 0.0016;
    else if (key === 'd' || key === 'arrowright') game.aimOffset += 0.0016;
    else if (key === 'w' || key === 'arrowup') game.aim.speed = Math.min(SPEED_MAX, game.aim.speed + 7);
    else if (key === 's' || key === 'arrowdown') game.aim.speed = Math.max(SPEED_MIN, game.aim.speed - 7);
    else if (key === 'c') {
      const best = candidateShots(game.match.stones, game.turnTeam, { stonesLeft: game.stonesLeft })[0];
      if (best) {
        game.aim = { angle: best.angle, speed: best.speed, spin: best.spin };
        game.aimOffset = 0;
        game.message = `Skip’s call: “${best.label}.” Adjust it or deliver.`;
      }
    } else return;
    refreshPrediction();
  },
});

// ---------- staged screenshot scenes ----------

function stagedStone(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  game.match.stones.push(s);
  return s;
}

function stagedBrushTrail(x0, y0, x1, y1, bend) {
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend;
    game.brushTrail.push({ x, y, angle: Math.atan2(y1 - y0, x1 - x0), age: (1 - t) * 2.2 });
  }
}

function stageScene(name) {
  game.frozen = true;
  const m = game.match;
  if (name === 'cover') {
    m.end = 3; m.score = [4, 3]; m.hammer = 0;
    stagedStone(0, 1016, 336, 0.3);
    stagedStone(1, 1064, 380, -0.5);
    stagedStone(0, 972, 388, 0.9);
    stagedStone(1, 848, 314, 0.2);
    stagedStone(0, 826, 402, -0.3);
    stagedStone(1, 1118, 298, 0.6);
    const stone = stagedStone(0, 742, 302, 0.4);
    stone.vx = 255; stone.vy = 26; stone.spin = 1; stone.moving = true;
    game.delivered = stone;
    game.phase = 'sliding';
    game.sweeping = true;
    game.sweepVigor = 0.72;
    game.stonesLeft = [2, 2];
    game.aim = { angle: 0, speed: 408, spin: 1 };
    stagedBrushTrail(430, 330, 742, 302, -26);
    game.stoneTrail = game.brushTrail.map((mark) => ({ x: mark.x - 30, y: mark.y + 6 }));
    game.message = 'Sweep! Brushes straighten the line — hold the draw.';
  } else if (name === 'aim') {
    m.end = 2; m.score = [2, 2]; m.hammer = 1;
    stagedStone(1, 1054, 316, -0.4);
    stagedStone(0, 986, 392, 0.5);
    stagedStone(1, 1096, 398, 0.8);
    stagedStone(0, 846, 438, 0.1);
    stagedStone(1, 856, 258, -0.2);
    game.phase = 'aim';
    game.turnTeam = 0;
    game.stonesLeft = [3, 2];
    game.aim = {
      angle: solveAngle({ x: SHEET.houseX, y: SHEET.centreY }, 408, -1),
      speed: 408, spin: -1,
    };
    stagedBrushTrail(470, 386, 880, 402, 20);
    game.message = 'Draw to the button — the dotted line shows the curl.';
    refreshPrediction();
  } else if (name === 'takeout') {
    m.end = 4; m.score = [5, 4]; m.hammer = 1;
    stagedStone(1, 1024, 350, -0.3);
    stagedStone(0, 1088, 316, 0.7);
    stagedStone(1, 974, 402, 0.2);
    stagedStone(0, 838, 452, -0.6);
    stagedStone(1, 1136, 392, 0.4);
    const stone = stagedStone(0, 918, 332, 0.2);
    stone.vx = 430; stone.vy = 30; stone.spin = 1; stone.moving = true;
    game.delivered = stone;
    game.phase = 'sliding';
    game.sweeping = true;
    game.sweepVigor = 0.55;
    game.stonesLeft = [1, 1];
    game.aim = { angle: 0, speed: 528, spin: 1 };
    stagedBrushTrail(520, 322, 918, 332, -14);
    game.stoneTrail = game.brushTrail.map((mark) => ({ x: mark.x - 30, y: mark.y + 4 }));
    game.message = 'Take-out weight! Hit it square and roll to the button.';
  } else if (name === 'score') {
    m.end = 3; m.score = [5, 3]; m.hammer = 1;
    const a = stagedStone(0, 1022, 344, 0.3);
    const b = stagedStone(0, 1072, 384, -0.4);
    stagedStone(1, 968, 318, 0.6);
    stagedStone(1, 1118, 330, -0.2);
    stagedStone(0, 846, 356, 0.1);
    stagedStone(1, 880, 438, 0.5);
    game.countingIds = new Set([a.id, b.id]);
    game.phase = 'endBanner';
    game.stonesLeft = [0, 0];
    game.banner = { title: 'GEESE SCORE 2', sub: 'Hammer passes to the FOXES', life: 3 };
    stagedBrushTrail(500, 368, 920, 352, 16);
    game.message = 'Two counting stones, gold-ringed. End 3 to the Geese.';
  }
  updateCountingPreview();
  if (name === 'score') {
    const result = scoreEnd(m.stones);
    game.countingIds = new Set(result.counting.map((s) => s.id));
  }
}

const shot = params.get('shot');
if (shot) stageScene(shot);

// ---------- main loop ----------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawScene(g, game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

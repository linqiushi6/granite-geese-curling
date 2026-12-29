// Stone physics: sliding, curling, sweeping and stone-on-stone collisions.
// Pure functions over plain stone objects, so the AI planner, the aim
// preview and the node test-suite all run exactly the ice the player sees.

import { ICE, SHEET, STONE_R } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 0,          // -1 curls one way, +1 the other, 0 no turn
    angle: 0,         // handle orientation, for drawing
    moving: false,
    removed: false,
    touched: false,   // has made contact this delivery
    id: Math.random().toString(36).slice(2, 8),
  };
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

/**
 * Advance every stone by dt seconds.
 * opts.sweeping: the delivered stone is being brushed right now.
 * opts.onClack(strength, x, y): stone-on-stone contact callback.
 * Returns true while anything is still moving.
 */
export function stepStones(stones, dt, opts = {}) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  let anyMoving = false;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.removed || !s.moving) continue;
      anyMoving = true;
      integrateStone(s, h, opts.sweeping && s === opts.delivered);
    }
    resolveCollisions(stones, opts.onClack);
  }
  for (const s of stones) {
    if (!s.removed && s.moving && stoneSpeed(s) <= ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
    if (!s.removed && s.moving) anyMoving = true;
  }
  return anyMoving;
}

function integrateStone(s, h, swept) {
  const speed = stoneSpeed(s);
  if (speed <= 0) { s.moving = false; return; }
  const ux = s.vx / speed;
  const uy = s.vy / speed;

  if (swept) {
    // Brushing also kills the turn itself and bleeds off sideways drift,
    // so a swept stone visibly straightens rather than merely slowing
    // its bend. The spin does not come back when the brushes lift.
    s.spin *= Math.exp(-h * 1.5);
    const lateral = s.vx * -uy + s.vy * ux;
    const damped = lateral * Math.exp(-h * 1.1);
    s.vx += -uy * (damped - lateral);
    s.vy += ux * (damped - lateral);
  }

  // Curl: sideways acceleration perpendicular to travel, stronger as the
  // stone slows. Sweeping straightens the line — that is the whole point
  // of the brushes, and it is deliberately strong enough to see.
  const slowFactor = Math.min(1, Math.max(0.3, 1.18 - speed / 620));
  const curl = s.spin * ICE.curlAccel * slowFactor * (swept ? ICE.sweepCurlMul : 1);
  s.vx += -uy * curl * h;
  s.vy += ux * curl * h;

  // Friction along the direction of travel; swept ice is slicker.
  const friction = ICE.friction * (swept ? ICE.sweepFrictionMul : 1);
  const newSpeed = Math.max(0, speed - friction * h);
  const scale = speed > 0 ? newSpeed / speed : 0;
  s.vx *= scale;
  s.vy *= scale;

  s.x += s.vx * h;
  s.y += s.vy * h;
  s.angle += s.spin * h * 0.55;
  if (newSpeed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
}

function resolveCollisions(stones, onClack) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + ICE.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A whisper of spin transfer: the struck stone picks up a turn.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      a.spin *= 0.55;
      a.moving = stoneSpeed(a) > ICE.stopSpeed;
      b.moving = true;
      a.touched = true;
      b.touched = true;
      if (onClack) onClack(Math.min(1, rel / 420), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** A stone is out of play past the back line or wholly off the sheet sides. */
export function isOutOfPlay(s) {
  return (
    s.x - STONE_R > SHEET.backX ||
    s.y + STONE_R < SHEET.top ||
    s.y - STONE_R > SHEET.bottom ||
    s.x + STONE_R < SHEET.left
  );
}

/** The delivered stone never reached the hog line and touched nothing. */
export function isHogged(s) {
  return !s.touched && s.x + STONE_R < SHEET.hogX;
}

/** In the guard zone: between hog line and house, not touching the rings. */
export function isGuard(s, houseX, outerR) {
  const d = Math.hypot(s.x - houseX, s.y - SHEET.centreY);
  return s.x > SHEET.hogX && d > outerR + STONE_R && s.x < houseX;
}

/**
 * Simulate one delivery to rest on a cloned set of stones.
 * plan: { angle, speed, spin, sweepFrom, sweepTo } — sweep window in x,
 * so planners can price in a brushed line. Returns the settled stones,
 * the delivered stone's path, and where first contact happened.
 */
export function simulateDelivery(stones, team, plan) {
  const sim = cloneStones(stones.filter((s) => !s.removed));
  const delivered = makeStone(team, SHEET.hackX, SHEET.centreY);
  delivered.vx = Math.cos(plan.angle) * plan.speed;
  delivered.vy = Math.sin(plan.angle) * plan.speed;
  delivered.spin = plan.spin;
  delivered.moving = true;
  sim.push(delivered);
  const path = [{ x: delivered.x, y: delivered.y }];
  let firstContact = null;
  const dt = 1 / 120;
  for (let t = 0; t < 14; t += dt) {
    const sweeping = plan.sweepFrom != null &&
      delivered.x >= plan.sweepFrom && delivered.x <= (plan.sweepTo ?? Infinity);
    const moving = stepStones(sim, dt, {
      delivered,
      sweeping,
      onClack: (strength, x, y) => {
        if (!firstContact) firstContact = { x, y, strength };
      },
    });
    if (path.length === 0 || Math.hypot(delivered.x - path[path.length - 1].x, delivered.y - path[path.length - 1].y) > 14) {
      path.push({ x: delivered.x, y: delivered.y });
    }
    if (!moving) break;
  }
  for (const s of sim) if (isOutOfPlay(s)) s.removed = true;
  if (isHogged(delivered)) delivered.removed = true;
  return { stones: sim, delivered, path, firstContact };
}

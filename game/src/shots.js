// Shot planning: aiming through the curl, candidate shots a skip would
// call (guard, draw, freeze, take-out, peel), and valuing a settled house.
// The AI picks from these; the player's "skip's call" hint uses the same list.

import { HOUSE, SHEET, STONE_R, WEIGHTS } from './config.js';
import { simulateDelivery } from './physics.js';
import { distanceToButton, inHouse, scoreEnd } from './match.js';
import { isGuard } from './physics.js';

const speedOf = (name) => WEIGHTS.find((w) => w.name === name).speed;

/**
 * Find the release angle that sends a stone of this speed and turn through
 * the target point, by simulating the curl and correcting the line.
 */
export function solveAngle(target, speed, spin, sweepWindow = null) {
  let angle = Math.atan2(target.y - SHEET.centreY, target.x - SHEET.hackX);
  for (let i = 0; i < 7; i++) {
    const sim = simulateDelivery([], 0, {
      angle, speed, spin,
      sweepFrom: sweepWindow?.from ?? null,
      sweepTo: sweepWindow?.to ?? null,
    });
    // Closest approach of the travelled path to the target.
    let best = null;
    for (const p of sim.path) {
      const d = Math.hypot(p.x - target.x, p.y - target.y);
      if (!best || d < best.d) best = { ...p, d };
    }
    const rest = sim.delivered;
    const probe = best.d < 60 ? best : { x: rest.x, y: rest.y };
    const lateral = target.y - probe.y;
    if (Math.abs(lateral) < 0.6) break;
    const run = Math.max(200, probe.x - SHEET.hackX);
    angle += Math.atan2(lateral, run);
  }
  return angle;
}

export function planShot(label, target, speed, spin, sweepWindow = null) {
  return {
    label, target, speed, spin,
    angle: solveAngle(target, speed, spin, sweepWindow),
    sweepFrom: sweepWindow?.from ?? null,
    sweepTo: sweepWindow?.to ?? null,
  };
}

/** Value of a settled position from `team`'s point of view. */
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.scorer === team) value += result.points * 130;
  else if (result.scorer !== null) value -= result.points * 130;

  const live = stones.filter((s) => !s.removed);
  const inRings = live.filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inRings.length) {
    const shot = inRings[0];
    const closeness = 1 - distanceToButton(shot) / (HOUSE.outer + STONE_R);
    value += (shot.team === team ? 1 : -1) * (18 + closeness * 30);
  }
  for (const s of live) {
    const sign = s.team === team ? 1 : -1;
    if (inHouse(s)) {
      value += sign * (16 - distanceToButton(s) * 0.07);
      if (s.x > SHEET.houseX + 10) value += sign * 5; // buried behind the button
    } else if (isGuard(s, SHEET.houseX, HOUSE.outer)) {
      // A centre guard in front of counting stones is worth real points;
      // a corner guard mostly waits for a raise.
      const centre = Math.abs(s.y - SHEET.centreY) < 70;
      value += sign * (centre ? 17 : 8);
    }
  }
  return value;
}

/** Every shot a skip would consider, simulated and valued, best first. */
export function candidateShots(stones, team, context = {}) {
  const cy = SHEET.centreY;
  const hx = SHEET.houseX;
  const candidates = [];
  const add = (label, target, speed, spin, sweep = null) => {
    const plan = planShot(label, target, speed, spin, sweep);
    const sim = simulateDelivery(stones, team, plan);
    const value = evaluatePosition(sim.stones, team);
    candidates.push({ ...plan, value, rest: { x: sim.delivered.x, y: sim.delivered.y } });
  };

  const houseEmpty = !stones.some((s) => inHouse(s));
  const oppInHouse = stones.filter((s) => !s.removed && s.team !== team && inHouse(s));
  const ownInHouse = stones.filter((s) => !s.removed && s.team === team && inHouse(s));
  const lastStone = context.stonesLeft && context.stonesLeft[team] === 1;

  // Draws: to the button, the front of the four-foot, and the back rings.
  for (const spin of [1, -1]) {
    add('Draw to the button', { x: hx, y: cy }, speedOf('DRAW'), spin);
    add('Draw, front four-foot', { x: hx - 34, y: cy }, speedOf('DRAW') - 7, spin);
    if (!houseEmpty) add('Draw behind cover', { x: hx + 44, y: cy }, speedOf('FIRM DRAW'), spin);
  }
  // Guards: centre and corner, the stones that make an end interesting.
  if (!lastStone) {
    add('Centre guard', { x: 838, y: cy }, speedOf('GUARD'), 1);
    add('Centre guard', { x: 838, y: cy }, speedOf('GUARD'), -1);
    add('Corner guard', { x: 852, y: cy - 108 }, speedOf('GUARD') + 6, -1);
    add('Corner guard', { x: 852, y: cy + 108 }, speedOf('GUARD') + 6, 1);
  }
  // Take-outs on anything of theirs that counts or threatens to.
  for (const target of oppInHouse) {
    for (const spin of [1, -1]) {
      add('Take-out', { x: target.x, y: target.y }, speedOf('HIT'), spin);
      add('Hit and roll', { x: target.x - 6, y: target.y + spin * 15 }, speedOf('HIT') - 26, spin);
    }
    add('Peel', { x: target.x, y: target.y }, speedOf('PEEL'), 1);
  }
  // Freeze onto the shot stone, or tap our own guard in.
  const shotStone = stones.filter((s) => inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  if (shotStone) {
    add('Freeze to shot stone',
      { x: shotStone.x - STONE_R * 2 - 2, y: shotStone.y }, speedOf('DRAW') - 4, 1);
  }
  for (const guard of stones.filter((s) => !s.removed && s.team === team && isGuard(s, hx, HOUSE.outer))) {
    add('Raise the guard', { x: guard.x, y: guard.y }, speedOf('HIT') - 60, 1);
  }
  if (ownInHouse.length && oppInHouse.length === 0 && !lastStone) {
    add('Guard the count', { x: 838, y: cy }, speedOf('GUARD'), 1);
  }

  return candidates.sort((a, b) => b.value - a.value);
}

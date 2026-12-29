// The Foxes' skip: reads the house, weighs guard against draw against
// take-out with the same planner the hint button uses, then throws with
// human-ish error that shrinks as the difficulty rises.

import { candidateShots } from './shots.js';

function gauss(rng) {
  // Box–Muller, good enough for a curler's release.
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Choose and "throw" a shot. Returns the plan plus the skip's call, the
 * line the Foxes announce before delivering.
 */
export function chooseAiShot(stones, team, difficulty, context = {}, rng = Math.random) {
  const ranked = candidateShots(stones, team, context);
  let pick = ranked[0];
  // Occasionally the skip calls the second-best idea, or simply misreads
  // the ice — that is what keeps a club game honest.
  if (ranked.length > 2 && rng() < difficulty.blunder) {
    pick = ranked[1 + Math.floor(rng() * Math.min(4, ranked.length - 1))];
  }
  return {
    label: pick.label,
    angle: pick.angle + gauss(rng) * difficulty.angleJitter,
    speed: pick.speed + gauss(rng) * difficulty.speedJitter,
    spin: pick.spin,
    target: pick.target,
    value: pick.value,
  };
}

/**
 * Should the Foxes be sweeping their own stone right now? They brush when
 * the stone is dying short of the house or curling away from its target —
 * the same judgement the player makes with the space bar.
 */
export function aiShouldSweep(stone, plan) {
  if (!stone.moving || !plan) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const shortOfHouse = stone.x < plan.target.x - 130 && speed < 210;
  const curlingAway = Math.abs(stone.y - plan.target.y) > 46 &&
    Math.sign(stone.y - plan.target.y) === Math.sign(stone.spin) &&
    stone.x > 420 && stone.x < plan.target.x - 60;
  return shortOfHouse || curlingAway;
}

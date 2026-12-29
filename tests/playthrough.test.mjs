// Headless playthrough tests: physics, sweeping, scoring, hammer rotation
// and a full AI-vs-AI match, run against the exact modules the game loads.
//   node tests/playthrough.test.mjs

import assert from 'node:assert/strict';
import { SHEET, DIFFICULTIES } from '../game/src/config.js';
import { makeStone, simulateDelivery } from '../game/src/physics.js';
import { createMatch, scoreEnd, settleEnd, startNextEnd, throwingOrder } from '../game/src/match.js';
import { candidateShots, planShot } from '../game/src/shots.js';
import { chooseAiShot } from '../game/src/ai.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// A draw-weight stone, aimed through its curl, comes to rest in the house.
check('draw reaches the house and curls', () => {
  const plan = planShot('draw', { x: SHEET.houseX, y: SHEET.centreY }, 408, 1);
  const sim = simulateDelivery([], 0, plan);
  const d = Math.hypot(sim.delivered.x - SHEET.houseX, sim.delivered.y - SHEET.centreY);
  assert.ok(d < 70, `draw finished ${d.toFixed(0)}px from the button`);
  assert.ok(plan.angle < -0.02, 'aim compensates for the curl (aims off-line)');
});

// Sweeping visibly bends the line: same delivery, brushed vs unbrushed.
check('sweeping straightens the line and carries farther', () => {
  const base = { angle: 0, speed: 408, spin: 1 };
  const plain = simulateDelivery([], 0, base);
  const swept = simulateDelivery([], 0, { ...base, sweepFrom: 200, sweepTo: 1200 });
  const bend = Math.abs(plain.delivered.y - SHEET.centreY);
  const sweptBend = Math.abs(swept.delivered.y - SHEET.centreY);
  assert.ok(bend > 35, `unswept stone curls ${bend.toFixed(0)}px`);
  assert.ok(sweptBend < bend * 0.55, `swept stone curls only ${sweptBend.toFixed(0)}px`);
  assert.ok(swept.delivered.x > plain.delivered.x + 60, 'swept stone runs farther');
});

// A hit-weight stone removes an opponent stone from the house.
check('take-out removes the target stone', () => {
  const target = makeStone(1, SHEET.houseX, SHEET.centreY);
  const plan = planShot('hit', { x: target.x, y: target.y }, 528, 1);
  const sim = simulateDelivery([target], 0, plan);
  const struck = sim.stones.find((s) => s.team === 1);
  assert.ok(sim.firstContact, 'contact was made');
  assert.ok(struck.removed || Math.hypot(struck.x - SHEET.houseX, struck.y - SHEET.centreY) > 148,
    'target no longer counts');
});

// Scoring: only the closest team's stones inside the opponent's best count.
check('end scoring counts only beating stones', () => {
  const stones = [
    makeStone(0, SHEET.houseX + 10, SHEET.centreY),
    makeStone(0, SHEET.houseX - 40, SHEET.centreY + 20),
    makeStone(1, SHEET.houseX + 80, SHEET.centreY),
    makeStone(0, SHEET.houseX + 120, SHEET.centreY), // farther than Foxes' best
  ];
  const result = scoreEnd(stones);
  assert.equal(result.scorer, 0);
  assert.equal(result.points, 2);
  assert.equal(scoreEnd([]).scorer, null, 'empty house is a blank');
});

// Hammer: scoring gives it up, blanking keeps it; hammer throws last.
check('hammer rotation and throwing order', () => {
  const match = createMatch();
  match.hammer = 0;
  match.stones = [makeStone(0, SHEET.houseX, SHEET.centreY)];
  settleEnd(match);
  assert.equal(match.hammer, 1, 'Geese scored, Foxes get hammer');
  assert.deepEqual(match.score, [1, 0]);
  startNextEnd(match);
  match.stones = [];
  settleEnd(match);
  assert.equal(match.hammer, 1, 'blank end keeps hammer');
  const order = throwingOrder(1);
  assert.equal(order.length, 12);
  assert.equal(order[order.length - 1], 1, 'hammer throws the last stone');
  assert.equal(order[0], 0, 'non-hammer leads off');
});

// The planner always finds a legal, sensible call, guard included early.
check('shot planner offers guards, draws and take-outs', () => {
  const empty = candidateShots([], 0, { stonesLeft: [6, 6] });
  assert.ok(empty.some((c) => c.label.includes('guard')), 'guard offered on empty ice');
  assert.ok(empty.some((c) => c.label.includes('Draw')), 'draw offered');
  const threatened = candidateShots([makeStone(1, SHEET.houseX, SHEET.centreY)], 0, { stonesLeft: [3, 3] });
  assert.ok(threatened.some((c) => c.label === 'Take-out'), 'take-out offered vs shot stone');
});

// A whole match, both skips played by the AI: ends settle, someone wins,
// hammer changes hands, and no stone ever ends a delivery still moving.
check('full AI-vs-AI match completes', () => {
  let seed = 42;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const match = createMatch();
  let hammerChanges = 0;
  let lastHammer = match.hammer;
  while (!match.finished) {
    const order = throwingOrder(match.hammer);
    const left = [6, 6];
    for (const team of order) {
      const plan = chooseAiShot(match.stones, team, DIFFICULTIES[1], { stonesLeft: [...left] }, rng);
      left[team] -= 1;
      const sim = simulateDelivery(match.stones, team, plan);
      match.stones = sim.stones;
      assert.ok(match.stones.every((s) => !s.moving), 'all stones settle');
    }
    settleEnd(match);
    if (match.hammer !== lastHammer) hammerChanges += 1;
    lastHammer = match.hammer;
    if (!match.finished) startNextEnd(match);
    assert.ok(match.end <= 6, 'match ends in reasonable time');
  }
  assert.ok(match.winner === 0 || match.winner === 1);
  assert.ok(match.score[match.winner] > match.score[1 - match.winner]);
  assert.ok(hammerChanges >= 1, 'hammer changed hands during the match');
  console.log(`   final: Geese ${match.score[0]} — ${match.score[1]} Foxes in ${match.endScores.length} ends`);
});

console.log(`\n${passed} tests passed`);

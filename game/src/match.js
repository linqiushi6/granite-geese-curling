// Match rules: ends, hammer rotation, and how an end is scored.
// Kept free of rendering so the test-suite can play whole matches headless.

import { HOUSE, MATCH, SHEET, STONE_R } from './config.js';

export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.centreY);
}

/** Counting stones must at least touch the outer ring. */
export function inHouse(s) {
  return !s.removed && distanceToButton(s) <= HOUSE.outer + STONE_R;
}

/**
 * Score a settled end. The team with the stone closest to the button
 * scores one for each of its stones closer than the opponent's best.
 * Returns { scorer: 0|1|null, points, counting: [stones that scored] }.
 */
export function scoreEnd(stones) {
  const live = stones.filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (live.length === 0) return { scorer: null, points: 0, counting: [] };
  const scorer = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== scorer) break;
    counting.push(s);
  }
  return { scorer, points: counting.length, counting };
}

/**
 * Who holds hammer (last stone) next end: the team that did not score.
 * A blank end keeps hammer where it is — that is the advantage worth
 * protecting, and the reason blanking on purpose is a real tactic.
 */
export function nextHammer(hammer, endResult) {
  if (endResult.scorer === null) return hammer;
  return 1 - endResult.scorer;
}

/** Throwing order for an end: non-hammer first, alternating, hammer last. */
export function throwingOrder(hammer, stonesPerEnd = MATCH.stonesPerEnd) {
  const order = [];
  for (let i = 0; i < stonesPerEnd; i++) {
    order.push(1 - hammer, hammer);
  }
  return order;
}

export function createMatch() {
  return {
    end: 1,
    endsTotal: MATCH.ends,
    score: [0, 0],
    endScores: [],          // per-end [geese, foxes] for the scoreboard
    hammer: MATCH.firstHammer,
    stones: [],
    thrown: [0, 0],
    finished: false,
    winner: null,
    extraEnd: false,
  };
}

/**
 * Settle a finished end into the match: bank the points, pass the hammer,
 * and decide whether the match is done (an extra end breaks a tie).
 */
export function settleEnd(match) {
  const result = scoreEnd(match.stones);
  const line = [0, 0];
  if (result.scorer !== null) {
    line[result.scorer] = result.points;
    match.score[result.scorer] += result.points;
  }
  match.endScores.push(line);
  match.hammer = nextHammer(match.hammer, result);

  if (match.end >= match.endsTotal) {
    if (match.score[0] === match.score[1]) {
      match.endsTotal += 1;
      match.extraEnd = true;
    } else {
      match.finished = true;
      match.winner = match.score[0] > match.score[1] ? 0 : 1;
    }
  }
  return result;
}

export function startNextEnd(match) {
  match.end += 1;
  match.stones = [];
  match.thrown = [0, 0];
}

/** Stones each side still has to throw this end, counting the one in hand. */
export function stonesRemaining(match, order, turnIndex) {
  const left = [0, 0];
  for (let i = turnIndex; i < order.length; i++) left[order[i]] += 1;
  return left;
}

// Granite Geese — rink geometry, teams, shot weights and tuning constants.
// The sheet is drawn top-down in canvas pixels; physics uses the same units,
// so a "weight" below is simply the stone's release speed in px/s.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36, right: 1244, top: 92, bottom: 612,
  centreY: 352,
  hackX: 128,          // where every stone is delivered from
  hogX: 712,           // a stone that never reaches here (untouched) is hogged
  houseX: 1028,        // centre of the rings (the button)
  backX: 1184,         // stones finishing wholly past here are removed
};

export const HOUSE = {
  outer: 148,          // 12-foot ring
  middle: 98,          // 8-foot ring
  inner: 52,           // 4-foot ring
  button: 17,
};

export const STONE_R = 17;

export const TEAMS = [
  {
    id: 'geese', name: 'GEESE', short: 'G', human: true,
    stone: '#0e7c86', stoneDark: '#08545c', handle: '#f4e9cf', ink: '#eaf6f4',
    blurb: 'the millpond regulars',
  },
  {
    id: 'foxes', name: 'FOXES', short: 'F', human: false,
    stone: '#c7502b', stoneDark: '#8f3418', handle: '#2e2118', ink: '#fdf0e4',
    blurb: 'visitors from the pine ridge',
  },
];

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6,     // six stones a side, hammer throws last
  firstHammer: 0,      // the Geese start with last stone
};

// Ice behaviour. Friction is a constant deceleration; curl is a sideways
// acceleration that grows as the stone slows, the way real pebble behaves.
export const ICE = {
  friction: 92,            // px/s^2 of deceleration on unswept ice
  curlAccel: 13.5,         // px/s^2 sideways at full curl, slow stone
  sweepFrictionMul: 0.60,  // sweeping melts the pebble: stone runs farther
  sweepCurlMul: 0.15,      // ...and holds its line instead of bending
  restitution: 0.93,       // stone-on-stone bounce
  stopSpeed: 4,            // below this a stone is at rest
};

// Named weights, in the sport's own language, mapped to release speeds.
// The distances these carry on unswept ice: guard ~830px, draw ~house,
// hit weight arrives with pace, peel weight clears the house entirely.
export const WEIGHTS = [
  { name: 'GUARD', speed: 356, hint: 'sit in front of the house' },
  { name: 'DRAW', speed: 408, hint: 'come to rest on the button' },
  { name: 'FIRM DRAW', speed: 438, hint: 'through the house, back rings' },
  { name: 'HIT', speed: 528, hint: 'take-out weight' },
  { name: 'PEEL', speed: 648, hint: 'clear everything, shooter too' },
];

export const SPEED_MIN = 318;
export const SPEED_MAX = 700;

export function weightNameForSpeed(speed) {
  let best = WEIGHTS[0];
  for (const w of WEIGHTS) {
    if (Math.abs(w.speed - speed) < Math.abs(best.speed - speed)) best = w;
  }
  return best;
}

// How far an unswept stone of this release speed travels before resting.
export function carryDistance(speed) {
  return (speed * speed) / (2 * ICE.friction);
}

export const DIFFICULTIES = [
  { name: 'POND', angleJitter: 0.011, speedJitter: 13, blunder: 0.16 },
  { name: 'CLUB', angleJitter: 0.006, speedJitter: 8, blunder: 0.07 },
  { name: 'BONSPIEL', angleJitter: 0.003, speedJitter: 4.5, blunder: 0.02 },
];

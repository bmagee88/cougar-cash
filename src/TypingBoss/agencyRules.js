const AGENCY_MOVES = {
  weak: { label: 'Attack', release: 'Quick Strike', words: 6, scale: 1, rx: 8, ry: 10 },
  strong: { label: 'Power attack', release: 'Power Strike', words: 10, scale: 1.3, rx: 11, ry: 13 },
  special: { label: 'SPECIAL', release: 'Special', words: 8, scale: 1.5, rx: 14, ry: 16 },
};
const AGENCY_CHARGE = { power: 25, special: 40 };
function validAgencyCharge(value) {
  return [value?.power, value?.special].every(count => Number.isSafeInteger(count) && count > 0);
}
const AGENCY_STEPS = 3;
const AGENCY_POSITION_SCALE = 100;
const AGENCY_STEP_MS = 90;
const AGENCY_HERO_STEP = { x: 6, y: 7 };
const AGENCY_AIM_STEP = { x: 1.7, y: 2.5 };
const AGENCY_BOUNDS = { left: 8, right: 54, top: 59, bottom: 91 };
const AGENCY_DIRECTIONS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };

function agencySpawn(index) {
  return { x: 52 - (index % 8) * 5.8, y: 63 + Math.floor(index / 8) * 8 };
}

function moveAgencyPoint(point, direction, speed = 1, step = AGENCY_AIM_STEP) {
  const [dx, dy] = AGENCY_DIRECTIONS[direction];
  const { left, right, top, bottom } = AGENCY_BOUNDS;
  return {
    x: Math.min(right, Math.max(left, Math.round((point.x + dx * step.x * speed) * AGENCY_POSITION_SCALE) / AGENCY_POSITION_SCALE)),
    y: Math.min(bottom, Math.max(top, Math.round((point.y + dy * step.y * speed) * AGENCY_POSITION_SCALE) / AGENCY_POSITION_SCALE)),
  };
}

function insideAgencyAim(point, aim) {
  return Boolean(point && aim && ((point.x - aim.x) / aim.rx) ** 2 + ((point.y - aim.y) / aim.ry) ** 2 <= 1);
}

function agencySupportKind(ability, teamMode) {
  if (ability === 'cleric') return 'heal';
  if (ability === 'paladin') return 'buff';
  if (ability === 'necromancer' && !teamMode) return 'resurrect';
  return null;
}

module.exports = { validAgencyCharge, AGENCY_MOVES, AGENCY_CHARGE, AGENCY_STEPS, AGENCY_POSITION_SCALE, AGENCY_STEP_MS, AGENCY_HERO_STEP, AGENCY_DIRECTIONS, AGENCY_BOUNDS, agencySpawn, moveAgencyPoint, insideAgencyAim, agencySupportKind };

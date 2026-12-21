// Distances are metres, time is in seconds. Screen y increases downwards.
export type Point = { x: number; y: number };
export type Prism = { a: Point; tip: Point; b: Point };
export const WALL = 50;
export const TRAIL = 155;
export const DEFAULT_LEVEL = {
  speed: 42,
  startDistance: 0,
  scaledLightSpeed: false,
  realDistance: false,
  criticalAngle: 42,
  leakage: 45,
  height: 100,
  spacing: 100,
  seed: 1,
  width: 100,
  variation: 100,
  tilt: 0,
  forwardBias: 0,
  largeTriangles: true,
  growth: 1,
  narrowing: 0,
  mirrorFrequency: 6,
  mirrorHeight: 32,
  pickupFrequency: 8,
  pickupSize: 10,
  pickupPower: 20,
  mercuryDistance: 500,
  asteroidSpeed: 90,
  asteroidCount: 11,
  mercurySize: 1,
  wellFrequency: 5,
  wellPull: 45,
  wellSize: 8,
  wellField: 72,
};
export type Level = typeof DEFAULT_LEVEL;
export const MERCURY_AU = .38709927;
export function kilometersPerMeter(mercuryDistance: number) {
  return MERCURY_AU * 149597870.7 / mercuryDistance;
}

export function lightSpeed(mercuryDistance: number) {
  // Convert c to game metres per second using the orbital distance scale.
  return 299792.458 / kilometersPerMeter(mercuryDistance);
}

export const MEDIA = [
  { name: 'Air', index: 1, color: '#60f5ff' },
  { name: 'Water', index: 1.333, color: '#48caff' },
  { name: 'Glass', index: 1.5, color: '#ffacfa' },
];

// Each boundary moves up to 100 m either side of its kilometre mark.
// Computing it by number keeps the same interfaces when travelling left.
export function sectionStart(section: number, seed: number) {
  if (section === 0) return 0;
  const hash = Math.imul(section ^ Math.imul(seed, 1597334677), 2654435761) >>> 0;
  return section * 1000 + hash % 201 - 100;
}

export function startSection(level: Level) {
  const x = level.startDistance;
  const nearest = Math.round(x / 1000);
  return x < sectionStart(nearest, level.seed) ? nearest - 1 : nearest;
}

export function medium(section: number) {
  return MEDIA[section % MEDIA.length];
}
export const DEFAULT_SHOT = { angle: 18, intensity: 100 };
export const MEDIA_DEMO = {
  level: { ...DEFAULT_LEVEL, wellFrequency: 0, speed: 300, forwardBias: 100, leakage: 10, height: 60, growth: 0, largeTriangles: false },
  shot: { angle: -25, intensity: 100 },
};
export function aimAngle(angle: number) {
  return Math.abs(angle) >= 15 ? angle : angle < 0 ? -15 : 15;
}
export type Shot = typeof DEFAULT_SHOT;
export type Impact = {
  normal?: Point;
  bend?: boolean;
  point: Point;
  transmitted: Point | null;
  loss: number;
  time: number;
};
export type Beam = {
  origin: Point;
  collected: Set<number>;
  boost?: { point: Point; gain: number; time: number };
  section: number;
  point: Point;
  direction: Point;
  power: number;
  distance: number;
  bounces: number;
  time: number;
  impacts: Impact[];
  untilPull: number;
  end: 'returned' | 'depleted' | null;
};

const RAD = Math.PI / 180;
const EPSILON = 1e-7;
export function advance(p: Point, v: Point, distance: number): Point {
  return { x: p.x + v.x * distance, y: p.y + v.y * distance };
}

// Each pair of obstacles has its own seed. Generate only the stretch being
// viewed or traversed, even when the beam doubles back.
const PERIOD = 84;
const opening = [
  // horizontal position, rising run, falling run, height
  [36, 25, 32, 24], [78, 53, 22, 31],
  [121, 35, 23, 36], [156, 31, 29, 17],
  [197, 26, 33, 19], [244, 46, 24, 38],
];

// Split the total reduction equally across the two rails.
const MIN_HALF_HEIGHT = 15;
export function wallAt(x: number, level: Level) {
  return Math.max(MIN_HALF_HEIGHT, WALL - Math.max(0, x) * level.narrowing / 200);
}

export function wallPath(from: number, to: number, side: number, level: Level): Point[] {
  const stop = (WALL - MIN_HALF_HEIGHT) * 200 / level.narrowing;
  const bends = level.narrowing ? [0, stop].filter(x => x > from && x < to) : [];
  return [from, ...bends, to].map(x => ({ x, y: side * wallAt(x, level) }));
}

export function prisms(from: number, to: number, level: Level): Prism[] {
  const result: Prism[] = [];
  const sx = level.spacing / 100;
  const variation = level.variation / 100;
  // Spacing moves the centres independently of the base widths. Include
  // neighbours whose bases extend across several periods on dense courses.
  const radius = 42 * level.width / 100;
  const first = Math.max(0, Math.floor((from - radius) / (PERIOD * sx)) - 1);
  for (let i = first; i <= Math.floor((to + radius) / (PERIOD * sx)); i++) {
    let seed = Math.imul(i + 1, 2654435761) ^ Math.imul(level.seed, 1597334677);
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let side = 0; side < 2; side++) {
      const preset = level.seed === 1 && opening[i * 2 + side];
      // Keep occasional centre-line crossings even on shorter custom courses.
      const tall = level.largeTriangles && i % 4 === 3 && side === Math.floor(i / 4) % 2;
      const [x, rise, fall, height] = preset || [
        i * PERIOD + (side ? 78 : 36) + random() * 6 - 3,
        (i === 0 && !side ? 18 : 30) + random() * 12,
        16 + random() * 16,
        tall ? 52 + random() * 5 : 13 + random() * 23,
      ];
      const uniform = i * PERIOD + (side ? 78 : 36);
      const center = (uniform + (x + (fall - rise) / 2 - uniform) * variation) * sx;
      const width = (63 + (rise + fall - 63) * variation) * level.width / 100;
      const left = center - width / 2;
      const right = center + width / 2;
      if (right < from || left > to) continue;
      const peak = 0.5 + (rise / (rise + fall) - 0.5) * variation + level.tilt / 100;
      const sign = side ? -1 : 1;
      const baseHeight = tall ? 54 : 25;
      const tipX = left + width * Math.max(0.08, Math.min(0.92, peak));
      const initialDepth = Math.max(tall ? WALL + 1 : 0,
        (baseHeight + (height - baseHeight) * variation) * level.height / 100);
      const growth = Math.max(0, Math.floor(tipX / 100)) * level.growth;
      const half = wallAt(tipX, level);
      // Keep the emitter clear of overlapping terrain at simulated starts.
      const atStart = level.startDistance > 0 && left <= level.startDistance + 10 && right >= level.startDistance - 10;
      const depth = Math.min(atStart ? half - 8 : Infinity, (tall ? 1.6 : 0.96) * half, initialDepth + growth);
      result.push({
        a: { x: left, y: sign * wallAt(left, level) },
        tip: { x: tipX, y: sign * (half - depth) },
        b: { x: right, y: sign * wallAt(right, level) },
      });
    }
  }
  return result;
}

// Find clearance across the full width of a floating object.
function channel(x: number, radius: number, level: Level) {
  let bottom = wallAt(x + radius, level);
  let top = -bottom;
  for (const { a, tip, b } of prisms(x - radius, x + radius, level)) {
    const px = Math.max(x - radius, Math.min(x + radius, tip.x));
    const base = px < tip.x ? a : b;
    const y = base.y + (tip.y - base.y) * (px - base.x) / (tip.x - base.x);
    if (base.y < 0) top = Math.max(top, y);
    else bottom = Math.min(bottom, y);
  }
  return { top, bottom };
}

export function mirrors(from: number, to: number, level: Level) {
  const result: { x: number; top: number; bottom: number }[] = [];
  if (!level.mirrorFrequency) return result;
  const spacing = 1000 / level.mirrorFrequency;
  for (let i = Math.max(0, Math.ceil(from / spacing - 0.5)); (i + 0.5) * spacing <= to; i++) {
    const x = (i + 0.5) * spacing;
    const { top, bottom } = channel(x, 0, level);
    const half = Math.min(level.mirrorHeight / 2, (bottom - top) / 2 - 2);
    if (half < 1) continue;
    // Use the global mirror number so scrolling back reproduces the offset.
    const hash = Math.imul(i ^ Math.imul(level.seed, 1597334677), 2654435761) >>> 0;
    const room = Math.max(0, (bottom - top) / 2 - half - 2);
    const center = (top + bottom) / 2 + (hash / 2147483648 - 1) * room;
    result.push({ x, top: center - half, bottom: center + half });
  }
  return result;
}

export function pickups(from: number, to: number, level: Level) {
  const result: (Point & { id: number; radius: number })[] = [];
  if (!level.pickupFrequency) return result;
  const spacing = 1000 / level.pickupFrequency;
  const size = level.pickupSize / 2;
  const first = Math.max(0, Math.floor((from - size) / spacing));
  for (let id = first; (id + 0.34) * spacing <= to + size; id++) {
    const x = (id + 0.34) * spacing;
    if (x + size < from) continue;
    const { top, bottom } = channel(x, size, level);
    const radius = Math.min(size, (bottom - top) / 2 - 2);
    if (radius < 1) continue;
    const hash = Math.imul(id ^ Math.imul(level.seed, 747796405), 2246822519) >>> 0;
    const room = Math.max(0, bottom - top - 2 * radius - 4);
    const y = (top + bottom) / 2 + (hash / 4294967296 - 0.5) * room;
    result.push({ id, x, y, radius });
  }
  return result;
}

// Leave the initial aim preview (135 m + 48 m) free of fields.
const FIRST_WELL = 265;
export function wells(from: number, to: number, level: Level) {
  const result: (Point & { radius: number; field: number })[] = [];
  if (!level.wellFrequency) return result;
  const spacing = 1000 / level.wellFrequency;
  const field = level.wellField / 2;
  const first = Math.max(0, Math.ceil((from - field - FIRST_WELL) / spacing));
  for (let i = first; FIRST_WELL + i * spacing <= to + field; i++) {
    const x = FIRST_WELL + i * spacing;
    const radius = level.wellSize / 2;
    const { top, bottom } = channel(x, radius, level);
    const room = Math.max(0, (bottom - top) / 2 - radius - 1);
    const hash = Math.imul(i ^ Math.imul(level.seed, 982451653), 2654435761) >>> 0;
    const y = (top + bottom) / 2 + (hash / 2147483648 - 1) * room * .75;
    result.push({ x, y, radius, field });
  }
  return result;
}

// Integrate curvature at fixed distances, independent of frame rate. Only
// perpendicular acceleration turns the ray. Soften it inside the core.
const PULL_STEP = 2;
function bend(beam: Beam, fields: ReturnType<typeof wells>, level: Level) {
  const { point, direction } = beam;
  let turn = 0;
  for (const well of fields) {
    const x = well.x - point.x, y = well.y - point.y;
    const d = Math.hypot(x, y);
    if (d >= well.field) continue;
    const lateral = direction.x * y - direction.y * x;
    const falloff = (1 - d / well.field) / Math.max(d, well.radius);
    turn += lateral * falloff * level.wellPull / 100 * PULL_STEP * .085;
  }
  if (Math.abs(turn) < EPSILON) return;
  let angle = Math.atan2(direction.y, direction.x) + turn;
  if (direction.x >= 0 && Math.abs(angle) > Math.PI / 2) {
    angle += (Math.sign(angle) * Math.PI / 2 - angle) * level.forwardBias / 100;
  }
  beam.direction = { x: Math.cos(angle), y: Math.sin(angle) };
  beam.impacts.push({ point, bend: true, transmitted: null, loss: 0, time: beam.time });
}

function collect(beam: Beam, length: number, level: Level) {
  const { point, direction } = beam;
  const end = point.x + direction.x * length;
  const items = pickups(Math.min(point.x, end), Math.max(point.x, end), level);
  if (direction.x < 0) items.reverse();
  for (const item of items) {
    if (beam.collected.has(item.id) || beam.power >= 100) continue;
    // Check the entire segment so fast beams can't skip over a small pickup.
    const projection = (item.x - point.x) * direction.x + (item.y - point.y) * direction.y;
    const closest = advance(point, direction, Math.max(0, Math.min(length, projection)));
    if (Math.hypot(item.x - closest.x, item.y - closest.y) > item.radius) continue;
    const gain = Math.min(level.pickupPower, 100 - beam.power);
    beam.power += gain;
    beam.collected.add(item.id);
    beam.boost = { point: item, gain, time: beam.time };
  }
}

export function launch({ angle, intensity }: Shot, level = DEFAULT_LEVEL): Beam {
  const origin = { x: level.startDistance, y: 0 };
  angle = aimAngle(angle);
  return {
    origin, collected: new Set<number>(), section: startSection(level), point: { ...origin },
    direction: { x: Math.cos(angle * RAD), y: -Math.sin(angle * RAD) },
    power: intensity, distance: origin.x, time: 0, bounces: 0, impacts: [], untilPull: 0, end: null,
  };
}

// Intersect the whole ray step with both rails and every nearby facet.
// The normals point out of the playable area, including on the lower rail.
export function nextHit(p: Point, v: Point, range: number, level: Level) {
  let distance = Infinity;
  let normal: Point = { x: 0, y: Math.sign(v.y) };
  const end = p.x + v.x * range;
  const check = (a: Point, b: Point, side: number) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const det = dx * v.y - dy * v.x;
    if (det * side <= EPSILON) return;
    const t = (dx * (a.y - p.y) - dy * (a.x - p.x)) / det;
    if (t < -EPSILON || t >= distance) return;
    const x = p.x + t * v.x;
    if (x < a.x - EPSILON || x > b.x + EPSILON) return;
    const scale = side / Math.hypot(dx, dy);
    normal = { x: -dy * scale, y: dx * scale };
    distance = Math.max(0, t);
  };
  const from = Math.min(p.x, end);
  const to = Math.max(p.x, end);
  for (const side of [-1, 1]) {
    const path = wallPath(from - 1, to + 1, side, level);
    for (let i = 1; i < path.length; i++) check(path[i - 1], path[i], side);
  }
  for (const { a, tip, b } of prisms(from, to, level)) {
    check(a, tip, Math.sign(a.y));
    check(tip, b, Math.sign(a.y));
  }
  if (v.x < 0) {
    for (const mirror of mirrors(from, to, level)) {
      const t = (mirror.x - p.x) / v.x;
      const y = p.y + t * v.y;
      if (t >= 0 && t < distance && y >= mirror.top && y <= mirror.bottom) {
        distance = t;
        normal = { x: -1, y: 0 };
      }
    }
  }
  return distance <= range ? { distance, normal, point: advance(p, v, distance) } : null;
}

export function reflect(v: Point, normal: Point, level: Level) {
  if (normal.y === 0 && normal.x === -1) {
    return { reflected: { x: -v.x, y: v.y }, transmitted: null, fraction: 0 };
  }
  const cosine = v.x * normal.x + v.y * normal.y;
  const reflected = advance(v, normal, -2 * cosine);
  if (level.forwardBias && reflected.x < 0) {
    // Rotate inside the open half-plane of the facet. Simply flipping x
    // would send the beam through a steep, left-facing triangle.
    const side = Math.sign(normal.y);
    // Measure from the vertical toward the right, leaving clearance at the edge.
    const start = Math.atan2(reflected.x, -side * reflected.y);
    const end = 0.85 * Math.atan2(Math.abs(normal.y), Math.max(0, normal.x));
    const biased = start + (end - start) * level.forwardBias / 100;
    reflected.x = Math.sin(biased);
    reflected.y = -side * Math.cos(biased);
  }
  const ratio = 1 / Math.sin(level.criticalAngle * RAD);
  const sin2 = ratio * ratio * Math.max(0, 1 - cosine * cosine);
  if (sin2 >= 1 - EPSILON) {
    return { reflected, transmitted: null, fraction: 0 };
  }
  // Snell's law bends the escaping ray away from the normal. A partially
  // mirrored surface limits transmission, tapering to zero at the cutoff.
  const outCos = Math.sqrt(1 - sin2);
  const transmitted = advance({ x: v.x * ratio, y: v.y * ratio }, normal, outCos - ratio * cosine);
  return { reflected, transmitted, fraction: outCos * level.leakage / 100 };
}

export function step(beam: Beam, dt: number, level: Level) {
  if (beam.end) return;
  let remaining = dt;
  const baseSpeed = level.scaledLightSpeed ? lightSpeed(level.mercuryDistance) : level.speed;
  const reach = dt * baseSpeed * (level.scaledLightSpeed ? 1 : 2);
  const fields = level.wellPull ? wells(beam.point.x - reach, beam.point.x + reach, level) : [];
  const start = FIRST_WELL - level.wellField / 2;
  while (remaining > EPSILON && !beam.end) {
    const active = level.wellPull && level.wellFrequency && beam.point.x >= start - EPSILON;
    if (active && beam.untilPull <= EPSILON) {
      bend(beam, fields, level);
      beam.untilPull = PULL_STEP;
    }
    const { point, direction } = beam;
    const back = direction.x < 0 ? Math.max(0, (beam.origin.x - point.x) / direction.x) : Infinity;
    const index = medium(beam.section).index;
    const next = beam.section + Math.sign(direction.x);
    const boundary = sectionStart(Math.max(next, beam.section), level.seed);
    const crossing = next < 0 || direction.x === 0 ? Infinity :
      Math.max(0, (boundary - point.x) / direction.x);
    // Unit direction gives 1× horizontally, 1.5× at 45°, and 2× vertically.
    const speed = baseSpeed * (level.scaledLightSpeed ? 1 : 1 + direction.y ** 2) / index;
    const sample = active ? beam.untilPull :
      level.wellPull && level.wellFrequency && direction.x > 0 ? (start - point.x) / direction.x : Infinity;
    const range = Math.min(back, remaining * speed, crossing, sample);
    const hit = nextHit(point, direction, range, level);
    const length = hit ? hit.distance : range;
    beam.time += length / speed;
    if (beam.power < 100) collect(beam, length, level);
    beam.point = hit ? hit.point : advance(point, direction, length);
    beam.distance = Math.max(beam.distance, beam.point.x);
    remaining -= length / speed;
    beam.untilPull = active ? beam.untilPull - length : 0;
    if (!hit && back === range) {
      beam.end = 'returned';
      break;
    }
    if (!hit && crossing === range) {
      beam.point.x = boundary;
      // At a vertical interface Snell's law preserves n * direction.y.
      const y = direction.y * index / medium(next).index;
      if (Math.abs(y) >= 1) {
        beam.direction = { x: -direction.x, y: direction.y };
        beam.bounces++;
      } else {
        beam.direction = { x: Math.sign(direction.x) * Math.sqrt(1 - y * y), y };
        beam.section = next;
      }
      beam.impacts.push({ point: beam.point, normal: Math.abs(y) >= 1 ? { x: 1, y: 0 } : undefined, transmitted: null, loss: 0, time: beam.time });
      continue;
    }
    if (!hit) continue;
    const { reflected, transmitted, fraction } = reflect(direction, hit.normal, level);
    // Percentage losses approach zero indefinitely. Spend the remainder
    // on the hit that brings the whole-percent meter to zero.
    const remainingPower = beam.power * (1 - fraction);
    const loss = Math.round(remainingPower) === 0 ? beam.power : beam.power * fraction;
    beam.direction = reflected;
    beam.bounces++;
    beam.power -= loss;
    beam.impacts.push({ point: hit.point, normal: hit.normal, transmitted, loss, time: beam.time });
    if (beam.power === 0) beam.end = 'depleted';
  }
  // Keep the last vertex before the tail so long straight sections stay aligned.
  while (beam.impacts.length > 1 && beam.impacts[1].time < beam.time - Math.max(1.35, TRAIL * 1.5 / baseSpeed)) beam.impacts.shift();
}

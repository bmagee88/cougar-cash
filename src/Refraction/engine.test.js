import { kilometersPerMeter, DEFAULT_LEVEL, DEFAULT_SHOT, launch, MEDIA_DEMO, medium, mirrors, nextHit, pickups, prisms, reflect, sectionStart, step, WALL, wallAt, wells } from './engine';

test.each([[0, 500, 0], [90, 500, 0], [45, 1000, 1], [25, 250, 2]])(
  'scaled light speed at %i degrees, %i m to Mercury and section %i', (angle, mercuryDistance, section) => {
    const b = launch(DEFAULT_SHOT);
    const a = angle * Math.PI / 180;
    b.direction = { x: Math.cos(a), y: Math.sin(a) };
    b.section = section;
    const x = sectionStart(section, 1) + 10;
    b.point.x = x;
    step(b, 1, { ...DEFAULT_LEVEL, scaledLightSpeed: true, mercuryDistance, speed: 500, height: 1, wellFrequency: 0 });
    expect(Math.hypot(b.point.x - x, b.point.y)).toBeCloseTo(mercuryDistance / 193.17 / medium(section).index, 3);
  }
);

test('vertical travel adds no forward kilometers even after a bounce', () => {
  for (const mercuryDistance of [500, 2000]) {
    const b = launch({ angle: 90, intensity: 100 });
    b.point.y = -49;
    step(b, 1, { ...DEFAULT_LEVEL, scaledLightSpeed: true, realDistance: true, mercuryDistance });
    expect(b.bounces).toBe(1);
    expect(b.distance * kilometersPerMeter(mercuryDistance)).toBeCloseTo(0);
  }
});

test('gravity turns a passing beam toward the core without counting a bounce or losing power', () => {
  const level = { ...DEFAULT_LEVEL, height: 1, growth: 0, speed: 500, wellField: 60, wellSize: 6 };
  const [well] = wells(0, 400, level);
  expect(well).toMatchObject({ field: 30, radius: 3 });
  const fly = (frames, pull) => {
    const beam = launch(DEFAULT_SHOT);
    beam.point = { x: well.x - 35, y: well.y - 10 };
    beam.direction = { x: 1, y: 0 };
    for (let i = 0; i < frames; i++) step(beam, .07 / frames, { ...level, wellPull: pull });
    return beam;
  };
  const fast = fly(1, 50);
  expect(fast.bounces).toBe(0);
  expect(fast.power).toBe(100);
  expect(fast.direction.y).toBeGreaterThan(0);
  expect(fast.direction.y).toBeCloseTo(fly(12, 50).direction.y, 8);
  expect(fly(1, 0).direction.y).toBe(0);
  expect(wells(0, 400, { ...level, wellFrequency: 0 })).toEqual([]);
});
import { camera } from './draw';

test('power pickups work at full speed in either direction, once per shot', () => {
  const level = { ...DEFAULT_LEVEL, pickupSize: 4, pickupPower: 17, speed: 500, height: 1, mirrorFrequency: 0 };
  const items = pickups(0, 1000, level);
  expect(items).toHaveLength(level.pickupFrequency);
  expect(pickups(0, 1000, { ...level, pickupFrequency: 0 })).toHaveLength(0);
  const { x, y } = items[0];
  for (const intensity of [50, 95, 100]) {
    const b = launch({angle: 15, intensity});
    b.point = { x: x - 10, y };
    b.direction = { x: 1, y: 0 };
    step(b, 0.04, level);
    expect(b.power).toBe(Math.min(100, intensity + 17));
    b.direction.x = -1;
    b.power = 40;
    step(b, 0.04, level);
    expect(b.power).toBe(intensity === 100 ? 57 : 40);
    expect(b.collected.size).toBe(1);
  }
});

test('mirror offsets vary on a uniform course and stay fixed when revisiting', () => {
  const level = { ...DEFAULT_LEVEL, variation: 0, height: 1, growth: 0, largeTriangles: false };
  const list = mirrors(0, 1000, level);
  const centers = list.map(m => (m.top + m.bottom) / 2);
  expect(Math.min(...centers)).toBeLessThan(-5);
  expect(Math.max(...centers)).toBeGreaterThan(5);
  expect(mirrors(300, 900, level)).toEqual(list.filter(m => m.x >= 300 && m.x <= 900));
  for (const m of list) {
    expect(m.top).toBeGreaterThanOrEqual(-48);
    expect(m.bottom).toBeLessThanOrEqual(48);
  }
});

test('one-way mirrors only reflect leftward hits within their height', () => {
  const level = { ...DEFAULT_LEVEL, mirrorFrequency: 10, mirrorHeight: 12, height: 10, largeTriangles: false, growth: 0, speed: 500 };
  const list = mirrors(0, 1000, level);
  expect(list).toHaveLength(10);
  expect(mirrors(0, 1000, { ...level, mirrorFrequency: 0 })).toHaveLength(0);
  const { x, top, bottom } = list[0];
  expect(bottom - top).toBeCloseTo(12);
  for (const [vx, offset, expected] of [[1, 0, 0], [-1, 0, 1], [-1, 9, 0]]) {
    const b = launch(DEFAULT_SHOT);
    b.point = { x: x - 8 * vx, y: top + 6 + offset };
    b.direction = { x: vx, y: 0 };
    step(b, 0.04, level);
    expect(b.bounces).toBe(expected);
    expect(b.point.x).toBeCloseTo(x + (expected ? 1 : vx) * 12);
    expect(b.power).toBe(100);
  }
});

test('decimal narrowing is shared across walls and stops at a 30 m gap', () => {
  const level = { ...DEFAULT_LEVEL, narrowing: 0.7, growth: 0.3, variation: 0 };
  expect(wallAt(100, level) * 2).toBeCloseTo(99.3);
  expect(wallAt(20000, level) * 2).toBe(30);
  const triangle = prisms(120, 120, level).find(p => p.a.y > 0);
  expect(triangle.a.y).toBeCloseTo(wallAt(triangle.a.x, level));
  expect(wallAt(triangle.tip.x, level) - triangle.tip.y).toBeCloseTo(25.3);
  const hit = nextHit({ x: 78, y: 0 }, { x: 0, y: 1 }, 60, level);
  expect(hit.distance).toBeCloseTo(wallAt(78, level));
  expect(hit.normal.x).toBeGreaterThan(0);
});

test.each([1, 2, 3, 51, 999])('simulated start respects section %i and its launch line', section => {
  const startDistance = sectionStart(section, 1);
  const level = { ...DEFAULT_LEVEL, startDistance, mirrorFrequency: 0, wellFrequency: 0 };
  const beam = launch(DEFAULT_SHOT, level);
  expect(beam.section).toBe(section);
  expect(launch(DEFAULT_SHOT, { ...level, startDistance: startDistance - 1 }).section).toBe(section - 1);
  expect(beam.distance).toBe(startDistance);
  const view = camera(1000, 400, null, startDistance);
  expect(view.screen(beam.point).x).toBeCloseTo(90);
  step(beam, .02, level);
  expect(beam.distance).toBeGreaterThan(startDistance);
  beam.direction = { x: -1, y: 0 };
  step(beam, .1, level);
  expect(beam.end).toBe('returned');
  expect(beam.point.x).toBeCloseTo(startDistance);
});

test('the demo reaches water and glass and returns to air', () => {
  const b = launch(MEDIA_DEMO.shot);
  const visited = new Set();
  while (!b.end && b.time < 60 && b.section < 3) {
    step(b, 1 / 60, MEDIA_DEMO.level);
    visited.add(medium(b.section).name);
  }
  expect([...visited]).toEqual(['Air', 'Water', 'Glass']);
  expect(b.section).toBe(3);
  expect(medium(b.section).name).toBe('Air');
});

test('medium boundaries are reproducible and spaced 800–1200 m apart', () => {
  for (let i = 0; i < 100; i++) {
    const gap = sectionStart(i + 1, 1) - sectionStart(i, 1);
    expect(gap).toBeGreaterThanOrEqual(800);
    expect(gap).toBeLessThanOrEqual(1200);
  }
});

test.each([0, 1, 2])('crossing section %i and reversing restores angle and speed', section => {
  // Measure Snell's law in isolation from continuous gravitational bending.
  const level = { ...DEFAULT_LEVEL, largeTriangles: false, speed: 100, wellFrequency: 0 };
  const b = launch({ angle: 20, intensity: 100 });
  const start = sectionStart(section + 1, level.seed) - 0.5;
  b.section = section;
  b.point.x = start;
  const initial = b.direction;
  step(b, 0.012, level);
  expect(b.section).toBe(section + 1);
  expect(b.direction.y * medium(b.section).index).toBeCloseTo(initial.y * medium(section).index);
  b.direction = { x: -b.direction.x, y: -b.direction.y };
  step(b, 0.012, level);
  expect(b.section).toBe(section);
  expect(b.point.x).toBeCloseTo(start);
  expect(b.point.y).toBeCloseTo(0);
  expect(b.direction.x).toBeCloseTo(-initial.x);
  expect(b.bounces).toBe(0);
  expect(b.power).toBe(100);
});

test('a steep glass exit reflects inside glass without changing the medium', () => {
  const b = launch({ angle: 60, intensity: 100 });
  b.section = 2;
  b.point.x = sectionStart(3, 1) - 0.1;
  step(b, 0.02, { ...DEFAULT_LEVEL, largeTriangles: false });
  expect(b.section).toBe(2);
  expect(b.bounces).toBe(1);
  expect(b.direction.x).toBeLessThan(0);
});

test('disabling large triangles clears the centerline without shifting other triangles', () => {
  const normal = prisms(0, 2000, DEFAULT_LEVEL);
  const small = prisms(0, 2000, { ...DEFAULT_LEVEL, largeTriangles: false });
  expect(normal.some(p => p.tip.y * p.a.y < 0)).toBe(true);
  expect(small).toHaveLength(normal.length);
  small.forEach((p, i) => {
    expect(p.tip.y * p.a.y).toBeGreaterThan(0);
    expect(p.a).toEqual(normal[i].a);
    expect(p.b).toEqual(normal[i].b);
    if (normal[i].tip.y * p.a.y > 0) expect(p).toEqual(normal[i]);
  });
});

test('forward bias preserves unit direction length and leakage', () => {
  const normal = { x: 0.8, y: 0.6 };
  const results = [0, 50, 100].map(forwardBias =>
    reflect(normal, normal, { ...DEFAULT_LEVEL, forwardBias }));
  expect(results[0].reflected.x).toBeLessThan(results[1].reflected.x);
  expect(results[1].reflected.x).toBeLessThan(results[2].reflected.x);
  expect(results[2].reflected.x).toBeGreaterThan(0);
  for (const { reflected, fraction } of results) {
    expect(Math.hypot(reflected.x, reflected.y)).toBeCloseTo(1);
    expect(reflected.x * normal.x + reflected.y * normal.y).toBeLessThan(0);
    expect(fraction).toBe(results[0].fraction);
  }
});

test('full forward bias prevents backtracking throughout a shot', () => {
  const level = { ...DEFAULT_LEVEL, forwardBias: 100 };
  const b = launch(DEFAULT_SHOT);
  while (!b.end && b.time < 90) {
    step(b, 0.1, level);
    expect(b.point.x).toBeCloseTo(b.distance);
  }
  expect(b.end).toBe('depleted');
});

test('spacing can close the gap and overlap bases without shrinking them', () => {
  for (const spacing of [100, 75, 50]) {
    const level = { ...DEFAULT_LEVEL, variation: 0, spacing };
    const [first, second] = prisms(0, 200, level).filter(p => p.a.y === WALL);
    expect(first.b.x - first.a.x).toBe(63);
    expect(second.a.x - first.b.x).toBeCloseTo(84 * spacing / 100 - 63);
  }
});

test('wide overlapping triangles produce the same hits at 500 m/s across frame rates', () => {
  const level = { ...DEFAULT_LEVEL, speed: 500, width: 180, spacing: 35, tilt: 25 };
  const coarse = launch(DEFAULT_SHOT);
  const fine = launch(DEFAULT_SHOT);
  step(coarse, 1, level);
  for (let i = 0; i < 120; i++) step(fine, 1 / 120, level);
  expect(coarse.bounces).toBeGreaterThan(0);
  expect(coarse.bounces).toEqual(fine.bounces);
  expect(coarse.distance).toBeCloseTo(fine.distance);
  expect(coarse.power).toBeCloseTo(fine.power);
});

const up = { x: 0, y: -1 };

test('a glancing hit reflects at the same angle with total internal reflection', () => {
  const direction = { x: 0.8, y: -0.6 };
  const result = reflect(direction, up, DEFAULT_LEVEL);
  expect(result.reflected).toEqual({ x: 0.8, y: 0.6 });
  expect(result.transmitted).toBeNull();
  expect(result.fraction).toBe(0);
});

test('below the critical angle the outgoing ray obeys Snell’s law', () => {
  const level = { ...DEFAULT_LEVEL, criticalAngle: 30 };
  const direction = { x: 0.25, y: -Math.sqrt(1 - 0.25 ** 2) };
  const { transmitted, fraction } = reflect(direction, up, level);
  expect(transmitted.x).toBeCloseTo(0.5);
  expect(transmitted.y).toBeCloseTo(-Math.sqrt(0.75));
  expect(fraction).toBeGreaterThan(0);
  expect(fraction).toBeLessThan(level.leakage / 100);
  expect(reflect(up, up, level).fraction).toBeCloseTo(level.leakage / 100);
});

test('the preview and a large time step hit the same facet without tunneling', () => {
  const shot = launch(DEFAULT_SHOT);
  const hit = nextHit(shot.point, shot.direction, 135, DEFAULT_LEVEL);
  expect(Math.abs(hit.point.y)).toBeLessThan(WALL);
  step(shot, 4, DEFAULT_LEVEL);
  expect(shot.impacts[0].point).toEqual(hit.point);
  expect(shot.bounces).toBeGreaterThan(1);
  const slow = launch(DEFAULT_SHOT);
  for (let i = 0; i < 240; i++) step(slow, 1 / 60, DEFAULT_LEVEL);
  expect(slow.point.x).toBeCloseTo(shot.point.x);
  expect(slow.point.y).toBeCloseTo(shot.point.y);
  expect(slow.power).toBeCloseTo(shot.power);
});

test.each([[0, 1], [45, 1.5], [-45, 1.5], [90, 2], [-90, 2]])('speed scales with travel angle %i', (angle, multiplier) => {
  const b = launch(DEFAULT_SHOT);
  const radians = angle * Math.PI / 180;
  b.direction = { x: Math.cos(radians), y: Math.sin(radians) };
  step(b, 0.1, DEFAULT_LEVEL);
  expect(Math.hypot(b.point.x, b.point.y)).toBeCloseTo(0.1 * DEFAULT_LEVEL.speed * multiplier);
});

test('a normal hit on a flat wall loses power and reflects before the next frame', () => {
  const b = launch({ angle: 90, intensity: 10 });
  step(b, 1, DEFAULT_LEVEL);
  expect(b.power).toBeCloseTo(5.5);
  expect(b.point.y).toBeCloseTo(-16);
  expect(b.impacts[0].transmitted.y).toBeCloseTo(-1);
  step(b, 2, DEFAULT_LEVEL);
  expect(b.power).toBeLessThan(5);
  expect(b.end).toBeNull();
  while (b.time < 12 && !b.end) {
    expect(Math.round(b.power)).toBeGreaterThan(0);
    step(b, 0.1, DEFAULT_LEVEL);
  }
  expect(b.power).toBe(0);
  expect(b.end).toBe('depleted');
});

test('a returning beam keeps its furthest distance', () => {
  const b = launch({ angle: -50, intensity: 100 });
  step(b, 5, DEFAULT_LEVEL);
  expect(b.end).toBe('returned');
  expect(b.point.x).toBeCloseTo(0);
  expect(b.distance).toBeCloseTo(b.impacts[0].point.x);
  expect(b.distance).toBeGreaterThan(0);
});

test('the same seed reproduces the same course when scrolling back', () => {
  const level = { ...DEFAULT_LEVEL, seed: 31, spacing: 80 };
  expect(prisms(600, 800, level)).toEqual(
    prisms(0, 1000, level).filter(({ a, b }) => b.x >= 600 && a.x <= 800)
  );
  expect(prisms(600, 800, level)).not.toEqual(prisms(600, 800, { ...level, seed: 32 }));
});

test('angles inside the blocked zone snap to the nearest allowed direction', () => {
  for (const angle of [-15, -9, 0, 4, 15]) {
    const b = launch({angle, intensity: 100});
    expect(b.direction.y).toBeCloseTo(Math.sin(Math.PI / 12) * (angle < 0 ? 1 : -1));
  }
});

test('height gain applies once per 100 m of course, independent of the camera', () => {
  const level = { ...DEFAULT_LEVEL, growth: 3, variation: 0, largeTriangles: false };
  for (const p of prisms(0, 1500, level)) {
    expect(Math.abs(p.tip.y - p.a.y)).toBe(Math.min(48, 25 + 3 * Math.floor(p.tip.x / 100)));
  }
});

test('a low custom height still puts a prism in the path of a horizontal ray', () => {
  const level = { ...DEFAULT_LEVEL, height: 70, seed: 6, spacing: 160 };
  const hit = nextHit({x: 0, y: 0}, {x: 1, y: 0}, 500, level);
  expect(hit).not.toBeNull();
  expect(hit.point.y).toBe(0);
});

test('the camera follows the beam without changing its physics on narrow screens', () => {
  const b = launch({ angle: 15, intensity: 100 });
  step(b, 3, { ...DEFAULT_LEVEL, height: 20 });
  const narrow = camera(360, 320, b);
  const wide = camera(1200, 480, b);
  expect(narrow.screen(b.point).x).toBeCloseTo(360 * 0.4);
  expect(wide.screen(b.point).x).toBeCloseTo(1200 * 0.4);
  const angle = Math.PI / 12;
  expect(b.distance).toBeCloseTo(3 * DEFAULT_LEVEL.speed * (1 + Math.sin(angle) ** 2) * Math.cos(angle));
});

test('all integer launch angles finish on the default course', () => {
  for (let angle = -60; angle <= 60; angle++) {
    const b = launch({ angle, intensity: 100 });
    while (!b.end && b.time < 90) {
      step(b, 0.25, DEFAULT_LEVEL);
      if (Math.abs(b.point.y) > WALL + 0.0001) throw new Error('Escaped at ' + angle);
    }
    expect(b.end).toBeTruthy();
    expect(b.distance).toBeGreaterThan(0);
  }
});

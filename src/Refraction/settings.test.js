import { DEFAULT_LEVEL, MEDIA_DEMO } from './engine';
import { readLevel, saveLevel, settings, settingScale } from './settings';
import { decodeLevel, encodeLevel } from './levelCode';

afterEach(() => localStorage.clear());

test('a settings code survives typing, importing, and reloading', () => {
  const level = { ...MEDIA_DEMO.level, seed: 73, realDistance: true, scaledLightSpeed: true, mercurySize: 1.35, wellField: 84.5, growth: 0.3, narrowing: 9.7, tilt: -35, mirrorHeight: 42.8, pickupSize: 8.3 };
  const code = encodeLevel(level);
  const imported = decodeLevel(code.toLowerCase().replace(/-/g, ' '));
  expect(imported).toEqual(level);
  saveLevel(imported);
  expect(readLevel()).toEqual(level);
  expect(decodeLevel(code.slice(0, -1))).toBeNull();
  expect(decodeLevel(code[0] + '0' + code.slice(2))).toBeNull();
  expect(decodeLevel('bad input')).toBeNull();
});

test.each([1, 500, 50997, 1000000])('simulated start at %i m survives sharing and reloading', startDistance => {
  const level = { ...DEFAULT_LEVEL, startDistance, scaledLightSpeed: true, realDistance: true };
  saveLevel(level);
  expect(readLevel()).toEqual(level);
  expect(decodeLevel(encodeLevel(level))).toEqual(level);
});

test('hundredth-meter progression survives sharing and reloading', () => {
  const level = { ...DEFAULT_LEVEL, growth: 0.01, narrowing: 2.37, startDistance: 12000 };
  expect(encodeLevel(level)).toMatch(/^Z/);
  saveLevel(decodeLevel(encodeLevel(level)));
  expect(readLevel()).toEqual(level);
});

test('real distance can be shared independently of light speed', () => {
  const level = { ...DEFAULT_LEVEL, realDistance: true };
  expect(decodeLevel(encodeLevel(level))).toEqual(level);
});

test('all Dev settings round trip at the limits and each slider increment', () => {
  expect(encodeLevel(DEFAULT_LEVEL)).toBe('R000-0R');
  for (const [key, , min, max, suffix] of settings) {
    const scale = settingScale(key, suffix);
    for (let value = min * scale; value <= max * scale; value++) {
      const level = { ...DEFAULT_LEVEL, [key]: value / scale, largeTriangles: false };
      expect(decodeLevel(encodeLevel(level))).toEqual(level);
    }
  }
  const all = { ...DEFAULT_LEVEL, largeTriangles: false };
  for (const [key, , min, max] of settings) all[key] = all[key] === max ? min : max;
  expect(decodeLevel(encodeLevel(all))).toEqual(all);
});

test('restores applied settings including zeroes, decimals, switches and course seed', () => {
  const level = { ...MEDIA_DEMO.level, seed: 82, narrowing: 0.7, mirrorFrequency: 0 };
  saveLevel(level);
  expect(readLevel()).toEqual(level);
  saveLevel(DEFAULT_LEVEL);
  expect(readLevel()).toEqual(DEFAULT_LEVEL);
});

test('missing or invalid settings fall back to defaults without losing valid values', () => {
  localStorage.setItem('refraction:level:v1', '{');
  expect(readLevel()).toEqual(DEFAULT_LEVEL);
  localStorage.setItem('refraction:level:v1', JSON.stringify({ speed: 0, seed: 42, largeTriangles: 'false' }));
  expect(readLevel()).toEqual({ ...DEFAULT_LEVEL, seed: 42 });
});

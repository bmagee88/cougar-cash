import { DEFAULT_LEVEL, kilometersPerMeter } from './engine';
import { liveKilometers, positionLabel, ruler } from './distance';

test('the live counter keeps trailing zeroes as digits change', () => {
  expect(liveKilometers(1200000)).toBe('1.200M');
  expect(liveKilometers(1201000)).toBe('1.201M');
});

test('planet countdown and ruler use the same horizontal distance scale', () => {
  for (const mercuryDistance of [150, 500, 2000]) {
    const level = { ...DEFAULT_LEVEL, mercuryDistance, realDistance: true };
    const { interval, label } = ruler(2, level);
    expect(interval * 2).toBeGreaterThanOrEqual(84);
    expect(label(0)).toBe('0 km');
    expect(label(1)).toMatch(/M km$/);
    expect(positionLabel(mercuryDistance, level, true).trim()).toBe(
      Math.ceil(kilometersPerMeter(500) * 500).toLocaleString('en') + ' km'
    );
  }
  expect(positionLabel(500, DEFAULT_LEVEL, true).trim()).toBe('500 m');
  expect(ruler(2, DEFAULT_LEVEL).label(1)).toBe('50 m');
});

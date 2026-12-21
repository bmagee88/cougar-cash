import { DEFAULT_LEVEL, Level } from './engine';

const STORAGE_KEY = 'refraction:level:v1';

export const settings: [Exclude<keyof Level, 'largeTriangles' | 'scaledLightSpeed' | 'realDistance' | 'startDistance'>, string, number, number, string][] = [
  ['seed', 'Course seed', 1, 100, ''],
  ['height', 'Triangle height', 1, 130, '%'],
  ['growth', 'Height gain per 100 m', 0, 10, ' m'],
  ['narrowing', 'Narrowing per 100 m', 0, 10, ' m'],
  ['width', 'Triangle width', 30, 180, '%'],
  ['spacing', 'Triangle spacing', 30, 180, '%'],
  ['variation', 'Shape variation', 0, 100, '%'],
  ['tilt', 'Peak offset', -40, 40, '%'],
  ['mirrorFrequency', 'Mirrors per km', 0, 20, ''],
  ['mirrorHeight', 'Mirror height', 2, 90, ' m'],
  ['pickupFrequency', 'Power pickups per km', 0, 20, ''],
  ['pickupSize', 'Pickup diameter', 4, 24, ' m'],
  ['pickupPower', 'Power per pickup', 1, 100, '%'],
  ['speed', 'Base beam speed', 20, 500, ' m/s'],
  ['forwardBias', 'Forward bias', 0, 100, '%'],
  ['criticalAngle', 'Critical angle', 25, 65, '°'],
  ['leakage', 'Maximum loss per hit', 10, 85, '%'],
  ['mercuryDistance', 'Sun to Mercury', 150, 2000, ' m'],
  ['asteroidSpeed', 'Asteroid speed', 0, 200, '%'],
  ['asteroidCount', 'Asteroid count', 0, 40, ''],
  ['mercurySize', 'Mercury diameter', 0.05, 5, ' m'],
  ['wellFrequency', 'Gravity wells per km', 0, 12, ''],
  ['wellPull', 'Pull strength', 0, 100, '%'],
  ['wellSize', 'Core diameter', 2, 20, ' m'],
  ['wellField', 'Field diameter', 20, 150, ' m'],
];

export function settingScale(key: keyof Level, suffix: string) {
  if (key === 'growth' || key === 'narrowing') return 100;
  return key === 'mercurySize' ? 20 : suffix === ' m' ? 10 : 1;
}

export const MAX_START = 1000000;

export function readLevel(): Level {
  const level = { ...DEFAULT_LEVEL };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return level;
    for (const [key, , min, max, suffix] of settings) {
      const value = saved[key];
      if (Number.isFinite(value) && value >= min && value <= max) {
        const scale = settingScale(key, suffix);
        level[key] = Math.round(value * scale) / scale;
      }
    }
    if (Number.isInteger(saved.startDistance) && saved.startDistance >= 0 && saved.startDistance <= MAX_START) {
      level.startDistance = saved.startDistance;
    }
    if (typeof saved.realDistance === 'boolean') level.realDistance = saved.realDistance;
    if (typeof saved.scaledLightSpeed === 'boolean') level.scaledLightSpeed = saved.scaledLightSpeed;
    if (typeof saved.largeTriangles === 'boolean') level.largeTriangles = saved.largeTriangles;
  } catch { /* Use defaults when storage is blocked or the saved data is invalid. */ }
  return level;
}

export function saveLevel(level: Level) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(level));
  } catch { /* Keep the applied settings in memory if storage is unavailable. */ }
}

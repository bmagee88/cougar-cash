import { kilometersPerMeter, Level } from './engine';

const compact = new Intl.NumberFormat('en', {
  notation: 'compact', minimumSignificantDigits: 4, maximumSignificantDigits: 4,
});
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 5 });

export function liveKilometers(km: number) {
  return km < 1000 ? String(km) : compact.format(km);
}

export function positionLabel(meters: number, level: Level, countdown = false) {
  const value = level.realDistance ? meters * kilometersPerMeter(level.mercuryDistance) : meters;
  const rounded = countdown ? Math.ceil(value) : Math.round(value);
  const digits = rounded.toLocaleString('en');
  return (countdown ? digits.padStart(level.realDistance ? 13 : 7) : digits) + (level.realDistance ? ' km' : ' m');
}

export function ruler(scale: number, level: Level) {
  if (!level.realDistance) {
    const interval = scale > 5 ? 25 : 50;
    return { interval, label: (i: number) => i * interval + ' m' };
  }
  // Choose a round number of kilometers with enough space for each label.
  const ratio = kilometersPerMeter(level.mercuryDistance);
  const target = 84 * ratio / scale;
  const unit = 10 ** Math.floor(Math.log10(target));
  const km = [1, 2, 5, 10].find(n => n * unit >= target)! * unit;
  return { interval: km / ratio, label: (i: number) => short.format(i * km) + ' km' };
}

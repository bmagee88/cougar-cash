import { DEFAULT_LEVEL, Level } from './engine';
import { MAX_START, settings, settingScale } from './settings';

// R identifies the first format. Keep its field order, scales and defaults
// stable so previously shared codes continue to work across deployments.
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const buildFields = (precise: boolean) => settings.map(([key, , min, max, suffix]) => {
  const legacyStep = !precise && (key === 'growth' || key === 'narrowing');
  const scale = legacyStep ? 10 : settingScale(key, suffix);
  return { key, min, max, scale, bits: Math.ceil(Math.log2((max - min) * scale + 1)) };
});

const fields = buildFields(false);
const formats = { R: fields.slice(0, 17), S: fields.slice(0, 20), T: fields, V: fields, W: fields, X: fields, Y: fields, Z: buildFields(true) };

function checkDigit(body: string) {
  let sum = 0;
  for (const char of body) sum = (sum * 3 + alphabet.indexOf(char)) % 32;
  return alphabet[sum];
}

export function encodeLevel(level: Level) {
  // One flag per field. Only store values that differ from the defaults.
  const unchangedFrom = (index: number) => fields.slice(index).every(({ key }) => level[key] === DEFAULT_LEVEL[key]);
  const precise = !Number.isInteger(level.growth * 10) || !Number.isInteger(level.narrowing * 10);
  const version = precise ? 'Z' : level.startDistance ? 'Y' : level.realDistance ? (level.scaledLightSpeed ? 'X' : 'W')
    : level.scaledLightSpeed ? 'V' : unchangedFrom(17) ? 'R' : unchangedFrom(20) ? 'S' : 'T';
  const format = formats[version];
  let flags = level.largeTriangles ? '0' : '1';
  // Simulated starts store both display flags and a 20-bit meter offset.
  let values = version === 'Y' || version === 'Z' ? String(Number(level.realDistance)) + Number(level.scaledLightSpeed) +
    level.startDistance.toString(2).padStart(20, '0') : '';
  for (const { key, min, scale, bits } of format) {
    const changed = level[key] !== DEFAULT_LEVEL[key];
    flags += changed ? '1' : '0';
    if (changed) values += Math.round((level[key] - min) * scale).toString(2).padStart(bits, '0');
  }
  const data = flags + values;
  let body: string = version;
  for (let i = 0; i < data.length; i += 5) {
    body += alphabet[parseInt(data.slice(i, i + 5).padEnd(5, '0'), 2)];
  }
  const code = body + checkDigit(body);
  return code.match(code.length % 5 === 1 ? /.{1,4}/g : /.{1,5}/g)!.join('-');
}

export function decodeLevel(input: string): Level | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const body = code.slice(0, -1);
  if (!/^[RSTVWXYZ]/.test(body) || code.length < 6 || code.length > 55 ||
      [...code].some(c => !alphabet.includes(c)) || checkDigit(body) !== code.slice(-1)) return null;
  const data = [...body.slice(1)].map(c => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
  const level = { ...DEFAULT_LEVEL, realDistance: body[0] === 'W' || body[0] === 'X',
    scaledLightSpeed: body[0] === 'V' || body[0] === 'X', largeTriangles: data[0] === '0' };
  const format = formats[body[0] as keyof typeof formats];
  let offset = format.length + 1;
  if (body[0] === 'Y' || body[0] === 'Z') {
    if (data.length < offset + 22) return null;
    level.realDistance = data[offset] === '1';
    level.scaledLightSpeed = data[offset + 1] === '1';
    level.startDistance = parseInt(data.slice(offset + 2, offset + 22), 2);
    if (level.startDistance > MAX_START) return null;
    offset += 22;
  }
  for (const [i, { key, min, max, scale, bits }] of format.entries()) {
    if (data[i + 1] === '0') continue;
    if (offset + bits > data.length) return null;
    const value = (Math.round(min * scale) + parseInt(data.slice(offset, offset + bits), 2)) / scale;
    if (value > max) return null;
    level[key] = value;
    offset += bits;
  }
  return encodeLevel(level).replace(/-/g, '') === code ? level : null;
}

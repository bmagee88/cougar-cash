import { advance, Beam, launch, Level, medium, mirrors, nextHit, pickups, Point, prisms, reflect, sectionStart, Shot, step as simulate, TRAIL, WALL, wallPath, wallAt, wells } from './engine';

import { ruler } from './distance';

type Context = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const CYAN = '#45faff';
const TAU = 2 * Math.PI;
const ORIGIN = { x: 0, y: 0 };

export function camera(width: number, height: number, beam: Beam | null, startDistance = 0) {
  const compact = width < 650 || height < 290;
  const top = compact ? 14 : 21;
  const bottom = height - (compact ? 25 : 32);
  const scale = (bottom - top) / (2 * WALL);
  const y = (top + bottom) / 2;
  const anchor = Math.min(width * 0.16, Math.max(80, width * 0.09));
  const x = Math.min(anchor - startDistance * scale,
    width * 0.4 - (beam?.point.x ?? startDistance) * scale);
  const screen = (p: Point) => ({ x: x + p.x * scale, y: y + p.y * scale });
  return { width, height, compact, top, bottom, scale, x, y, screen };
}
type View = ReturnType<typeof camera>;

function line(c: Context, a: Point, b: Point, color: Paint, width = 1) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function polygon(c: Context, fill: Paint, ...points: Point[]) {
  c.beginPath();
  points.forEach(p => c.lineTo(p.x, p.y));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function gradient(c: Context, a: Point, b: Point, ...colors: string[]) {
  const g = c.createLinearGradient(a.x, a.y, b.x, b.y);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function glow(c: Context, p: Point, size: number, color: string) {
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.14, color);
  g.addColorStop(0.42, color + '55');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(p.x - size, p.y - size, size * 2, size * 2);
}

function ring(c: Context, p: Point, radius: number, color: string, width: number, start = 0, end = TAU) {
  c.beginPath();
  c.arc(p.x, p.y, radius, start, end);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function drawPrism(c: Context, a: Point, tip: Point, b: Point) {
  const base = { x: a.x + (b.x - a.x) * 0.56, y: a.y + (b.y - a.y) * 0.56 };
  const inner = { x: tip.x + (base.x - tip.x) * 0.36, y: base.y + (tip.y - base.y) * 0.36 };
  const left = { x: a.x + (tip.x - a.x) * 0.48, y: a.y + (tip.y - a.y) * 0.48 };
  const right = { x: b.x + (tip.x - b.x) * 0.6, y: b.y + (tip.y - b.y) * 0.6 };

  c.save();
  c.lineJoin = 'round';
  polygon(c, gradient(c, base, tip, '#7448ed82', '#312379ad', '#7654f693'), a, tip, b);
  c.shadowColor = '#9046ff';
  c.shadowBlur = 12;
  c.strokeStyle = '#a674ff';
  c.lineWidth = 2.4;
  c.stroke();
  c.shadowBlur = 0;
  c.clip();

  // Planes of glass. The outside edges are the exact collision segments.
  polygon(c, gradient(c, a, tip, '#b5bfff96', '#695bff18', '#e5d5ffb0'), a, tip, inner);
  polygon(c, gradient(c, b, tip, '#bda2ff71', '#642cff13', '#4422ee86'), b, tip, inner);
  polygon(c, gradient(c, left, base, '#9c95ff5e', '#3724c236'), left, inner, base);
  polygon(c, gradient(c, inner, b, '#d193ff7a', '#6f39ff16'), inner, right, b);
  polygon(c, '#2510634f', a, inner, base);
  polygon(c, '#aca7ff24', base, right, b);
  for (const vertex of [a, tip, b, right, left]) line(c, vertex, inner, '#d8bcff50');
  line(c, left, base, '#b3afff3d');
  line(c, base, right, '#debfff59');
  line(c, a, tip, gradient(c, a, tip, '#a2caffd9', '#9a75ff48', '#e6ccff'), 10);
  line(c, tip, b, gradient(c, b, tip, '#d48fff5a', '#6940ff83', '#cdbbff80'), 8);
  line(c, a, b, '#ae75ff55', 12);
  c.restore();
  for (const p of [a, b]) {
    line(c, p, tip, gradient(c, p, tip, '#fffaff', '#b7a3ff', '#efdaff'), 1.55);
    glow(c, p, 8, '#b392ff');
  }
  glow(c, tip, 7, '#c698ff');
}

function rail(c: Context, view: View, bottom: boolean, level: Level) {
  const { width, height, top, x, scale, compact } = view;
  const y = bottom ? view.bottom : top;
  const edge = bottom ? height : 0;
  const path = wallPath(-x / scale, (width - x) / scale, bottom ? 1 : -1, level).map(view.screen);
  const fill = gradient(c, { x: 0, y: path[0].y }, { x: 0, y: edge }, '#49367c', '#15142c', '#0c0e20', '#0a0e1b');
  polygon(c, fill, ...path, { x: width, y: edge }, { x: 0, y: edge });
  c.beginPath();
  path.forEach(p => c.lineTo(p.x, p.y));
  c.save();
  c.shadowColor = '#9863ff';
  c.shadowBlur = 10;
  c.strokeStyle = '#934cff';
  c.lineWidth = 4;
  c.stroke();
  c.restore();
  c.strokeStyle = '#e1d2ff';
  c.lineWidth = 1.6;
  c.stroke();
  c.textAlign = 'center';
  c.font = (compact ? '10' : '11') + 'px Consolas, monospace';
  const { interval, label } = ruler(scale, level);
  const step = interval / 10;
  for (let i = Math.floor(-x / (scale * step)); x + i * step * scale < width + 10; i++) {
    const px = Math.round(x + i * step * scale) + 0.5;
    const major = i % 10 === 0;
    c.fillStyle = major ? '#b49ae4' : '#7d76af99';
    if (bottom) {
      c.fillRect(px, y + 4, 1, major ? 7 : 3);
      if (major && i >= 0) {
        c.fillStyle = '#a6abca';
        c.fillText(label(i / 10), px, height - (compact ? 3 : 6));
      }
    } else if (major) {
      c.fillRect(px - 16, top - 6, 32, 2);
      for (let k = -3; k <= 3; k++) {
        line(c, { x: px + 5 * k - 2, y: 2 }, { x: px + 5 * k + 2, y: top - 9 }, '#8876b975', 2);
      }
    } else {
      c.fillRect(px, top - 7, 1, 3);
    }
  }
}

export function drawCourse(c: Context, view: View, level: Level) {
  const { x, top, bottom, scale, width, height, screen } = view;
  c.clearRect(0, 0, width, height);
  c.save();
  for (let i = Math.max(0, Math.floor(-x / scale / 1000) - 1); ; i++) {
    const left = x + sectionStart(i, level.seed) * scale;
    if (left > width) break;
    const right = x + sectionStart(i + 1, level.seed) * scale;
    const material = medium(i);
    if (material.index > 1) {
      c.fillStyle = material.color + '28';
      c.fillRect(left, top, right - left, bottom - top);
    }
    if (i && left >= 0) {
      c.shadowBlur = 12;
      c.shadowColor = material.color;
      line(c, { x: left, y: top }, { x: left, y: bottom }, material.color, 2);
      c.fillStyle = material.color;
      c.font = 'bold 12px Consolas, monospace';
      c.fillText(material.name.toUpperCase(), left + 8, view.y - wallAt(sectionStart(i, level.seed), level) * scale + 24);
      c.shadowBlur = 0;
    }
  }
  c.restore();
  const grid = scale * 12.5;
  for (let i = 0; i <= 8; i++) {
    const y = top + i * grid;
    line(c, { x: 0, y }, { x: width, y }, '#ad9eff14');
    for (let px = x % (grid * 2); px < width; px += grid * 2) {
      if (!i) {
        for (const start of [px, px + grid]) line(c, { x: start, y: top }, { x: start, y: bottom }, '#ad9eff14');
      } else if (i % 2 === 0) {
        c.fillStyle = '#c7baff42';
        c.fillRect(px - 3, y, 7, 1);
        c.fillRect(px, y - 3, 1, 7);
      }
    }
  }
  for (const well of wells(-x / scale, (width - x) / scale, level)) {
    const p = screen(well);
    const r = well.radius * scale, field = well.field * scale;
    c.save();
    const halo = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, field);
    halo.addColorStop(0, '#ff955d55');
    halo.addColorStop(.45, '#ff70431c');
    halo.addColorStop(1, '#ff704305');
    c.fillStyle = halo;
    c.fillRect(p.x - field, p.y - field, field * 2, field * 2);
    c.setLineDash([2, 6]);
    ring(c, p, field, '#ffab8099', 1.3);
    c.setLineDash([]);
    glow(c, p, r * 2.3, '#ff703a');
    c.fillStyle = '#140b21';
    c.beginPath();
    c.arc(p.x, p.y, r, 0, TAU);
    c.fill();
    ring(c, p, r, '#ffcf96', 1.6);
    for (const a of [0, Math.PI]) ring(c, p, r * 1.42, '#ff905c', 1.5, a, a + 2.1);
    c.restore();
  }
  rail(c, view, false, level);
  rail(c, view, true, level);
  for (const p of prisms(-x / scale, (width - x) / scale, level)) {
    drawPrism(c, screen(p.a), screen(p.tip), screen(p.b));
  }
  c.save();
  c.shadowColor = '#40ffab';
  c.shadowBlur = 9;
  for (const mirror of mirrors(-x / scale, (width - x) / scale, level)) {
    const a = screen({ x: mirror.x, y: mirror.top });
    const b = screen({ x: mirror.x, y: mirror.bottom });
    line(c, a, b, '#38ffaf88', 6);
    line(c, a, b, '#bcffdf', 2);
    for (const p of [a, b]) glow(c, p, 6, '#54ffb3');
    const mid = (a.y + b.y) / 2;
    const size = Math.min(5, (b.y - a.y) / 3);
    for (const dy of [-size, size]) {
      line(c, { x: a.x + 5, y: mid + dy }, { x: a.x + 5 + size, y: mid }, '#74ffc3', 2);
    }
  }
  c.restore();
}

function emitter(c: Context, view: View, shot: Shot, aiming: boolean) {
  const angle = -shot.angle * Math.PI / 180;
  const size = Math.min(1.25, view.scale / 3.6, view.width / 720);
  c.save();
  c.translate(view.x, view.y);
  c.scale(size, size);
  if (aiming) {
    c.setLineDash([4, 5]);
    line(c, ORIGIN, { x: 162, y: 0 }, '#93deff96');
    c.setLineDash([]);
    ring(c, ORIGIN, 71, '#66edff70', 1, -1.05, 1.05);
    for (let i = -12; i <= 12; i++) {
      const a = i * Math.PI / 36;
      ring(c, ORIGIN, 71, '#76eeffaf', i % 3 ? 4 : 10, a - 0.009, a + 0.009);
    }
    ring(c, ORIGIN, 71, CYAN, 3, Math.min(angle, 0), Math.max(angle, 0));
    c.fillStyle = '#91faff';
    const fontSize = Math.max(15, 11 / size);
    c.font = 'bold ' + fontSize + 'px Consolas, monospace';
    c.fillText((shot.angle > 0 ? '+' : '') + shot.angle + '°', 88, shot.angle < 0 ? -10 : fontSize + 6);
  }
  c.rotate(angle);
  c.shadowBlur = 16;
  c.shadowColor = '#2bddff';
  ring(c, ORIGIN, 29, '#69ebff', 2);
  c.shadowBlur = 0;
  ring(c, ORIGIN, 14, '#0e1c39', 28);
  for (let i = 0; i < 6; i++) {
    ring(c, ORIGIN, 25, i === 2 || i === 3 ? CYAN : '#5683ac', 3.5, i * TAU / 6 + 0.09, (i + 1) * TAU / 6 - 0.09);
  }
  ring(c, ORIGIN, 35, '#68e2fe9e', 1, 1.18, TAU - 1.18);
  ring(c, ORIGIN, 35, CYAN, 3, 2.82, 3.46);
  const metal = gradient(c, { x: 0, y: -13 }, { x: 0, y: 13 }, '#cdedff', '#4575a2', '#102940', '#244970', '#7db0d3');
  c.fillStyle = '#060d21';
  c.fillRect(7, -15, 39, 30);
  c.fillStyle = metal;
  c.fillRect(10, -13, 33, 26);
  c.fillRect(45, -10, 8, 20);
  c.fillStyle = '#07162b';
  c.fillRect(12, -7, 35, 14);
  c.fillStyle = CYAN;
  c.fillRect(14, -2, 36, 4);
  c.fillRect(49, -9, 2, 18);
  ring(c, ORIGIN, 14, '#0d1c37', 10);
  ring(c, ORIGIN, 17, '#74acda', 1.6);
  ring(c, ORIGIN, 11, CYAN, 2);
  glow(c, ORIGIN, 9, CYAN);
  glow(c, { x: 54, y: 0 }, aiming ? 15 : 8, CYAN);
  c.restore();
}

// Later starts can be inside a gravity field or next to a medium boundary.
// Trace the actual physics once per aim change, then animate only the dashes.
let cachedAim: { level: Level; shot: Shot; points: Point[]; bounce?: Point };
function simulatedAim(level: Level, shot: Shot) {
  if (cachedAim?.level === level && cachedAim.shot === shot) return cachedAim;
  const beam = launch(shot, level);
  const points = [beam.origin];
  const traceLevel = { ...level, scaledLightSpeed: false, speed: 100 };
  let bounce: Point | undefined;
  let remaining = 135;
  for (let i = 0; i < 200 && remaining > .001 && !beam.end; i++) {
    const count = beam.impacts.length;
    const speed = 100 * (1 + beam.direction.y ** 2) / medium(beam.section).index;
    simulate(beam, Math.min(2, remaining) / speed, traceLevel);
    for (const event of beam.impacts.slice(count)) {
      points.push(event.point);
      if (event.normal) {
        if (bounce) return cachedAim = { level, shot, points, bounce };
        bounce = event.point;
        remaining = 48;
      }
    }
    points.push(beam.point);
    remaining -= 2;
  }
  return cachedAim = { level, shot, points, bounce };
}

function preview(c: Context, view: View, shot: Shot, level: Level, time: number) {
  const { screen, scale } = view;
  const { direction, origin } = launch(shot, level);
  const start = screen(origin);
  const range = Math.min(135, view.width / scale);
  const hit = nextHit(origin, direction, range, level);
  const end = screen(hit ? hit.point : advance(origin, direction, range));
  c.save();
  c.lineCap = 'round';
  c.shadowColor = '#00f6ff';
  c.shadowBlur = 7;
  c.setLineDash(view.compact ? [4, 6] : [8, 8]);
  c.lineDashOffset = -time * 22;
  if (level.startDistance) {
    const { points, bounce } = simulatedAim(level, shot);
    const last = screen(points[points.length - 1]);
    c.beginPath();
    c.moveTo(start.x, start.y);
    c.lineWidth = 2;
    for (const point of points) {
      const p = screen(point);
      c.lineTo(p.x, p.y);
      if (point === bounce) {
        c.strokeStyle = CYAN;
        c.stroke();
        c.beginPath();
        c.moveTo(p.x, p.y);
      }
    }
    c.strokeStyle = gradient(c, bounce ? screen(bounce) : start, last, CYAN, CYAN, '#45faff00');
    c.stroke();
    if (bounce) {
      c.setLineDash([]);
      ring(c, screen(bounce), 7, '#66feff', 1);
      glow(c, screen(bounce), 13, CYAN);
    }
    c.restore();
    return;
  }
  line(c, start, end, hit ? '#5ffaff' : gradient(c, start, end, CYAN, CYAN, '#45faff00'), 2);
  if (hit) {
    const { reflected } = reflect(direction, hit.normal, level);
    const next = nextHit(hit.point, reflected, 48, level);
    const fade = screen(advance(hit.point, reflected, next?.distance ?? 48));
    line(c, end, fade, gradient(c, end, fade, CYAN, '#45faff00'), 2);
    c.setLineDash([]);
    ring(c, end, 7, '#66feff', 1);
    glow(c, end, 13, CYAN);
  }
  c.restore();
}

function drawBeam(c: Context, view: View, beam: Beam) {
  const { screen, scale } = view;
  const head = screen(beam.point);
  const brightness = 0.45 + beam.power / 180;
  c.save();
  c.lineCap = 'round';
  c.shadowColor = '#00edff';
  c.shadowBlur = 14;
  let tail = TRAIL;
  let from = beam.point;
  for (let i = beam.impacts.length - 1; i >= -1 && tail > 0; i--) {
    const to = i < 0 ? beam.origin : beam.impacts[i].point;
    const length = Math.hypot(from.x - to.x, from.y - to.y);
    if (!length) continue;
    const a = screen(from);
    const b = screen(advance(from, { x: to.x - from.x, y: to.y - from.y }, Math.min(1, tail / length)));
    const opacity = brightness * tail / TRAIL;
    tail -= length;
    const fade = Math.max(0, brightness * tail / TRAIL);
    line(c, a, b, gradient(c, a, b, `rgba(13,233,255,${opacity})`, `rgba(13,233,255,${fade})`), 5);
    line(c, a, b, gradient(c, a, b, `rgba(236,255,255,${opacity})`, `rgba(236,255,255,${fade})`), 2);
    from = to;
  }
  c.restore();
  for (const hit of beam.impacts) {
    const age = beam.time - hit.time;
    if (hit.bend || age > 1.35) continue;
    const origin = screen(hit.point);
    c.save();
    c.globalAlpha = 1 - age / 1.35;
    const tint = hit.loss ? '#ff75c6' : CYAN;
    ring(c, origin, 4 + age * 23, tint + '80', 1);
    if (hit.normal) {
      const tangent = { x: -hit.normal.y, y: hit.normal.x };
      const reach = Math.min(65, age * 110 + 6) * scale;
      const a = advance(origin, tangent, -reach), b = advance(origin, tangent, reach);
      c.shadowColor = '#a453ff';
      c.shadowBlur = 9;
      line(c, a, b, gradient(c, a, b, '#993aff00', '#ba72ff', '#f7dfff', '#ba72ff', '#993aff00'), 2.6);
    }
    if (hit.transmitted) {
      const ray = advance(origin, hit.transmitted, Math.min(65, age * 110 + 6) * scale);
      c.shadowColor = '#ff429c';
      c.shadowBlur = 8;
      line(c, origin, ray, gradient(c, origin, ray, '#fff7fa', '#ff61b6', '#ff52a500'), 2.8);
      c.textAlign = 'center';
      c.font = 'bold 15px Consolas, monospace';
      c.fillStyle = '#ffb5dc';
      const loss = hit.loss < 0.5 ? '<1' : Math.round(hit.loss);
      c.fillText('−' + loss + '%', origin.x, origin.y - Math.sign(hit.transmitted.y) * (26 + age * 25));
    }
    glow(c, origin, 22, tint);
    c.restore();
  }
  glow(c, head, 19 + brightness * 8, '#10edff');
  glow(c, head, 11, '#caffff');
}

export function drawShot(c: Context, view: View, shot: Shot, level: Level, beam: Beam | null, time: number) {
  c.clearRect(0, 0, view.width, view.height);
  const { x, width, scale, screen } = view;
  for (const item of pickups(-x / scale, (width - x) / scale, level)) {
    if (beam?.collected.has(item.id)) continue;
    const p = screen(item);
    const r = item.radius * scale;
    c.save();
    c.translate(p.x, p.y);
    c.shadowBlur = 12;
    c.shadowColor = '#ffab16';
    c.fillStyle = '#35200b';
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    ring(c, ORIGIN, r, '#ffcf59', 1.6);
    c.scale(r, r);
    polygon(c, '#ffe58c', {x: 0.29, y: -0.77}, {x: -0.5, y: 0.1},
      {x: -0.06, y: 0.1}, {x: -0.29, y: 0.77}, {x: 0.5, y: -0.1}, {x: 0.06, y: -0.1});
    c.restore();
  }
  if (beam) drawBeam(c, view, beam);
  else preview(c, view, shot, level, time);
  if (beam?.boost && beam.time - beam.boost.time < 1) {
    const age = beam.time - beam.boost.time;
    const p = screen(beam.boost.point);
    c.save();
    c.globalAlpha = 1 - age;
    ring(c, p, 10 + age * 34, '#ffdd69', 2);
    c.textAlign = 'center';
    c.font = 'bold 16px Consolas, monospace';
    c.fillStyle = '#ffe58c';
    c.fillText('+' + Math.round(beam.boost.gain) + '%', p.x, p.y - 20 - age * 22);
    c.restore();
  }
  const launchX = view.x + level.startDistance * scale;
  if (launchX > -180) emitter(c, { ...view, x: launchX }, shot, !beam);
}

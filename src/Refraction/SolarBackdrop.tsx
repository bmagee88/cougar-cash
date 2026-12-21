import React, { memo, useEffect, useRef } from 'react';

import { camera } from './draw';
import { positionLabel } from './distance';
import { MERCURY_AU, type Beam, type Level } from './engine';

type Context = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const wrap = (n: number, period: number) => ((n % period) + period) % period;

// JPL mean radii (km) and J2000 semimajor axes (AU). The two
// scales are independent so orbital spacing never changes apparent size.
const bodies = [
  { name: 'Sun',     km: 695700, au: 0,          color: '#ff8837' },
  { name: 'Mercury', km: 2439.4, au: MERCURY_AU,  color: '#b4a9b5' },
  { name: 'Venus',   km: 6051.8, au: .72333566,  color: '#ffbb61' },
  { name: 'Earth',   km: 6371,   au: 1.00000261, color: '#53caff' },
  { name: 'Mars',    km: 3389.5, au: 1.52371034, color: '#f57847' },
  { name: 'Jupiter', km: 69911,  au: 5.202887,   color: '#eda670' },
  { name: 'Saturn',  km: 58232,  au: 9.53667594, color: '#ffd68d' },
  { name: 'Uranus',  km: 25362,  au: 19.18916464,color: '#61faff' },
  { name: 'Neptune', km: 24622,  au: 30.06992276,color: '#556dff' },
  { name: 'Pluto',   km: 1188.3, au: 39.48168677,color: '#eabfa7' },
];
const mercury = bodies[1];
const pluto = bodies[bodies.length - 1];
type Body = typeof bodies[number];

const orbit = (body: Body, level: Level) => body.au / mercury.au * level.mercuryDistance;
const radius = (body: Body, scale: number) => body.km / mercury.km * scale / 2;

export function planetStarts(level: Level) {
  return bodies.map(body => ({ name: body.name, meters: Math.round(orbit(body, level)) }));
}

export function mapProgress(x: number, level: Level) {
  return Math.max(0, Math.min(1, x / orbit(pluto, level)));
}

export const SolarMap = memo(function SolarMap({ level, progress }: {
  level: Level;
  progress: React.RefObject<HTMLDivElement | null>;
}) {
  return <section className="rf-map" aria-label="Solar system distance map">
    <div className="rf-map-track">
      <div className="rf-map-progress" ref={progress} />
      {bodies.map(body => {
        const distance = positionLabel(orbit(body, level), level);
        const size = body.au === 0 ? 12 : body.au < 2 ? 4 : body === pluto ? 6 : body.km > 50000 ? 11 : 8;
        return <span key={body.name} title={body.name + ' · ' + distance}
          aria-label={body.name + ' · ' + distance} role="img"
          style={{ left: body.au / pluto.au * 100 + '%', color: body.color, width: size, height: size }}>
          {(body.au === 0 || body.au > 2) && <small>{body.name}</small>}
        </span>;
      })}
    </div>
  </section>;
});

export function drawPlanetLabels(c: Context, view: ReturnType<typeof camera>, level: Level, beam: Beam | null) {
  const position = beam?.point.x ?? level.startDistance;
  const center = view.y;
  let ahead = '';
  c.save();
  c.font = 'bold 12px Consolas, monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const body of bodies) {
    const distance = orbit(body, level);
    if (!ahead && body !== bodies[0] && distance > position) {
      ahead = 'Next · ' + body.name + ' ' + positionLabel(distance - position, level, true) + ' →';
    }
    const x = view.x + distance * view.scale;
    if (x < 0 || x > view.width) continue;
    const r = radius(body, view.scale * level.mercurySize);
    const w = Math.ceil(c.measureText(body.name).width / 2) + 7;
    const left = Math.max(w + 3, Math.min(view.width - w - 3, x));
    const y = Math.max(view.top + 22, center - r - 28);
    c.fillStyle = '#090d24e6';
    c.fillRect(left - w, y - 9, w * 2, 18);
    c.fillStyle = '#f2f6ff';
    c.fillText(body.name, left, y);
    c.fillStyle = body.color;
    c.fillRect(x - .75, y + 9, 1.5, 11);
  }
  c.restore();
  return ahead;
}

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Cache shaded spheres. Sample the surface in spherical coordinates so
// cloud bands and rocky features curve around the limb.
function makeSphere(body: Body) {
  const canvas = document.createElement('canvas');
  const size = body.name === 'Sun' ? 384 : body.km > 20000 ? 160 : 64;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(size, size);
  const random = randomSource(371 + size);
  const field = Float32Array.from({ length: 65536 }, () => random() - 0.5);
  function noise(u: number, v: number) {
    const i = Math.floor(u), j = Math.floor(v);
    const a = u - i, b = v - j;
    const k = i + j * 256;
    return (field[k & 65535] * (1 - a) + field[(k + 1) & 65535] * a) * (1 - b)
      + (field[(k + 256) & 65535] * (1 - a) + field[(k + 257) & 65535] * a) * b;
  }
  const { name, color } = body;
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (2 * i + 1) / size - 1, y = (2 * j + 1) / size - 1;
      const z2 = 1 - x * x - y * y;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2);
      const u = Math.atan2(x, z) * 5, v = Math.asin(y) * 5;
      const cloud = noise(u, v) + .5 * noise(3 * u, 3 * v)
        + .23 * noise(10 * u, 10 * v) + .12 * noise(32 * u, 32 * v);
      const stripe = v + .12 * cloud + .1 * Math.sin(u);
      const bands = Math.sin(9 * stripe) + .45 * Math.sin(31 * stripe) + .25 * Math.sin(64 * stripe);
      let [red, green, blue] = rgb;
      let detail = 1 + cloud * .65 + (random() - .5) * .2;
      let light = Math.pow(Math.max(0, -.82 * x - .38 * y + .36 * z), .7);
      let rim = Math.pow(1 - z, 3);
      if (name === 'Sun') {
        const heat = cloud + .5 * noise(17 * u, 17 * v) + .3 * (random() - .5);
        red = 255;
        green = 151 + heat * 131;
        blue = 48 + heat * 86;
        light = 1;
        detail = .94 + heat * .21;
        rim *= 2;
      } else if (name === 'Earth') {
        if (cloud > .05) [red, green, blue] = [95, 171, 116];
        else [red, green, blue] = [23, 101, 211];
        const vapor = Math.max(0, noise(u * 2 + 41, v * 5 + cloud * 2) + cloud * .32);
        red += vapor * 420;
        green += vapor * 340;
        blue += vapor * 330;
        if (Math.abs(y) > .9 + cloud * .08) red = green = blue = 235;
      } else if (name === 'Jupiter' || name === 'Saturn' || name === 'Venus') {
        detail = 1 + bands * (name === 'Jupiter' ? .2 : .09) + .1 * cloud;
        green += bands * 22;
        blue += bands * 32;
        if (name === 'Jupiter' && ((x + .35) / .18) ** 2 + ((y - .26) / .09) ** 2 < 1 + cloud) {
          green *= .53;
          blue *= .48;
        }
      } else if (name === 'Neptune' || name === 'Uranus') {
        detail = 1 + .05 * bands + .07 * cloud;
      }
      const k = (j * size + i) * 4;
      const shade = light * detail + .035;
      image.data[k] = 6 + red * shade + rim * rgb[0] * .62;
      image.data[k + 1] = 6 + green * shade + rim * rgb[1] * .72;
      image.data[k + 2] = 22 + blue * shade + rim * rgb[2];
      image.data[k + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

function drawBody(c: Context, body: Body, sphere: HTMLCanvasElement, radius: number, time: number) {
  const sun = body.name === 'Sun';
  c.save();
  c.scale(radius, radius);
  c.rotate(-.24);
  const halo = sun ? 2.5 : 1.35;
  const glow = c.createRadialGradient(0, 0, .94, 0, 0, halo);
  glow.addColorStop(0, body.color + (sun ? 'ff' : '80'));
  glow.addColorStop(.16, body.color + (sun ? '66' : '33'));
  glow.addColorStop(1, body.color + '00');
  c.fillStyle = glow;
  c.fillRect(-halo, -halo, 2 * halo, 2 * halo);
  if (sun) {
    c.strokeStyle = '#ffb54624';
    c.lineWidth = .014;
    for (let i = 0; i < 260; i++) {
      const a = i * TAU / 260;
      const reach = 1.13 + .09 * Math.sin(i * 87 + time) + .055 * Math.sin(i * 3);
      c.beginPath();
      c.moveTo(Math.cos(a), Math.sin(a));
      c.lineTo(reach * Math.cos(a + .025), reach * Math.sin(a + .025));
      c.stroke();
    }
  }
  const rings = (start: number) => {
    for (let i = 0; i < 48; i++) {
      if (i === 33 || i === 34) continue;
      const r = 1.22 + i * .021;
      c.beginPath();
      c.ellipse(0, 0, r, r * .24, 0, start, start + Math.PI);
      c.lineWidth = .021;
      c.strokeStyle = 'rgba(246,210,166,' + (.36 + .2 * Math.sin(i * 3.6)) + ')';
      c.stroke();
    }
  };
  if (body.name === 'Saturn') rings(Math.PI);
  c.drawImage(sphere, -1, -1, 2, 2);
  if (body.name === 'Saturn') rings(0);
  c.restore();
}

function asteroid(random: () => number) {
  const shape = Array.from({ length: 10 }, (_, i) => {
    const a = i * TAU / 10;
    const radius = .68 + random() * .32;
    return { x: radius * Math.cos(a), y: radius * Math.sin(a) * .78 };
  });
  return {
    shape, phase: random(), y: .1 + random() * .8,
    speed: .085 + random() * .22, spin: random() * 1.6 - .8, size: .012 + random() * .042,
  };
}

export default memo(function SolarBackdrop({ beam, level }: {
  beam: React.RefObject<Beam | null>;
  level: Level;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d')!;
    const random = randomSource(702);
    const stars = Array.from({ length: 310 }, () => ({
      x: random(), y: random(), depth: random(), phase: TAU * random(),
    }));
    const rocks = Array.from({ length: level.asteroidCount }, () => asteroid(random));
    const spheres = new Map<Body, HTMLCanvasElement>();
    const sky = new Image();
    sky.src = require('./orbit.webp');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, seconds = 0, last = 0, frame = 0;
    const paint = () => {
      c.fillStyle = '#06071c';
      c.fillRect(0, 0, width, height);
      if (!width || !height) return;
      const view = camera(width, height, beam.current, level.startDistance);
      const dx = (beam.current?.point.x ?? level.startDistance) * view.scale;
      // Use the star-only portion of the original sky as a distant, mirrored tile.
      if (sky.naturalWidth) {
        const tile = Math.max(width, height * 2);
        const offset = wrap(dx * .012, tile * 2);
        for (let i = 0; i < 3; i++) {
          c.save();
          c.translate((i + i % 2) * tile - offset, 0);
          if (i % 2) c.scale(-1, 1);
          c.drawImage(sky, 0, 0, sky.naturalWidth * .54, sky.naturalHeight * .77, 0, 0, tile, height);
          c.restore();
        }
      }
      for (const s of stars) {
        c.fillStyle = 'rgba(203,214,255,' + (.2 + s.depth * .45 + .12 * Math.sin(seconds + s.phase)) + ')';
        const r = .55 + s.depth ** 4 * 1.25;
        c.fillRect(wrap(s.x * width - dx * (.025 + s.depth * .055), width), s.y * height, r, r);
      }
      bodies.forEach(body => {
        const x = view.x + orbit(body, level) * view.scale;
        const r = radius(body, view.scale * level.mercurySize);
        if (x < -3 * r || x > width + 3 * r) return;
        if (!spheres.has(body)) spheres.set(body, makeSphere(body));
        c.save();
        c.translate(x, view.y);
        if (body.name === 'Sun') c.globalAlpha = .48;
        drawBody(c, body, spheres.get(body)!, r, seconds);
        c.restore();
      });
      c.fillStyle = '#0a062c42';
      c.fillRect(0, 0, width, height);
      const asteroidTime = seconds * level.asteroidSpeed / 100;
      // Relative motion follows signed beam travel, including reversals.
      const travel = motion.matches ? 0 : dx * 1.2 * level.asteroidSpeed / 100;
      for (const rock of rocks) {
        const t = wrap(rock.phase + asteroidTime * rock.speed + travel / (1.2 * width), 1);
        const x = (1.1 - 1.2 * t) * width;
        const y = rock.y * height;
        const r = rock.size * height;
        c.save();
        c.translate(x, y);
        c.scale(r, r);
        const rotation = asteroidTime * rock.spin;
        c.rotate(rotation);
        rock.shape.forEach((a, i) => {
          const b = rock.shape[(i + 1) % rock.shape.length];
          const light = Math.max(0, -Math.cos(i * TAU / rock.shape.length + rotation - .6));
          c.fillStyle = 'hsl(245 23% ' + (14 + light * 34 * (1 - i % 3 * .15)) + '%)';
          c.beginPath();
          c.moveTo(-.24, -.18);
          c.lineTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.fill();
        });
        c.restore();
      }
    };
    let previousX = NaN, previousY = NaN;
    const tick = (now: number) => {
      const point = beam.current?.point;
      const x = point?.x ?? 0, y = point?.y ?? 0;
      if (x !== previousX || y !== previousY || (!motion.matches && now - last >= 32)) {
        previousX = x;
        previousY = y;
        if (last && !motion.matches) seconds += Math.min(.1, (now - last) / 1000);
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden) frame = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(() => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint();
    });
    sky.onload = paint;
    observer.observe(canvas);
    motion.addEventListener('change', start);
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      sky.onload = null;
      observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', start);
      document.removeEventListener('visibilitychange', start);
    };
  }, [beam, level]);
  return <canvas ref={ref} aria-hidden="true" style={{ pointerEvents: 'none' }} />;
});

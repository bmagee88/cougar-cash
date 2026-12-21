import React, { useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource-variable/orbitron';
import '@fontsource-variable/space-grotesk';
import { aimAngle, Beam, DEFAULT_LEVEL, DEFAULT_SHOT, kilometersPerMeter, launch, Level, lightSpeed, MEDIA_DEMO, medium, Shot, startSection, step } from './engine';
import { camera, drawCourse, drawShot } from './draw';
import { liveKilometers } from './distance';
import { Icon, Logo } from './Icons';
import { MAX_START, readLevel, saveLevel, settings, settingScale } from './settings';
import { decodeLevel, encodeLevel } from './levelCode';
import SolarBackdrop, { drawPlanetLabels, mapProgress, planetStarts, SolarMap } from './SolarBackdrop';
import './Refraction.css';

type Phase = 'ready' | 'flying' | 'paused' | 'finished';
type Panel = 'help' | 'dev';
const actionLabels = { ready: 'Launch', flying: 'Pause', paused: 'Resume', finished: 'Retry' };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
// Visual settings don't affect the course or its saved high score.
function scoreKey({ startDistance, realDistance, scaledLightSpeed, mercurySize, wellFrequency, wellPull, wellSize, wellField, mercuryDistance, asteroidCount, asteroidSpeed, width, variation, tilt, forwardBias, largeTriangles, growth, narrowing, mirrorFrequency, mirrorHeight, pickupFrequency, pickupSize, pickupPower, ...level }: Level) {
  const original = width === 100 && variation === 100 && tilt === 0 && level.spacing === 100;
  if (scaledLightSpeed) level.speed = lightSpeed(mercuryDistance);
  const course = original ? level : { ...level, width, variation, tilt };
  const setup = forwardBias ? { ...course, forwardBias } : course;
  const key = 'refraction:best:v1:' + JSON.stringify(largeTriangles ? setup : { ...setup, largeTriangles });
  return key + (startDistance ? ':start:' + startDistance : '') + (growth ? ':growth:' + growth : '') + (narrowing ? ':narrowing:' + narrowing : '')
    + (wellFrequency && wellPull ? ':gravity:' + [wellFrequency, wellPull, wellSize, wellField].join(':') : '')
    + (mirrorFrequency ? ':mirrors:' + mirrorFrequency + ':' + mirrorHeight : '')
    + (pickupFrequency ? ':power:' + [pickupFrequency, pickupSize, pickupPower].join(':') : '');
}
function readBest(level: Level) {
  try {
    return Number(localStorage.getItem(scoreKey(level))) || 0;
  } catch {
    return 0;
  }
}


type Setting = typeof settings[number][0];
const categories = ['Course', 'Triangles', 'Beam', 'Objects', 'Space', 'Codes'] as const;

function Slider({ label, min, max, value, suffix, step = 1, change, disabled, icon }: {
  label: string; min: number; max: number; value: number; suffix: string; step?: number;
  change: (n: number) => void; disabled?: boolean; icon?: 'angle' | 'intensity';
}) {
  const format = (n: number) => (icon === 'angle' && n > 0 ? '+' : '') + n + suffix;
  return <label className={'rf-slider rf-' + (icon || 'setting')}
    style={{ '--position': ((value - min) / (max - min)) * 100 + '%' } as React.CSSProperties}>
    <span className="rf-slider-label">
      {icon && <Icon name={icon} />}{label}<strong>{format(value)}</strong>
    </span>
    <input type="range" min={min} max={max} step={step} aria-label={label} aria-valuetext={format(value)}
      value={value} disabled={disabled} onChange={e => change(e.target.valueAsNumber)} />
    {icon && <span className="rf-limits" aria-hidden="true">
      <span>{format(min)}</span><span>{icon === 'angle' ? '−15° / +15°' : format((min + max) / 2)}</span><span>{format(max)}</span>
    </span>}
  </label>;
}

function GameDialog({ panel, level, close, apply }: {
  panel: Panel; level: Level; close: () => void; apply: (level: Level, shot?: Shot) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(level);
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const codeField = useRef<HTMLInputElement>(null);
  const code = encodeLevel(draft);
  useEffect(() => { setCopyStatus(''); }, [code]);
  const [category, setCategory] = useState<typeof categories[number]>('Course');
  const controls = (...keys: Setting[]) => (
    <div className="rf-settings">
      {keys.map(key => {
        const [, label, min, max, suffix] = settings.find(([name]) => name === key)!;
        return <Slider key={key} disabled={key === 'speed' && draft.scaledLightSpeed} step={1 / settingScale(key, suffix)} {...{ label, min, max, suffix }} value={draft[key]}
          change={n => setDraft({ ...draft, [key]: n })} />;
      })}
    </div>
  );
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className={'rf-dialog rf-dialog-' + panel} ref={dialog} onCancel={close} aria-labelledby="rf-dialog-title">
    <div className="rf-dialog-heading">
      <h2 id="rf-dialog-title">{panel === 'dev' ? 'Dev mode' : 'How to play'}</h2>
      <button type="button" className="rf-icon" aria-label="Close" onClick={close}><Icon name="close" /></button>
    </div>
    {panel === 'dev' ? <>
      <div className="rf-categories" role="group" aria-label="Settings categories">
        {categories.map(name => <button key={name} aria-pressed={category === name}
          onClick={() => setCategory(name)}>{name}</button>)}
      </div>
      <div className="rf-options" key={category} role="region" aria-label={category}>
        {category === 'Codes' && <>
          <section>
            <h3>Share your settings</h3>
            <p>This code includes the course seed and all Dev settings, including any changes you’ve made here.</p>
            <div className="rf-code-row">
              <input ref={codeField} aria-label="Your settings code" readOnly value={code}
                onFocus={e => e.currentTarget.select()} />
              <button className="rf-secondary" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  setCopyStatus('Copied');
                } catch {
                  codeField.current?.select();
                  setCopyStatus('Select Copy on your device or press Ctrl+C.');
                }
              }}>Copy code</button>
            </div>
            <p role="status">{copyStatus}</p>
          </section>
          <section>
            <h3>Play someone else’s course</h3>
            <p>Enter a code to save those settings in this browser and reset the shot. Spaces and dashes are optional.</p>
            <form id="rf-import" className="rf-code-row" onSubmit={e => {
              e.preventDefault();
              const imported = decodeLevel(entered);
              if (imported) apply(imported);
              else setError(true);
            }}>
              <input aria-label="Enter settings code" placeholder="Type or paste a code" value={entered}
                autoComplete="off" spellCheck={false} maxLength={70} aria-invalid={error}
                onChange={e => { setEntered(e.target.value); setError(false); }} />
            </form>
            {error && <p role="alert">Check the code for missing or mistyped characters. Your settings haven’t changed.</p>}
          </section>
        </>}
        {category === 'Course' && <>
          <section>
            <h3>Course layout</h3>
            {controls('seed')}
            <div className="rf-start">
              <label>Simulated start (m)
                <input type="number" min={0} max={MAX_START} step={1}
                  placeholder="0" value={draft.startDistance || ''}
                  onChange={e => setDraft({ ...draft, startDistance: clamp(Math.round(e.target.valueAsNumber || 0), 0, MAX_START) })} />
              </label>
              <label>Jump to planet
                <select value="" onChange={e => setDraft({ ...draft, startDistance: Number(e.target.value) })}>
                  <option value="" disabled>Choose location</option>
                  {planetStarts(draft).map(({ name, meters }) =>
                    <option key={name} value={meters}>{name} · {meters.toLocaleString()} m</option>)}
                </select>
              </label>
            </div>
            <p>Enter game meters or choose a planet. Each start has its own best score. Set 0 to return to the Sun.</p>
          </section>
          <section>
            <h3>Progression</h3>
            {controls('growth', 'narrowing')}
            <p>Triangles grow taller every 100 m. The walls taper evenly to a minimum gap of 30 m.</p>
          </section>
          <section className="rf-preset">
            <div><h3>Explore media</h3><p>Load a preset shot through air, water and glass.</p></div>
            <button className="rf-secondary" onClick={() => apply(MEDIA_DEMO.level, MEDIA_DEMO.shot)}>
              Load preset
            </button>
          </section>
        </>}
        {category === 'Triangles' && <>
          <section>
            <h3>Dimensions</h3>
            {controls('height', 'width')}
            <label className="rf-large-toggle">
              <input type="checkbox" role="switch" checked={draft.largeTriangles}
                onChange={e => setDraft({ ...draft, largeTriangles: e.target.checked })} />
              Large triangles
            </label>
            <p>Large triangles reach past the centerline. Height limits scale with the tunnel gap.</p>
          </section>
          <section>
            <h3>Shape and layout</h3>
            {controls('variation', 'tilt', 'spacing')}
            <p>At 0% variation and 100% width, triangles touch at 75% spacing. Lower the spacing for overlap.</p>
          </section>
        </>}
        {category === 'Beam' && <>
          <section>
            <h3>Motion</h3>
            <label className="rf-large-toggle">
              <input type="checkbox" checked={draft.scaledLightSpeed}
                onChange={e => setDraft({ ...draft, scaledLightSpeed: e.target.checked })} />
              Use scaled light speed
            </label>
            <p>{lightSpeed(draft.mercuryDistance).toFixed(2)} m/s in air at the current Sun-to-Mercury distance of {draft.mercuryDistance} m. Water and glass slow the beam.</p>
            {controls('speed', 'forwardBias')}
            <p>{draft.scaledLightSpeed ? 'Scaled light speed overrides base speed and the vertical boost.' : 'Vertical shots move at twice the base speed.'} Forward bias steers backward bounces to the right.</p>
          </section>
          <section>
            <h3>Distance display</h3>
            <label className="rf-large-toggle">
              <input type="checkbox" checked={draft.realDistance}
                onChange={e => setDraft({ ...draft, realDistance: e.target.checked })} />
              Show real-world distance traveled
            </label>
            <p>Show the farthest point reached to the right in kilometers. Scores still measure forward progress in game meters.</p>
          </section>
          <section>
            <h3>Reflection and power</h3>
            {controls('criticalAngle', 'leakage')}
            <p>Hits below the critical angle leak power. A head-on hit loses the maximum amount.</p>
          </section>
        </>}
        {category === 'Space' && <>
          <section>
            <h3>Solar system</h3>
            {controls('mercuryDistance', 'mercurySize')}
            <p>Mercury’s diameter scales the Sun and all planets without changing their spacing.</p>
          </section>
          <section>
            <h3>Asteroids</h3>
            {controls('asteroidSpeed', 'asteroidCount')}
            <p>Asteroids drift independently of the beam. Set the count to 0 to hide them.</p>
          </section>
        </>}
        {category === 'Objects' && <>
          <section>
            <h3>Gravity wells</h3>
            {controls('wellFrequency', 'wellPull', 'wellSize', 'wellField')}
            <p>The dotted circle marks the pull range. The beam can pass through the core. Set frequency to 0 to remove wells.</p>
          </section>
          <section>
            <h3>One-way mirrors</h3>
            {controls('mirrorFrequency', 'mirrorHeight')}
            <p>Mirrors reflect leftward shots and shrink to fit narrow gaps. Set frequency to 0 to disable them.</p>
          </section>
          <section>
            <h3>Power pickups</h3>
            {controls('pickupFrequency', 'pickupSize', 'pickupPower')}
            <p>Each pickup restores power once per shot, up to 100%. Set frequency to 0 to disable pickups.</p>
          </section>
        </>}
      </div>
      {category === 'Codes' ? <div className="rf-dialog-actions">
        <button className="rf-secondary" onClick={() => setCategory('Course')}>Back</button>
        <button className="rf-primary" type="submit" form="rf-import">Apply code</button>
      </div> : <div className="rf-dialog-actions">
        <button className="rf-secondary" onClick={() => setDraft(DEFAULT_LEVEL)}>Reset all</button>
        <button className="rf-primary" onClick={() => apply(draft)}>Apply &amp; reset</button>
      </div>}
    </> : <>
      <p><b>Reach as far right as you can.</b> Your score is the farthest distance the beam reaches, even if it turns back.</p>
      <p>Drag in the tunnel or move the angle slider to aim. The dashed line previews your first reflection. Intensity sets the starting power.</p>
      <p>{level.forwardBias ? 'Forward bias steers backward reflections toward the right.' : 'Each bounce mirrors the incoming angle.'} Glancing hits keep all your power. Hits below {level.criticalAngle}° from the surface normal let some light escape as a <em>pink ray</em>.</p>
      <p>Green one-way mirrors let the beam pass to the right. A beam traveling left bounces back to the right without losing power. Purple lines trace the reflecting surface.</p>
      {level.wellFrequency > 0 && <p>Orange gravity wells bend the beam toward their centers inside the dotted circles. Passing through a well costs no power.</p>}
      <p>Gold lightning bolts restore {level.pickupPower}% of full power, up to 100%. Each can be collected once per shot. At full power, you can save them for the return trip.</p>
      <p>{level.scaledLightSpeed ? 'Scaled light speed is ' + lightSpeed(level.mercuryDistance).toFixed(2) + ' m/s in air at every angle.' : 'The beam speeds up from 1× horizontally to 2× vertically.'} Every 800–1,200 m the tunnel cycles through air, water and glass. Higher refractive indices slow the beam and bend it toward horizontal. A steep exit can reflect it back into the same material, even with forward bias.</p>
      <p>The run ends when power reaches 0% or the beam returns to the launch line. Your best score is saved in this browser.</p>
      <button className="rf-primary" onClick={close}>Got it</button>
    </>}
  </dialog>;
}

function useSound() {
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(true);
  useEffect(() => () => {
    const ctx = audio.current;
    audio.current = null;
    if (ctx && ctx.state !== 'closed') void ctx.close();
  }, []);
  const tone = useCallback((from: number, to: number, duration: number) => {
    if (!sound || !window.AudioContext) return;
    if (!audio.current || audio.current.state === 'closed') audio.current = new AudioContext();
    const ctx = audio.current;
    if (ctx.state === 'suspended') void ctx.resume();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    oscillator.frequency.setValueAtTime(from, t);
    oscillator.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(t + duration);
  }, [sound]);
  return { sound, setSound, tone };
}

function elapsedTime(seconds: number) {
  const tenths = Math.floor(seconds * 10);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
  const rest = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return minutes + ':' + rest + '.' + tenths % 10;
}

export default function Refraction() {
  const root = useRef<HTMLElement>(null);
  const background = useRef<HTMLCanvasElement>(null);
  const foreground = useRef<HTMLCanvasElement>(null);
  const nextPlanet = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const beam = useRef<Beam | null>(null);
  const playbackRate = useRef(1);
  const timer = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [shot, setShot] = useState(DEFAULT_SHOT);
  const [level, setLevel] = useState(readLevel);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [best, setBest] = useState(() => readBest(level));
  const [record, setRecord] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [stats, setStats] = useState({ distance: 0, bounces: 0, power: 100 });
  const { sound, setSound, tone } = useSound();
  const distanceShown = phase === 'ready' ? level.startDistance : stats.distance;
  const km = Math.round(distanceShown * kilometersPerMeter(level.mercuryDistance));
  const custom = scoreKey(level) !== scoreKey(DEFAULT_LEVEL);
  const locked = phase === 'flying' || phase === 'paused';
  const power = phase === 'ready' ? shot.intensity : stats.power;
  const powerBand = power <= 10 ? 'critical' : power <= 25 ? 'low' : power <= 50 ? 'medium' : 'high';
  const material = medium(beam.current?.section ?? startSection(level));

  useEffect(() => {
    const oldTitle = document.title;
    document.title = 'Refraction';
    const onChange = () => setFullscreen(document.fullscreenElement === root.current);
    const onHide = () => {
      if (document.hidden) setPhase(p => p === 'flying' ? 'paused' : p);
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.title = oldTitle;
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  const saveScore = useCallback((distance: number) => {
    const previous = Math.max(best, readBest(level));
    setRecord(distance > previous);
    setBest(Math.max(distance, previous));
    if (distance > previous) {
      try { localStorage.setItem(scoreKey(level), String(distance)); } catch { /* Keep the session score. */ }
    }
  }, [best, level]);

  // Separate layers keep stationary glass and rails out of the aim animation.
  useEffect(() => {
    const back = background.current;
    const front = foreground.current;
    const courseContext = back.getContext('2d');
    const shotContext = front.getContext('2d');
    let frame: number;
    let last = 0;
    let lastX: number;
    let width = 0;
    let height = 0;
    const animateAim = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = (now: number) => {
      const b = beam.current;
      if (b && !b.end && phase === 'flying' && !panel) {
        const before = b.bounces;
        const lastBoost = b.boost;
        const oldDistance = b.distance;
        const oldSection = b.section;
        const elapsed = last ? Math.min(0.06, (now - last) / 1000) : 0;
        step(b, elapsed * playbackRate.current, level);
        const distance = Math.floor(b.distance);
        const advanced = level.realDistance ? b.distance > oldDistance : Math.floor(oldDistance) !== distance;
        if (advanced || lastBoost !== b.boost || before !== b.bounces || oldSection !== b.section || b.end) {
          setStats({ distance: b.distance, bounces: b.bounces, power: Math.round(b.power) });
        }
        if (b.end) {
          saveScore(distance);
          setPhase('finished');
          tone(420, 98, 0.45);
        } else if (lastBoost !== b.boost) {
          tone(520, 1560, 0.3);
        } else if (before !== b.bounces) {
          if (b.impacts[b.impacts.length - 1].loss) tone(420, 210, 0.2);
          else tone(820, 1250, 0.18);
        }
      }
      last = now;
      const time = elapsedTime(b?.time ?? 0);
      if (timer.current && timer.current.textContent !== time) timer.current.textContent = time;
      const view = camera(width, height, b, level.startDistance);
      if (view.x !== lastX) drawCourse(courseContext, view, level);
      lastX = view.x;
      drawShot(shotContext, view, shot, level, b, now / 1000);
      const ahead = drawPlanetLabels(shotContext, view, level, b);
      if (progress.current) progress.current.style.width = mapProgress(b?.point.x ?? level.startDistance, level) * 100 + '%';
      if (nextPlanet.current && nextPlanet.current.textContent !== ahead) nextPlanet.current.textContent = ahead;
      if (!panel && ((phase === 'ready' && animateAim) || (phase === 'flying' && b && !b.end))) {
        frame = requestAnimationFrame(draw);
      }
    };
    const resize = () => {
      if (width === front.clientWidth && height === front.clientHeight) return;
      cancelAnimationFrame(frame);
      width = front.clientWidth;
      height = front.clientHeight;
      if (!width || height <= 55) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const canvas of [back, front]) {
        if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
        if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
        canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      lastX = undefined;
      draw(performance.now());
    };
    const observer = new ResizeObserver(resize);
    observer.observe(front);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [phase, level, shot, tone, panel, saveScore]);

  const reset = useCallback(() => {
    if (beam.current && !beam.current.end) saveScore(Math.floor(beam.current.distance));
    if (!beam.current) setShot(DEFAULT_SHOT);
    beam.current = null;
    setStats({ distance: 0, power: 100, bounces: 0 });
    setPhase('ready');
  }, [saveScore]);

  const action = useCallback(() => {
    if (locked) {
      setPhase(phase === 'paused' ? 'flying' : 'paused');
      return;
    }
    tone(1200, 135, 0.32);
    beam.current = launch(shot, level);
    setStats({ distance: level.startDistance, power: shot.intensity, bounces: 0 });
    setPhase('flying');
  }, [locked, phase, shot, tone, level]);

  const aim = useCallback((updates: Partial<Shot>) => {
    if (locked) return;
    if (phase === 'finished') reset();
    setShot(prev => {
      const next = { ...prev, ...updates };
      next.angle = aimAngle(next.angle);
      return next.angle === prev.angle && next.intensity === prev.intensity ? prev : next;
    });
  }, [locked, phase, reset]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (panel || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement) return;
      switch (e.key) {
        case 'ArrowUp': aim({ angle: shot.angle === -15 ? 15 : Math.min(60, shot.angle + 1) }); break;
        case 'ArrowDown': aim({ angle: shot.angle === 15 ? -15 : Math.max(-60, shot.angle - 1) }); break;
        case 'ArrowLeft': aim({ intensity: clamp(shot.intensity - 1, 10, 100) }); break;
        case 'ArrowRight': aim({ intensity: clamp(shot.intensity + 1, 10, 100) }); break;
        case 'r': case 'R': if (!e.repeat) reset(); break;
        case ' ':
          if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return;
          if (!e.repeat) action();
          break;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [action, aim, panel, reset, shot]);

  const pointAim = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const view = camera(rect.width, rect.height, null, level.startDistance);
    const dx = Math.max(1, e.clientX - rect.left - view.x - level.startDistance * view.scale);
    const dy = view.y - (e.clientY - rect.top);
    aim({ angle: clamp(Math.round(Math.atan2(dy, dx) * 180 / Math.PI), -60, 60) });
  };
  const applyLevel = (next: Level) => {
    setLevel(next);
    setBest(readBest(next));
    saveLevel(next);
  };
  const randomizeSeed = () => {
    const seed = 1 + (level.seed + Math.floor(Math.random() * 99)) % 100;
    const next = { ...level, seed };
    if (phase === 'finished') reset();
    applyLevel(next);
  };
  const resetLabel = phase === 'ready' ? 'Reset controls' : 'Reset shot';
  const soundLabel = sound ? 'Mute sound' : 'Enable sound';
  const screenLabel = fullscreen ? 'Exit fullscreen' : 'Enter fullscreen';

  return <main className="rf-game" ref={root}>
    <div className="rf-shell">
      <header className="rf-header">
        <div className="rf-brand"><Logo /><h1>Refraction</h1></div>
        <div className="rf-tools">
          <button className={'rf-dev' + (custom ? ' rf-custom' : '')} aria-label="Dev mode" title="Dev mode"
            onClick={() => setPanel('dev')}><Icon name="code" /><span>Dev mode</span></button>
          <span className="rf-divider" />
          <button className="rf-icon" aria-label={soundLabel} title={soundLabel} onClick={() => setSound(!sound)}>
            <Icon name={sound ? 'sound' : 'mute'} /></button>
          <button className="rf-icon" aria-label="How to play" title="How to play" onClick={() => setPanel('help')}>
            <Icon name="help" /></button>
          {document.fullscreenEnabled &&
            <button className="rf-icon rf-expand" aria-label={screenLabel} title={screenLabel}
              onClick={() => fullscreen ? document.exitFullscreen() : root.current.requestFullscreen()}>
              <Icon name={fullscreen ? 'shrink' : 'expand'} /></button>}
        </div>
      </header>

      <section className="rf-hud" aria-label="Score">
        <div className="rf-metric rf-distance">
          <span><Icon name="distance" />{level.realDistance ? 'Traveled' : 'Distance'}</span>
          {level.realDistance
            ? <strong className="rf-km" title={km.toLocaleString() + ' km'}>{liveKilometers(km)}<small>km</small></strong>
            : <strong>{Math.floor(distanceShown).toLocaleString()}<small>m</small></strong>}
        </div>
        <div className="rf-metric rf-best">
          <span><Icon name="trophy" />Best</span><strong>{best.toLocaleString()}<small>m</small></strong>
        </div>
        <div className="rf-metric rf-bounces">
          <span><Icon name="bounces" />Bounces</span><strong>{stats.bounces}</strong>
        </div>
        <div className="rf-metric rf-elapsed" title="Elapsed simulation time">
          <span><Icon name="clock" />Elapsed</span>
          <strong ref={timer} role="timer" aria-label="Elapsed simulation time">00:00.0</strong>
        </div>
        <div className="rf-power" data-band={powerBand}>
          <span><Icon name="power" />Power <strong>{power}%</strong></span>
          <div className="rf-meter"><div style={{ width: power + '%' }} /></div>
        </div>
      </section>

      <SolarMap level={level} progress={progress} />
      <section className={'rf-tunnel rf-' + phase} aria-label="Laser tunnel">
        <SolarBackdrop beam={beam} level={level} />
        <canvas ref={background} aria-hidden="true" />
        <canvas ref={foreground} aria-label="Drag to aim the laser, or use the angle slider below"
          onPointerDown={e => {
            if (locked || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointAim(e);
          }}
          onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pointAim(e); }} />
        <span className="rf-medium" style={{ color: material.color }}>{material.name} · n {material.index.toFixed(3)}</span>
        <span className="rf-next-planet" ref={nextPlanet} />
        {phase === 'paused' && <button className="rf-result" onClick={action}>Paused <span>Resume shot</span></button>}
        {phase === 'finished' && <div className="rf-result" role="status">
          <span>{record ? 'New best' : 'Shot complete'}</span>
          <strong>{Math.floor(distanceShown).toLocaleString()} m</strong>
          {level.realDistance && <p>{km.toLocaleString()} km traveled</p>}
          <p>{beam.current?.end === 'depleted' ? 'Power depleted' : 'Beam returned to start'}</p>
          <button className="rf-secondary" onClick={reset}>Adjust shot</button>
        </div>}
      </section>

      <section className="rf-controls" aria-label="Shot controls">
        <Slider icon="angle" label="Angle" value={shot.angle} min={-60} max={60} suffix="°"
          change={angle => aim({ angle })} disabled={locked} />
        <Slider icon="intensity" label="Intensity" value={shot.intensity} min={10} max={100} suffix="%"
          change={intensity => aim({ intensity })} disabled={locked} />
        <div className="rf-actions">
          <label className="rf-speed">
            Speed
            <select aria-label="Playback speed" defaultValue="1"
              onChange={e => { playbackRate.current = Number(e.target.value); }}>
              {[0.25, 0.5, 0.75, 1, 1.5, 2, 4, 8, 16, 32].map(rate =>
                <option key={rate} value={rate}>{rate}×</option>)}
            </select>
          </label>
          <button className="rf-primary rf-launch" onClick={action}>
            <Icon name={phase === 'flying' ? 'pause' : 'launch'} />
            {actionLabels[phase]}
          </button>
          <button className="rf-secondary rf-reset" aria-label="Randomize seed"
            title={`Randomize seed (current: ${level.seed})`} disabled={locked} onClick={randomizeSeed}>
            <Icon name="dice" />
          </button>
          <button className="rf-secondary rf-reset" aria-label={resetLabel} title={resetLabel} onClick={reset}>
            <Icon name="reset" />
          </button>
        </div>
      </section>
      <footer className="rf-guide">
        <span><Icon name="mouse" />Drag to aim</span>
        <span><kbd>↑</kbd><kbd>↓</kbd>Angle</span>
        <span><kbd>←</kbd><kbd>→</kbd>Intensity</span>
        <span><kbd>Space</kbd>{actionLabels[phase]}</span>
        <span><kbd>R</kbd>Reset</span>
      </footer>
    </div>
    {panel && <GameDialog panel={panel} level={level} close={() => setPanel(null)} apply={(draft, demoShot) => {
      reset();
      if (demoShot) setShot(demoShot);
      applyLevel(draft);
      setPanel(null);
    }} />}
  </main>;
}

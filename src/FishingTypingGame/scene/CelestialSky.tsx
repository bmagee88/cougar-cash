import React, { CSSProperties, memo, useId, useMemo } from 'react';
import { MOON_PHASES, WorldConditions } from '../engine/types';
import { celestialPosition, lightingAt, moonlightAt, MOON_LABELS } from '../engine/world';
import { MOON_ART } from './manifest';
import { useSkyColor } from './useSkyColor';
import { useLayerPresence } from './useLayerPresence';
import { siderealAngle, skyEventsAt, SkyPreview } from '../engine/astronomy';
import { lakeFrame, lakeShoreline } from './lakeFrame';
import StarField from './StarField';
import SkyEvents from './SkyEvents';
import { SolarLight } from './solarLight';
import { SunGlare } from './SolarLighting';
import contours from './skyline-contours';

export const MOON_SHAPES = [
  'M50 0A50 50 0 1 0 50 100A50 50 0 1 0 50 0',
  'M50 0A50 50 0 0 0 50 100A25 50 0 0 0 50 0Z',
  'M50 0A50 50 0 0 0 50 100Z',
  'M50 0A50 50 0 0 0 50 100A25 50 0 0 1 50 0Z',
  '',
  'M50 0A50 50 0 0 1 50 100A25 50 0 0 0 50 0Z',
  'M50 0A50 50 0 0 1 50 100Z',
  'M50 0A50 50 0 0 1 50 100A25 50 0 0 1 50 0Z',
];
type SkyFrame = { width: number; height: number };

/** Clip only the moving disks against the traced ridge in the painted cover frame. */
function dockSkyClip(season: WorldConditions['season'], { width, height }: SkyFrame) {
  const artWidth = Math.max(1.02 * width, 2.04 * height);
  const ridge = contours[season].split(' ').slice(0, -2).reverse().map(point => {
    const [x, y] = point.split(',').map(Number);
    return `${(width / 2 + (x - .5) * artWidth).toFixed(2)}px ${(height / 2 + (y - .5) * artWidth / 2).toFixed(2)}px`;
  });
  return `polygon(0 0, 100% 0, ${ridge.join(', ')})`;
}

export default memo(function CelestialSky({ world, background, location = 'dock', skyPreview, solarLight, dockSkyFrame }: {
  world: WorldConditions; background: string; location?: string; skyPreview?: SkyPreview; solarLight?: SolarLight; dockSkyFrame?: SkyFrame;
}) {
  const id = `moon-${useId().replace(/:/g, '')}`;
  const sun = celestialPosition(world.hour); const moon = celestialPosition(world.hour, true);
  const skyColor = useSkyColor(dockSkyFrame ? '' : background, moon.x, moon.y);
  const clipPath = useMemo(() => dockSkyFrame ? dockSkyClip(world.season, dockSkyFrame) : undefined, [dockSkyFrame, world.season]);
  const light = dockSkyFrame ? undefined : lightingAt(world.hour, world.moonPhase);
  const reflectedMoonlight = light ? moonlightAt(world.hour, world.moonPhase) : 0;
  const stars = useLayerPresence(!!light && light.stars > 0, dockSkyFrame ? 0 : 1100);
  const angle = light ? siderealAngle(world) : 0;
  const shoreline = lakeShoreline(location), events = light && skyEventsAt(world, skyPreview);
  const position = (point: typeof sun): CSSProperties => ({ left: `${point.x}%`, top: `${point.y}%`, opacity: Number(point.visible) });
  return <div className="f-celestial-sky" style={{ clipPath }} aria-hidden="true">
    {light && events && <div className="f-night-sky-frame" style={lakeFrame(location)} data-aurora-active={!!events.aurora} data-meteors-active={!!events.meteors}>
      <div className="f-stars" data-testid="fishing-stars" data-sidereal-angle={angle.toFixed(4)} style={{ opacity: light.stars * (1 - reflectedMoonlight * .6) }}>{stars && <StarField angle={angle} shoreline={shoreline} moonlight={reflectedMoonlight} />}</div>
      <div className="f-sky-events" style={{ opacity: light.nightAmount * (1 - reflectedMoonlight * .25) }}>{light.nightAmount > 0 && <SkyEvents events={events} angle={angle} shoreline={shoreline} />}</div>
    </div>}
    {solarLight && <SunGlare light={solarLight} />}
    <div className="f-sun f-moving-sun" data-testid="fishing-sun" style={position(sun)} />
    <svg className="f-moon" data-testid="fishing-moon" data-moon-phase={world.moonPhase} style={{ ...position(moon), opacity: Number(moon.visible && world.moonPhase !== 'new') }} viewBox="0 0 100 100" aria-label={MOON_LABELS[world.moonPhase]}>
      <defs><clipPath id={id}><path d={MOON_SHAPES[MOON_PHASES.indexOf(world.moonPhase)]} /></clipPath></defs>
      {!dockSkyFrame && <circle className="f-moon-shade" cx="50" cy="50" r="50" fill={skyColor} opacity="1" />}
      <image href={MOON_ART} x="-9" y="-9" width="118" height="118" clipPath={`url(#${id})`} />
    </svg>
  </div>;
});

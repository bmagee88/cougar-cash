import React, { memo, useEffect, useRef, useState } from 'react';
import { DayPeriod, Season, Weather } from '../engine/types';
import { ASSET_BASE } from '../engine/artwork';
import { lakeFrame } from './lakeFrame';
import contours from './skyline-contours';

const WIDTH = 1280;
const HEIGHT = 640;
const ROOT = `${ASSET_BASE}/static-dock`;
const frame = lakeFrame('dock');

function loadImage(src: string): Promise<HTMLImageElement | undefined> {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = src;
  });
}

// Keep the sky-only event art above the same ridge that the animated lake uses.
function clipSky(context: CanvasRenderingContext2D, season: Season) {
  const ridge = contours[season].split(' ').slice(0, -2);
  context.beginPath();
  context.moveTo(0, 0);
  for (const point of ridge) {
    const [x, y] = point.split(',').map(Number);
    context.lineTo(x * WIDTH, y * HEIGHT);
  }
  context.lineTo(WIDTH, 0);
  context.closePath();
  context.clip();
}

export default memo(function StaticDockBackdrop({ season, period, weather, aurora, meteors, sailorsDelight, lakeMist }: {
  season: Season; period: DayPeriod; weather: Weather;
  aurora: boolean; meteors: boolean; sailorsDelight: boolean; lakeMist: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const base = `${ROOT}/seasons/${season}.webp`;

  useEffect(() => {
    let cancelled = false;
    const paths = [
      base,
      `${ROOT}/periods/${period}.webp`,
      aurora && `${ROOT}/events/aurora.webp`,
      meteors && `${ROOT}/events/meteors.webp`,
      sailorsDelight && `${ROOT}/events/sailors-delight.webp`,
      weather !== 'sunny' && `${ROOT}/weather/${weather}.webp`,
      lakeMist && `${ROOT}/events/lake-mist.webp`,
    ];
    Promise.all(paths.map(path => path ? loadImage(path) : undefined)).then(([background, daylight, auroraArt, meteorArt, sunsetArt, climate, mist]) => {
      if (cancelled || !background || !canvas.current) return;
      const target = canvas.current;
      const context = target.getContext('2d', { alpha: false });
      if (!context) return;
      const draw = (image?: HTMLImageElement) => {
        if (image) context.drawImage(image, 0, 0, WIDTH, HEIGHT);
      };
      draw(background);
      draw(daylight);
      if (auroraArt || meteorArt || sunsetArt) {
        context.save();
        clipSky(context, season);
        draw(auroraArt);
        draw(meteorArt);
        draw(sunsetArt);
        context.restore();
      }
      draw(climate);
      draw(mist);
      target.dataset.snapshot = [season, period, weather, aurora && 'aurora', meteors && 'meteors', sailorsDelight && 'sailors-delight', lakeMist && 'lake-mist'].filter(Boolean).join(' ');
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [base, season, period, weather, aurora, meteors, sailorsDelight, lakeMist]);

  return <>
    {!ready && <img className="f-static-dock-backdrop" data-layer="lake-background" style={frame} src={base} alt="" draggable={false} />}
    <canvas className="f-static-dock-backdrop" data-layer="lake-background" style={frame} ref={canvas} width={WIDTH} height={HEIGHT} hidden={!ready} aria-hidden="true" />
  </>;
});

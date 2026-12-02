import { useEffect, useMemo, useRef, useState } from 'react';
import { Weather } from './engine/types';
import { STORM_PREVIEW_MS, STORM_TIMING, StormStage, weatherVisuals } from './engine/weather';

export function useWeatherVisuals(weather: Weather, preview?: StormStage, startedAt?: number, onStormEnd?: () => void, durationMs = STORM_TIMING.durationMs, intervalMs = 250, animate = true) {
  const fallback = useRef({ weather, startedAt: Date.now() });
  if (fallback.current.weather !== weather) fallback.current = { weather, startedAt: Date.now() };
  const stormStart = startedAt ?? fallback.current.startedAt;
  const [clock, setClock] = useState({ weather, start: stormStart, elapsed: Math.max(0, Date.now() - stormStart) });
  const endRef = useRef(onStormEnd); endRef.current = onStormEnd;
  const ended = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!animate) {
      if (weather !== 'thunderstorm' || preview || !endRef.current || ended.current === stormStart) return;
      const end = () => {
        if (ended.current === stormStart) return;
        ended.current = stormStart;
        endRef.current?.();
      };
      const remaining = stormStart + durationMs - Date.now();
      if (remaining <= 0) { end(); return; }
      const timer = window.setTimeout(end, remaining);
      return () => window.clearTimeout(timer);
    }
    const update = () => {
      const elapsed = weather === 'thunderstorm' ? Math.min(durationMs, Math.max(0, Date.now() - stormStart)) : 0;
      setClock({ weather, start: stormStart, elapsed });
      if (!preview && weather === 'thunderstorm' && elapsed >= durationMs && ended.current !== stormStart) {
        ended.current = stormStart; endRef.current?.();
      }
      return elapsed;
    };
    const elapsed = update();
    if (weather !== 'thunderstorm' || elapsed >= durationMs) return;
    let timer:number|undefined;
    const visible = () => {
      window.clearInterval(timer);timer=undefined;
      if(document.hidden)return;
      if(update()<durationMs)timer=window.setInterval(()=>{if(update()>=durationMs)window.clearInterval(timer);},intervalMs);
    };
    visible();
    document.addEventListener('visibilitychange', visible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [weather, preview, stormStart, durationMs, intervalMs, animate]);
  const elapsed = clock.weather === weather && clock.start === stormStart ? clock.elapsed : Math.max(0, Date.now() - stormStart);
  const previewTime = preview === 'storm' ? durationMs / 2 : preview === 'easing' ? durationMs * .875 : preview ? STORM_PREVIEW_MS[preview] : elapsed;
  const visualTime = animate || preview ? previewTime : durationMs / 2;
  return useMemo(() => weatherVisuals(weather, visualTime, durationMs), [weather, visualTime, durationMs]);
}

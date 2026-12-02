import React, { CSSProperties, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterState, Encounter, FishCheck, GameState, SceneAsset, Season, Weather, WorldConditions } from '../engine/types';
import { ANGLER_OUTFITS, ANGLER_RIG, BACKGROUND_PARALLAX, CEDAR_SCENE, DOCK_PARALLAX, FISHING_ART, sceneForLocation, shoreFrameStyle } from './manifest';
import { LOCATIONS } from '../engine/config';
import { celestialPosition, moonlightAt, PERIOD_LABELS, SEASON_LABELS } from '../engine/world';
import CelestialSky from './CelestialSky';
import LakeBackdrop, { MountainHaze } from './LakeBackdrop';
import FishLanding from './FishLanding';
import { useSceneParallax } from './useSceneParallax';
import { useFishBattle } from './useFishBattle';
import CloudSystem from './CloudSystem';
import { WeatherVisuals, weatherLighting, weatherVisuals } from '../engine/weather';
import WeatherParticles from './WeatherParticles';
import { useWeatherLayers } from './useWeatherLayers';
import { useWeatherMotion } from './useWeatherMotion';
import FishCheckBeacon from './FishCheckBeacon';
import WaterGrassCover, { WaterCover } from './WaterGrassCover';
import { pointOnReelPath, reelPath } from './reelPath';
import { useLayerPresence } from './useLayerPresence';
import { useLanternLighting } from './useLanternLighting';
import ButterflyVisitors, { ObserveButterfly } from './ButterflyVisitors';
import LakeFog from './LakeFog';
import TreeBirds, { ObserveBird } from './TreeBirds';
import PlantMapOverlay from './PlantMapOverlay';
import SeasonalFoliage from './SeasonalFoliage';
import { lakeFogAt, weatherFogDensity } from '../engine/lakeFog';
import { lakeFrame } from './lakeFrame';
import { skyEventsAt, SkyPreview } from '../engine/astronomy';
import { LakeWildlife, LanternInsects, SantaVisitor, WildlifePreview } from './LakeVisitors';
import { MountainBacklight, solarStyle, useSolarFrame } from './SolarLighting';
import { solarLightAt } from './solarLight';
import { LakeSoundControls } from '../audio/sounds';
import { useWaterSounds } from './useWaterSounds';
import AnglerShadow from './AnglerShadow';
import { anglerShadowStyle } from './anglerShadowLight';
import { environmentTransitionMs } from '../engine/environment';
import DockShallows from './DockShallows';
import ShoreShallows from './ShoreShallows';
import ShorePlants from './ShorePlants';
import {plantSnapshot} from '../engine/plantLifecycle';
import ControlledDragonfly from './ControlledDragonfly';
import StaticDockBackdrop from './StaticDockBackdrop';

export const SceneLayer = memo(function SceneLayer({ layer, lanternLit = false }: { layer: SceneAsset; lanternLit?: boolean }) {
  const p = layer.position;
  const depth = layer.zIndex < 5 ? 'background' : 'foreground';
  const style: CSSProperties = { left: `${p.x}%`, top: `${p.y}%`, width: `${p.width}%`, height: `${p.height}%`, zIndex: layer.zIndex,
    opacity: layer.opacity, '--layer-scale': layer.scale, '--parallax': layer.parallax, '--flip-x': layer.flipX ? -1 : 1,
    ...(layer.id === 'dock' ? { width: `var(--dock-width, ${p.width}%)` } : {}),
    ...(layer.aspectRatio ? { height: 'auto', aspectRatio: layer.aspectRatio } : {}),
    ...(layer.minWidth ? { minWidth: layer.minWidth } : {}),
    ...(layer.fadeTop ? { maskImage: `linear-gradient(to bottom, transparent, black ${layer.fadeTop}%, black)`, WebkitMaskImage: `linear-gradient(to bottom, transparent, black ${layer.fadeTop}%, black)` } : {}) } as CSSProperties;
  if(['near-shore','dock','cove-bank','willow','waterfall'].includes(layer.id))Object.assign(style,{
    left:`calc(var(--ground-left) + var(--ground-width) * ${p.x/100})`,
    top:`calc(100% - var(--ground-height) + var(--ground-height) * ${p.y/100})`,
    width:`calc(var(--ground-width) * ${p.width/100})`,
    ...(layer.aspectRatio?{height:'auto'}:{height:`calc(var(--ground-height) * ${p.height/100})`}),
  });
  if(['sky','cove-landscape'].includes(layer.id))Object.assign(style,lakeFrame('cove'));
  if (['birch-sky', 'birch-mountains', 'birch-far-trees', 'birch-treeline-water'].includes(layer.id)) Object.assign(style, lakeFrame('birch'));
  if(['foreground-reeds','foreground-reeds-right'].includes(layer.id))Object.assign(style,{top:'auto',bottom:'-3%',height:'auto',aspectRatio:3,width:'var(--reeds-width,112%)',
    ...(layer.id==='foreground-reeds'?{left:'var(--reeds-left,-6%)',clipPath:'var(--reeds-left-clip,none)'}:{left:'auto',right:'var(--reeds-right,-6%)',display:'var(--reeds-right-display,none)',clipPath:'var(--reeds-right-clip,none)'}),
  });
  if(layer.id==='right-grassy-bank')Object.assign(style,{left:'auto',right:'-9%',top:'auto',bottom:'-6%',width:'var(--right-bank-width,max(30%,160px))',height:'auto',aspectRatio:1.5});
  if(layer.id==='willow-branches-left')Object.assign(style,{width:`var(--cove-willow-left-width,${p.width}%)`,minWidth:`var(--cove-willow-left-min,${layer.minWidth}px)`});
  if(layer.id==='willow-branches-right')Object.assign(style,{left:`var(--cove-willow-right-left,${p.x}%)`,right:'var(--cove-willow-right-right,auto)',width:`var(--cove-willow-right-width,${p.width}%)`,minWidth:`var(--cove-willow-right-min,${layer.minWidth}px)`});
  if (layer.format === 'procedural') return layer.id === 'reflections' ? <div data-layer={layer.id} data-scene-depth={depth} style={style} className="f-scene-layer f-reflections" /> : null;
  if (layer.format === 'spritesheet' && layer.sprite) return <div data-scene-depth={depth} style={{ ...style, backgroundImage: `url(${layer.src})`, backgroundSize: `${layer.sprite.frames * 100}% 100%`, animation: `f-sprite ${layer.sprite.frames / layer.sprite.fps}s steps(${layer.sprite.frames}) infinite` }} className="f-scene-layer" />;
  const artwork = <img data-layer={layer.id} data-scene-depth={depth} src={layer.src} alt="" draggable={false} style={style} className={`f-scene-layer ${layer.animation ? `f-${layer.animation}` : ''} ${layer.weatherResponse ? 'f-weather-responsive' : ''}`} />;
  const landscapeMask = { ...style, maskImage: `url("${layer.src}")`, WebkitMaskImage: `url("${layer.src}")`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' };
  return ['cove-landscape', 'birch-mountains'].includes(layer.id) ? <>{artwork}<MountainHaze style={landscapeMask} /><div className="f-scene-layer" style={landscapeMask}><MountainBacklight /></div></> : <>{artwork}{lanternLit && depth === 'foreground' && <img data-lantern-surface={layer.id} src={layer.src} alt="" aria-hidden="true" draggable={false} style={style} className={`f-scene-layer f-lantern-relit ${layer.animation ? `f-${layer.animation}` : ''} ${layer.weatherResponse ? 'f-weather-responsive' : ''}`} />}</>;
});
export function characterState(game: GameState, preview?: CharacterState): CharacterState {
  if (preview) return preview;
  if (game.phase === 'casting') return 'casting';
  if (game.phase === 'waiting') return 'waiting';
  if (game.phase === 'retrieving') return game.retrieve.rhythm === 'dead-stick' || game.retrieve.nibble ? 'waiting' : 'reeling';
  if (game.phase === 'typing') return 'reeling';
  if (game.phase === 'landing') return 'success';
  if (game.phase === 'result') return game.outcome === 'caught' ? 'success' : 'escape';
  return 'idle';
}
export const CharacterAnimator = memo(function CharacterAnimator({ state, tipRef, handRef, dockLayer, shoreLayer, caughtFish, landingOriginRef, reducedMotion = false, season = 'spring', lanternLit = false, relightLantern = true }: { state: CharacterState; tipRef?: React.RefObject<HTMLElement>; handRef?: React.RefObject<HTMLElement>; dockLayer?: SceneAsset; shoreLayer?: SceneAsset; caughtFish?: Encounter; landingOriginRef?: React.RefObject<HTMLDivElement>; reducedMotion?: boolean; season?: Season; lanternLit?: boolean; relightLantern?: boolean }) {
  const rig = ANGLER_RIG;
  const dock = dockLayer?.position;
  // The sloped grassy bank meets the hips lower in its source art than the dock planks.
  const support = dockLayer?.id==='cove-bank' ? {x:.70,y:.78,characterWidth:.30} : rig.dockSeat;
  const characterStyle = {
    '--character-parallax': shoreLayer ? 0 : dockLayer?.parallax ?? DOCK_PARALLAX,
    ...(dock ? {
      left: `calc(var(--ground-left) + var(--ground-width) * ${dock.x/100+dock.width/100*support.x})`,
      top: `calc(100% - var(--ground-height) + var(--ground-height) * ${dock.y/100} + var(--ground-width) * ${dock.width/100/1.5*support.y})`,
      width: `calc(var(--ground-width) * ${dock.width/100*support.characterWidth})`,
      '--seat-x': `${rig.seat.x * 100}%`, '--seat-y': `${rig.seat.y * 100}%`,
    } : {}),
    ...(shoreLayer?.seat ? {
      left: `${shoreLayer.seat.x * 100}%`, top: `${shoreLayer.seat.y * 100}%`, width: `calc(${shoreLayer.seat.characterWidth * 100}% * var(--cove-character-scale,1))`,
      '--seat-x': `${rig.seat.x * 100}%`, '--seat-y': `${rig.seat.y * 100}%`,
    } : {}),
  } as CSSProperties;
  const rodStyle: CSSProperties = { left: `${(rig.hand.x - rig.rod.width * rig.rod.grip.x) * 100}%`, top: `${(rig.hand.y - rig.rod.height * rig.rod.grip.y) * 100}%`,
    width: `${rig.rod.width * 100}%`, height: `${rig.rod.height * 100}%`, transformOrigin: `${rig.rod.grip.x * 100}% ${rig.rod.grip.y * 100}%` };
  return <><AnglerShadow surface={shoreLayer || dockLayer} outfit={ANGLER_OUTFITS[season]} characterStyle={characterStyle} />{lanternLit && <div className={`f-lantern-station ${dock || shoreLayer?.seat ? 'f-character-seated' : ''}`} style={characterStyle} aria-hidden="true">
    <div className="f-lantern"><i className="f-lantern-halo" /><img data-asset="lantern" src={FISHING_ART.lantern} alt="" draggable={false} />{!reducedMotion&&<LanternInsects/>}</div>
  </div>}<div className={`f-character f-character-${state} ${dock || shoreLayer?.seat ? 'f-character-seated' : ''}`} data-character-state={state} style={characterStyle}>
    <img className="f-angler-body" data-asset="fisherman" data-outfit-season={season} src={ANGLER_OUTFITS[season]} alt="" />
    {lanternLit && relightLantern && <img className="f-angler-body f-lantern-relit" data-lantern-surface="angler" src={ANGLER_OUTFITS[season]} alt="" aria-hidden="true" />}
    {caughtFish && landingOriginRef && <FishLanding key={caughtFish.id} encounter={caughtFish} originRef={landingOriginRef} reducedMotion={reducedMotion} />}
    <i ref={handRef} className="f-angler-hand" style={{ left: `${rig.hand.x * 100}%`, top: `${rig.hand.y * 100}%` }} />
    <div className="f-rod" style={rodStyle}><img data-asset="rod" src={FISHING_ART.rod} alt="" /><i ref={tipRef} className="f-rod-tip" style={{ left: `${rig.rod.tip.x * 100}%`, top: `${rig.rod.tip.y * 100}%` }} /></div>
  </div></>;
});
export function FishingLine({ game, tipRef, handRef, landingOriginRef, progress, struggling, splashBurst, reducedMotion, checkPreview }: { game: GameState; tipRef?: React.RefObject<HTMLElement>; handRef?: React.RefObject<HTMLElement>; landingOriginRef?: React.RefObject<HTMLDivElement>; progress: number; struggling: boolean; splashBurst: number; reducedMotion: boolean; checkPreview?: FishCheck }) {
  const active = ['casting', 'waiting', 'retrieving', 'typing', 'landing'].includes(game.phase);
  const escaped = game.phase === 'result' && game.outcome === 'escaped';
  const [escapeDone, setEscapeDone] = useState(false);
  const escaping = escaped && !reducedMotion && !escapeDone;
  const showingLine = active || escaping;
  const line = useRef<SVGPathElement>(null); const svg = useRef<SVGSVGElement>(null); const bobber = useRef<HTMLDivElement>(null); const floatGroup = useRef<HTMLDivElement>(null);
  const coverLayer = useRef<HTMLDivElement>(null);
  const rememberedCover = useRef<WaterCover | undefined>(undefined);
  const retrieve = game.phase === 'retrieving' ? game.retrieve : undefined;
  const currentCover = useMemo<WaterCover | undefined>(() => retrieve ? { cover: retrieve.cover, phraseLength: retrieve.typing.phrase.length } : undefined, [retrieve]);
  useEffect(() => { if (currentCover) rememberedCover.current = currentCover; }, [currentCover]);
  const cover = currentCover ?? ((game.phase === 'typing' || game.phase === 'landing') && game.encounter.retrieve ? rememberedCover.current : undefined);
  const attachBobber = useCallback((element: HTMLDivElement | null) => {
    bobber.current = element;
    if (landingOriginRef) landingOriginRef.current = element;
  }, [landingOriginRef]);
  const distance = game.phase === 'casting' || game.phase === 'waiting' || game.phase === 'retrieving' ? game.castDistance ?? 1 : game.phase === 'typing' || game.phase === 'landing' ? game.encounter.castDistance ?? 1 : 1;
  const battle = useRef({ progress, struggling, distance });
  battle.current = { progress, struggling, distance };
  useEffect(() => {
    if (!escaped) { setEscapeDone(false); return; }
    // Also clean up when browser animations are paused in a background tab.
    const timer = setTimeout(() => setEscapeDone(true), 1400);
    return () => clearTimeout(timer);
  }, [escaped]);
  useEffect(() => {
    if (!showingLine || !tipRef) return;
    let frame = 0; let last = -100; let bounds: DOMRect | undefined; let previousPath = '';
    const measure = () => { bounds = svg.current?.getBoundingClientRect(); };
    measure();
    const size = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : undefined;
    if (svg.current) size?.observe(svg.current);
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    const position = (now: number) => {
      if (now - last > 40 && tipRef.current && svg.current && line.current) {
          // Finish every geometry read before touching styles. In particular,
          // reading the float after changing left/top used to force layout.
          const scene = bounds || svg.current.getBoundingClientRect(); const tip = tipRef.current.getBoundingClientRect();
          const hand = handRef?.current?.getBoundingClientRect();
          const origin = floatGroup.current?.getBoundingClientRect();
          const float = bobber.current?.getBoundingClientRect();
        if (scene.width && scene.height) {
          // Interpolate toward water in front of the measured angler, including
          // responsive dock placement and parallax. All float effects move together.
          const nearX = hand ? Math.max(0.1, Math.min(0.56, (hand.left - scene.left) / scene.width + 0.065)) : 0.39;
          const nearY = hand ? Math.max(0.74, Math.min(0.91, (hand.top - scene.top) / scene.height + 0.12)) : 0.88;
          const path = reelPath(battle.current.distance, { x: nearX, y: nearY });
          const pathKey = `${path.far.x},${path.far.y},${path.near.x.toFixed(5)},${path.near.y.toFixed(5)}`;
          if (coverLayer.current && pathKey !== previousPath) {
            coverLayer.current.style.setProperty('--cover-far-x', `${path.far.x * 100}%`);
            coverLayer.current.style.setProperty('--cover-far-y', `${path.far.y * 100}%`);
            coverLayer.current.style.setProperty('--cover-near-x', `${path.near.x * 100}%`);
            coverLayer.current.style.setProperty('--cover-near-y', `${path.near.y * 100}%`);
            previousPath = pathKey;
          }
          if (floatGroup.current && !escaped) {
            const floatPoint = pointOnReelPath(path, battle.current.progress);
            floatGroup.current.style.left = `${floatPoint.x * 100}%`;
            floatGroup.current.style.top = `${floatPoint.y * 100}%`;
            // Keep the splash on the lake while the bobber alone flies toward the rod.
            const flightX = tip.left - (origin?.left ?? scene.left + floatPoint.x * scene.width) - (origin?.width ?? 0) / 2;
            const flightY = tip.top + scene.height * 0.10 - (origin?.top ?? scene.top + floatPoint.y * scene.height);
            floatGroup.current.style.setProperty('--escape-x', `${flightX}px`);
            floatGroup.current.style.setProperty('--escape-y', `${flightY}px`);
            floatGroup.current.style.setProperty('--escape-peak', `${Math.min(flightY, -scene.height * 0.20) - scene.height * 0.12}px`);
          }
          const x = (tip.left - scene.left) / scene.width * 1200; const y = (tip.top - scene.top) / scene.height * 700;
          const endX = float ? (float.left + float.width / 2 - scene.left) / scene.width * 1200 : 719;
          const endY = float ? (float.top + float.height * 0.2 - scene.top) / scene.height * 700 : 473;
          const sag = escaped ? 35 : battle.current.struggling ? reducedMotion ? 0 : Math.sin(now / 30) * 3 : 15;
          line.current.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + endX) / 2).toFixed(1)} ${(y + endY) / 2 + sag} ${endX.toFixed(1)} ${endY.toFixed(1)}`);
        }
        last = now;
      }
      frame = requestAnimationFrame(position);
    };
    const visible = () => { cancelAnimationFrame(frame); if (!document.hidden) { measure(); frame = requestAnimationFrame(position); } };
    document.addEventListener('visibilitychange', visible); visible();
    return () => { cancelAnimationFrame(frame); size?.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); document.removeEventListener('visibilitychange', visible); };
  }, [showingLine, escaped, tipRef, handRef, reducedMotion]);
  return <div className={`f-water-action f-water-${game.phase} ${game.phase === 'retrieving' && game.retrieve.nibble ? 'f-water-nibble' : ''} ${escaped ? 'f-water-escaped' : ''} ${struggling ? 'f-water-danger' : ''}`} data-cast-distance={distance} data-reel-progress={progress.toFixed(4)} data-line-tension={struggling ? 'danger' : 'normal'} style={{ '--water-parallax': BACKGROUND_PARALLAX } as CSSProperties}>
    <svg ref={svg} className="f-fishing-line" viewBox="0 0 1200 700" preserveAspectRatio="none">
      {showingLine && <path ref={line} d="M514 310Q560 400 719 473" fill="none" stroke="#f4f0d6" strokeWidth="1.3" opacity={escaped ? 0.65 : 0.85} />}
    </svg>
    {cover && <WaterGrassCover cover={cover} cursor={game.phase === 'retrieving' ? game.retrieve.maxReeled : undefined} layerRef={coverLayer} />}
    {showingLine && <div ref={floatGroup} className="f-float-group">
      <FishCheckBeacon check={checkPreview} />
      <div ref={attachBobber} className="f-bobber" onAnimationEnd={event => { if (escaped && event.target === event.currentTarget) setEscapeDone(true); }}><img data-asset="bobber" src={FISHING_ART.bobber} alt="" /></div><div className="f-bobber-ripple" /><div className="f-bobber-ripple f-ripple-second" />
      {(game.phase === 'casting' || game.phase === 'typing' || game.phase === 'landing') && <div className="f-splash">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
      {struggling && <div className="f-splash f-error-splash" key={splashBurst} data-testid="fishing-error-splash">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i, '--splash-rise': `${28 + i % 5 * 8}px` } as CSSProperties} />)}</div>}
      {escaping && <div className="f-splash f-escape-splash" data-testid="fishing-escape-splash">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i, '--splash-rise': `${40 + i % 5 * 10}px` } as CSSProperties} />)}</div>}
    </div>}
  </div>;
}
export const WeatherSystem = memo(function WeatherSystem({ weather, visuals = weatherVisuals(weather), location = 'dock', reducedMotion = false, intervalMs = 0 }: { weather: Weather; visuals?: WeatherVisuals; location?: string; reducedMotion?: boolean; intervalMs?:number }) {
  const heavy = weather === 'thunderstorm' || weather === 'hurricane';
  const layers = useWeatherLayers(weather, visuals, reducedMotion, intervalMs ? environmentTransitionMs(intervalMs) : undefined);
  const storm = ['thunderstorm','hurricane','blizzard'].includes(weather);
  const stormMoving = useLayerPresence(storm && visuals.fog > 0, reducedMotion ? 0 : intervalMs ? environmentTransitionMs(intervalMs) : 8000);
  const mistMoving = useLayerPresence(heavy && visuals.rain > 0, reducedMotion ? 0 : intervalMs ? environmentTransitionMs(intervalMs) : 6000);
  const heatMoving = useLayerPresence(visuals.heat > 0, reducedMotion ? 0 : intervalMs ? environmentTransitionMs(intervalMs) : 8000);
  return <>{layers.map(layer => <WeatherParticles key={layer.weather} intervalMs={intervalMs} {...layer} location={location} reducedMotion={reducedMotion} />)}
    <div className={`f-weather f-weather-fog f-storm-fog ${stormMoving ? '' : 'f-effect-dormant'}`} data-layer="storm-fog" aria-hidden="true" style={{ opacity: storm ? visuals.fog : 0 }}><div className="f-fog-bank" /><div className="f-fog-wisp" /></div>
    <div className={`f-rain-mist ${mistMoving ? '' : 'f-effect-dormant'}`} data-layer="rain-mist" aria-hidden="true" style={{ opacity: heavy ? visuals.rain * (weather === 'hurricane' ? .28 : .18) : 0 }} />
    <div className={`f-heat-haze ${heatMoving ? '' : 'f-effect-dormant'}`} data-layer="heat-haze" aria-hidden="true" style={{ opacity: visuals.heat }} />
  </>;
});
export default function FishingScene({ game, location, weather, reducedMotion, world, preview, manifest = CEDAR_SCENE, weatherState, lightningPreview, butterflyPreview, checkPreview, onObserveButterfly, intervalMs: environmentInterval = 0, cameraDrift = true, skyPreview, wildlifePreview, onObserveVisitor, onObserveBird, santaYears, audio, showTreeMap = false,plantsEnabled=true,plantDayPreview, animationsOff = false }: {
  onObserveBird?:ObserveBird;
  animationsOff?: boolean;
  game: GameState; location: string; weather: Weather; reducedMotion: boolean; intervalMs?:number; cameraDrift?:boolean; world: WorldConditions; preview?: CharacterState; manifest?: SceneAsset[]; weatherState?: WeatherVisuals; lightningPreview?: number; butterflyPreview?: number; checkPreview?: FishCheck; onObserveButterfly?:ObserveButterfly; skyPreview?: SkyPreview; wildlifePreview?:WildlifePreview; onObserveVisitor?:ObserveButterfly; santaYears?:readonly number[]; audio?:LakeSoundControls; showTreeMap?:boolean;plantsEnabled?:boolean;plantDayPreview?:number;
}) {
  const tipRef = useRef<HTMLElement>(null); const handRef = useRef<HTMLElement>(null); const sceneRef = useRef<HTMLDivElement>(null);
  const landingOriginRef = useRef<HTMLDivElement>(null);
  const staticDock = animationsOff && location === 'dock';
  const intervalMs = staticDock ? 0 : environmentInterval;
  const caughtFish = game.phase === 'landing' || (game.phase === 'result' && game.outcome === 'caught') ? game.encounter : undefined;
  const battle = useFishBattle(game);
  useSceneParallax(sceneRef, reducedMotion, intervalMs, cameraDrift);
  const [animation, setAnimation] = useState<CharacterState>('idle');
  const lastPhase = useRef(game.phase);
  const phase = game.phase; const mappedAnimation = characterState(game);
  const plants=useMemo(()=>plantsEnabled?plantSnapshot(location,{gameDay:world.gameDay,seasonDate:world.seasonDate,season:world.season},undefined,plantDayPreview):undefined,
    [plantsEnabled,location,world.gameDay,world.seasonDate,world.season,plantDayPreview]);
  const seasonalManifest = useMemo(() => sceneForLocation(world.season, location, manifest), [world.season, location, manifest]);
  const weatherLook = useMemo(() => weatherState || weatherVisuals(weather), [weatherState, weather]);
  useWaterSounds(game, battle.progress, battle.struggling, weatherLook.rain, sceneRef, audio);
  const solarFrame = useSolarFrame(sceneRef);
  const skyEvents = useMemo(() => skyEventsAt(world, skyPreview), [world, skyPreview]);
  const morningFog = useMemo(() => lakeFogAt(world), [world]);
  const fogDensity = Math.max(morningFog.density, !staticDock && weather === 'fog' ? weatherFogDensity(world) : 0);
  const solarLight = useMemo(() => staticDock ? undefined : solarLightAt(world, location, solarFrame.width, solarFrame.height, skyEvents),
    [staticDock, world, location, solarFrame.width, solarFrame.height, skyEvents]);
  useWeatherMotion(sceneRef, weatherLook.wind, reducedMotion, intervalMs);
  const dark = world.hour < 6 || world.hour > 18;
  const light = staticDock ? undefined : weatherLighting(world.hour, world.moonPhase, weather, weatherLook);
  const nightAmount = light?.nightAmount ?? Number(dark);
  const lanternLit = useLayerPresence(nightAmount > 0, reducedMotion || staticDock ? 0 : intervalMs ? environmentTransitionMs(intervalMs) : 8000);
  const relightScenery = !staticDock && lanternLit;
  useLanternLighting(sceneRef, relightScenery, seasonalManifest);
  const moonlight = staticDock ? 0 : moonlightAt(world.hour, world.moonPhase, weatherLook.celestial);
  const dimLight = light ? light.brightness < .8 : dark || world.period === 'dusk' || weatherLook.rain > 0;
  const staticLighting = { '--lantern-strength': nightAmount, '--night-amount': nightAmount, '--celestial-opacity': weatherLook.celestial };
  const sceneLighting = light && solarLight ? {
    ...staticLighting, ...solarStyle(solarLight, weatherLook.celestial), ...anglerShadowStyle(world.hour, world.moonPhase, weatherLook.celestial),
    '--time-brightness': light.brightness, '--time-saturation': light.saturation, '--time-tint': light.tint,
    '--weather-brightness': weatherLook.brightness, '--weather-saturation': weatherLook.saturation,
    '--weather-contrast': weatherLook.contrast, '--weather-veil': weatherLook.veil,
    '--mountain-haze-opacity': Math.max(weatherLook.greyDeck, weatherLook.darkDeck, weatherLook.tower * .25),
  } : staticLighting;
  const moon = celestialPosition(world.hour, true);
  const dockLayer = seasonalManifest.find(layer => (layer.id === 'dock' || layer.id==='cove-bank') && (!layer.spots || layer.spots.includes(location)));
  const shoreLayer = seasonalManifest.find(layer => ['cove-seat', 'birch-seat'].includes(layer.id));
  const groundArt = useMemo(() => shoreLayer ? { ...shoreLayer, parallax: 0 } : undefined, [shoreLayer]);
  const hasAngler = seasonalManifest.some(layer => layer.id === 'angler');
  const sky = seasonalManifest.find(layer => ['sky', 'birch-sky', 'lake-background'].includes(layer.id));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (phase === 'casting') { setAnimation('preparing'); timer = setTimeout(() => setAnimation('casting'), 120); }
    else if (phase === 'typing') { setAnimation('bite'); timer = setTimeout(() => setAnimation('reeling'), 160); }
    else if (phase === 'idle' && lastPhase.current === 'result') { setAnimation('returning'); timer = setTimeout(() => setAnimation('idle'), 400); }
    else setAnimation(mappedAnimation);
    lastPhase.current = phase;
    return () => clearTimeout(timer);
  }, [phase, mappedAnimation]);
  return <div ref={sceneRef} data-garden-day={plants?.calendar.seasonDate} data-garden-game-day={plants?.calendar.gameDay} data-plant-cycle={plants?.calendar.cycle} data-plant-generation-version={plants?.world.generationVersion} data-environment-render-ms={intervalMs} className={`f-scene ${staticDock ? 'f-static-dock' : ''} ${intervalMs ? 'f-scene-stepped' : ''} f-spot-${location} f-climate-${weather} f-season-${world.season} f-period-${world.period} ${dimLight ? 'f-dim-light' : ''} ${battle.struggling ? 'f-battle-danger' : ''} ${reducedMotion ? 'f-reduced-motion' : ''}`} style={sceneLighting as CSSProperties} data-season={world.season} data-period={world.period} data-sailors-delight={!!skyEvents.sailorsDelight} role={onObserveButterfly||onObserveVisitor||onObserveBird?'group':'img'} aria-label={`Animated freshwater lake at ${LOCATIONS.find(spot => spot.id === location)?.spot ?? location}, ${SEASON_LABELS[world.season]}, ${PERIOD_LABELS[world.period]}, ${weather} weather`}>
    {!staticDock && <div className="f-scene-base" aria-hidden="true" />}
    <CelestialSky world={world} background={sky?.src || ''} location={location} skyPreview={skyPreview} solarLight={solarLight} dockSkyFrame={staticDock ? solarFrame : undefined} />
    {!staticDock && <div className="f-sky-grain" />}
    {/* Surface pads clear the z=4 water veil, but precede the z=5 opaque bank. */}
    {location==='dock'&&plants&&<ShorePlants snapshot={plants}/>}
    {seasonalManifest.filter(l => !l.spots || l.spots.includes(location)).map(layer => {
      if (layer.id === 'weather') return staticDock ? null : <WeatherSystem intervalMs={intervalMs} key={layer.id} weather={weather} visuals={weatherLook} location={location} reducedMotion={reducedMotion} />;
      if (layer.id === 'clouds') return staticDock ? null : <CloudSystem intervalMs={intervalMs} key={layer.id} visuals={weatherLook} reducedMotion={reducedMotion} lightningPreview={lightningPreview} solarLight={solarLight} />;
      if (layer.id === 'angler') return shoreLayer ? null : <CharacterAnimator key={layer.id} lanternLit={lanternLit} relightLantern={!staticDock} season={world.season} state={preview || animation} tipRef={tipRef} handRef={handRef} dockLayer={dockLayer} caughtFish={caughtFish} landingOriginRef={landingOriginRef} reducedMotion={reducedMotion} />;
      if (['birch-trunks', 'birch-right-plants'].includes(layer.id)) return null;
      if (['cove-seat', 'birch-seat'].includes(layer.id)) return <div key={layer.id} className="f-cove-ground-plane" style={shoreFrameStyle(location, layer.seat?.x ?? .29, layer.parallax) as CSSProperties}>
        {(location==='birch'||location==='cove')&&<ShoreShallows location={location} shoreSrc={layer.src}/>}
        {plants&&<ShorePlants snapshot={plants}/>}
        {groundArt && <SceneLayer layer={groundArt} lanternLit={relightScenery} />}
        {hasAngler && <CharacterAnimator lanternLit={lanternLit} season={world.season} state={preview || animation} tipRef={tipRef} handRef={handRef} shoreLayer={layer} caughtFish={caughtFish} landingOriginRef={landingOriginRef} reducedMotion={reducedMotion} />}
        {seasonalManifest.filter(art => ['birch-trunks', 'birch-right-plants'].includes(art.id)).map(art => <SceneLayer key={art.id} layer={art} lanternLit={relightScenery} />)}
      </div>;
      if (layer.id === 'water-interactions') return <FishingLine key={layer.id} checkPreview={checkPreview} game={game} tipRef={tipRef} handRef={handRef} landingOriginRef={landingOriginRef} reducedMotion={reducedMotion} {...battle} />;
      if (layer.id === 'lake-background') return staticDock
        ? <StaticDockBackdrop key={layer.id} season={world.season} period={world.period} weather={weather}
            aurora={dark && !!skyEvents.aurora} meteors={dark && !!skyEvents.meteors} sailorsDelight={!!skyEvents.sailorsDelight} lakeMist={morningFog.density > 0} />
        : <LakeBackdrop key={layer.id} layer={layer} season={world.season} />;
      if (layer.id === 'foreground-reeds') return <React.Fragment key={layer.id}><SceneLayer layer={layer} lanternLit={relightScenery}/><SceneLayer layer={{...layer,id:'foreground-reeds-right'}} lanternLit={relightScenery}/></React.Fragment>;
      return <SceneLayer key={layer.id} layer={layer} lanternLit={relightScenery} />;
    })}
    {location === 'dock' && <DockShallows />}
    {plants&&<SeasonalFoliage sceneRef={sceneRef} snapshot={plants}/>}
    <TreeBirds sceneRef={sceneRef} location={location} reducedMotion={reducedMotion} soloPreview={wildlifePreview?.treeBirds} flockPreview={wildlifePreview?.treeFlock} flybyPreview={wildlifePreview?.treeFlyby} showMap={showTreeMap} onObserve={onObserveBird}/>
    {showTreeMap && <PlantMapOverlay sceneRef={sceneRef} location={location}/>}
    {!staticDock && <LakeFog active={fogDensity > 0} density={fogDensity} distanceHaze={weather === 'fog' ? 1 : .66} world={world} location={location} reducedMotion={reducedMotion} intervalMs={intervalMs} />}
    <ButterflyVisitors sceneRef={sceneRef} season={world.season} hour={world.hour} weather={weather} location={location} reducedMotion={reducedMotion} preview={butterflyPreview} onObserve={onObserveButterfly}/>
    <ButterflyVisitors family="odonates" sceneRef={sceneRef} season={world.season} hour={world.hour} weather={weather} location={location} reducedMotion={reducedMotion} preview={wildlifePreview?.odonates} onObserve={onObserveVisitor}/>
    {process.env.NODE_ENV==='development'&&<ControlledDragonfly sceneRef={sceneRef} spawn={wildlifePreview?.controlledDragonfly??0} reducedMotion={reducedMotion} location={location}/>}
    <SantaVisitor sceneRef={sceneRef} period={world.period} years={santaYears} preview={wildlifePreview?.santa} onObserve={onObserveVisitor} reducedMotion={reducedMotion}/>
    <LakeWildlife frame={solarFrame} location={location} audio={audio} sceneRef={sceneRef} season={world.season} weather={weather} reducedMotion={reducedMotion} preview={wildlifePreview} onSplash={audio?.play}/>
    {!staticDock && <>
      <div className="f-time-tint" /><div className="f-overcast-light" aria-hidden="true"/>
      <div className="f-moonlight" data-testid="fishing-moonlight" data-moonlight-intensity={moonlight.toFixed(4)} aria-hidden="true" style={{ opacity: moonlight * .20, '--moonlight-x': `${moon.x}%`, '--moonlight-y': `${moon.y}%` } as CSSProperties} />
    </>}
  </div>;
}


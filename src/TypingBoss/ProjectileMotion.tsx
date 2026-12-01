import React, { useEffect, useRef, useState } from "react";
import { TypingBossProjectile } from "./types";
import "./continuousBattle.css";
import { combatFeedback, COMBAT_COLORS } from "./combatFeedback";
import { combatNumber } from './combatNumbers';

export function ProjectileMotion({ projectile, from, to, art, serverOffset, labelOffset = 0, showName = false, hitPoint, targetOffscreen = false, showFlight = true, showRotcapImpact = false }: {
  projectile: TypingBossProjectile; from: { x: number; y: number }; to: { x: number; y: number };
  art: { src: string; size: number; glow: string } | null; serverOffset: number; labelOffset?: number; showName?: boolean;
  hitPoint?: { x: number; y: number };
  targetOffscreen?: boolean;
  showFlight?: boolean;
  showRotcapImpact?: boolean;
}) {
  const flight = useRef<HTMLDivElement>(null);
  const fireGradient = React.useId().replace(/:/g, "");
  const offset = useRef(serverOffset);
  const [, redraw] = useState(0);
  const now = Date.now() + offset.current;
  const flying = projectile.result === "pending" && now < projectile.impactAt;
  const launched = now >= projectile.startedAt;
  const visibleHit = projectile.resolvedAt && now - projectile.resolvedAt < 2200;
  const rot=projectile.bossId==='ladyOfRot' && projectile.kind==='boss';
  const melee = projectile.bossAttack==='claw' || projectile.bossAttack === "bite" || projectile.bossAttack === "tailWhip" || projectile.bossAttack==='tentacleStrike' || projectile.bossAttack==='tentacleSweep';
  const water=projectile.bossAttack==='tidalWave';
  const goldenShield = projectile.moveId === "goldShield";

  useEffect(() => {
    const elapsed = Date.now() + offset.current - projectile.startedAt;
    const duration = projectile.impactAt - projectile.startedAt;
    const animation = flight.current?.animate?.([
      { transform: `translate(${from.x}%, ${from.y}%)`, opacity: 0, offset: 0 },
      { transform: `translate(${from.x}%, ${from.y}%)`, opacity: 1, offset: .001 },
      { transform: `translate(${to.x}%, ${to.y}%)`, opacity: 1, offset: 1 },
    ], { duration, delay: -Math.min(duration, elapsed), easing: "cubic-bezier(.2,.6,.4,1)", fill: "both" });
    return () => animation?.cancel();
  }, [from.x, from.y, to.x, to.y, projectile.startedAt, projectile.impactAt]);

  const nextWake = projectile.resolvedAt ? projectile.resolvedAt + 2200 : !launched ? projectile.startedAt : projectile.impactAt;
  useEffect(() => {
    const timer = setTimeout(() => redraw(value => value + 1), Math.max(0, nextWake - Date.now() - offset.current) + 10);
    return () => clearTimeout(timer);
  }, [nextWake]);

  const dodged = projectile.evadeType === "dodge" || projectile.evadeType === "prone" || projectile.evadeType === 'secondWind';
  const feedback = combatFeedback(projectile);
  const amount = projectile.amount || 0;
  const rotcapDamage = projectile.rotcapAbsorbed || 0;
  const rotcapOnly = rotcapDamage>0 && amount===0;
  const {color,label} = rotcapOnly ? {color:'#a3e635',label:'ROTCAP BLOCK'} : feedback;
  const damagePoint=hitPoint || to;
  const crit = projectile.critical && amount > 0 && !["miss", "evade"].includes(projectile.result);
  const hitAge = projectile.resolvedAt ? Math.max(0, now - projectile.resolvedAt) : 0;
  const angle = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
  return <>
    {flying && projectile.kind === "boss" && <div className={`dragon-target-warning dragon-target-${projectile.bossAttack || "fireball"}`} aria-hidden="true"
      style={{ left: `${to.x}%`, top: `${to.y}%`, animationDelay: `-${Math.max(0, now - projectile.startedAt)}ms` }} />}
    {flying && launched && projectile.bossAttack === "flamethrower" && <svg className="dragon-breath-stream" data-testid="dragon-breath-stream" aria-hidden="true">
      <defs><linearGradient id={fireGradient}><stop stopColor="#fff7c2" /><stop offset=".35" stopColor="#fbbf24" /><stop offset="1" stopColor="#ef4444" stopOpacity=".1" /></linearGradient></defs>
      <line x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} stroke={`url(#${fireGradient})`} strokeWidth="28" strokeLinecap="round" />
      <line x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} stroke="#fff4bc" strokeWidth="7" strokeLinecap="round" />
    </svg>}
    {water && flying && launched && <div className="kraken-tidal-wave" aria-hidden="true" style={{left:`${Math.min(from.x,to.x)}%`,top:`${Math.min(from.y,to.y)}%`,width:`${Math.max(12,Math.abs(to.x-from.x))}%`,animationDuration:`${projectile.impactAt-projectile.startedAt}ms`,animationDelay:`-${Math.max(0,now-projectile.startedAt)}ms`}}><svg viewBox="0 0 240 75"><path d="M0 55Q25 5 55 40T110 35T165 30T240 40V75H0Z" fill="#0e7490aa" stroke="#67e8f9" strokeWidth="3"/></svg></div>}
    {rot && flying && launched && (projectile.bossAttack==='sporeWave'||projectile.bossAttack==='sleepSpore') && <svg className="dragon-breath-stream" data-testid="rot-spore-wave" aria-hidden="true" style={{filter:'drop-shadow(0 0 7px #2dd4bf)',animationDuration:`${projectile.impactAt-projectile.startedAt}ms`,animationDelay:`-${Math.max(0,now-projectile.startedAt)}ms`}}>
      <line x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} stroke="#5eead444" strokeWidth="42" strokeLinecap="round"/>
      <line x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} stroke="#b1ffe7" strokeWidth="6" strokeDasharray="2 17" strokeLinecap="round"/>
    </svg>}
    {showFlight && !melee && !water && !goldenShield && <div ref={flight} className="boss-projectile" style={{ visibility: flying && launched ? "visible" : "hidden", transform: `translate(${to.x}%, ${to.y}%)` }} aria-hidden="true">
      <div className="boss-projectile-art">
        {projectile.kind === "boss" && !rot && <div className="dragon-fire-trail" style={{ transform: `rotate(${angle}deg)` }}><i /><b /></div>}
        {rot?<div className="rot-spore-orb" data-testid="rot-spore-projectile"/>:art ? <img src={art.src} alt="" draggable={false} style={{ width: art.size, height: art.size, objectFit: "contain", imageRendering: "pixelated", transform: `rotate(${angle}deg) scale(${projectile.moveId === "strong" ? 1.2 : 1})`, filter: `drop-shadow(0 0 7px ${art.glow})` }} /> : <div style={{ width: 20, height: 20, background: color, borderRadius: "50%" }} />}
      </div>
    </div>}
    {rot && visibleHit && !dodged && hitAge<900 && (melee?<svg data-testid="rot-claw-impact" className="rot-claw-slash" style={{left:`${to.x}%`,top:`${to.y}%`,animationDelay:`-${hitAge}ms`}} viewBox="0 0 80 70" fill="none" stroke="currentColor" strokeWidth="4"><path d="M12 60Q25 32 57 8M27 65Q40 35 67 13M43 67Q55 39 76 23"/></svg>:<div data-testid="rot-spore-impact" className="rot-spore-cloud" style={{left:`${to.x}%`,top:`${to.y}%`,animationDelay:`-${hitAge}ms`,width:projectile.bossAttack==='sporeWave'?240:150}}><i/></div>)}
    {visibleHit && !rot && projectile.kind === "boss" && !dodged && hitAge < 850 && <div data-testid="dragon-player-impact" aria-hidden="true"
      className={`dragon-player-impact dragon-impact-${projectile.bossAttack || "fireball"}${projectile.blockedAmount ? " dragon-impact-blocked" : ""}`}
      style={{ left: `${to.x}%`, top: `${to.y}%`, animationDelay: `-${hitAge}ms` }}><i /><b /><em /><span /></div>}
    {visibleHit && goldenShield && hitAge < 900 && <svg className="boss-golden-shield" viewBox="0 0 100 108" aria-hidden="true"
      style={{ left: `${to.x}%`, top: `${to.y}%`, animationDelay: `-${hitAge}ms` }}>
      <path d="M50 6Q69 19 91 22V51Q91 79 50 102Q9 79 9 51V22Q31 19 50 6Z" fill="#60a5fa50" stroke={COMBAT_COLORS.shield} strokeWidth="5" />
      <path d="M50 17Q65 27 80 30V51Q80 72 50 91Q20 72 20 51V30Q35 27 50 17Z" fill="none" stroke="#dbeafe" strokeWidth="2" />
      <path d="M50 32L55 48L70 53L55 58L50 75L45 58L30 53L45 48Z" fill="#eff6ff" />
    </svg>}
    {visibleHit && !rot && melee && hitAge < 420 && <div className={`boss-melee-effect ${projectile.bossId==='kraken'?'kraken-tentacle-impact ':''}${projectile.bossAttack === "bite" ? "boss-bite-effect" : "boss-tail-effect"}`}
      aria-hidden="true" style={{ left: `${to.x}%`, top: `${to.y}%`, animationDelay: `-${hitAge}ms` }}>
      {projectile.bossId==='kraken'?<svg data-testid="kraken-tentacle-impact" viewBox="0 0 100 80" fill="none" strokeLinecap="round">
        <path d="M6 66Q23 72 37 47T80 19Q98 18 86 32" stroke="#7c3aed" strokeWidth="13"/>
        <path d="M6 66Q23 72 37 47T80 19Q98 18 86 32" stroke="#5eead4" strokeWidth="3" strokeDasharray="2 7"/>
        {projectile.bossAttack==='tentacleSweep' && <><path d="M8 36Q30 49 55 29T91 8M19 77Q47 69 63 49T95 39" stroke="#8b5cf6" strokeWidth="10"/><path d="M8 36Q30 49 55 29T91 8M19 77Q47 69 63 49T95 39" stroke="#67e8f9" strokeWidth="2" strokeDasharray="2 6"/></>}
      </svg>:projectile.bossAttack === "bite" ? <svg viewBox="0 0 92 80">
        <path className="boss-bite-upper" d="M4 33Q46 2 88 33L81 46L72 34L65 49L55 35L46 49L36 35L27 49L19 34L11 46Z" />
        <path className="boss-bite-lower" d="M4 57Q46 88 88 57L81 44L72 56L65 41L55 55L46 41L36 55L27 41L19 56L11 44Z" />
      </svg> : <svg viewBox="0 0 100 76">
        <path d="M4 66Q50 58 93 11M13 72Q61 62 96 24M3 52Q45 47 76 15" fill="none" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
      </svg>}
    </div>}
    {visibleHit && showRotcapImpact && rotcapDamage>0 && <div className="boss-impact" data-testid="rotcap-damage"
      style={{left:`${to.x}%`,top:`${to.y+3}%`,zIndex:10,color:'#bef264',animationDelay:`-${hitAge}ms`}}>−{combatNumber(rotcapDamage)}</div>}
    {visibleHit && showRotcapImpact && rotcapDamage>0 && amount>0 && hitAge<420 && <svg className="rotcap-overflow" aria-hidden="true" style={{animationDelay:`-${hitAge}ms`}}>
      <line x1={`${to.x}%`} y1={`${to.y}%`} x2={`${damagePoint.x}%`} y2={`${damagePoint.y}%`}/>
    </svg>}
    {visibleHit && crit && hitAge < 600 && <div aria-hidden="true" data-testid="critical-impact-flash" className="boss-crit-impact" style={{ left: `${rotcapDamage>0?damagePoint.x:to.x}%`, top: `${rotcapDamage>0?damagePoint.y:to.y}%`, animationDelay: `-${hitAge}ms` }}><i /><b /></div>}
    {visibleHit && !(showRotcapImpact && rotcapOnly) && <div className={`boss-impact${projectile.promoted?" boss-impact-promoted":""}${crit ? " boss-impact-crit" : ""}`} style={{ left: `${damagePoint.x}%`, top: `${damagePoint.y + labelOffset}%`, zIndex: 10, color, animationDelay: `-${hitAge}ms` }}>
      {crit && <span className="boss-crit-label">CRIT!</span>}
      {showName && projectile.kind === "damage" && `${projectile.sourceName || "Player"} `}{label}{projectile.moveId === "strong" && !dodged && " ★"}
      {targetOffscreen && <span className="boss-impact-recipient">→ {projectile.targetName || "Ally"}</span>}
      {!!projectile.blockedAmount && amount > 0 && !dodged && <span className="boss-impact-blocked" style={{ color: COMBAT_COLORS.shield }}>BLOCKED</span>}
    </div>}
  </>;
}

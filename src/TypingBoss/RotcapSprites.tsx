import React, {useEffect, useState} from 'react';
import {ROTCAP_CLAW_MS, ROTCAP_COLLAPSE_MS, ROTCAP_HURT, ROTCAP_SPAWN_MS} from './rotcapRules';
import {RotcapSummon} from './types';
import './rotcapSprites.css';

type Point = {x:number;y:number};
const formation = [{x:-15,y:10}, {x:-13,y:21}, {x:-5,y:28}];
const assets = `${(process.env.PUBLIC_URL || '').replace(/\/$/, '')}/assets/typing-boss/rot/rotcap`;

export function rotcapPoint(origin:Point, slot:number):Point {
  const offset = formation[slot];
  return offset ? {x:origin.x+offset.x,y:origin.y+offset.y} : origin;
}

function RotcapSprite({summon, point, clock, defeatedAt}: {
  summon:RotcapSummon;point:Point;clock:React.MutableRefObject<number>;defeatedAt?:number;
}) {
  const [, redraw] = useState(0);
  const now = Date.now()+clock.current;
  const collapse = summon.alive ? defeatedAt : summon.changedAt;
  const clawAt = summon.attackAt ?? -Infinity;
  const spawning = now < summon.changedAt+ROTCAP_SPAWN_MS;
  const clawing = now >= clawAt && now < clawAt+ROTCAP_CLAW_MS;
  const hit = summon.hurt && ROTCAP_HURT[summon.hurt.tier];
  const hurt = hit && summon.hurt && now>=summon.hurt.at && now< summon.hurt.at+hit.duration ? summon.hurt : undefined;
  const state = collapse!==undefined ? 'collapse' : hurt ? 'hurt' : clawing ? 'claw' : spawning ? 'spawn' : 'idle';
  const isHurt = state==='hurt' && hurt && hit;
  const row = isHurt ? hit.row : state==='collapse' ? 3 : state==='claw' ? 2 : state==='spawn' ? 1 : 0;
  const at = state==='collapse' ? collapse ?? now : isHurt ? hurt.at : state==='claw' ? clawAt : summon.changedAt;
  const duration = isHurt ? hit.duration : state==='collapse' ? ROTCAP_COLLAPSE_MS : state==='claw' ? ROTCAP_CLAW_MS : state==='spawn' ? ROTCAP_SPAWN_MS : 1400;
  const deadline = state==='idle' ? clawAt>now ? clawAt : undefined : at+duration;

  useEffect(()=>{
    if(deadline===undefined || deadline<=Date.now()+clock.current)return;
    const timer=window.setTimeout(()=>redraw(value=>value+1),deadline-Date.now()-clock.current+12);
    return ()=>window.clearTimeout(timer);
  },[deadline,clock]);

  // The collapsed sprite settles briefly before leaving the formation.
  const faded = state==='collapse' && now>=at+duration;
  return <span className={`rotcap-actor${faded?' rotcap-fallen':''}`} data-rotcap-slot={summon.slot} data-rotcap-pose={isHurt?hurt.tier:state}
    role="img" aria-label={`Rotcap ${summon.slot+1}${collapse===undefined?'':' knocked out'}`}
    style={{left:`${point.x}%`,top:`${point.y}%`}}>
    <i key={`${state}:${at}:${isHurt?hurt.id:state==='claw'?summon.attackId || '':''}`} style={{backgroundImage:`url("${assets}/${isHurt?'hurt':'combat'}.webp")`,backgroundSize:`600% ${isHurt?300:400}%`,backgroundPositionY:`${row/(isHurt?2:3)*100}%`,
      animationName:state==='idle'?'rotcap-loop':'rotcap-once',animationTimingFunction:state==='idle'?'steps(6,end)':'steps(5,end)',
      animationIterationCount:state==='idle'?'infinite':1,animationDuration:`${duration}ms`,animationDelay:state==='idle'?undefined:`-${Math.max(0,now-at)}ms`}}/>
  </span>;
}

export default function RotcapSprites({summons, origin, clock, defeatedAt}: {
  summons?:RotcapSummon[];origin:Point;clock:React.MutableRefObject<number>;defeatedAt?:number;
}) {
  return <>{summons?.map(summon=><RotcapSprite key={summon.slot} summon={summon}
    point={rotcapPoint(origin,summon.slot)} clock={clock} defeatedAt={defeatedAt}/>)}</>;
}

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CombatAnimation, CombatAnimationEvent, POSE_ROW, selectCombatAnimation } from "./combatAnimation";
import { TypingBossClassId } from "./types";
import { combatAtlasCellHeight, combatAtlasCellWidth, combatAtlasFilename, spriteFrameOffsets } from "./spriteAnchors";
import { isMeleeClass, MELEE_ATLASES, MELEE_MOTION, MELEE_RETURN_MS, MELEE_SWING_MS } from "./meleeAnimation";
import "./characterAnimation.css";
import {VICTORY_MOTION} from './victoryAnimation';
import './victoryAnimation.css';
import {KneelingCharacter} from './SummonSprites';

const ASSETS = `${(process.env.PUBLIC_URL || "").replace(/\/$/, "")}/assets/typing-boss`;
const idle = {
  cleric:{src:`${ASSETS}/cleric-idle-sprite.png`,aspect:1},
  barbarian:{src:`${ASSETS}/characters/barbarian-school-idle.webp`,aspect:1},
  paladin:{src:`${ASSETS}/paladin-idle-sprite.png`,aspect:48/64},
  rogue:{src:`${ASSETS}/characters/rogue-school-idle.webp`,aspect:1},
  necromancer:{src:`${ASSETS}/characters/necromancer-idle.webp`,aspect:1},
  monk:{src:`${ASSETS}/characters/monk-idle.webp`,aspect:1},
};
const preloaded = new Map<string,{ready:boolean;promise:Promise<void>;failedAt?:number}>();
function preloadAtlas(src:string) {
  const existing=preloaded.get(src);
  if(existing && (existing.failedAt===undefined || Date.now()-existing.failedAt<5000))return existing;
  const record:{ready:boolean;promise:Promise<void>;failedAt?:number}={ready:false,promise:Promise.resolve()};
  record.promise=new Promise<void>((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>{record.ready=true;resolve();};
    image.onerror=()=>{record.failedAt=Date.now();reject(new Error("Character atlas did not load"));};
    image.src=src;
  });
  preloaded.set(src,record);
  return record;
}
export function useCombatClock(serverNow?:number) {
  const clock=useRef(0),previous=useRef<number | undefined>(undefined);
  if (serverNow && previous.current!==serverNow) {clock.current=serverNow-Date.now();previous.current=serverNow;}
  return clock;
}
export function useCombatAnimation(events:readonly CombatAnimationEvent[], defeated:boolean, clock:React.MutableRefObject<number>) {
  const [,tick]=useState(0);
  const pose=selectCombatAnimation(events,Date.now()+clock.current,defeated);
  const deadline=pose.nextAt;
  useEffect(()=>{
    if(deadline===undefined)return;
    const timer=window.setTimeout(()=>tick(value=>value+1),Math.max(1,deadline-Date.now()-clock.current)+8);
    return ()=>window.clearTimeout(timer);
  },[deadline,clock]);
  return pose;
}

function CombatEffect({event,clock}:{event:CombatAnimationEvent;clock:React.MutableRefObject<number>}) {
  const delay=useMemo(()=>event.id ? Math.max(0,Date.now()+clock.current-event.at):0,[event.id,event.at,clock]);
  return <i aria-hidden="true" data-testid="recipient-reaction" className={`actor-effect actor-effect-${event.state}`}
    style={{"--pose-ms":`${event.duration}ms`,animationDelay:`-${delay}ms`} as React.CSSProperties} />;
}
function ConcurrentCast({event,clock}:{event:CombatAnimationEvent;clock:React.MutableRefObject<number>}) {
  const delay=useMemo(()=>event.id?Math.max(0,Date.now()+clock.current-event.at):0,[event.id,event.at,clock]);
  return <i aria-hidden="true" data-testid="concurrent-cast" className={`actor-action-cue actor-action-${event.state}`}
    style={{"--pose-ms":`${event.duration}ms`,animationDelay:`-${delay}ms`} as React.CSSProperties}/>;
}
export function CombatEffects({pose,clock}:{pose:CombatAnimation;clock:React.MutableRefObject<number>}) {
  return <>
    {pose.action && pose.action.state!==pose.state && <ConcurrentCast key={pose.action.id} event={pose.action} clock={clock}/>}
    {pose.reaction && <CombatEffect key={pose.reaction.id} event={pose.reaction} clock={clock} />}
    {pose.block && pose.block!==pose.reaction && <CombatEffect key={pose.block.id} event={pose.block} clock={clock} />}
  </>;
}

export default function CombatCharacter({classId,color,size=62,highlight=false,pose,clock:providedClock,inspectFrame,kneeling=false,meleeTravel,typing=false}:{
  classId:TypingBossClassId;color:string;size?:number;highlight?:boolean;pose?:CombatAnimation;clock?:React.MutableRefObject<number>;inspectFrame?:number;kneeling?:boolean;
  meleeTravel?:{x:number;y:number};
  typing?:boolean;
}) {
  const localClock=useRef(0),clock=providedClock || localClock;
  const combatState=pose?.state || 'idle';
  const ready=typing && combatState==='idle' && !kneeling;
  const state=ready?'weakAttack':combatState;
  const melee=pose?.melee;
  const weaponAtlas=MELEE_ATLASES[classId];
  const weapon=melee ? weaponAtlas : undefined;
  const atlas=`${ASSETS}/characters/${weapon?.filename || combatAtlasFilename(classId)}`;
  const [,refreshAtlas]=useState(0);
  const poseId=pose?.id,poseAt=pose?.at;
  useEffect(()=>{
    if(!poseId || preloaded.get(atlas)?.ready)return;
    const record=preloadAtlas(atlas);
    let cancelled=false;
    record.promise.then(()=>{if(!cancelled)refreshAtlas(value=>value+1);}).catch(()=>{});
    return ()=>{cancelled=true;};
  },[atlas,poseId]);
  const hasPose=Boolean(poseId);
  useEffect(()=>{
    if(hasPose && weaponAtlas)preloadAtlas(`${ASSETS}/characters/${weaponAtlas.filename}`).promise.catch(()=>{});
  },[hasPose,weaponAtlas]);
  const spriteState=preloaded.get(atlas)?.ready?state:"idle";
  const elapsed=useMemo(()=>poseId && poseAt!==undefined ? Math.max(0,Date.now()+clock.current-poseAt):0,[poseId,poseAt,clock]);
  const delay=useMemo(()=>poseId && poseAt!==undefined && spriteState!=="idle" ? Math.max(0,Date.now()+clock.current-poseAt):0,[poseId,poseAt,spriteState,clock]);
  const approachMs=melee && poseAt!==undefined ? melee.impactAt-poseAt : 0;
  const travel=melee && meleeTravel && isMeleeClass(classId) ? MELEE_MOTION[classId] : undefined;
  const isIdle=spriteState==="idle",held=spriteState==="defeated";
  const victory=spriteState==='victory',motion=VICTORY_MOTION[classId];
  const config=idle[classId];
  const scale=isIdle && ["paladin","cleric","barbarian","rogue"].includes(classId)?1:1.12;
  // Whole-pixel cells prevent a fractional background offset exposing the adjacent frame.
  const frameWidth=Math.round(isIdle?size*config.aspect*scale:size*scale*(weapon?.width ?? combatAtlasCellWidth(classId))/96);
  const baseHeight=Math.round(size*scale);
  const frameHeight=isIdle?baseHeight:Math.round(baseHeight*(weapon?96:combatAtlasCellHeight(classId))/96);
  const verticalPadding=(frameHeight-baseHeight)/2;
  const row=victory?motion.row:POSE_ROW[spriteState];
  const frameOffsets=!isIdle && weapon ? weapon.anchors.map(anchor=>(weapon.width/2-anchor)/weapon.width*100) : spriteFrameOffsets(classId,row,!isIdle);
  const frameStyle=Object.fromEntries(frameOffsets.map((offset,index)=>[`--frame-x-${index}`,`${offset}%`])) as React.CSSProperties;
  // Leave space for the registration shift without clipping the moving weapon.
  const framePadding=Math.ceil(frameWidth/3);
  // Inspect "Dying" to scrub the fall; "Knocked out" always holds its down pose.
  const frozen=ready && !isIdle ? 1 : inspectFrame===undefined?undefined:held?5:Math.min(5,Math.max(0,Math.trunc(inspectFrame)));
  if(kneeling && !melee && !['death','defeated','victory'].includes(state))return <KneelingCharacter classId={classId} size={size} pose={pose} clock={clock} inspectFrame={inspectFrame}/>;
  const moving = travel && meleeTravel;
  const swinging = melee && !isIdle;
  return <span data-testid="combat-character" data-character={classId} data-animation={ready?'typing':state}
    data-action={pose?.action?.state} data-reaction={pose?.reaction?.state} data-sprite-state={spriteState}
    className={`combat-actor actor-pose-${state}${frozen===undefined?"":" combat-actor-inspecting"}`} aria-hidden="true"
    style={{width:size*.85,height:size,"--actor-color":color,"--actor-glow":`${highlight?18:8}px`,"--pose-ms":`${pose?.duration || 900}ms`,
      '--victory-cycle':`${motion.cycleMs}ms`,'--victory-lift':`${motion.lift}%`,'--victory-lean':`${motion.lean}deg`} as React.CSSProperties}>
    {state==='victory' && <span key={`shadow:${spriteState}:${poseId}`} className="actor-victory-shadow" style={{animationDelay:`-${delay}ms`}}/>}
    <span key={`${melee ? "melee" : spriteState}:${poseId || "idle"}`}
      className={`actor-body actor-body-${ready?'typing':state}${moving?" actor-melee-travel":""}`}
      style={moving ? {
        "--melee-x":`${meleeTravel.x}px`, "--melee-y":`${meleeTravel.y}px`,
        "--melee-lift":`${size*travel.lift}px`, "--melee-lean":`${travel.lean}deg`,
        "--melee-approach":`${approachMs}ms`, "--melee-return":`${MELEE_RETURN_MS}ms`,
        animationDelay:`${-elapsed}ms, ${approachMs-elapsed}ms`,
      } as React.CSSProperties : { animationDelay:`${-delay}ms` }}>
      <span className="actor-viewport" style={{width:frameWidth+framePadding*2,height:frameHeight,left:"50%",top:size-baseHeight-verticalPadding,marginLeft:-frameWidth/2-framePadding}}>
      <span className={`actor-frames${isIdle?" actor-frames-idle":""}${held?" actor-frames-held":""}`} style={{
        ...frameStyle,width:frameWidth,height:frameHeight,left:framePadding,
        backgroundImage:`url("${isIdle?config.src:atlas}")`,backgroundSize:`600% ${isIdle?100:800}%`,
        backgroundPositionY:isIdle?"0%":`${row/7*100}%`,backgroundPositionX:frozen!==undefined?`${frozen/5*100}%`:held?"100%":"0%",
        animationDuration:`${victory?motion.cycleMs:swinging?MELEE_SWING_MS:pose?.duration || 900}ms`,animationDelay:`${swinging?approachMs-MELEE_SWING_MS/2-delay:-delay}ms`,animationName:frozen===undefined?victory?'actor-victory-frames':undefined:"none",animationIterationCount:victory?'infinite':undefined,
        transform:frozen!==undefined?`translateX(${frameOffsets[frozen]}%)`:held?`translateX(${frameOffsets[5]}%)`:undefined,
      }} />
      </span>
    </span>
    {pose && <CombatEffects pose={pose} clock={clock} />}
  </span>;
}

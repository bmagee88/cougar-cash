import React,{useEffect,useState} from 'react';
import {Box} from '@mui/material';
import {CombatAnimation} from './combatAnimation';
import {TypingBossBoss} from './types';
import {wyrmVisual} from './WyrmVisuals';
import {CombatEffects} from './CombatCharacter';
import './wyrm.css';
export default function BossFormSprite({boss,pose,width,clock,cast,inspectFrame}:{boss:TypingBossBoss;pose:CombatAnimation;width:number|{xs:number;md:number};clock?:React.MutableRefObject<number>;cast?:{at:number;until:number};inspectFrame?:number}){
  const [,tick]=useState(0),now=Date.now()+(clock?.current || 0),action=pose.action || pose;
  const wyrm=boss.id==='giantSandWyrm',form=wyrm?(boss.formStage===0?'duneling':'dunereaver'):(boss.formStage===0?'tidelet':'stormcoil');
  const visual=wyrm?wyrmVisual(boss,pose,now):null;
  let row=visual?.row ?? (pose.state==='death'||pose.state==='defeated'?11:pose.hurtTier?pose.hurtTier==='critical'?10:pose.hurtTier==='power'?9:8:cast && now<cast.until?4:action.krakenAttack==='tentacleSweep'?2:action.krakenAttack==='tidalWave'?3:action.state==='bite'?1:action.state==='tailWhip'?2:action.state==='weakAttack'||action.state==='strongAttack'?3:0);
  const at=visual?.at || cast?.at || pose.at,duration=visual?.duration || (cast?cast.until-cast.at:pose.duration) || 1500;
  const end=visual?.deadline ?? (row!==0&&row!==11?at+duration:undefined);
  useEffect(()=>{if(end===undefined || inspectFrame!==undefined)return;const timer=setTimeout(()=>tick(v=>v+1),Math.max(1,end-Date.now()-(clock?.current||0))+8);return()=>clearTimeout(timer);},[end,clock,inspectFrame]);
  if(!wyrm && row!==11 && now>=at+duration && inspectFrame===undefined)row=0;
  const held=pose.state==='defeated'||visual?.held,frame=inspectFrame===undefined?(held?5:undefined):Math.min(5,Math.max(0,inspectFrame));
  return <Box data-testid="boss-form-animation" data-form={form} data-row={row} className={wyrm?`wyrm-sprite wyrm-${visual?.state}`:`wyrm-sprite ${pose.state==='dodge'?'wyrm-dodge':pose.state==='block'?'wyrm-block':''}`}  sx={{width,aspectRatio:'1',position:'relative'}}><span className="wyrm-motion" style={{animationDelay:`-${Math.max(0,now-at)}ms`}}><span key={`${row}:${at}`} className="wyrm-frames" style={{backgroundImage:`url("${process.env.PUBLIC_URL || ''}/assets/typing-boss/forms/${form}.webp")`,backgroundPositionY:`${row/11*100}%`,backgroundPositionX:frame===undefined?undefined:`${frame/5*100}%`,animationName:frame===undefined?undefined:'none',animationDuration:`${row===0?1500:duration}ms`,animationIterationCount:row===0?'infinite':1,animationDelay:row===0?'0ms':`-${Math.max(0,now-at)}ms`}}/></span><CombatEffects pose={pose} clock={clock || {current:0}}/></Box>;
}

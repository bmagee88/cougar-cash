import React from 'react';
import {Box} from '@mui/material';
import {CombatAnimation} from './combatAnimation';
import {ROT_ACTIONS} from './rotRules';
import './rot.css';
export const ROT_ROWS=['Idle','Claw Attack','Spore Bomb','Spore Wave','Sleep Spore','Block','Dodge','Victory','Normal hit','Heavy hit','Critical hit','Defeat'];
export default function RotSprite({pose,width,inspectFrame,row:fixedRow,clock}:{pose:CombatAnimation;width:number|{xs:number;md:number};inspectFrame?:number;row?:number;clock?:React.MutableRefObject<number>}) {
  const action=pose.action || pose;
  const attack=action.rotAttack;
  const row=fixedRow ?? (pose.state==='death'||pose.state==='defeated'?11:pose.state==='victory'?7:pose.hurtTier?pose.hurtTier==='critical'?10:pose.hurtTier==='power'?9:8:pose.state==='hit'?8:pose.state==='block'?5:pose.state==='dodge'?6:attack?ROT_ACTIONS[attack].row:0);
  const held=pose.state==='defeated';
  const frame=inspectFrame ?? (held?5:undefined);
  return <Box data-testid="rot-sprite" data-row={row} className="rot-sprite" sx={{width,aspectRatio:'1',position:'relative',overflow:'hidden'}}>
    <span key={`${row}:${pose.id}`} className="rot-frames" style={{backgroundImage:`url("${process.env.PUBLIC_URL || ''}/assets/typing-boss/rot/combat.webp")`,backgroundPositionY:`${row/11*100}%`,backgroundPositionX:frame===undefined?undefined:`${frame/5*100}%`,animationName:frame===undefined?(row===0?'rot-loop':'rot-once'): 'none',animationTimingFunction:row===0?'steps(6,end)':'steps(5,end)',animationDuration:`${row===0?1600:pose.duration || 1400}ms`,animationIterationCount:row===0?'infinite':1,animationDelay:frame===undefined&&row!==0?`-${Math.max(0,Date.now()+(clock?.current || 0)-pose.at)}ms`:undefined}}/>
  </Box>;
}

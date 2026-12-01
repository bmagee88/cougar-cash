import React,{useMemo,useState} from 'react';
import {Box,Button,Stack,Typography} from '@mui/material';
import RotSprite,{ROT_ROWS} from './RotSprite';
import {BattleScene} from './TypingBossApp';
import {TypingBossClassId,TypingBossSessionSnapshot} from './types';
export default function RotPreview(){
  const [row,setRow]=useState(0),[at,setAt]=useState(Date.now()),[frame,setFrame]=useState<number|undefined>();
  const session=useMemo(()=>({id:'rot-forest-preview',name:'Forest preview',mode:'proportional',status:'active',balanced:true,serverNow:Date.now(),
    boss:{id:'ladyOfRot',name:'Lady of Rot',color:'#2dd4bf',glow:'#2dd4bf',hp:130000,maxHp:130000,attackCharacters:0},
    players:Array.from({length:12},(_,i)=>({code:`forest-hero-${i}`,name:`Hero ${i+1}`,classId:(['paladin','cleric','barbarian','rogue','necromancer','monk'] as TypingBossClassId[])[i%6],color:'#d6bc74',hp:100,maxHp:100,defeated:false,totalDamage:0,totalTaken:0})),
    projectiles:[],log:[]} as unknown as TypingBossSessionSnapshot),[]);
  return <><Typography variant="h5">Lady of Rot</Typography><Stack direction="row" flexWrap="wrap" gap={1} sx={{my:2}}>{ROT_ROWS.map((label,i)=><Button key={label} variant={i===row?'contained':'outlined'} onClick={()=>{setRow(i);setAt(Date.now());setFrame(undefined);}}>{label}</Button>)}</Stack>
    <Stack direction="row" gap={1}>{Array.from({length:6},(_,i)=><Button key={i} onClick={()=>setFrame(i)}>Frame {i+1}</Button>)}<Button onClick={()=>{setFrame(undefined);setAt(Date.now());}}>Replay</Button></Stack>
    <Box className="rot-preview-stage" sx={{display:'flex',justifyContent:'center',my:2,bgcolor:'#17252b',borderRadius:2}}><RotSprite row={row} inspectFrame={frame} width={420} pose={{state:'idle',id:`preview:${row}:${at}`,at,duration:1800}}/></Box>
    <Typography variant="h6" sx={{mt:3,mb:1}}>Fungal forest arena</Typography>
    <BattleScene session={session}/>
  </>;
}

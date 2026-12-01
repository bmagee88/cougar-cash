import React,{useEffect,useMemo,useState} from 'react';
import {Box,Button,Stack,Typography} from '@mui/material';
import RotSprite,{ROT_ROWS} from './RotSprite';
import {BattleScene} from './TypingBossApp';
import {DragonHurtTier,RotcapSummon,TypingBossClassId,TypingBossProjectile,TypingBossSessionSnapshot} from './types';
import {damageRotcap,grantRotcapHp,ROTCAP_CLAW_IMPACT_MS,ROTCAP_SLOTS,ROTCAP_SPAWN_MS} from './rotcapRules';

export default function RotPreview(){
  const [row,setRow]=useState(0),[at,setAt]=useState(Date.now()),[frame,setFrame]=useState<number|undefined>();
  const [rotcaps,setRotcaps]=useState<RotcapSummon[]>([]);
  const [shot,setShot]=useState<TypingBossProjectile>();
  const [damage,setDamage]=useState(0);
  const live=rotcaps.find(rotcap=>rotcap.alive);
  const full=rotcaps.filter(rotcap=>rotcap.alive).length>=ROTCAP_SLOTS;
  const busy=shot?.result==='pending';
  const session=useMemo(()=>({id:'rot-forest-preview',name:'Forest preview',mode:'proportional',status:'active',balanced:true,serverNow:Date.now(),
    boss:{id:'ladyOfRot',name:'Lady of Rot',color:'#2dd4bf',glow:'#2dd4bf',hp:1200,maxHp:1200,attackCharacters:0},
    players:Array.from({length:12},(_,i)=>({code:`forest-hero-${i}`,name:`Hero ${i+1}`,classId:(['paladin','cleric','barbarian','rogue','necromancer','monk'] as TypingBossClassId[])[i%6],color:'#d6bc74',hp:100,maxHp:100,defeated:false,totalDamage:0,totalTaken:0})),
    projectiles:[],log:[]} as unknown as TypingBossSessionSnapshot),[]);

  useEffect(()=>{
    if(!shot || shot.result!=='pending')return;
    const timer=window.setTimeout(()=>{
      const guard=rotcaps.find(rotcap=>rotcap.slot===shot.rotcapGuardSlot && rotcap.alive);
      const incoming=shot.amount || 0;
      if(guard) {
        const tier=shot.critical?'critical':shot.moveId==='strong'?'power':'basic';
        const {rotcap,absorbed}=damageRotcap(guard,incoming,{id:shot.id,at:shot.impactAt,tier});
        const overflow=incoming-absorbed;
        setRotcaps(current=>current.map(item=>item.slot===guard.slot?rotcap:item));
        setDamage(current=>Math.min(session.boss.maxHp-1,current+overflow));
        setShot({...shot,result:'hit',resolvedAt:shot.impactAt,amount:overflow,rotcapAbsorbed:absorbed});
      } else {
        setShot({...shot,result:'hit',resolvedAt:shot.impactAt});
      }
    },Math.max(0,shot.impactAt-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[shot,rotcaps,session.boss.maxHp]);

  function summon() {
    const now=Date.now();
    setRotcaps(current=>grantRotcapHp(current,30,now));
  }
  function playRotcap(hit?:DragonHurtTier|'overflow') {
    if(!live)return;
    const intercept=hit!==undefined;
    const now=Date.now();
    const startedAt=intercept?now:Math.max(now,live.changedAt+ROTCAP_SPAWN_MS);
    const id=`rotcap-preview-${now}`;
    setShot({id,source:intercept?'forest-hero-0':'boss',target:intercept?'boss':'forest-hero-0',
      kind:intercept?'damage':'boss',bossId:'ladyOfRot',moveId:hit==='power'?'strong':'weak',moveLabel:intercept?'Player attack':'Rotcap Claw',critical:hit==='critical',
      startedAt,impactAt:startedAt+(intercept?700:ROTCAP_CLAW_IMPACT_MS),resolvedAt:null,result:'pending',
      amount:hit==='overflow'?live.hp+12:intercept?Math.min(5,live.hp/2):5,
      ...(intercept?{rotcapGuardSlot:live.slot}:{summonSlot:live.slot,bossAttack:'claw'})});
    if(!intercept)setRotcaps(current=>current.map(rotcap=>rotcap.slot===live.slot?{...rotcap,attackAt:startedAt,attackId:id}:rotcap));
  }

  return <><Typography variant="h5">Lady of Rot</Typography><Stack direction="row" flexWrap="wrap" gap={1} sx={{my:2}}>{ROT_ROWS.map((label,i)=><Button key={label} variant={i===row?'contained':'outlined'} onClick={()=>{setRow(i);setAt(Date.now());setFrame(undefined);}}>{label}</Button>)}</Stack>
    <Stack direction="row" gap={1}>{Array.from({length:6},(_,i)=><Button key={i} onClick={()=>setFrame(i)}>Frame {i+1}</Button>)}<Button onClick={()=>{setFrame(undefined);setAt(Date.now());}}>Replay</Button></Stack>
    <Box className="rot-preview-stage" sx={{display:'flex',justifyContent:'center',my:2,bgcolor:'#17252b',borderRadius:2}}><RotSprite row={row} inspectFrame={frame} width={420} pose={{state:'idle',id:`preview:${row}:${at}`,at,duration:1800}}/></Box>
    <Typography variant="h6" sx={{mt:3,mb:1}}>Fungal forest arena</Typography>
    <Stack direction="row" flexWrap="wrap" gap={1} sx={{mb:1}}>
      <Button onClick={summon} disabled={busy}>{full?'Reinforce Rotcaps':'Summon Rotcap'}</Button>
      <Button onClick={()=>playRotcap()} disabled={!live || busy}>Rotcap Claw</Button>
      <Button onClick={()=>playRotcap('basic')} disabled={!live || busy}>Standard hit</Button>
      <Button onClick={()=>playRotcap('power')} disabled={!live || busy}>Powerful hit</Button>
      <Button onClick={()=>playRotcap('critical')} disabled={!live || busy}>Critical hit on Rotcap</Button>
      <Button onClick={()=>playRotcap('overflow')} disabled={!live || busy}>Overflow hit</Button>
    </Stack>
    <BattleScene session={{...session,serverNow:Date.now(),boss:{...session.boss,rotcaps,hp:session.boss.maxHp-damage},projectiles:shot?[shot]:[]}}/>
  </>;
}

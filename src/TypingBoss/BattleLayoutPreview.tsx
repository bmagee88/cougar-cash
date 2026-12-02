import React, {useEffect,useState} from 'react';
import {Stack,Button} from '@mui/material';
import {PageFrame,BattleMenu,BattleScene,PlayerTypingBattle,BattleOutcomeModal,BattleStatsModal} from './TypingBossApp';
import BattleStatus from './BattleStatus';
import {ContinuousTyping} from './ContinuousBattle';
import {createTypingState,initializeBalanced} from './proportionalRules';
import {TypingBossSessionSnapshot,TypingBossClassId,TypingBossPromotionLevel,TypingBossProjectile} from './types';

const meleeHeroes = [
  {classId:'rogue',label:'Rogue',name:'Alexandra Montgomery'},
  {classId:'barbarian',label:'Barbarian',name:'Christopher Walker'},
  {classId:'paladin',label:'Paladin',name:'Éléonore Montgomery'},
] as const;

// Development-only fixture: inspect the real live layout without credentials,
// network traffic, inactivity kicks, or changing any user's running battle.
export default function BattleLayoutPreview() {
  const options=new URLSearchParams(window.location.search);
  const meleePreview=options.get('demo')==='melee';
  const count=Math.max(meleePreview?meleeHeroes.length:1,Math.min(30,Number(options.get('players')) || 12));
  const host=options.get('role')==='host',kraken=options.get('boss')==='kraken',wyrm=options.get('boss')==='wyrm';
  const ownClass=meleePreview?meleeHeroes[0].classId:(options.get('class') || 'paladin') as TypingBossClassId;
  const [endingAt,setEndingAt]=useState(()=>Date.now()-(Number(options.get('elapsed')) || 0));
  const [statsOpen,setStatsOpen]=useState(false),[outcomeDismissed,setOutcomeDismissed]=useState(false);
  const [meleeShot,setMeleeShot]=useState<TypingBossProjectile>();
  useEffect(()=>{
    if(!meleeShot || meleeShot.resolvedAt!==null)return;
    const timer=window.setTimeout(()=>setMeleeShot({...meleeShot,resolvedAt:meleeShot.impactAt,result:'hit',amount:30}),Math.max(0,meleeShot.impactAt-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[meleeShot]);
  const classes:TypingBossClassId[]=['paladin','cleric','barbarian','rogue','necromancer','monk'];
  const state=initializeBalanced(createTypingState(123,host?(wyrm?'wyrm':'dragon'):ownClass));
  const promotionLevel=Math.max(0,Math.min(2,Number(options.get('promotion')) || 0)) as TypingBossPromotionLevel;
  if(!host){state.promotionLevel=promotionLevel;state.promoted=promotionLevel===1;}
  state.combatDivisor=host?1:count;
  const session={id:'preview',mode:'proportional',status:'active',balanced:true,teamMode:true,
    teamHealth:{hp:count*80,maxHp:count*100},typing:state,
    boss:{id:wyrm?'giantSandWyrm':kraken?'kraken':'infernalDragon',name:wyrm?'Giant Sand Wyrm':kraken?'Kraken':'Ancient Red Dragon',hp:count*70,maxHp:count*100,color:'#ef4444',glow:'#ef4444'},
    players:Array.from({length:count},(_,i)=>({code:`hero${i}`,name:(meleePreview && meleeHeroes[i]?.name) || `Hero ${i+1}`,classId:(meleePreview && meleeHeroes[i]?.classId) || (i===0?ownClass:classes[i%classes.length]),color:'#93c5fd',hp:80,maxHp:100,defeated:false,attackProgress:40,totalDamage:0,totalTaken:0})),
    projectiles:[],log:[],closedAt:null,timeLimitSeconds:null,
  } as unknown as TypingBossSessionSnapshot;
  session.players.forEach(player=>{player.promotionLevel=promotionLevel;player.promoted=promotionLevel===1;});
  if(options.has('fallen'))session.players.forEach(player=>{player.hp=0;player.secondWindWordsRemaining=3;});
  if(options.has('summons')) {
    session.players.filter(player=>player.classId==='necromancer').forEach(player=>{
      player.summons=Array.from({length:3},(_,slot)=>({slot,alive:slot!==2 || !options.has('ko'),changedAt:endingAt-2000,event:slot===2 && options.has('ko')?'death':'spawn'}));
    });
    if(!host && ownClass==='necromancer')state.summonPrefix=session.players[0].summons?.filter(summon=>summon.alive).map(summon=>summon.slot);
  }
  if(wyrm && options.get('action')){const kind=options.get('action') as any;session.boss.wyrmAction={id:'preview-wyrm',kind,at:endingAt,until:endingAt+(kind==='overrun'?8000:kind==='consume'?2600:1600),targetCode:'hero0'};session.boss.wyrmBurrowed=kind==='burrow';}
  if(wyrm && options.has('consumed')){session.players[0].consumedAt=endingAt;session.players[0].consumedUntil=endingAt+30000;}
  if(wyrm && options.has('spit'))session.players[0].spitOutAt=endingAt;
  const attack=options.get('attack') as 'bite'|'fireball'|'tailWhip'|'flamethrower'|null;
  const attackLabels={bite:'Bite',fireball:'Fireball',tailWhip:'Tail Whip',flamethrower:'Flamethrower'};
  if(attack && attackLabels[attack])session.projectiles=[{id:'preview-attack',source:'boss',target:'hero0',kind:'boss',bossAttack:attack,
    moveLabel:attackLabels[attack],startedAt:endingAt,impactAt:endingAt+700,resolvedAt:null,result:'pending',amount:null}];
  if(meleeShot)session.projectiles.push(meleeShot);
  if (options.get('ending')) {
    session.status=options.get('ending')==='collapse'?'victory':'defeat';
    session.closedAt=new Date(endingAt).toISOString();
    if(session.status==='victory')session.boss.hp=0;
    // Shared team defeat need not set the individual defeated flag.
    else {session.teamHealth!.hp=0;session.players.forEach(player=>{player.hp=0;player.defeated=false;});}
  }
  return <PageFrame wide battle>
    <BattleMenu status="active"><a href="?players=30">30 players</a> · <a href="?players=3">3 players</a> · <a href="?role=host&players=30">Host</a> · <a href="?boss=kraken&players=30">Kraken</a></BattleMenu>
    <BattleStatus session={session}/>
    {meleePreview && <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="Replay melee attacks">
      {meleeHeroes.map(({classId,label},index)=><Button key={classId} size="small" variant="outlined" onClick={()=>{
        const startedAt=Date.now();
        setMeleeShot({id:`preview-${classId}-${startedAt}`,source:`hero${index}`,target:'boss',kind:'damage',moveId:'strong',
          moveLabel:`${label} attack`,startedAt,impactAt:startedAt+700,resolvedAt:null,result:'pending',amount:null});
      }}>{label} attack</Button>)}
    </Stack>}
    {wyrm && options.has('action') && <Button onClick={()=>setEndingAt(Date.now())}>Replay Wyrm attack</Button>}
    <Stack className="battle-session-stack">
      {host?<><BattleScene session={session}/><ContinuousTyping sessionId="preview" credentials={{}} state={state} active={false} hostProfile={{boss:session.boss,events:[]}}/></>:
        <PlayerTypingBattle session={session} me={session.players[0]} code="hero0" active={false}/>}
    </Stack>
    {options.has('results') && <>
      <BattleStatsModal open={statsOpen} session={session} onClose={()=>setStatsOpen(false)}/>
      <BattleOutcomeModal open={['victory','defeat','draw'].includes(session.status) && !statsOpen && !outcomeDismissed} session={session}
        onClose={()=>setOutcomeDismissed(true)} onStats={()=>{setOutcomeDismissed(true);setStatsOpen(true);}}/>
    </>}
  </PageFrame>;
}

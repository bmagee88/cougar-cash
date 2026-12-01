const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../src/TypingBoss/proportionalRules');
const {beginSleep}=require('../src/TypingBoss/sleepRules');
const rot=require('./rotCombat');
const engine=require('./proportionalBoss');
const integrity=require('./typingBossIntegrity');
function complete(state,colors=Array(10).fill(null)){
  const start=state.nextWord;
  state.issuedWords=Array.from({length:30},(_,i)=>({index:start+i,text:'mushroom',color:colors[i] || null}));
  let chars=0;
  for(let i=0;i<rules.attackWordLimit(state);i++){
    const word=rules.typingWord(state),text=word.text+(rules.requiresWordSpace(state,word.text)?' ':'');
    const count=text.length-(i===0?1:0);
    rules.finishWord(state,text,count,count*200,count*40000,undefined,Array(count).fill(200));
    chars+=text.length;
  }
  return chars;
}
function room(count=10){
  const players=new Map(Array.from({length:count},(_,i)=>[String(i),{code:String(i),name:`Hero ${i}`,classId:'barbarian',hp:100,maxHp:100,totalDamage:0,turnsTaken:0,typing:rules.createTypingState(i,'barbarian')} ]));
  return {status:'active',mode:'proportional',players,boss:{id:'ladyOfRot',name:'Lady of Rot',hp:1000,maxHp:1000},typingHost:rules.createTypingState(123,'rot'),projectiles:[]};
}
test('Lady of Rot rotates single, local AoE and all-hit attacks; gold sleeps the whole class',()=>{
  const s=room();
  assert.equal(rot.plan(s,{},()=>0).targets.length,1);
  const bomb=rot.plan(s,{},()=>.5);assert.equal(bomb.kind,'sporeBomb');assert.equal(bomb.targets.length,3);
  assert.equal(rot.plan(s,{},()=>0).targets.length,10);
  s.players.get('1').hp=0;s.players.get('1').secondWindWordsRemaining=3;
  s.players.get('2').timedOut=true;
  const special=rot.plan(s,{gold:1});assert.equal(special.kind,'sleepSpore');assert.equal(special.targets.length,9);
});
test('sleeping attacks wake without damage; every accepted character receives saved and next-attack multipliers',()=>{
  const s=rules.createTypingState(1,'barbarian');s.combatDivisor=4;
  beginSleep(s,100);
  const a=complete(s,['orange','red','green',...Array(7).fill(null)]);
  const asleep=rules.releaseAttack(s,()=>0);
  assert.equal(asleep.power,0);assert.equal(asleep.sleepWake,true);assert.equal(s.sleepTurns,0);
  const factor=s.sleepBankMultiplier;
  assert.ok(factor>2,'earned color and rhythm multipliers are saved');
  const b=complete(s);const hit=rules.releaseAttack(s,()=>1);
  assert.ok(Math.abs(hit.power-(a+b)/4*1.5*factor)<1e-8);
  assert.equal(s.sleepBankCharacters,0);
  complete(s);const plain=rules.releaseAttack(s,()=>1);assert.ok(plain.power<hit.power);
});
test('consecutive sleeping turns keep all letters and compound their factors',()=>{
  const s=rules.createTypingState(1,'barbarian');beginSleep(s);beginSleep(s);
  let chars=complete(s);rules.releaseAttack(s,()=>1);assert.equal(s.sleepTurns,1);
  chars+=complete(s);rules.releaseAttack(s,()=>1);assert.equal(s.sleepTurns,0);
  assert.equal(s.sleepBankMultiplier,2.25);
  chars+=complete(s);assert.equal(rules.releaseAttack(s,()=>1).power,chars*3.375);
});
test('sleep defers blue defense and gold abilities until waking or the next actual attack',()=>{
  const s=rules.createTypingState(1,'paladin');beginSleep(s);
  complete(s,['blue','gold',...Array(8).fill(null)]);
  assert.equal(s.shield,0);assert.equal(s.attackWords,10);
  rules.releaseAttack(s,()=>1);assert.equal(s.shield,.1);assert.equal(s.sleepBankGold,1);
  complete(s);assert.equal(rules.releaseAttack(s,()=>1).gold,1);assert.equal(s.sleepBankGold,0);
});
test('Balanced sleep banks colored-letter characters as well as white letters',()=>{
  const s=rules.initializeBalanced(rules.createTypingState(1,'rogue'));s.balancedRandomColors=true;
  beginSleep(s);const chars=complete(s,Array(10).fill('orange'));
  const wake=rules.releaseAttack(s,()=>1);assert.equal(wake.power,0);assert.equal(s.sleepBankCharacters,chars);
  complete(s);assert.ok(rules.releaseAttack(s,()=>1).power>=chars);
});
test('an all-color Balanced run preserves additive power and its saved critical multiplier',()=>{
  const s=rules.initializeBalanced(rules.createTypingState(1,'barbarian'));
  beginSleep(s);Object.assign(s,{attackAcceptedCharacters:80,characters:0,balancedPower:0,balancedOrangePower:10,balancedCritBonus:.5});
  rules.releaseAttack(s,()=>1);
  assert.equal(s.sleepBankPower,10);assert.equal(s.sleepBankMultiplier,1.5);
  Object.assign(s,{characters:20,balancedPower:25});
  assert.equal(rules.releaseAttack(s,()=>1).power,206.25);
});
test('sleep preserves run structure and releases defensive gold once on waking',()=>{
  for(const ability of ['monk','rogue']){
    const s=rules.createTypingState(1,ability);beginSleep(s);
    complete(s,['gold',...Array(9).fill(null)]);rules.releaseAttack(s,()=>1);
    assert.equal(ability==='monk'?s.attackWords:s.dodgeExtraRolls,ability==='monk'?5:1);
    assert.equal(s.sleepBankGold,0);
    complete(s);rules.releaseAttack(s,()=>1);
    assert.equal(ability==='monk'?s.attackWords:s.dodgeExtraRolls,ability==='monk'?10:1);
  }
});
test('sleep arriving during a gold word cannot change issued separators or the next Monk run length',()=>{
  for(const ability of ['barbarian','monk']){
    const normal=rules.createTypingState(1,ability);Object.assign(normal,{nextWord:9,wordsInAttack:9,issuedWords:[{index:9,text:'cat',color:'gold'}]});
    const asleep={...normal};beginSleep(asleep);
    assert.equal(rules.requiresWordSpace(asleep,'cat'),rules.requiresWordSpace(normal,'cat'));
    const text='cat'+(rules.requiresWordSpace(normal,'cat')?' ':'');
    rules.finishWord(normal,text,3,600,120000);rules.finishWord(asleep,text,3,600,120000);
    assert.equal(rules.attackWordLimit(asleep),rules.attackWordLimit(normal));
    if(ability==='monk'){
      rules.releaseAttack(normal,()=>1);rules.releaseAttack(asleep,()=>1);
      assert.equal(rules.attackWordLimit(asleep),rules.attackWordLimit(normal));
    }
  }
});
test('Sleep Spore applies at impact without HP loss; wake releases cannot summon, heal or fire a shot',()=>{
  const s=room(2),timers=[],cb={schedule:(_s,fn)=>timers.push(fn),broadcast:()=>{},random:()=>1};
  engine.launchAttack(s,s.typingHost,{base:50,power:50,multiplier:1,gold:1},cb);
  assert.equal(s.projectiles.length,2);assert.equal(s.players.get('0').typing.sleepTurns,undefined);
  timers.shift()();
  for(const p of s.players.values()){assert.equal(p.hp,100);assert.equal(p.typing.sleepTurns,1);}
  const p=s.players.get('0');p.classId='necromancer';s.teamMode=true;
  engine.launchAttack(s,p,{power:0,gold:1,sleepWake:true},cb);
  assert.equal(p.summons,undefined);assert.equal(s.projectiles.length,2);
});
test('word batch validation is atomic during sleep and exact retries cannot bank letters twice',()=>{
  const s=room(1),p=s.players.get('0');s.startedAt=Date.now()-60000;
  Object.assign(p,{totalKeystrokes:0,correctKeystrokes:0,correctStreak:0});beginSleep(p.typing);
  p.typing.issuedWords=Array.from({length:10},(_,index)=>({index,text:'cat',color:null}));
  const records=Array.from({length:10},(_,i)=>{const text=i===9?'cat':'cat ',count=text.length-(i===0?1:0);return [i,text,count,count*200,count*40000];});
  const bad=records.map(r=>[...r]);bad[9][1]='bad!';
  const before=JSON.stringify(p.typing),cb={schedule:()=>{},broadcast:()=>{},random:()=>1},auth={role:'player',actorCode:'0'};
  assert.throws(()=>engine.submitWords(s,auth,bad,cb));assert.equal(JSON.stringify(p.typing),before);
  engine.submitWords(s,auth,records,cb);assert.equal(p.typing.sleepBankCharacters,39);assert.equal(s.projectiles.length,0);
  engine.submitWords(s,auth,records,cb);assert.equal(p.typing.sleepBankCharacters,39);assert.equal(p.turnsTaken,1);
});
test('zombie prefix words stay separate from a sleeping Necromancer owner and still deal normal damage',()=>{
  const s=room(1),p=s.players.get('0');s.startedAt=Date.now()-60000;s.teamMode=true;
  Object.assign(p,{classId:'necromancer',summons:[{slot:0,alive:true}],totalKeystrokes:0,correctKeystrokes:0,correctStreak:0});
  p.typing=rules.createTypingState(1,'necromancer');p.typing.summonPrefix=[0];beginSleep(p.typing);
  p.typing.issuedWords=[{index:0,text:'cat',color:null,summonSlot:0}];
  engine.submitWords(s,{role:'player',actorCode:'0'},[[0,'cat ',3,600,120000]],{schedule:()=>{},broadcast:()=>{},random:()=>1});
  assert.equal(s.projectiles.length,1);assert.equal(s.projectiles[0].summonSlot,0);assert.equal(s.projectiles[0].amount,4);
  assert.equal(p.typing.characters,0);assert.equal(p.typing.attackAcceptedCharacters || 0,0);assert.equal(p.typing.sleepBankCharacters || 0,0);
});

test('perfect blue words spend the standard or random-color Block earnings on Rotcap HP',()=>{
  for(const randomColors of [false,true]) {
    const state=rules.createTypingState(1,'rot');
    if(randomColors)Object.assign(rules.initializeBalanced(state),{balancedRandomColors:true});
    state.issuedWords=[{index:0,text:'cat',color:'blue'}];
    const result=rules.finishWord(state,'cat ',3,300,30000,undefined,[100,100,100]);
    assert.equal(result.rotcapBlock,randomColors?5:.1);
    assert.equal(state.shield,0);
    assert.equal(state.balancedGuard || 0,0);
    assert.equal(state.balancedBlockBank || 0,0);
  }
});

test('ticketed blue triggers cap the roster at three and issue base-damage prefix claws once',t=>{
  let now=1_000_000;
  const clock=mock.method(Date,'now',()=>now);
  t.after(()=>clock.mock.restore());
  const s=room(2),state=rules.initializeBalanced(engine.newState('rot'));
  s.typingHost=state;s.balanced=true;s.startedAt=now-60_000;
  const callbacks={schedule:()=>{},broadcast:()=>{},random:()=>0};
  const submit=record=>engine.submitWords(s,{role:'host'},[record],callbacks);
  const type=(mistakes=0)=>{
    const word=integrity.publicTypingState(s,state).issuedWords.find(item=>item.index===state.nextWord);
    assert.ok(word);
    const count=word.text.length-(state.wordsInAttack===0?1:0);
    now+=3000;
    const record=[word.index,word.text,count,count*100,count*10000,state.wordsInAttack?100:null,Array(count).fill(100),{ticket:word.ticket,mistakes}];
    return {result:submit(record),record};
  };
  Object.assign(state,{balancedOrangeAt:Infinity,balancedGreenAt:Infinity,balancedCritAt:Infinity,balancedSpecialAt:Infinity});
  state.balancedCharacters=21;state.balancedBlueAt=Infinity;
  assert.equal(rules.typingWord(state).color,'blue');
  assert.equal(rules.typingWord(state).trigger,false);
  type();assert.equal(s.boss.rotcaps,undefined);
  assert.ok(state.balancedBlockBank>0,'non-trigger blue letters bank summon HP');
  state.balancedBlueAt=state.balancedCharacters;
  type(1);assert.equal(s.boss.rotcaps,undefined);
  const grants=[];
  for(let i=0;i<4;i++) {
    state.balancedBlueAt=state.balancedCharacters;
    const bank=state.balancedBlockBank;
    const {record}=type();
    grants.push(bank+record[1].length*.625);
    submit(record);
  }
  assert.deepEqual(s.boss.rotcaps.map(item=>item.slot),[0,1,2]);
  assert.deepEqual(s.boss.rotcaps.map(item=>item.maxHp),[grants[0]+grants[3],grants[1],grants[2]]);
  assert.deepEqual(state.summonPrefix,[], 'already issued words keep their original slots');
  assert.equal(state.balancedGuard,0);
  assert.equal(state.balancedBlockBank,0);
  let result;
  while(state.wordsInAttack!==0)({result}=type());
  assert.deepEqual(result.summonPrefix,[0,1,2]);
  assert.equal(result.summonWaiting,false);
  assert.equal(result.previewWords.length,13);
  assert.deepEqual(result.issuedWords.slice(0,3).map(word=>[word.summonSlot,word.color]),[[0,null],[1,null],[2,null]]);
  const before=s.projectiles.length;
  const {record}=type();
  const claw=s.projectiles.at(-1);
  assert.equal(claw.moveLabel,'Rotcap Claw');
  assert.equal(claw.summonSlot,0);
  assert.equal(claw.amount,record[1].length);
  assert.equal(s.boss.turnsTaken,1);
  assert.equal(s.bossAttackIndex,1);
  assert.equal(state.balancedPower,0);
  assert.equal(state.characters,0);
  submit(record);
  assert.equal(s.projectiles.length,before+1);
});

test('concurrent strikes can share a surviving Rotcap and carry only excess damage to Lady of Rot',()=>{
  const s=room(1),hero=s.players.get('0'),impacts=[];
  const callbacks={schedule:(_session,callback)=>impacts.push(callback),broadcast:()=>{},random:()=>0};
  for(const hp of [20,8,6])assert.equal(rot.summonRotcap(s.boss,hp),true);
  s.typingHost.dodgeBank=100;
  for(let i=0;i<5;i++)engine.launchAttack(s,hero,{base:12,power:12,multiplier:1,moveId:'weak'},callbacks);
  assert.deepEqual(s.projectiles.map(shot=>shot.rotcapGuardSlot),[0,0,1,2,undefined]);
  assert.ok(s.boss.rotcaps.every(item=>item.alive));
  assert.equal(s.boss.hp,1000);
  impacts.shift()();
  assert.equal(s.boss.rotcaps[0].hp,8);
  assert.equal(s.boss.rotcaps[0].hurt.tier,'basic');
  assert.equal(s.boss.hurt,undefined,'a fully absorbed hit does not animate Lady of Rot');
  s.dragonCombat={attackUntil:Date.now()+1200};
  impacts.shift()();
  assert.equal(s.boss.hurt.rotcapOverflow,true,'a normal carryover still animates during a cast');
  impacts.forEach(impact=>impact());
  assert.deepEqual(s.projectiles.map(shot=>shot.amount),[0,4,4,6,0]);
  assert.deepEqual(s.projectiles.map(shot=>shot.rotcapAbsorbed),[12,8,8,6,undefined]);
  assert.equal(s.boss.hp,986);
  assert.equal(hero.totalDamage,48);
  assert.equal(s.typingHost.totalTaken,14);
  assert.ok(s.boss.rotcaps.every(item=>!item.alive));
  assert.equal(rot.summonRotcap(s.boss,17),true);
  assert.deepEqual(s.boss.rotcaps.filter(item=>item.alive).map(item=>[item.slot,item.hp]),[[0,17]]);
});

test('full Rotcap roster heals greatest missing HP first and increases front HP with the remainder',()=>{
  const {boss}=room(1);
  for(const hp of [20,11,5])rot.summonRotcap(boss,hp,100);
  for(const [slot,amount,impact] of [[0,8,{}],[1,5,{moveId:'strong'}],[2,2,{critical:true}]]) {
    assert.equal(rot.intercept(boss,{...impact,id:String(slot),rotcapGuardSlot:slot},amount,200),amount);
  }
  assert.deepEqual(boss.rotcaps.map(item=>item.hurt.tier),['basic','power','critical']);
  rot.summonRotcap(boss,9,300);
  assert.deepEqual(boss.rotcaps.map(item=>item.hp),[20,7,3]);
  rot.summonRotcap(boss,8,400);
  assert.deepEqual(boss.rotcaps.map(item=>[item.hp,item.maxHp]),[[22,22],[11,11],[5,5]]);
  assert.ok(boss.rotcaps.every(item=>item.changedAt===100),'reinforcing does not replay the summon');
});

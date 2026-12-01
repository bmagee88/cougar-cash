const {test}=require('node:test'),assert=require('node:assert/strict');
const {names,level,multiplier,passwordMatches}=require('./bossForms');
test('each family has named child, juvenile and adult forms',()=>{assert.equal(names.kraken.length,3);assert.equal(names.giantSandWyrm.length,3);});
test('only the middle form doubles boss damage',()=>{for(const id of ['kraken','giantSandWyrm','emberWhelp','cindermaw','infernalDragon'])for(const stage of [0,1,2])assert.equal(multiplier({id,formStage:stage}),stage===1?2:1);});
test('real Kraken and Wyrm attacks resolve at normal, double, normal damage',()=>{
  const engine=require('./proportionalBoss'),rules=require('../src/TypingBoss/proportionalRules');
  for(const id of ['kraken','giantSandWyrm']){
    const damage=[];
    for(const formStage of [0,1,2]){
      const player={code:'hero',name:'Hero',classId:'paladin',hp:1000,maxHp:1000,totalDamage:0,typing:rules.createTypingState(1,'paladin')};
      const session={id:'test',mode:'proportional',status:'active',balanced:true,players:new Map([['hero',player]]),boss:{id,formStage,hp:1000,maxHp:1000},typingHost:rules.createTypingState(1,id==='kraken'?'kraken':'wyrm'),projectiles:[],startedAt:Date.now()-60000};
      const jobs=[],callbacks={random:()=>.99,broadcast(){},schedule:(_,fn,delay)=>jobs.push({fn,delay})};
      engine.launchAttack(session,session.typingHost,{power:20,base:20,multiplier:1,moveId:'weak',balanced:true,krakenAttackIndex:0},callbacks);
      jobs.sort((a,b)=>a.delay-b.delay);while(jobs.length && jobs[0].delay<=2000)jobs.shift().fn();
      damage.push(1000-player.hp);
    }
    assert.deepEqual(damage,[20,40,20],id);
  }
});
test('existing dragon forms retain their age tiers',()=>{assert.equal(level({id:'emberWhelp'}),0);assert.equal(level({id:'cindermaw'}),1);assert.equal(level({id:'infernalDragon'}),2);});
test('promotion credentials are checked on the server',()=>{const previous=process.env.TYPING_BOSS_PROMOTION_PASSWORD;process.env.TYPING_BOSS_PROMOTION_PASSWORD='test-secret';try{assert.equal(passwordMatches('test-secret'),true);for(const value of [undefined,null,{},'','wrong'])assert.equal(passwordMatches(value),false);}finally{if(previous===undefined)delete process.env.TYPING_BOSS_PROMOTION_PASSWORD;else process.env.TYPING_BOSS_PROMOTION_PASSWORD=previous;}});
test('missing or blank promotion configuration never authorizes a request',()=>{
  const previous=process.env.TYPING_BOSS_PROMOTION_PASSWORD;
  try{for(const configured of [undefined,'','   ']){
    if(configured===undefined)delete process.env.TYPING_BOSS_PROMOTION_PASSWORD;else process.env.TYPING_BOSS_PROMOTION_PASSWORD=configured;
    for(const supplied of [undefined,'','   ','wrong'])assert.equal(passwordMatches(supplied),false);
  }}finally{if(previous===undefined)delete process.env.TYPING_BOSS_PROMOTION_PASSWORD;else process.env.TYPING_BOSS_PROMOTION_PASSWORD=previous;}
});

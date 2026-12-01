const {weightedTargetIndex}=require('./typingBossSummons');
const {beginSleep}=require('../src/TypingBoss/sleepRules');
const {proportionalPlayerPoint}=require('../src/TypingBoss/proportionalRules');
const {grantRotcapHp,damageRotcap}=require('../src/TypingBoss/rotcapRules');
function plan(session, attack, random=Math.random) {
  const roster=[...session.players.values()].filter(p=>!p.timedOut && (p.hp>0 || p.secondWindWordsRemaining>0));
  if(attack.gold)return {kind:'sleepSpore',targets:roster};
  const living=roster.filter(p=>p.hp>0);
  const step=session.bossAttackIndex || 0;
  session.bossAttackIndex=step+1;
  const kind=['claw','sporeBomb','sporeWave'][step%3];
  if(kind==='sporeWave' || !living.length)return {kind,targets:living};
  const anchor=weightedTargetIndex(living,random,session.balanced?step:undefined);
  if(kind==='claw')return {kind,targets:[living[anchor]]};
  const count=Math.max(1,Math.ceil(living.length*.3));
  const all=[...session.players.values()],point=player=>proportionalPlayerPoint(all.indexOf(player),all.length),origin=point(living[anchor]);
  // Use actual formation distance, including empty/KO slots, rather than roster order.
  return {kind,targets:living.map(player=>({player,d:(point(player).x-origin.x)**2+(point(player).y-origin.y)**2})).sort((a,b)=>a.d-b.d).slice(0,count).map(item=>item.player)};
}
function sleep(player, now=Date.now()) {beginSleep(player.typing,now);}

function planClaw(session, random) {
  const living=[...session.players.values()].filter(player=>player.hp>0 && !player.timedOut);
  const target=living[weightedTargetIndex(living,random)];
  return {kind:'claw',targets:target?[target]:[]};
}

function summonRotcap(boss, blockHp, now=Date.now()) {
  if (!Number.isFinite(blockHp) || blockHp<=0) return false;
  boss.rotcaps=grantRotcapHp(boss.rotcaps || [],blockHp,now);
  return true;
}

function prepareRotcapWords(session) {
  session.typingHost.summonPrefix=(session.boss.rotcaps || []).filter(rotcap=>rotcap.alive).map(rotcap=>rotcap.slot);
  session.typingHost.summonWaiting=false;
}

function reserveGuard(session) {
  const incoming=new Map();
  for (const shot of session.projectiles) {
    if(shot.resolvedAt || shot.rotcapGuardSlot===undefined)continue;
    incoming.set(shot.rotcapGuardSlot,(incoming.get(shot.rotcapGuardSlot) || 0)+shot.amount);
  }
  return session.boss.rotcaps?.find(rotcap=>rotcap.alive && rotcap.hp>(incoming.get(rotcap.slot) || 0))?.slot;
}

function intercept(boss, shot, damage, now=Date.now()) {
  const first=boss.rotcaps?.find(rotcap=>rotcap.alive && rotcap.hp>0);
  const rotcap=boss.rotcaps?.find(rotcap=>rotcap.slot===shot.rotcapGuardSlot && rotcap.alive && rotcap.hp>0) || first;
  if(!rotcap)return 0;
  const hurtTier=shot.critical?'critical':shot.moveId==='strong'?'power':'basic';
  const {absorbed,rotcap:updated}=damageRotcap(rotcap,damage,{id:shot.id,at:now,tier:hurtTier});
  boss.rotcaps=boss.rotcaps.map(item=>item.slot===rotcap.slot?updated:item);
  shot.rotcapGuardSlot=rotcap.slot;
  shot.rotcapAbsorbed=absorbed;
  return absorbed;
}

module.exports={plan,planClaw,sleep,summonRotcap,prepareRotcapWords,reserveGuard,intercept};

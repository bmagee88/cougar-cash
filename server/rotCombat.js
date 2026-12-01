const {weightedTargetIndex}=require('./typingBossSummons');
const {beginSleep}=require('../src/TypingBoss/sleepRules');
const {proportionalPlayerPoint}=require('../src/TypingBoss/proportionalRules');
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
module.exports={plan,sleep};

const ROTCAP_SLOTS = 3;
const ROTCAP_SPAWN_MS = 840;
const ROTCAP_CLAW_MS = 660;
const ROTCAP_CLAW_IMPACT_MS = 390;
const ROTCAP_COLLAPSE_MS = 780;
const ROTCAP_HURT = {
  basic: {row:0,duration:380},
  power: {row:1,duration:620},
  critical: {row:2,duration:850},
};

function grantRotcapHp(rotcaps, blockHp, now) {
  const fallen = rotcaps.find(rotcap=>!rotcap.alive);
  if(fallen || rotcaps.length<ROTCAP_SLOTS) {
    const spawned = {slot:fallen?.slot ?? rotcaps.length,alive:true,hp:blockHp,maxHp:blockHp,changedAt:now};
    return fallen ? rotcaps.map(item=>item.slot===spawned.slot?spawned:item) : [...rotcaps,spawned];
  }

  let remaining = blockHp;
  const missingHp = rotcap=>rotcap.maxHp-rotcap.hp;
  const ordered = [...rotcaps].sort((a,b)=>missingHp(b)-missingHp(a) || a.slot-b.slot);
  const restored = new Map();
  for(const rotcap of ordered) {
    const healing = Math.min(remaining,missingHp(rotcap));
    if(healing>0)restored.set(rotcap.slot,{...rotcap,hp:rotcap.hp+healing});
    remaining-=healing;
    if(remaining<=0)break;
  }
  if(remaining>0) {
    const front = restored.get(rotcaps[0].slot) || rotcaps[0];
    restored.set(front.slot,{...front,hp:front.hp+remaining,maxHp:front.maxHp+remaining});
  }
  return rotcaps.map(rotcap=>restored.get(rotcap.slot) || rotcap);
}

function damageRotcap(rotcap, damage, hurt) {
  const absorbed = Math.min(damage,rotcap.hp);
  const hp = rotcap.hp-absorbed;
  return {absorbed,rotcap:hp>0 ? {...rotcap,hp,hurt} : {...rotcap,hp:0,alive:false,changedAt:hurt.at}};
}

module.exports = { ROTCAP_SLOTS, ROTCAP_SPAWN_MS, ROTCAP_CLAW_MS, ROTCAP_CLAW_IMPACT_MS, ROTCAP_COLLAPSE_MS, ROTCAP_HURT, grantRotcapHp, damageRotcap };

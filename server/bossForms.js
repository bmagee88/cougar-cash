const names={giantSandWyrm:['Duneling','Dunereaver','Giant Sand Wyrm'],kraken:['Tidelet','Stormcoil','Abyssal Kraken']};
const level=(boss,requested)=>requested===undefined?(boss.id==='emberWhelp'?0:boss.id==='cindermaw'?1:2):requested;
const multiplier=boss=>boss.formStage===1?2:1;
const passwordMatches=value=>{
  const configured=process.env.TYPING_BOSS_PROMOTION_PASSWORD;
  return typeof configured==='string' && configured.trim().length>0 && typeof value==='string' && value===configured;
};
module.exports={names,level,multiplier,passwordMatches};

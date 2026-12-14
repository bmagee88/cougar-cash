// Use the public roster as-is for teammates. Only the recipient needs their activity time.
function studentView(snapshot,code,lastTypingAt) {
  const teamActivity={damage:0,healing:0,revives:0};
  const players=snapshot.players.map(player=>{
    if(player.code===code)return {...player,lastTypingAt:lastTypingAt ?? null};
    teamActivity.damage+=player.totalDamage || 0;
    teamActivity.healing+=player.totalHealing || 0;
    teamActivity.revives+=player.totalResurrections || 0;
    return player;
  });
  const boss=snapshot.boss.agencyAim && !snapshot.boss.agencyAim.locked ? {...snapshot.boss,agencyAim:null} : snapshot.boss;
  return {snapshot:{...snapshot,boss,players,battleView:'full',teamActivity}};
}
module.exports={studentView};

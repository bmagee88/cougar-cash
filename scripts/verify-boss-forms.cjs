const assert=require('node:assert/strict');
const base=process.env.TYPING_BOSS_TEST_URL || 'http://localhost:4011/api/typing-boss/sessions';
async function request(path,body,status=200){const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();assert.equal(response.status,status,result.error);return result;}
(async()=>{
  assert.ok(process.env.TYPING_BOSS_CREATION_PASSWORD,'Configure the backend creation password before running this verifier.');
  assert.ok(process.env.TYPING_BOSS_PROMOTION_PASSWORD,'Configure the backend promotion password before running this verifier.');
  for(const bossId of ['giantSandWyrm','kraken','infernalDragon','ladyOfRot'])for(const stage of ['infernalDragon','ladyOfRot'].includes(bossId)?[2]:[0,1,2]){
    let room;
    try{
      room=await request('',{name:'Disposable boss form test',mode:'proportional',bossId,formStage:stage,creationPassword:process.env.TYPING_BOSS_CREATION_PASSWORD},201);
      assert.equal(room.session.boss.formStage,stage);
      const names=require('../server/bossForms').names;
      if(names[bossId])assert.equal(room.session.boss.name,names[bossId][stage]);
      const hero=await request(`/${room.sessionId}/participants`,{name:'Test hero',classId:'paladin'},201);
      const start={hostToken:room.hostToken,formStage:stage,timeLimitSeconds:null};
      if(stage>0){await request(`/${room.sessionId}/start`,start,403);await request(`/${room.sessionId}/start`,{...start,promotionPassword:'wrong'},403);}
      if(['infernalDragon','ladyOfRot'].includes(bossId))await request(`/${room.sessionId}/start`,{...start,formStage:0},400);
      await request(`/${room.sessionId}/player-promotion`,{hostToken:room.hostToken,playerCode:hero.playerCode,promotionLevel:1},403);
      await request(`/${room.sessionId}/promote`,{playerToken:hero.playerToken,promotionLevel:1,password:'wrong'},403);
      const result=await request(`/${room.sessionId}/start`,{...start,promotionPassword:process.env.TYPING_BOSS_PROMOTION_PASSWORD});
      assert.equal(result.session.boss.formStage,stage);assert.equal(result.session.status,'active');
    }finally{if(room)await request(`/${room.sessionId}/close`,{hostToken:room.hostToken});}
  }
  console.log('Passed: all forms start, elevated forms reject missing/wrong passwords, fixed-tier downgrade bypass rejected, player and host promotion endpoints reject unauthorized changes.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});

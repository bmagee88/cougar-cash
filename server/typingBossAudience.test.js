const {test}=require('node:test'),assert=require('node:assert/strict');
const {studentView}=require('./typingBossAudience');
const {diffSnapshot}=require('./proportionalBoss');
function scene() {
  return {status:'active',mode:'proportional',boss:{hp:1000,maxHp:1000,hurt:{id:'remote-hit'},flameBreath:{id:'remote-flame'},queuedAttacks:2,profile:{balancedGuard:10}},
    players:[{code:'me',hp:100,totalDamage:0,totalHealing:0,attackProgress:10},{code:'ally',hp:100,totalDamage:0,totalHealing:0,attackProgress:80}],
    projectiles:[{id:'mine',source:'me',target:'boss'},{id:'remote',source:'ally',target:'boss'},
      {id:'incoming',source:'boss',target:'me'},{id:'other-target',source:'boss',target:'ally'},
      {id:'outgoing-heal',source:'me',target:'ally'},{id:'incoming-heal',source:'ally',target:'me'}],typing:{seed:0}};
}
test('student views share every projectile and boss animation while retaining recipient typing',()=>{
  const full=scene(),copy=structuredClone(full),view=studentView(full,'me').snapshot;
  assert.deepEqual(view.projectiles,full.projectiles);
  assert.deepEqual(view.boss,full.boss);
  assert.equal(view.players[1].attackProgress,80);
  assert.equal(view.battleView,'full');assert.equal(view.typing,full.typing);
  assert.deepEqual(full,copy);
});
test('ally retreat, health and combat updates arrive immediately on every player view',()=>{
  const full=scene(),cache={};studentView(full,'me',cache,1100);
  full.players[1].timedOut=true;full.players[1].hp=50;full.boss.hp=960;
  const view=studentView(full,'me',cache,1200);
  assert.equal(view.pendingUntil,undefined);
  assert.equal(view.snapshot.players[1].timedOut,true);
  assert.equal(view.snapshot.players[1].hp,50);assert.equal(view.snapshot.boss.hp,960);
});
test('team cues exclude the viewer own contributions',()=>{
  const full=scene();full.players[0].totalDamage=300;full.players[1].totalDamage=40;full.players[1].totalResurrections=1;
  assert.deepEqual(studentView(full,'me').snapshot.teamActivity,{damage:40,healing:0,revives:1});
});
test('activity is private in both snapshots and position updates',()=>{
  const full=scene();
  full.players[0].agency={slot:0,position:{x:32,y:73},stepsRemaining:3};
  const before=studentView(full,'me',1000).snapshot;
  const otherBefore=studentView(full,'ally',1100).snapshot;
  const moved=structuredClone(full);
  moved.players[0].agency={slot:0,position:{x:26,y:73},stepsRemaining:2};
  const after=studentView(moved,'me',1200).snapshot;
  const otherAfter=studentView(moved,'ally',1100).snapshot;

  assert.equal(after.players[0].lastTypingAt,1200);
  assert.equal(Object.hasOwn(after.players[1],'lastTypingAt'),false);
  assert.equal(otherAfter.players[1].lastTypingAt,1100);
  assert.equal(Object.hasOwn(otherAfter.players[0],'lastTypingAt'),false);
  assert.equal(Object.hasOwn(moved.players[0],'lastTypingAt'),false);
  assert.deepEqual(diffSnapshot(before,after,true),{
    players:[{code:'me',lastTypingAt:1200}],positions:[[0,2600,7300,2]],
  });
  assert.deepEqual(diffSnapshot(otherBefore,otherAfter,true),{positions:[[0,2600,7300,2]]});
  assert.deepEqual(diffSnapshot(full,moved,true),{positions:[[0,2600,7300,2]]});
});

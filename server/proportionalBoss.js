const {bossContributions,promotedAttack}=require('./typingBossPromotion');
const {promotionLevel}=require('../src/TypingBoss/promotionRules');
const {finishTimedBattle}=require('./typingBossLifecycle');
const krakenCombat=require('./krakenCombat');
const wyrmCombat=require('./wyrmCombat');
const rotCombat=require('./rotCombat');
const agency=require('./typingBossAgency');
const {AGENCY_POSITION_SCALE,agencySupportKind}=require('../src/TypingBoss/agencyRules');
const {ROT_ACTIONS}=require('../src/TypingBoss/rotRules');
const {ROTCAP_CLAW_IMPACT_MS,ROTCAP_SPAWN_MS}=require('../src/TypingBoss/rotcapRules');
const {WYRM_ACTIONS}=require('../src/TypingBoss/wyrmRules');
const {KRAKEN_ANIMATIONS}=require('../src/TypingBoss/krakenAnimationRules');
const crypto = require("node:crypto");
const {knockOutMany,syncRecovery,advanceSecondWind} = require("./typingBossRecovery");
const {changePlayerHealth,resetTeamHealth,activePlayers} = require('./typingBossHealth');
const {damageMultiplier,teamStartingHp,SECOND_WIND_DAMAGE} = require('../src/TypingBoss/battleRules');
const { isDeepStrictEqual } = require('node:util');
const integrity = require('./typingBossIntegrity');
const {summonZombie,loseSummon,prepareSummonWords,weightedTargetIndex}=require('./typingBossSummons');
const { requestDragonAttack, recordDragonHurt, clearDragonCombat } = require("./dragonCombat");
const { DRAGON_FLAME, dragonAttackDuration } = require("../src/TypingBoss/dragonHurtRules");
const { randomAt, createTypingState, typingWord, attackWordLimit, requiresWordSpace, finishWord, releaseAttack, typingAttackProgress, wordsForGrades, effectiveDodgeChance, dodgeChance, proportionalPlayerPoint, initializeBalanced } = require("../src/TypingBoss/proportionalRules");

const round = value => Math.round(value * 100) / 100;
const newState = ability => ({...createTypingState(crypto.randomBytes(4).readUInt32LE(), ability),wordProtocol:1});

const BOSS_ATTACK_LABELS = { bite: "Bite", fireball: "Fireball", tailWhip: "Tail Whip", flamethrower: "Flamethrower", tentacleStrike:"Tentacle Slam",tentacleSweep:"Multi-tentacle Assault",tidalWave:"Tidal Wave" };

function chooseBossAttack(session, random, attack={}) {
  if(session.boss.id==='ladyOfRot')return rotCombat.plan(session,attack,random);
  if(session.boss.id==='giantSandWyrm')return wyrmCombat.plan(session,attack,random);
  if(session.boss.id==='kraken')return krakenCombat.plan(session,attack,random);
  const roster = [...session.players.values()];
  const living = roster.map((player, index) => ({ player, point: proportionalPlayerPoint(index, roster.length) }))
    .filter(({ player }) => player.hp > 0 && !player.timedOut);
  const order = ["bite", "fireball", "tailWhip", "tailWhip", "tailWhip", "bite", "tailWhip", "fireball", "tailWhip", "flamethrower"];
  const step = session.bossAttackIndex || 0;
  const roll = session.balanced ? 0 : random();
  const kind = session.balanced ? order[step % order.length] : roll < .2 ? "bite" : roll < .4 ? "fireball" : roll < .9 ? "tailWhip" : "flamethrower";
  if (session.balanced) session.bossAttackIndex = step + 1;
  if (kind === "flamethrower" || !living.length) return { kind, targets: living.map(({ player }) => player) };
  const anchor = living[weightedTargetIndex(living.map(item=>item.player),random,session.balanced?step:undefined)];
  if (kind !== "tailWhip") return { kind, targets: [anchor.player] };
  const distance = ({ point }) => (point.x - anchor.point.x) ** 2 + (point.y - anchor.point.y) ** 2;
  const count = Math.max(1, Math.round(living.length * .3));
  const targets = living.sort((a, b) => distance(a) - distance(b)).slice(0, count).map(({ player }) => player);
  return { kind, targets };
}

function planBossAttack(session, attack, fallbackRandom = Math.random) {
  const seed = session.bossAimSeed;
  let roll = 0;
  const random = seed === undefined ? fallbackRandom : () => randomAt(seed, roll++, 0);
  // Run the existing planners against projected counters so a preview can never advance combat.
  const planning = {
    boss: { id: session.boss.id, wyrmBurrowed: nextWyrmBurrowed(session) },
    players: session.players, balanced: session.balanced, bossAttackIndex: session.bossAttackIndex,
  };
  const plan = chooseBossAttack(planning, random, attack);
  return { plan, nextIndex: planning.bossAttackIndex, wyrmBurrowed: planning.boss.wyrmBurrowed };
}

function nextWyrmBurrowed(session) {
  return session.dragonCombat?.queue.length ? session.queuedWyrmBurrowed : session.boss.wyrmBurrowed;
}

function bossAttackTargetCodes(session, now = Date.now()) {
  if (session.status !== 'active' || session.countdownEndsAt > now) return [];
  if (session.agency) return agency.targets(session).map(player=>player.code);
  if (session.bossAimSeed === undefined) return [];
  const { gold, krakenAttackIndex } = session.typingHost;
  return planBossAttack(session, { gold, krakenAttackIndex }).plan.targets.map(player => player.code);
}

function resolveGoldSupport(session, actor, power, now, callbacks, selected) {
  const roster = activePlayers(session);
  const byHp = (a, b) => a.hp - b.hp;
  let target, kind, moveLabel, amount;
  switch (actor.typing.ability) {
    case "cleric":
      target = selected || roster.filter(player => player.hp > 0 && player.hp < player.maxHp).sort(byHp)[0];
      if (!target || target.hp >= target.maxHp) return false;
      kind = "heal"; moveLabel = "Golden Heal";
      amount = Math.min(target.maxHp - target.hp, power);
      changePlayerHealth(session,target,amount);
      actor.totalHealing = (actor.totalHealing || 0) + amount;
      break;
    case "necromancer":
      if(session.teamMode)return false;
      target = selected || roster.find(player => player.hp <= 0);
      if (!target) return false;
      kind = "resurrect"; moveLabel = "Golden Revival";
      amount = Math.min(target.maxHp, power);
      target.hp = amount;
      target.recoverAt=null;target.recoverDurationMs=null;
      if(callbacks)syncRecovery(session,callbacks);
      actor.totalResurrections = (actor.totalResurrections || 0) + 1;
      break;
    case "paladin": {
      const allies = roster.filter(player => player !== actor && player.hp > 0 && !(player.typing.paladinShield > 0)).sort(byHp);
      target = selected || allies.find(player => !player.typing.shield) || allies[0];
      if (!target || target.typing.paladinShield > 0) return false;
      kind = "buff"; moveLabel = "Golden Shield"; amount = power;
      target.typing.paladinShield = power;
      actor.totalBuffs = (actor.totalBuffs || 0) + 1;
      break;
    }
    default: return false;
  }
  session.projectiles.push({
    id: crypto.randomBytes(8).toString("hex"), source: actor.code, sourceName: actor.name,
    target: target.code, targetName: target.name, kind, moveId: kind === "buff" ? "goldShield" : "special", moveLabel,
    startedAt: now, impactAt: now, resolvedAt: now, willHit: true, amount,
  });
  return amount;
}

function launchAttack(session, actor, attack, callbacks) {
  if(session.countdownEndsAt>Date.now())return false;
  if (actor === session.typingHost && attack.summonSlot===undefined) {
    if (finishTimedBattle(session)) { callbacks.broadcast(session); return false; }
    if (session.status !== 'active' || session.boss.hp <= 0) return false;
    if (attack.agencyMove) {
      const plan = agency.releaseBossAttack(session, attack);
      if (!plan) return false;
      return requestDragonAttack(session, () => launchAttackNow(session, actor, attack, callbacks, plan), callbacks);
    }
    const { id } = session.boss;
    const wyrm = id === 'giantSandWyrm';
    const special = (id === 'ladyOfRot' && attack.gold) || (wyrm && (attack.gold || nextWyrmBurrowed(session)));
    const canAttack = !attack.balanced || attack.power > 0 || special;
    const planned = canAttack ? planBossAttack(session, attack, callbacks.random) : null;
    delete session.bossAimSeed;
    if (!planned) return false;
    session.bossAttackIndex = planned.nextIndex;
    if (wyrm) session.queuedWyrmBurrowed = planned.wyrmBurrowed;
    return requestDragonAttack(session, () => launchAttackNow(session, actor, { ...attack }, callbacks, planned.plan), callbacks);
  }
  return launchAttackNow(session, actor, attack, callbacks);
}

function launchAttackNow(session, actor, attack, { schedule, broadcast, random = Math.random }, plannedAttack) {
  if (finishTimedBattle(session)) { broadcast(session); return false; }
  if (session.status !== 'active') return false;
  const now = Date.now();
  const host = actor === session.typingHost;
  if(!host && (session.players.get(actor.code)!==actor || actor.timedOut))return false;
  if(!host && attack.sleepWake) {broadcast(session);return 0;}
  const summoned=attack.summonSlot!==undefined;
  const rotcap=host && summoned && session.boss.id==='ladyOfRot';
  const summonOwner=rotcap?session.boss:actor;
  const summons=rotcap?session.boss.rotcaps:actor.summons;
  const attacker=summoned && summons?.find(summon=>summon.alive && summon.slot===attack.summonSlot);
  if(summoned && !attacker)return false;
  if (!host && attack.agencyMove === 'special') {
    const kind = agencySupportKind(actor.classId, session.teamMode);
    if (kind) {
      const target = session.players.get(attack.agencyTargetCode);
      const used = agency.canSupport(session,target,kind) && attack.power > 0 &&
        resolveGoldSupport(session, actor, attack.power, now, {schedule,broadcast}, target);
      if (!used) actor.typing.agencySpecial += session.agencyCharge.special;
      broadcast(session);
      return 0;
    }
    if (actor.classId === 'necromancer') summonZombie(actor,now);
    if (actor.classId === 'rogue') actor.typing.dodgeExtraRolls = (actor.typing.dodgeExtraRolls || 0) + 1;
  }
  if(!host && !summoned && session.teamMode && actor.classId==='necromancer' && attack.gold) {
    summonZombie(actor,now);
    attack={...attack,gold:0,moveId:'special',moveLabel:'Raise Zombie'};
  }
  if(attack.balanced && !host && actor.typing.ability==='cleric') {
    session.clericHealingPool=(session.clericHealingPool || 0)+(attack.healingDeposit || 0);
    if(attack.gold && attack.power>0) {
      const clerics=Math.max(1,activePlayers(session).filter(p=>p.classId==='cleric').length);
      session.clericHealingPool+=(attack.healingPower ?? attack.power)/clerics;
      const available=session.clericHealingPool;
      const wounded=activePlayers(session).filter(p=>p.hp>0 && p.hp<p.maxHp);
      if(available>0 && wounded.length) {
        const target=wounded[wounded.length===1 ? 0 : Math.min(wounded.length-1,Math.floor(random()*wounded.length))];
        const amount=Math.min(available,target.maxHp-target.hp);
        changePlayerHealth(session,target,amount);actor.totalHealing=(actor.totalHealing || 0)+amount;
        session.clericHealingPool-=amount;
        session.projectiles.push({id:crypto.randomBytes(8).toString('hex'),source:actor.code,sourceName:actor.name,
          target:target.code,targetName:target.name,kind:'heal',moveId:'special',moveLabel:'Prayer Heal',
          startedAt:now,impactAt:now,resolvedAt:now,willHit:true,amount});
      }
      broadcast(session);
      return;
    }
  }
  if (attack.balanced && !host && !session.teamMode && actor.typing.ability==='necromancer' && attack.gold) {
    const roster=activePlayers(session);
    const target=roster[Math.min(roster.length-1,Math.floor(random()*roster.length))];
    if(target && target.hp<=0) {
      const necros=Math.max(1,roster.filter(p=>p.classId==='necromancer').length);
      session.necroHealingPool=(session.necroHealingPool || 0)+(attack.healingPower ?? attack.power)/necros;
      const amount=Math.min(target.maxHp,session.necroHealingPool);
      if(amount>0) {
        target.hp=amount; target.recoverAt=null;target.recoverDurationMs=null;
        syncRecovery(session,{schedule,broadcast});
        session.necroHealingPool-=amount;
        actor.totalHealing=(actor.totalHealing || 0)+amount;
        actor.totalResurrections=(actor.totalResurrections || 0)+1;
        session.projectiles.push({id:crypto.randomBytes(8).toString('hex'),source:actor.code,sourceName:actor.name,
          target:target.code,targetName:target.name,kind:'resurrect',moveId:'special',moveLabel:'Revive',
          startedAt:now,impactAt:now,resolvedAt:now,willHit:true,amount});
      }
      broadcast(session);
      return;
    }
  }
  if (attack.balanced && !host && !['cleric','necromancer'].includes(actor.typing.ability) && attack.supportPower > 0) {
    const used = resolveGoldSupport(session, actor, attack.supportPower, now, {schedule,broadcast}) || 0;
    const returned = attack.supportPower - used;
    attack = { ...attack, power: attack.power + returned * (1 + (attack.criticalBonus || 0)),
      criticalPower: (attack.criticalPower || 0) + returned * (attack.criticalBonus || 0), supportUsed: used };
    attack.multiplier = attack.base ? attack.power / attack.base : 1;
  } else if (!attack.balanced && !host && attack.gold && attack.power > 0 && resolveGoldSupport(session, actor, attack.healingPower ?? attack.power, now, {schedule,broadcast})) return;
  if(!host && !summoned)attack=promotedAttack(actor,attack);
  const ramp=damageMultiplier(session.countdownEndsAt,now);
  const windScale=!host && !summoned && actor.secondWindWordsRemaining>0 ? (session.teamMode ? .8 : SECOND_WIND_DAMAGE) : 1;
  const damageScale=rotcap?1:ramp*windScale*(host?require('./bossForms').multiplier(session.boss):1);
  attack={...attack,power:attack.power*damageScale,multiplier:attack.multiplier*damageScale,damageMultiplier:ramp,secondWindMultiplier:windScale};
  for(const key of ['earnedPower','orangePower','criticalPower'])if(typeof attack[key]==='number')attack[key]*=damageScale;
  if (!plannedAttack && attack.balanced && attack.power <= 0) return;
  if(host && !rotcap)session.boss.turnsTaken=(session.boss.turnsTaken || 0)+1;
  const attackNumber = (host ? session.boss.turnsTaken : actor.turnsTaken) || 0;
  const bossAttack = rotcap ? rotCombat.planClaw(session,random) : plannedAttack;
  const wyrm=host && session.boss.id==='giantSandWyrm';
  const targets = bossAttack ? bossAttack.targets.filter(target => !target.timedOut &&
    (target.hp > 0 || (bossAttack.kind === 'sleepSpore' && target.secondWindWordsRemaining > 0)) &&
    !(wyrm && target.consumedUntil > now)) : [session.boss];
  if (bossAttack?.kind === 'burrow' || bossAttack?.kind === 'consume') {
    session.boss.wyrmBurrowed = bossAttack.kind === 'burrow';
  }
  if(wyrm)wyrmCombat.beginAction(session,bossAttack.kind,targets,{schedule,broadcast},now);
  if (!targets.length && !wyrm) return;
  if(wyrm && !targets.length){
    session.projectiles.push({id:crypto.randomBytes(8).toString('hex'),source:'boss',target:'boss',kind:'boss',bossId:'giantSandWyrm',bossAttack:bossAttack.kind,moveLabel:WYRM_ACTIONS[bossAttack.kind].label,startedAt:now,impactAt:now,resolvedAt:now,amount:0,willHit:true});
    broadcast(session);return {duration:WYRM_ACTIONS[bossAttack.kind].duration,kind:bossAttack.kind};
  }
  const kraken=host && session.boss.id==='kraken';
  const rot=host && session.boss.id==='ladyOfRot';
  if(kraken && attack.gold)krakenCombat.curse(session,targets,{schedule,broadcast,random},now);
  const breath = bossAttack?.kind === "flamethrower";
  const windup = rotcap ? Math.max(0,attacker.changedAt+ROTCAP_SPAWN_MS-now) : kraken ? attack.gold ? KRAKEN_ANIMATIONS.special.duration : 0 : breath ? DRAGON_FLAME.windup : 0;
  const travel = rotcap ? ROTCAP_CLAW_IMPACT_MS : rot ? ROT_ACTIONS[bossAttack.kind].impact : wyrm ? WYRM_ACTIONS[bossAttack.kind].impact : kraken ? KRAKEN_ANIMATIONS[bossAttack.kind].impact : breath ? DRAGON_FLAME.flight : 700;
  const share = attack.power / targets.length;
  const guardSlot = !host && share>0 && session.boss.id==='ladyOfRot' ? rotCombat.reserveGuard(session) : undefined;
  const volley = targets.map(target => ({
    id: crypto.randomBytes(8).toString("hex"),
    ...(actor.promoted && !host && !summoned?{promoted:true}:{}),
    ...(summoned?{summonSlot:attack.summonSlot}:{}),
    ...(guardSlot!==undefined?{rotcapGuardSlot:guardSlot}:{}),
    source: host ? "boss" : actor.code, sourceName: host ? session.boss.name : actor.name,
    target: host ? target.code : "boss", kind: host ? "boss" : "damage",
    bossId: session.boss.id, moveId: attack.moveId,
    moveLabel: rotcap ? 'Rotcap Claw' : attack.agencyMove ? attack.moveLabel : bossAttack ? (ROT_ACTIONS[bossAttack.kind]?.label || WYRM_ACTIONS[bossAttack.kind]?.label || BOSS_ATTACK_LABELS[bossAttack.kind]) : summoned?'Zombie strike':attack.moveLabel || (actor.promoted?"Promoted strike":attack.multiplier >= 2 ? "Power attack" : "Quick attack"),
    ...(bossAttack ? { bossAttack: bossAttack.kind } : {}),
    ...(attack.balanced ? { balanced: true } : {}),
    multiplier: round(attack.multiplier), startedAt: now + windup, impactAt: now + windup + travel,
    ...(breath ? { animationStartedAt: now } : {}),
    resolvedAt: null, amount: share,
    willHit: true, ...(attack.critical ? { critical: true } : {}),
  }));
  if(summoned) {
    const key=rotcap?'rotcaps':'summons';
    summonOwner[key]=summons.map(summon=>summon.slot===attack.summonSlot?{...summon,attackAt:now+(rotcap?windup:0),attackId:volley[0].id}:summon);
  }
  session.projectiles.push(...volley);
  if(!host && wyrmCombat.invulnerable(session,now)) {
    for(const shot of volley)Object.assign(shot,{impactAt:now,resolvedAt:now,amount:0,willHit:false});
    broadcast(session);return 0;
  }
  schedule(session, () => {
    if (finishTimedBattle(session)) { broadcast(session); return; }
    // A finished fight cancels in-flight damage.
    if (session.status !== "active") return;
    if(!host && (session.players.get(actor.code)!==actor || actor.timedOut)) {
      if(guardSlot!==undefined) {
        for(const shot of volley)Object.assign(shot,{amount:0,willHit:false,resolvedAt:Date.now()});
        broadcast(session);
      }
      return;
    }
    let volleyDamage = 0, volleyBlocked = 0, landed = false;
    const knockedOut=[];
    for (const projectile of volley) {
      if(projectile.resolvedAt)continue;
      const target = host ? session.players.get(projectile.target) : session.boss;
      if(!target || target.timedOut)continue;
      if(rot && bossAttack.kind==='sleepSpore') {
        rotCombat.sleep(target);
        Object.assign(projectile,{amount:0,willHit:true,resolvedAt:Date.now()});
        continue;
      }
      if(!host && wyrmCombat.invulnerable(session)){Object.assign(projectile,{amount:0,willHit:false,resolvedAt:Date.now()});continue;}
      if(host && target.consumedUntil>Date.now()){Object.assign(projectile,{amount:0,willHit:false,resolvedAt:Date.now()});continue;}
      const wasAlive = target.hp > 0;
      let damage = target.hp > 0 ? projectile.amount : 0;
      const defense = host ? target.typing : session.typingHost;
      if(host && (target.secondWindWordsRemaining>0 || target.protectedUntil>Date.now())) {
        Object.assign(projectile,{willHit:false,evadeType:'secondWind',amount:0,resolvedAt:Date.now()});
        continue;
      }
      if(kraken && target.hp>0 && bossAttack.kind==='tidalWave' && random()<.15) {
        krakenCombat.prone(session,target,{schedule,broadcast});
        Object.assign(projectile,{willHit:false,evadeType:'prone',amount:0,resolvedAt:Date.now()});
        continue;
      }
      // Spend the first Rotcap's HP once. The rest lands on Lady of Rot.
      const intercepted = !host && target.id==='ladyOfRot' && damage>0 ? rotCombat.intercept(target,projectile,damage) : 0;
      damage -= intercepted;
      if (damage > 0 && !intercepted) {
        const chance = effectiveDodgeChance(defense);
        if (defense.dodgeExtraRolls) defense.dodgeExtraRolls = 0;
        if (chance > 0 && random() < chance) {
          defense.dodgeBank = Math.max(0, dodgeChance(defense) - 100);
          defense.dodgeSamples = [];
          Object.assign(projectile, { willHit:false, evadeType:"dodge", amount:0, resolvedAt:Date.now() });
          continue;
        }
        if (session.balanced) {
          const divisor = host ? Math.max(1, targets.length) : 1;
          const blocked = Math.min(damage, (defense.balancedGuard || 0) / divisor);
          defense.balancedGuard = Math.max(0, (defense.balancedGuard || 0) - blocked * divisor);
          damage -= blocked;
          if (blocked) projectile.blockedAmount = blocked;
        }
      }
      if (target.hp > 0 && !intercepted) {
        const incoming = damage;
        damage *= 1 - defense.shield;
        defense.shield = 0;
        if (host) {
          if (incoming > 0 && defense.paladinShield) {
            const divisor = session.balanced ? Math.max(1, targets.length) : 1;
            const absorbed = Math.min(damage, defense.paladinShield / divisor);
            damage -= absorbed;
            defense.paladinShield = session.balanced ? Math.max(0, defense.paladinShield - absorbed * divisor) : 0;
          }
          target.bossHitsTaken += 1;
        }
        const shieldBlocked = incoming - damage;
        if (shieldBlocked > 0) projectile.blockedAmount = (projectile.blockedAmount || 0) + shieldBlocked;
      }
      if(kraken && target.hp>0 && bossAttack.kind==='tentacleStrike')krakenCombat.prone(session,target,{schedule,broadcast});
      if(wyrm && bossAttack.kind==='consume' && damage>0) {
        wyrmCombat.consume(session,target,damage,{schedule,broadcast});
        Object.assign(projectile,{amount:0,willHit:true,resolvedAt:Date.now()});continue;
      }
      const actual = Math.min(target.hp, damage);
      if(host)changePlayerHealth(session,target,-actual);
      else target.hp = Math.max(0, target.hp - actual);
      if(host && actual>0 && session.teamMode && target.classId==='necromancer')loseSummon(target);
      if (host && wasAlive && target.hp <= 0) knockedOut.push(target);
      projectile.amount = actual;
      projectile.resolvedAt = Date.now();
      volleyDamage += actual;
      volleyBlocked += projectile.blockedAmount || 0;
      landed = landed || wasAlive;

      if (!host) recordDragonHurt(session, projectile);
      defense.totalTaken += actual;
      if (!host) actor.totalDamage += actual+intercepted;
      if (!host && !summoned && (!actor.strongestAttack || attack.power > actor.strongestAttack.power ||
        (attack.power === actor.strongestAttack.power && actual+intercepted > actor.strongestAttack.actualDamage))) {
        actor.strongestAttack = { ...attack, actualDamage: actual+intercepted,
          blockedDamage: Math.max(0, attack.power - damage - intercepted),
          attackNumber, landedAt: projectile.resolvedAt };
      }
    }
    if(host) {
      session.boss.totalDamage=(session.boss.totalDamage || 0)+volleyDamage;
      const previous=session.boss.strongestAttack;
      // A group attack is one volley, not one strongest-attack candidate per target.
      if(!rotcap && landed && (!previous || attack.power>previous.power || (attack.power===previous.power && volleyDamage>previous.actualDamage))) {
        session.boss.strongestAttack={...attack,actualDamage:volleyDamage,blockedDamage:volleyBlocked,
          attackNumber,landedAt:Date.now()};
      }
    }
    if(knockedOut.length)knockOutMany(session,knockedOut);
    if (session.boss.hp <= 0) session.status = "victory";
    else if (session.teamMode && session.teamHealth.hp <= 0) session.status = "defeat";
    if (session.status !== "active") { session.closedAt = Date.now(); clearDragonCombat(session); }
    broadcast(session);
  }, windup + travel);
  return host ? { duration: rot ? ROT_ACTIONS[bossAttack.kind].duration : wyrm ? WYRM_ACTIONS[bossAttack.kind].duration : (kraken?windup:0)+dragonAttackDuration(volley[0]), kind: bossAttack.kind, id: volley[0].id, actionAt:now+windup } : 0;
}

function submitWords(session, auth, records, callbacks) {
  if (finishTimedBattle(session)) callbacks.broadcast(session);
  if(session.countdownEndsAt>Date.now())throw new Error("The battle countdown is still running.");
  if (session.status !== "active") throw new Error("The fight is not active.");
  const actor = auth.role === "host" ? session.typingHost : session.players.get(auth.actorCode);
  if(auth.role==='player' && actor?.timedOut)throw new Error('You retreated due to inactivity and are out for this battle.');
  if (!actor || (auth.role === "player" && actor.hp <= 0 && !(actor.secondWindWordsRemaining>0))) throw new Error("You have been knocked out.");
  const state = auth.role === "host" ? actor : actor.typing;
  if(auth.role==='player' && actor.proneUntil>Date.now())throw new Error('Knocked prone. You can type again in a moment.');
  const protectedTyping=state.wordProtocol===1;
  if (!Array.isArray(records) || !records.length || records.length > 20) throw new Error("Send 1–20 completed words.");
  // Validate the whole batch before mutating anything. Retries may overlap an acknowledged prefix.
  const preview = { ...state };
  let addedCharacters = 0;
  const fresh = [];
  for (const record of records) {
    if (!Array.isArray(record) || (protectedTyping ? record.length!==8 : state.balanced ? record.length !== 7 : record.length !== 5 && record.length !== 6)) throw new Error("Invalid word result.");
    const [index, text, count, sum, squares, rawTransition, gaps] = record;
    const transitionMs = rawTransition === null && (state.balanced || protectedTyping) ? undefined : rawTransition;
    if (!Number.isInteger(index) || index < 0) throw new Error("Invalid word index.");
    if(protectedTyping)integrity.checkRecord(session,state,record);
    if (index < state.nextWord) continue;
    if (preview.agency && !preview.agencyMove) throw new Error('Choose an attack before typing.');
    if(preview.summonWaiting)throw new Error('Wait for the next summon word roster before starting another attack.');
    const word = typingWord(preview);
    const finalWord = !requiresWordSpace(preview, typeof text === "string" ? text : "");
    const length = word.text.length + (finalWord ? 0 : 1);
    const expectedCount = length - (preview.wordsInAttack === 0 ? 1 : 0);
    if(protectedTyping && text!==word.text+(finalWord?'':' '))throw new Error('Complete the displayed word correctly before advancing.');
    if (index !== preview.nextWord || typeof text !== "string" || text.length !== length || (!finalWord && !text.endsWith(" ")) ||
      !Number.isInteger(count) || count < length - 1 || count > expectedCount ||
      !Number.isFinite(sum) || !Number.isFinite(squares) || sum < 0 || squares < 0 ||
      sum > 7200000 * count || squares > 7200000 ** 2 * count ||
      (count > 0 && (squares + 1 < sum * sum / count || squares > sum * sum + 1))) {
      throw new Error("Invalid word order or key timing.");
    }
    if (transitionMs !== undefined) {
      if (preview.wordsInAttack === 0 || count < 2 || count !== expectedCount ||
          !Number.isFinite(transitionMs) || transitionMs < 0 || transitionMs > Math.min(sum, 7200000)) {
        throw new Error("Invalid word transition timing.");
      }
      const remaining = sum - transitionMs;
      const remainingSquares = squares - transitionMs ** 2;
      if (remainingSquares + 1 < remaining ** 2 / (count - 1) || remainingSquares > remaining ** 2 + 1) {
        throw new Error("Invalid word transition timing.");
      }
    }
    if (state.balanced) {
      if (!Array.isArray(gaps) || gaps.length !== count || gaps.some(gap => !Number.isFinite(gap) || gap < 0 || gap > 7200000)) throw new Error("Balanced mode needs valid key gaps.");
      const rawSum = gaps.reduce((a,b) => a+b,0), rawSquares = gaps.reduce((a,b) => a+b*b,0);
      if (Math.abs(rawSum-sum) > .001 || Math.abs(rawSquares-squares) > Math.max(.01, squares*1e-9) ||
          (count === length && preview.wordsInAttack !== 0 && transitionMs !== gaps[0]) ||
          (count !== length && transitionMs !== undefined)) throw new Error("Balanced key timing does not match the word.");
    }
    finishWord(preview, text, count, sum, squares, transitionMs, gaps, record[7]?.mistakes || 0, record[7]?.mistyped);
    if (preview.wordsInAttack === attackWordLimit(preview)) releaseAttack(preview, () => 1);
    addedCharacters += text.length;
    fresh.push(record);
  }
  const budget=protectedTyping ? integrity.checkBudget(session,state,addedCharacters) : null;
  if (!protectedTyping && state.totalCharacters + addedCharacters > (Date.now() - session.startedAt) * 0.03 + 60) {
    throw new Error("Typing arrived too quickly. Try again shortly.");
  }
  let combatChanged = false;
  const abilityKeys = ['gold','dodgeBank','dodgeExtraRolls','balancedGuard','balancedOrangePower','balancedCritBonus','balancedHealingDeposit','shield','red','orange','green','agencyPower','agencySpecial'];
  for (const [, text, count, sum, squares, transitionMs, gaps,proof] of fresh) {
    const before = abilityKeys.map(key => state[key] ?? 0);
    const result = finishWord(state, text, count, sum, squares, transitionMs === null ? undefined : transitionMs, gaps,proof?.mistakes || 0,proof?.mistyped);
    if(result.summonSlot!==undefined && result.correct) {
      launchAttack(session,actor,{summonSlot:result.summonSlot,base:result.base,power:result.base,multiplier:1,critical:false,moveId:'weak'},callbacks);
      combatChanged=true;
    }
    if(auth.role==='host' && session.boss.id==='ladyOfRot' && result.rotcapBlock>0) {
      const blockHp = state.balanced ? result.rotcapBlock : result.rotcapBlock*session.boss.maxHp;
      if(rotCombat.summonRotcap(session.boss,blockHp))combatChanged=true;
    }
    if (abilityKeys.some((key,index) => (state[key] ?? 0) !== before[index])) combatChanged = true;
    if(auth.role==='player' && !(state.sleepTurns>0) && state.balanced && state.ability==='cleric' && state.balancedHealingDeposit>0) {
      session.clericHealingPool=(session.clericHealingPool || 0)+state.balancedHealingDeposit;
      state.balancedHealingDeposit=0;
    }
    if (auth.role === "player") {
      actor.totalKeystrokes += text.length+(proof?.mistakes || 0);
      actor.correctKeystrokes += protectedTyping ? text.length : result.correct ? text.length : 0;
      actor.correctStreak = result.correct ? actor.correctStreak + 1 : 0;
      actor.lastSeenAt = Date.now();
      if((protectedTyping || result.correct) && advanceSecondWind(session,actor))combatChanged=true;
    }
    if (state.wordsInAttack === attackWordLimit(state)) {
      combatChanged = true;
      const attack = releaseAttack(state, callbacks.random);
      if (auth.role === "player") actor.turnsTaken += 1;
      if(auth.role==='host' && session.boss.id==='ladyOfRot')rotCombat.prepareRotcapWords(session);
      launchAttack(session, actor, attack, callbacks);
      if(auth.role==='player' && state.summonPrefix)prepareSummonWords(session,actor);
      (auth.role === "host" ? session.boss : actor).attackProgress = 0;
      if (auth.role === "host") session.boss.attackCharacters = 0;
    }
  }
  if (auth.role === 'host' && !state.agency && state.wordsInAttack > 0) session.bossAimSeed ??= crypto.randomBytes(4).readUInt32LE();
  if (fresh.length) callbacks.broadcast(session, { progressOnly: !combatChanged });
  return { nextWord: state.nextWord,...(state.summonPrefix?{summonPrefix:state.summonPrefix,summonWaiting:false}:{}),...(protectedTyping ? {issuedWords:integrity.commit(session,state,fresh,budget),previewWords:integrity.previewWords(state)} : {}) };
}

function updateProgress(session, auth, wordIndex, characters, broadcast) {
  if(session.countdownEndsAt>Date.now())return;
  if (session.mode !== "proportional" || session.status !== "active") return;
  const actor = auth.role === "host" ? session.typingHost : session.players.get(auth.actorCode);
  const state = auth.role === "host" ? actor : actor?.typing;
  if (!state || (auth.role === "player" && (actor.timedOut || (actor.hp <= 0 && !(actor.secondWindWordsRemaining>0)) || actor.proneUntil>Date.now()))) return;
  if (state.agency && !state.agencyMove) return;
  if(state.wordProtocol===1 && wordIndex>=state.nextWord+2)return;
  if (!Number.isInteger(wordIndex) || wordIndex < state.nextWord || wordIndex >= state.nextWord - state.wordsInAttack + attackWordLimit(state) ||
      !Number.isInteger(characters) || characters < 0 || characters > typingWord(state, wordIndex).text.length) return;
  const previous = actor.progressCursor;
  if (previous && (wordIndex < previous.wordIndex || (wordIndex === previous.wordIndex && characters <= previous.characters))) return;
  // Progress is cosmetic only. It never awards damage or changes typing stats.
  const now = Date.now();
  if (actor.progressUpdatedAt && now - actor.progressUpdatedAt < 300) return;
  actor.progressUpdatedAt = now;
  actor.progressCursor = { wordIndex, characters };
  const target = auth.role === "host" ? session.boss : actor;
  target.attackProgress = Math.round(typingAttackProgress(state, characters, wordIndex));
  if (auth.role === "host") {
    if (!state.agency && (characters > 0 || wordIndex > state.nextWord)) session.bossAimSeed ??= crypto.randomBytes(4).readUInt32LE();
    // Cosmetic charge includes unsubmitted words, with exactly the same cursor
    // bounds as the existing progress bar. It cannot award combat power.
    let charge = state.characters + characters;
    for (let index = state.nextWord; index < wordIndex; index++) charge += typingWord(state, index).text.length + 1;
    target.attackCharacters = charge;
  }
  broadcast(session, { progressOnly: true });
}

// Nested diffs preserve unchanged player objects on the client and avoid replaying logs/FX.
function diffSnapshot(previous, current, packedPositions = false) {
  const delta = {};
  for (const key of ["status", "battleView", "teamActivity", "countdownEndsAt", "timeLimitSeconds", "battleEndsAt", "endReason", "timedResult", "closedAt", "expiresAt", "startingPlayers", "hpMultiplier", "agency", "agencyCharge", "balanced", "balancedRandomColors", "clericHealingPool", "clericHealingAllowance", "necroHealingPool", "teamMode", "teamHealth", "leaderboard"]) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(current[key])) delta[key] = current[key];
  }
  if (current.typing) {
    const typing = {};
    for (const key of Object.keys(current.typing)) {
      if (!isDeepStrictEqual(current.typing[key], previous.typing?.[key])) typing[key] = current.typing[key];
    }
    if (Object.keys(typing).length) delta.typing = typing;
  }
  const boss = {};
  for (const key of Object.keys(current.boss)) {
    if (!isDeepStrictEqual(current.boss[key], previous.boss[key])) boss[key] = current.boss[key];
  }
  if (Object.keys(boss).length) delta.boss = boss;
  const oldPlayers = new Map(previous.players.map(player => [player.code, player]));
  const players = [];
  const positions = [];
  for (const player of current.players) {
    const old = oldPlayers.get(player.code);
    if (!old) { players.push(player); continue; }
    const patch = { code: player.code };
    const agency = player.agency, prior = old.agency;
    const compact = packedPositions && agency?.position && prior?.position && Number.isInteger(agency.slot) &&
      agency.slot === prior.slot && Number.isInteger(agency.stepsRemaining);
    if (compact) {
      const moved = agency.position.x !== prior.position.x || agency.position.y !== prior.position.y;
      if (moved) positions.push([agency.slot, Math.round(agency.position.x * AGENCY_POSITION_SCALE),
        Math.round(agency.position.y * AGENCY_POSITION_SCALE), agency.stepsRemaining]);
      const changes = {};
      for (const key of ['move', 'power', 'special', 'stepsRemaining']) {
        if (agency[key] !== prior[key] && !(moved && key === 'stepsRemaining')) changes[key] = agency[key];
      }
      if (Object.keys(changes).length) patch.agency = changes;
    }
    for (const key of Object.keys(player)) {
      if (key === 'agency' && compact) continue;
      if (JSON.stringify(player[key]) !== JSON.stringify(old[key])) patch[key] = player[key];
    }
    if (Object.keys(patch).length > 1) players.push(patch);
  }
  if (players.length) delta.players = players;
  if (positions.length) delta.positions = positions;
  const playerCodes=new Set(current.players.map(player=>player.code));
  const removedPlayers=previous.players.filter(player=>!playerCodes.has(player.code)).map(player=>player.code);
  if(removedPlayers.length)delta.removePlayers=removedPlayers;
  const oldProjectiles = new Map(previous.projectiles.map(item => [item.id, item]));
  const projectiles = [];
  for (const item of current.projectiles) {
    const old = oldProjectiles.get(item.id);
    if (!old) { projectiles.push(item); continue; }
    const patch = { id: item.id };
    for (const key of Object.keys(item)) if (item[key] !== old[key]) patch[key] = item[key];
    if (Object.keys(patch).length > 1) projectiles.push(patch);
  }
  if (projectiles.length) delta.projectiles = projectiles;
  const ids = new Set(current.projectiles.map(item => item.id));
  const remove = previous.projectiles.filter(item => !ids.has(item.id)).map(item => item.id);
  if (remove.length) delta.removeProjectiles = remove;
  return Object.keys(delta).length ? delta : null;
}

function addCountdownPlayer(session, player) {
  const host=session.typingHost;
  player.hp=player.maxHp=round(100*(session.hpMultiplier || 1));
  if(session.balanced) {
    Object.assign(player.typing,createTypingState(host.seed,player.classId));
    initializeBalanced(player.typing);
    player.typing.balancedRandomColors=Boolean(session.balancedRandomColors);
    player.typing.balancedGuardMax=player.maxHp;
  }
  player.typing.gradeMask=host.gradeMask;
  player.typing.sentimentMask=host.sentimentMask;
  session.startingPlayers=session.players.size;
  session.boss.hp=session.boss.maxHp=round(100*(session.hpMultiplier || 1)*(session.teamMode?Math.max(1,session.players.size):bossContributions(session)));
  if(session.teamMode) {
    resetTeamHealth(session,teamStartingHp(session.players.size,session.hpMultiplier || 1));
    if(session.balanced)for(const member of session.players.values())member.typing.balancedGuardMax=member.maxHp;
  }
  if(session.balanced)host.balancedGuardMax=session.boss.maxHp;
  setCombatDivisors(session);
  if(session.agency)agency.addPlayer(session,player);
}

function setCombatDivisors(session) {
  session.typingHost.combatDivisor=1;
  for(const player of session.players.values()){player.typing.combatDivisor=Math.max(1,session.players.size);player.typing.promoted=Boolean(player.promoted);player.typing.promotionLevel=promotionLevel(player);prepareSummonWords(session,player);}
}

function applyHpMultiplier(session, multiplier = 1) {
  if (session.status !== "setup") throw new Error("HP can only be changed before the battle starts.");
  if (!Number.isFinite(multiplier) || multiplier < 1 || multiplier > 1.5) throw new Error("Choose an HP multiplier from 1 to 1.5.");
  session.hpMultiplier = multiplier;
  for (const player of session.players.values()) player.hp = player.maxHp = round(100 * multiplier);
  resetTeamHealth(session,teamStartingHp(session.players.size,multiplier));
  session.boss.hp = session.boss.maxHp = session.teamMode ? session.teamHealth.maxHp : round(100 * multiplier * bossContributions(session));
  setCombatDivisors(session);
}

function applyBalanced(session, value = false, randomColors = true) {
  if (session.status !== "setup") throw new Error("Balanced rules lock when the battle starts.");
  if (typeof value !== "boolean") throw new Error("Balanced must be true or false.");
  if (typeof randomColors !== "boolean") throw new Error("Random colors must be true or false.");
  session.balanced = value;
  session.clericHealingPool=0;session.clericHealingAllowance=0;
  session.balancedRandomColors = value && randomColors;
  const actors = [session.typingHost, ...[...session.players.values()].map(player => player.typing)];
  if (!value) {
    for (const state of actors) state.balanced = false;
    return;
  }
  const seed = session.typingHost.seed;
  actors.forEach((state, index) => {
    const player = index ? [...session.players.values()][index-1] : null;
    Object.assign(state, createTypingState(seed, player ? player.classId || state.ability : session.boss.id==='ladyOfRot'?'rot':session.boss.id==='giantSandWyrm'?'wyrm':session.boss.id==='kraken'?'kraken':"dragon"));
    initializeBalanced(state);
    state.balancedRandomColors = randomColors;
    state.balancedGuardMax = player ? player.maxHp : session.boss.maxHp;
    state.combatDivisor=player ? Math.max(1,session.players.size) : 1;
    state.promoted=Boolean(player?.promoted);
    state.promotionLevel=promotionLevel(player);
    if(player)prepareSummonWords(session,player);
  });
  session.bossAttackIndex = 0;
}

function leaderboard(session) {
  const end = session.closedAt ?? Date.now();
  const seconds = Math.max(1, (end - (session.startedAt ?? end)) / 1000);
  const stats = (state, totalDamage, fallback = {}) => {
    const count=state.totalIntervalCount || 0, mean=count ? state.totalIntervalSum/count : 0;
    const total=state.totalCharacters || fallback.totalKeystrokes || 0;
    const correct=state.totalCorrectCharacters ?? fallback.correctKeystrokes ?? 0;
    return { dps:totalDamage/seconds,typingStats:{
      accuracy:total ? correct/total : 0,wpm:round(correct/5/(seconds/60)),
      meanIntervalMs:round(mean),intervalStdDevMs:count ? round(Math.sqrt(Math.max(0,state.totalIntervalSquares/count-mean*mean))) : 0,
    } };
  };
  const players = [...session.players.values()]
    .sort((a, b) => b.totalDamage - a.totalDamage || a.code.localeCompare(b.code))
    .map((player, index) => ({ rank: index + 1, code: player.code, name: player.name,
      retreated:Boolean(player.timedOut),
      totalDamage: player.totalDamage,...stats(player.typing,player.totalDamage,player),
      strongestAttack: player.strongestAttack ? { ...player.strongestAttack } : null }));
  const bossDamage=session.boss.totalDamage ?? [...session.players.values()].reduce((total,player)=>total+(player.typing.totalTaken || 0),0);
  return [...players,{rank:0,code:'boss',isBoss:true,name:session.boss.name,totalDamage:bossDamage,
    ...stats(session.typingHost,bossDamage),strongestAttack:session.boss.strongestAttack ? {...session.boss.strongestAttack} : null}];
}

module.exports = { newState, submitWords, diffSnapshot, launchAttack, addCountdownPlayer, applyHpMultiplier, applyBalanced, leaderboard, updateProgress, bossAttackTargetCodes };


function applyGradeLevels(session, grades) {
  if (session.status !== "setup") throw new Error("Grades can only be changed before the battle starts.");
  if (grades === undefined) return;
  if (!Array.isArray(grades) || !grades.length || grades.length > 13 || grades.some(grade => !Number.isInteger(grade) || grade < 0 || grade > 12)) {
    throw new Error("Choose at least one grade from kindergarten through grade 12.");
  }
  const mask = grades.reduce((value, grade) => value | (1 << grade), 0);
  wordsForGrades(mask); // Validate availability before changing any actor.
  session.typingHost.gradeMask = mask;
  for (const player of session.players.values()) player.typing.gradeMask = mask;
}
module.exports.applyGradeLevels = applyGradeLevels;


function applyWordFilters(session, grades, sentiments) {
  if (session.status !== "setup") throw new Error("Word filters can only be changed before the battle starts.");
  let gradeMask, sentimentMask;
  if (grades !== undefined) {
    if (!Array.isArray(grades) || !grades.length || grades.length > 13 || grades.some(grade => !Number.isInteger(grade) || grade < 0 || grade > 12)) throw new Error("Choose valid grades.");
    gradeMask = grades.reduce((mask, grade) => mask | (1 << grade), 0);
  }
  if (sentiments !== undefined) {
    const options = ["positive", "negative", "neutral"];
    if (!Array.isArray(sentiments) || !sentiments.length || sentiments.length > 3 || sentiments.some(value => !options.includes(value))) throw new Error("Choose valid sentiments.");
    sentimentMask = sentiments.reduce((mask, value) => mask | (1 << options.indexOf(value)), 0);
  }
  wordsForGrades(gradeMask, sentimentMask);
  for (const actor of [session.typingHost, ...[...session.players.values()].map(player => player.typing)]) {
    actor.gradeMask = gradeMask;
    actor.sentimentMask = sentimentMask;
  }
}
module.exports.applyWordFilters = applyWordFilters;

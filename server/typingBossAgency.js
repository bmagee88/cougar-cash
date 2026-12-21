const { AGENCY_MOVES, AGENCY_STEPS, AGENCY_STEP_MS, AGENCY_HERO_STEP, AGENCY_CHARGE, AGENCY_DIRECTIONS, agencySpawn,
  moveAgencyPoint, insideAgencyAim, agencySupportKind } = require('../src/TypingBoss/agencyRules');

const BOSS_MOVES = {
  dragon: { weak:'fireball', strong:'tailWhip', special:'flamethrower' },
  kraken: { weak:'tentacleStrike', strong:'tentacleSweep', special:'tidalWave' },
  giantSandWyrm: { weak:'wyrmBite', strong:'slam', special:'overrun' },
  ladyOfRot: { weak:'claw', strong:'sporeBomb', special:'sporeWave' },
};

function initializeActor(state, agencyCharge) {
  Object.assign(state, { agency:true, agencyCharge, agencyMove:null, agencyTargetCode:null, agencyPower:0, agencySpecial:0, agencyOrange:0 });
}

function addPlayer(session, player, index = session.players.size - 1) {
  initializeActor(player.typing, session.agencyCharge);
  player.typing.ability ||= player.classId;
  player.agencyPosition = agencySpawn(index);
  player.agencySteps = AGENCY_STEPS;
  // Retreats retain their roster slots. A rematch sends a new roster before any position patches.
  player.agencySlot = index;
}

function initializeAgency(session) {
  session.agencyCharge ??= AGENCY_CHARGE;
  initializeActor(session.typingHost, session.agencyCharge);
  session.agencyAim = null;
  session.agencyCarry = 0;
  session.agencyMovedAt = undefined;
  [...session.players.values()].forEach((player,index)=>addPlayer(session,player,index));
}

function actorView(state, position, stepsRemaining, slot) {
  if (!state?.agency) return undefined;
  return { agencyCharge:state.agencyCharge, slot, position, stepsRemaining, move:state.agencyMove, power:state.agencyPower, special:state.agencySpecial };
}

function canSupport(session, target, kind) {
  return target && !target.timedOut && !(target.consumedUntil > Date.now()) &&
    (kind !== 'buff' || !(target.typing?.paladinShield > 0)) &&
    (kind === 'resurrect' ? target.hp <= 0 : target.hp > 0);
}

function startMove(state, move, targetCode = null) {
  if (move === 'strong') state.agencyPower -= state.agencyCharge.power;
  if (move === 'special') state.agencySpecial -= state.agencyCharge.special;
  state.agencyMove = move;
  state.agencyTargetCode = targetCode;
}

function command(session, auth, input, now=Date.now()) {
  if (!session.agency || session.status !== 'active' || session.countdownEndsAt > now) throw new Error('Agency controls open when the battle begins.');
  const host = auth.role === 'host';
  const player = host ? null : session.players.get(auth.actorCode);
  const state = host ? session.typingHost : player?.typing;
  if (!state || player?.timedOut || player?.proneUntil > now || (player?.hp <= 0 && !player.secondWindWordsRemaining)) throw new Error('Your hero cannot act right now.');
  if (state.agencyMove) throw new Error('Finish typing your attack first.');

  if (input.kind === 'move') {
    if (!Object.hasOwn(AGENCY_DIRECTIONS,input.direction)) throw new Error('Choose a movement direction.');
    if (host) {
      const aim = session.agencyAim;
      if (!aim || aim.locked || (session.agencyMovedAt !== undefined && now - session.agencyMovedAt < AGENCY_STEP_MS - 15)) return false;
      session.agencyMovedAt = now;
      const next = moveAgencyPoint(aim, input.direction);
      if (aim.x === next.x && aim.y === next.y) return false;
      session.agencyAim = { ...aim, ...next };
      return true;
    }
    if (player.consumedUntil > now || player.agencySteps <= 0) return false;
    const point = player.agencyPosition;
    const kneeling = session.teamMode && player.secondWindWordsRemaining > 0;
    const next = moveAgencyPoint(point, input.direction, kneeling ? 0.5 : 1, AGENCY_HERO_STEP);
    if (point.x === next.x && point.y === next.y) return false;
    player.agencyPosition = next;
    player.agencySteps -= 1;
    return true;
  }

  if (host && session.agencyAim && !session.agencyAim.locked) {
    if (input.kind === 'cancel') { session.agencyAim = null; return true; }
    if (input.kind === 'confirm') {
      session.agencyAim = { ...session.agencyAim, locked:true };
      for (const hero of session.players.values()) hero.agencySteps = AGENCY_STEPS;
      startMove(state, session.agencyAim.move);
      return true;
    }
    throw new Error('Lock or cancel the attack area first.');
  }

  if (input.kind !== 'select' || !Object.hasOwn(AGENCY_MOVES,input.move)) throw new Error('Choose an attack.');
  const move = input.move;
  if ((move === 'strong' && state.agencyPower < state.agencyCharge.power) || (move === 'special' && state.agencySpecial < state.agencyCharge.special)) {
    throw new Error('Charge this move before selecting it.');
  }
  if (host) {
    const {rx,ry} = AGENCY_MOVES[move];
    session.agencyAim = {x:32,y:73,rx,ry,move,locked:false};
  } else {
    const support = move === 'special' && agencySupportKind(player.classId,session.teamMode);
    if (support && !canSupport(session,session.players.get(input.targetCode),support)) throw new Error('Choose an available teammate.');
    startMove(state, move, support ? input.targetCode : null);
  }
  return true;
}

function targets(session) {
  const aim = session.agencyAim;
  if (!aim?.locked) return [];
  return [...session.players.values()].filter(player => !player.timedOut && player.hp > 0 &&
    !(player.consumedUntil > Date.now()) && insideAgencyAim(player.agencyPosition,aim));
}

function releaseBossAttack(session, attack) {
  const hit = targets(session);
  const power = attack.power + (session.agencyCarry || 0);
  session.agencyAim = null;
  session.agencyCarry = hit.length ? 0 : power;
  if (!hit.length) return null;
  attack.power = power;
  attack.multiplier = attack.base ? power / attack.base : attack.multiplier;
  if (session.boss.id === 'kraken' && attack.agencyMove === 'special') attack.gold = 1;
  const kind = (BOSS_MOVES[session.boss.id] || BOSS_MOVES.dragon)[attack.agencyMove];
  return { kind, targets:hit };
}

module.exports = { initializeAgency, addPlayer, actorView, command, canSupport, targets, releaseBossAttack };

// Sleep changes when earned power is released, never whether a correct letter counts.
const sleeping = state => (state.sleepTurns || 0) > 0;
const DEFENSE = ['shield', 'balancedGuard', 'dodgeBank', 'dodgeExtraRolls'];
function beginSleep(state, now = Date.now()) {
  state.sleepTurns = (state.sleepTurns || 0) + 1;
  state.sleepAt = now;
}
function deferDefense(state, run) {
  const held = Object.fromEntries(DEFENSE.map(key => [key, state[key]]));
  const samples = state.dodgeSamples;
  const pending = {...state.sleepDefense};
  for (const key of DEFENSE) if (pending[key]) state[key] = (state[key] || 0) + pending[key];
  const before = Object.fromEntries(DEFENSE.map(key => [key, state[key] || 0]));
  const result = run();
  for (const key of DEFENSE) {
    pending[key] = (pending[key] || 0) + Math.max(0, (state[key] || 0) - before[key]);
    if (held[key] === undefined) delete state[key]; else state[key] = held[key];
  }
  state.dodgeSamples = samples;
  state.sleepDefense = pending;
  return result;
}
function wakeDefense(state) {
  for (const key of DEFENSE) state[key] = (state[key] || 0) + (state.sleepDefense?.[key] || 0);
  state.shield = Math.min(1, state.shield || 0);
  if (state.balancedGuardMax) state.balancedGuard = Math.min(state.balancedGuardMax, state.balancedGuard || 0);
  delete state.sleepDefense;
}
function releaseSleepAttack(state, release) {
  const asleep = sleeping(state);
  const characters = state.attackAcceptedCharacters ?? state.characters;
  // Keep word/run structure stable for tickets and words already in flight when
  // sleep lands. Only actual combat activation is postponed.
  if (!asleep && state.sleepBankGold) state.gold = (state.gold || 0) + state.sleepBankGold;
  const attack = asleep ? deferDefense(state, release) : release();
  state.attackAcceptedCharacters = 0;
  if (asleep) {
    state.sleepBankCharacters = (state.sleepBankCharacters || 0) + characters;
    const factor=Math.max(1,attack.multiplier || 1,attack.base>0?1:1+(attack.criticalBonus || 0));
    // An all-color Balanced run can have additive power with zero white-letter base.
    // Preserve that flat reward as well as every typed character and crit factor.
    state.sleepBankPower=(state.sleepBankPower || 0)+(attack.base>0?0:Math.max(0,attack.power)/factor);
    state.sleepBankMultiplier = (state.sleepBankMultiplier || 1) * factor;
    const delayedCast=['cleric','paladin','necromancer'].includes(state.ability);
    state.sleepBankGold = (state.sleepBankGold || 0) + (delayedCast?(attack.gold || 0):0);
    state.sleepTurns--;
    if (!sleeping(state)) wakeDefense(state);
    return {...attack, power: 0, sleepWake: true};
  }
  if (state.sleepBankCharacters > 0) {
    const extra = state.sleepBankCharacters / Math.max(1, state.combatDivisor || 1);
    const factor = state.sleepBankMultiplier || 1;
    const current = Math.max(1, attack.multiplier || 1);
    const oldPower = attack.power;
    attack.power = (attack.power + (extra + (state.sleepBankPower || 0)) * current) * factor;
    attack.base += extra;
    attack.multiplier = attack.power / Math.max(Number.EPSILON, attack.base);
    const scale = oldPower > 0 ? attack.power / oldPower : 1;
    for (const key of ['earnedPower','orangePower','criticalPower','supportPower','healingPower','healingDeposit']) {
      if (typeof attack[key] === 'number') attack[key] *= scale;
    }
    if (oldPower <= 0 && 'healingPower' in attack) attack.healingPower = attack.power;
    attack.sleepBonus = extra;
    state.sleepBankCharacters = 0; state.sleepBankMultiplier = 1; state.sleepBankGold = 0; state.sleepBankPower=0;
  }
  return attack;
}
module.exports = {sleeping, beginSleep, deferDefense, releaseSleepAttack};

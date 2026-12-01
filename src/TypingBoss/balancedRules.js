// Orange banks additive power; red banks percentage points of crit damage.
// A perfect red trigger applies its saved percentage to the current attack.
const PALETTE = ["orange", "blue", "green", null, "red"];
const TRIGGER_INTERVALS = { orange: 127, red: 131, blue: 137, gold: 139, green: 149 };
const TRIGGER_STARTS = {orange:25,red:51,blue:79,gold:109,green:137};
const triggerInterval=(state,color)=>TRIGGER_INTERVALS[color]/(color==='gold' && state.ability==='monk' ? 2 : 1);
const triggerField = color => color === 'gold' ? 'balancedSpecialAt' : color === 'red' ? 'balancedCritAt' : `balanced${color[0].toUpperCase()+color.slice(1)}At`;
function balancedTrigger(state) {
  if (state.balancedRandomColors) return null;
  const earliest=Object.keys(TRIGGER_INTERVALS).sort((a,b)=>(state[triggerField(a)] ?? TRIGGER_INTERVALS[a])-(state[triggerField(b)] ?? TRIGGER_INTERVALS[b]))[0];
  if((state.balancedAttacksWithoutTrigger || 0)>=2 && state.wordsInAttack===(state.summonPrefix?.length || 0))return earliest;
  return Object.keys(TRIGGER_INTERVALS).filter(color => state.balancedCharacters >= (state[triggerField(color)] ?? TRIGGER_INTERVALS[color]))
    .sort((a,b) => (state[triggerField(a)] ?? TRIGGER_INTERVALS[a]) - (state[triggerField(b)] ?? TRIGGER_INTERVALS[b]))[0] || null;
}

// Each word starts its own running mean. Ignore the first/transition gap and
// separators: only character-to-character timing earns cadence.
function wordCadence(text, expected, gaps) {
  const letters = Math.min(text.length, expected.trimEnd().length);
  const offset = gaps.length === text.length ? 0 : -1;
  let count=0, mean=0, squares=0, bonus=0;
  for(let i=0;i<letters;i++) {
    if(i>0 && Number.isFinite(gaps[i+offset])) {
      const gap=gaps[i+offset], delta=gap-mean;
      count++; mean+=delta/count; squares+=delta*(gap-mean);
    }
    const deviation=count>1?Math.sqrt(Math.max(0,squares/count)):0;
    const smoothness=count<2?1:Math.max(0,1-deviation/Math.max(1,mean));
    if(text[i]===expected[i])bonus+=.0025*smoothness;
  }
  return bonus;
}
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};

function initializeBalanced(state) {
  return Object.assign(state, {
    balanced: true, balancedPower: 0, balancedCharacters: 0, balancedSpecialAt: TRIGGER_STARTS.gold/(state.ability==='monk' ? 2 : 1),
    balancedPace: [], balancedFlow: [], balancedGuard: 0, balancedQuality: 1.25,
    balancedDefenseWord: false, balancedSkillWord: false,
    balancedOrangeBank: 0, balancedOrangePower: 0,
    balancedHealingBank: 0, balancedHealingDeposit: 0,
    balancedBlockBank: 0,
    balancedCritCharge: 0, balancedCritBonus: 0, balancedCritAt: TRIGGER_STARTS.red,
    balancedOrangeAt:TRIGGER_STARTS.orange, balancedBlueAt:TRIGGER_STARTS.blue, balancedGreenAt:TRIGGER_STARTS.green,
    balancedAttacksWithoutTrigger:0, balancedTriggeredThisAttack:false,
    balancedDodgeBank:0, balancedCadenceBonus:0,
  });
}

function balancedWordColor(state) {
  const trigger=balancedTrigger(state);
  if(trigger)return trigger;
  return PALETTE[Math.floor(state.balancedCharacters / 20) % PALETTE.length];
}

function recordBalancedWord(state, text, expected, gaps, correct, color, commit=true) {
  if(!state.balancedRandomColors)return recordScheduledWord(state,text,expected,gaps,correct,color,commit);
  const prayerWord=state.ability==='cleric' && color==='orange';
  const bank=color==='orange'?(prayerWord?'balancedHealingBank':'balancedOrangeBank'):color==='blue'?'balancedBlockBank':color==='red'?'balancedCritCharge':null;
  const divisor=Math.max(1,state.combatDivisor || 1);
  const bankScale=color==='red'?.1:1/divisor;
  let balance=bank?(state[bank] || 0):0;
  const opening = state.wordsInAttack === (state.summonPrefix?.length || 0);
  const missingFirst = gaps.length === text.length - 1;
  const letterGaps = gaps.filter((_, i) => !(i === 0 && !missingFirst && (!opening || (state.summonPrefix?.length || 0)>0)));
  const pace = [...state.balancedPace, ...letterGaps].slice(-21);
  const threshold = Math.max(300, 2 * median(pace) + 100);
  let earned = 0, characters = 0;
  for (let i = 0; i < text.length; i++) {
    const gap = missingFirst ? (i === 0 ? undefined : gaps[i - 1]) : gaps[i];
    if (text[i] === expected[i]) {
      characters++;
      const power=1 + .25 * (gap === undefined || gap <= threshold ? 1 : 0);
      earned += power;
      if(bank)balance+=power*bankScale;
    }
  }
  if (!opening && !missingFirst && gaps.length) {
    state.balancedFlow = [...state.balancedFlow.slice(-4), gaps[0] <= threshold ? 1 : 0];
  }
  state.balancedPace = pace;
  if(color===null)state.balancedPower += earned/divisor;
  state.balancedCharacters += characters;
  const healing=state.ability==='cleric';
  if(bank)state[bank]=balance;
  // A trigger gets one attempt. Advance even on a miss; skip crossed slots.
  if (commit && color === "gold") state.balancedSpecialAt = (Math.floor(state.balancedCharacters / 150) + 1) * 150;
  if (commit && color === "red") state.balancedCritAt = (Math.floor(state.balancedCharacters / 134) + 1) * 134;
  if (correct) {
    if (color === "blue" && state.ability!=='rot') {
      const capacity=Math.max(0,(state.balancedGuardMax || 100)-(state.balancedGuard || 0));
      const grant=Math.min(capacity,state.balancedBlockBank || 0);
      state.balancedGuard=(state.balancedGuard || 0)+grant;
      state.balancedBlockBank-=grant;
    }
    if (color === "orange") {
      const destination=healing?'balancedHealingDeposit':'balancedOrangePower';
      state[destination] = (state[destination] || 0) + state[bank];
      state[bank] = 0;
    }
    if (color === "red") {
      state.balancedCritBonus = (state.balancedCritBonus || 0) + state.balancedCritCharge / 100;
      state.balancedCritCharge = 0;
      state.balancedSkillWord = true;
    }
  }
  return earned;
}

function recordScheduledWord(state,text,expected,gaps,correct,color,commit) {
  const trigger=balancedTrigger(state);
  const prayer=color==='orange' && state.ability==='cleric';
  const bank=color==='orange'?(prayer?'balancedHealingBank':'balancedOrangeBank'):color==='blue'?'balancedBlockBank':color==='red'?'balancedCritCharge':null;
  const divisor=Math.max(1,state.combatDivisor || 1);
  const scale=color==='red'?.1:(color==='blue'?.5:1)/divisor;
  const letters=Math.min(text.length,expected.trimEnd().length);
  let earned=0, characters=0, balance=state[bank] || 0;
  for(let i=0;i<letters;i++) {
    if(text[i]===expected[i]) { characters++;earned++;if(bank)balance+=1.25*scale; }
  }
  state.balancedPower+=earned/divisor;
  state.balancedCadenceBonus=(state.balancedCadenceBonus || 0)+wordCadence(text,expected,gaps);
  state.balancedCharacters+=characters;
  if(bank)state[bank]=balance;
  if(commit && trigger) { state.balancedTriggeredThisAttack=true; state.balancedAttacksWithoutTrigger=0; }
  if(commit && trigger) {
    const deadline=state[triggerField(trigger)] ?? TRIGGER_INTERVALS[trigger];
    const interval=triggerInterval(state,trigger);
    state[triggerField(trigger)]=deadline+Math.max(1,Math.floor((state.balancedCharacters-deadline)/interval)+1)*interval;
  }
  if(commit && correct && trigger===color) {
    if(color==='blue' && state.ability!=='rot') {
      const grant=Math.min(Math.max(0,(state.balancedGuardMax || 100)-(state.balancedGuard || 0)),state.balancedBlockBank);
      state.balancedGuard=(state.balancedGuard || 0)+grant;state.balancedBlockBank-=grant;
    }
    if(color==='orange') {
      const destination=prayer?'balancedHealingDeposit':'balancedOrangePower';
      state[destination]=(state[destination] || 0)+state[bank];state[bank]=0;
    }
    if(color==='red') {state.balancedCritBonus=(state.balancedCritBonus || 0)+state.balancedCritCharge/100;state.balancedCritCharge=0;}
    if(color==='green') {state.dodgeBank=(state.dodgeBank || 0)+(state.balancedDodgeBank || 0);state.balancedDodgeBank=0;}
  }
  return earned;
}

function releaseBalancedAttack(state) {
  const cadence=state.balancedRandomColors ? 1 : 1+(state.balancedCadenceBonus || 0);
  const earnedPower = Math.max(0,state.balancedPower)*cadence;
  const base=state.characters/Math.max(1,state.combatDivisor || 1);
  const quality = base ? earnedPower / base : 1;
  const reserve = earnedPower * .2;
  const support = state.gold > 0 && ["paladin"].includes(state.ability);
  const guard=0; // Blue words grant Block at word completion, never at attack release.
  const supportPower = support ? reserve : 0;
  const orangePower = state.balancedOrangePower || 0;
  const criticalBonus = state.balancedCritBonus || 0;
  const critical = criticalBonus > 0 && earnedPower+orangePower>0;
  const attackPower = earnedPower - supportPower - guard + orangePower;
  const criticalPower = attackPower * criticalBonus;
  const power = attackPower + criticalPower;
  const attack = {
    balanced: true, base, power, earnedPower, supportPower, guardPower: guard, orangePower, criticalPower, criticalBonus,
    ...(['cleric','necromancer'].includes(state.ability) ? {healingPower:power} : {}),
    healingDeposit:state.balancedHealingDeposit || 0,
    multiplier: base ? power / base : 1, consistency: quality,
    critical, criticalChance: 0, orangeBonus: 0, greenBonus: 0, greenStacks: 0, blueShield: 0,
    meanIntervalMs: state.intervalCount ? state.intervalSum / state.intervalCount : 0,
    intervalStdDevMs: state.intervalCount ? Math.sqrt(Math.max(0, state.intervalSquares / state.intervalCount - (state.intervalSum / state.intervalCount) ** 2)) : 0,
    moveId: critical ? "strong" : "weak", ...(state.gold ? {gold:state.gold} : {}),
  };
  const gold = state.gold || 0;
  if(!state.balancedRandomColors)state.balancedAttacksWithoutTrigger=state.balancedTriggeredThisAttack ? 0 : (state.balancedAttacksWithoutTrigger || 0)+1;
  state.balancedTriggeredThisAttack=false;
  Object.assign(state, {wordsInAttack:0, characters:0, attackErrors:0, intervalCount:0, intervalSum:0, intervalSquares:0,
    orange:0, red:0, green:0, growth:0, shield:0, gold:0, dodgeExtraRolls:state.ability==='rogue'?(state.dodgeExtraRolls || 0)+gold:0,
    balancedPower:0, balancedCadenceBonus:0, balancedQuality:quality, consistency:quality,
    balancedDefenseWord:false, balancedSkillWord:false,
    balancedOrangePower:0, balancedCritBonus:0,
    balancedHealingDeposit:0,
    attackWords:state.ability === "monk" ? Math.ceil(10 / 2 ** gold) : 10});
  delete state.nextPowerBonus;
  return attack;
}

// Display-only partial word: bank earnings use the same timing/reward rules,
// while perfect-word triggers remain uncommitted until finishWord.
function previewBalancedWord(state,text,expected,gaps,color=null) {
  if(!text.length)return state;
  const next={...state};
  recordBalancedWord(next,text,expected,gaps,false,color,false);
  return next;
}
module.exports = { TRIGGER_INTERVALS, initializeBalanced, balancedWordColor, balancedTrigger, recordBalancedWord, releaseBalancedAttack, previewBalancedWord };

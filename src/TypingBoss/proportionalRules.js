// Shared, deterministic rules. Only the seed and word index travel over the wire.
const { wordsByLength, entriesByLength, filterWordsByLength } = require("../typingProject/resources/homeRowWordBank");
const { initializeBalanced, balancedWordColor, balancedTrigger, recordBalancedWord, releaseBalancedAttack } = require("./balancedRules");
const {sleeping,deferDefense,releaseSleepAttack}=require('./sleepRules');
const {AGENCY_MOVES}=require('./agencyRules');
const WORDS = Object.keys(wordsByLength)
  .filter(key => !isNaN(Number(key)))
  .flatMap(key => wordsByLength[key]);
const COLORS = ["blue", "orange", "red", "green"];
const BALANCED_COLOR_CHANCES = {white:40,orange:20,blue:18,green:15,red:4,gold:3};
const MONK_BALANCED_COLOR_CHANCES = Object.fromEntries(Object.entries(BALANCED_COLOR_CHANCES).map(([color,chance])=>[color,color==='gold' ? 6 : chance*94/97]));
const ENTRIES = Object.keys(entriesByLength).filter(key => !isNaN(Number(key))).flatMap(key => entriesByLength[key]);
const GRADE_OPTIONS = Array.from({ length: 13 }, (_, grade) => ({ grade,
  count: ENTRIES.filter(entry => entry.gradeLevel === grade).length }));
const pools = new Map();
const MAX_WORD_POOLS = 32;
function wordsForGrades(mask, sentimentMask) {
  if (mask === undefined && sentimentMask === undefined) return WORDS;
  if (mask !== undefined && (!Number.isInteger(mask) || mask < 1 || mask > 8191)) throw new Error("Choose at least one available grade.");
  if (sentimentMask !== undefined && (!Number.isInteger(sentimentMask) || sentimentMask < 1 || sentimentMask > 7)) throw new Error("Choose at least one sentiment.");
  const key = `${mask}:${sentimentMask}`;
  if (!pools.has(key)) {
    const bank = filterWordsByLength(mask, sentimentMask);
    const pool = Object.keys(bank).filter(key => !isNaN(Number(key))).flatMap(key => bank[key]);
    if (!pool.length) throw new Error("No words match the selected grades and sentiments.");
    if (pools.size >= MAX_WORD_POOLS) pools.delete(pools.keys().next().value);
    pools.set(key, pool);
  }
  const pool = pools.get(key);
  pools.delete(key);
  pools.set(key, pool); // Refresh recency; eviction never changes seeded word order.
  return pool;
}

function randomAt(seed, index, salt) {
  let value = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

function wordAt(seed, index, gradeMask, sentimentMask, goldEnabled = false, goldChance = .05) {
  const pool = wordsForGrades(gradeMask, sentimentMask);
  const roll = randomAt(seed, index, 2);
  const regularScale=goldEnabled ? (1-goldChance)/.95 : 1;
  return {
    text: pool[Math.floor(randomAt(seed, index, 1) * pool.length)],
    color: roll < 0.3*regularScale ? COLORS[Math.floor(randomAt(seed, index, 3) * COLORS.length)]
      : goldEnabled && roll < 0.3*regularScale+goldChance ? "gold" : null,
  };
}

function typingWord(state, index = state.nextWord) {
  if(state.summonWaiting)return {text:'',color:null,pending:true};
  const prefix=state.summonPrefix;
  const offset=index-(state.nextWord-state.wordsInAttack);
  const summonSlot=prefix?.[offset];
  if(state.issuedWords) {
    const issued=state.issuedWords.find(word=>word.index===index);
    if(!issued)return {...(state.previewWords?.find(word=>word.index===index) || {text:'',color:null}),pending:true};
    if(issued.summonSlot!==undefined)return {...issued,color:null,trigger:false};
    return state.balanced && !state.balancedRandomColors ? {...issued,color:index===state.nextWord ? balancedWordColor(state) : null,trigger:index===state.nextWord && Boolean(balancedTrigger(state))} : issued;
  }
  const word = wordAt(state.seed, index, state.gradeMask, state.sentimentMask, Boolean(state.ability || state.agency), state.ability==='monk' ? .1 : .05);
  if(summonSlot!==undefined)return {...word,color:null,trigger:false,summonSlot};
  if(state.balanced && state.balancedRandomColors) {
    const roll=randomAt(state.seed,index,42)*100;
    let cumulative=0,color=null;
    for(const [name,chance] of Object.entries(state.ability==='monk' ? MONK_BALANCED_COLOR_CHANCES : BALANCED_COLOR_CHANCES)) {
      cumulative+=chance;
      if(roll<cumulative){color=name==='white'?null:name;break;}
    }
    return {...word,color};
  }
  return state.balanced ? { ...word, color: index === state.nextWord ? balancedWordColor(state) : null, trigger:index===state.nextWord && Boolean(balancedTrigger(state)) } : word;
}

const attackWordLimit = state => (state.agency ? AGENCY_MOVES[state.agencyMove || 'weak'].words : (state.attackWords ?? 10))+(state.summonPrefix?.length || 0);
const ordinaryWordsInAttack = state => Math.max(0,state.wordsInAttack-(state.summonPrefix?.length || 0));
const isLastAttackWord = state => state.wordsInAttack + 1 === attackWordLimit(state);
const goldWordExtension = state => state.agency ? 0 : state.ability === "dragon" ? 5 : state.ability === "barbarian" ? 2 : 0;
const extendsAttack = state => goldWordExtension(state)>0;
function requiresWordSpace(state, text) {
  if(state.balanced && !state.balancedRandomColors)return false;
  const word = typingWord(state);
  // A perfect final gold extends the run, so it still needs a word separator.
  return !isLastAttackWord(state) || (extendsAttack(state) && word.color === "gold" && text.slice(0, word.text.length) === word.text);
}

// Allow 200 ms of timing variation at any speed, then normalize excess jitter
// against the observed mean. Long pauses still affect even a fast attack.
function consistencyMultiplier(count, sum, sumSquares) {
  if (count < 2 || sum <= 0) return 1;
  const mean = sum / count;
  const deviation = Math.sqrt(Math.max(0, sumSquares / count - mean * mean));
  return Math.max(1, Math.min(1.5, 1.5 - Math.max(0, deviation - 200) / Math.max(200, mean)));
}

function attackProgress(seed, wordIndex, characters, gradeMask, sentimentMask) {
  const start = Math.floor(wordIndex / 10) * 10;
  return typingAttackProgress({ seed, nextWord: wordIndex, wordsInAttack: wordIndex - start, gradeMask, sentimentMask }, characters);
}

function typingAttackProgress(state, characters, cursor = state.nextWord) {
  if(state.wordProtocol===1)return Math.min(100,Math.max(0,100*(state.wordsInAttack+cursor-state.nextWord+characters/Math.max(1,typingWord(state,cursor).text.length))/attackWordLimit(state)));
  const start = state.nextWord - state.wordsInAttack;
  const end = start + attackWordLimit(state);
  let completed = characters;
  let total = 0;
  for (let index = start; index < end; index++) {
    const length = typingWord(state, index).text.length + (index === end - 1 ? 0 : 1);
    total += length;
    if (index < cursor) completed += length;
  }
  return Math.min(100, Math.max(0, completed / total * 100));
}

// The server and both views use the same formation, including knocked-out slots.
function proportionalPlayerPoint(index, rosterSize) {
  const row=Math.floor(index/8),column=index%8;
  // Keep every sprite below the 53% ground horizon. Eight columns leave
  // percentage-width label cells separate as the battlefield fits the screen.
  return {x:54.8-column*6.4,y:60+row*8};
}

function createTypingState(seed, ability) {
  return { seed, nextWord: 0, wordsInAttack: 0, characters: 0,
    intervalCount: 0, intervalSum: 0, intervalSquares: 0,
    orange: 0, red: 0, green: 0, growth: 0, shield: 0,
    consistency: 1, totalTaken: 0, totalCharacters: 0, dodgeSamples: [],
    ...(ability ? { ability, gold: 0, attackWords: ability==='kraken'?8:10, ...(ability==='kraken'?{krakenAttackIndex:0}:{}), dodgeExtraRolls: 0, paladinShield: 0 } : {}),
    ...(ability==='rot' ? {summonPrefix:[],summonWaiting:false} : {}) };
}

function dodgeChance(state) {
  if (Number.isFinite(state.dodgeBank)) return Math.max(0, state.dodgeBank);
  const samples = state.dodgeSamples;
  return samples?.length ? Math.round(samples.reduce((total, score) => total + score, 0) / samples.length) : 0;
}

function effectiveDodgeChance(state) {
  return 1 - (1 - Math.min(100,dodgeChance(state)) / 100) ** (1 + (state.dodgeExtraRolls || 0));
}

function finishWordCore(state, text, count, sum, squares, transitionMs, gaps, mistakes=0, mistyped=[]) {
  mistakes=Math.max(mistakes,state.curseMistakes?.[state.nextWord] || 0);
  if(state.curseMistakes)state.curseMistakes=Object.fromEntries(Object.entries(state.curseMistakes).filter(([index])=>Number(index)>state.nextWord));
  const word = typingWord(state);
  const correct = mistakes===0 && text === word.text + (requiresWordSpace(state, text) ? " " : "");
  if(word.summonSlot!==undefined) {
    // Summon words are typing statistics, never the owner's combat resources.
    state.nextWord++;state.wordsInAttack++;
    state.totalCharacters+=text.length+mistakes;
    state.totalCorrectCharacters=(state.totalCorrectCharacters || 0)+[...text].filter((letter,index)=>letter===(word.text+' ')[index]).length;
    state.totalIntervalCount=(state.totalIntervalCount || 0)+count;
    state.totalIntervalSum=(state.totalIntervalSum || 0)+sum;
    state.totalIntervalSquares=(state.totalIntervalSquares || 0)+squares;
    return {correct,color:null,summonSlot:word.summonSlot,base:text.length/Math.max(1,state.combatDivisor || 1)};
  }
  const scheduled=state.balanced && !state.balancedRandomColors;
  const resourceWord=state.balanced && !scheduled && word.color!==null;
  const errors = [...text].filter((letter,index)=>letter !== (word.text + " ")[index]).length;
  state.attackErrors = (state.attackErrors || 0) + (resourceWord?0:errors) + mistakes;
  // Green earnings are pending until a glowing green trigger activates them.
  if(scheduled && word.color==='green' && correct && ordinaryWordsInAttack(state)!==0 && count>1 && Number.isFinite(transitionMs)) {
    const pace=Math.max(40,(sum-transitionMs)/(count-1));
    const smoothness=Math.max(0,Math.min(1,(2.5-transitionMs/pace)/1.25));
    state.balancedDodgeBank=(state.balancedDodgeBank || 0)+smoothness*.5/Math.max(1,state.combatDivisor || 1);
  }
  if (state.balanced) recordBalancedWord(state, text, word.text + " ", gaps || [], correct, word.color);
  if (!scheduled && (!state.balanced || (word.color==='green' && correct)) && state.dodgeSamples && ordinaryWordsInAttack(state) !== 0 && count > 1 && Number.isFinite(transitionMs)) {
    // Compare Space → first character with the rest of that word's key gaps.
    const pace = Math.max(40, (sum - transitionMs) / (count - 1));
    const ratio = transitionMs / pace;
    const score = Math.round(25 * Math.max(0, Math.min(1, (2.5 - ratio) / 1.25)));
    // Bank up to one point per proficient transition, without a storage cap. A slower
    // transition earns less without taking away previously earned dodge.
    state.dodgeBank = dodgeChance(state) + score / 25 / Math.max(1,state.combatDivisor || 1);
    state.dodgeSamples = [...state.dodgeSamples.slice(-4), score];
  }
  state.nextWord += 1;
  state.wordsInAttack += 1;
  if(!resourceWord)state.characters += [...text].reduce((total, letter, index) => total + (letter === (word.text + " ")[index] ? 1 : 0), 0);
  state.totalCharacters += text.length + mistakes;
  state.totalCorrectCharacters = (state.totalCorrectCharacters || 0) + [...text].filter((letter,index) => letter === (word.text + ' ')[index]).length;
  state.totalIntervalCount = (state.totalIntervalCount || 0) + count;
  state.totalIntervalSum = (state.totalIntervalSum || 0) + sum;
  state.totalIntervalSquares = (state.totalIntervalSquares || 0) + squares;
  const prefixTransition=(state.summonPrefix?.length || 0)>0 && ordinaryWordsInAttack(state)===1 && Number.isFinite(transitionMs);
  state.intervalCount += count-(prefixTransition?1:0);
  state.intervalSum += sum-(prefixTransition?transitionMs:0);
  state.intervalSquares += squares-(prefixTransition?transitionMs**2:0);
  if (state.agency) {
    addAgencyLetters(state, word, text, mistyped);
    if (correct && word.color === 'blue') state.shield = Math.min(1, state.shield + 0.1 / Math.max(1, state.combatDivisor || 1));
    return {correct,color:word.color};
  }
  if (correct) {
    if (!state.balanced) {
      state.growth += state.green * 0.04;
      if (word.color === "blue" && state.ability !== 'rot') state.shield = Math.min(1, state.shield + 0.1/Math.max(1,state.combatDivisor || 1));
      if (word.color === "orange") state.orange += 0.1;
      if (word.color === "red") state.red = Math.min(1, state.red + 0.1);
      if (word.color === "green") state.green += 1;
    }
    if (word.color === "gold") {
      state.gold += 1;
      if (extendsAttack(state)) state.attackWords = (state.attackWords ?? 10) + goldWordExtension(state);
    }
  }
  const rotcapSummon = state.ability==='rot' && correct && word.color==='blue' && (!scheduled || word.trigger);
  if (rotcapSummon) {
    // Standard Block is a percentage. Balanced Block is already measured in HP.
    const rotcapBlock = state.balanced ? state.balancedBlockBank || 0 : .1/Math.max(1,state.combatDivisor || 1);
    if(state.balanced)state.balancedBlockBank=0;
    return {correct,color:word.color,rotcapBlock};
  }
  return {correct,color:word.color};
}

// The portrait calls this on a copy while typing. Only the colored letters
// count, so committing the trailing space never adds another point.
function addAgencyLetters(state, word, text, mistyped) {
  const field = word.color === 'red' ? 'agencyPower' : word.color === 'gold' ? 'agencySpecial' : word.color === 'orange' ? 'agencyOrange' : null;
  if (!field) return;
  const earned = [...word.text].reduce((total, letter, index) => total + (letter === text[index] && !mistyped.includes(index) ? 1 : 0), 0);
  state[field] = (state[field] || 0) + earned;
}

function finishWord(state, text, count, sum, squares, transitionMs, gaps, mistakes=0, mistyped) {
  const word=typingWord(state),expected=word.text+' ';
  if(word.summonSlot===undefined)state.attackAcceptedCharacters=(state.attackAcceptedCharacters || 0)+[...text].filter((letter,index)=>letter===expected[index]).length;
  const run=()=>finishWordCore(state,text,count,sum,squares,transitionMs,gaps,mistakes,mistyped);
  return sleeping(state)?deferDefense(state,run):run();
}

function releaseStandardAttack(state, random = Math.random) {
  if (state.balanced) return releaseBalancedAttack(state);
  const consistency = consistencyMultiplier(state.intervalCount, state.intervalSum, state.intervalSquares);
  const critical = random() < state.red;
  const gold = state.gold || 0;
  const multiplier = consistency * (1 + state.orange + state.growth) * (critical ? 2 : 1);
  const base = Math.max(0,state.characters)/Math.max(1,state.combatDivisor || 1);
  const attack = { base, power: base * multiplier,
    ...(['cleric','necromancer'].includes(state.ability) ? {healingPower:base*multiplier} : {}),
    orangeBonus: state.orange, greenBonus: state.growth, greenStacks: state.green, criticalChance: state.red,
    blueShield: state.shield,
    meanIntervalMs: state.intervalCount ? state.intervalSum / state.intervalCount : 0,
    intervalStdDevMs: state.intervalCount ? Math.sqrt(Math.max(0, state.intervalSquares / state.intervalCount - (state.intervalSum / state.intervalCount) ** 2)) : 0,
    multiplier, critical, consistency, moveId: multiplier >= 2 ? "strong" : "weak",
    ...(gold > 0 ? { gold } : {}) };
  Object.assign(state, { wordsInAttack: 0, characters: 0, attackErrors: 0, intervalCount: 0,
    intervalSum: 0, intervalSquares: 0, orange: 0, red: 0, green: 0, growth: 0, consistency });
  if (state.ability) {
    state.gold = 0;
    state.attackWords = state.ability === "monk" ? Math.ceil(10 / 2 ** gold) : 10;
    delete state.nextPowerBonus; // Discard state from the former gold damage-bonus rule.
    if (state.ability === "rogue") state.dodgeExtraRolls += gold;
  }
  return attack;
}

function releaseAttackCore(state,random=Math.random) {
  if (state.agency) {
    const move = state.agencyMove || 'weak';
    const divisor = Math.max(1, state.combatDivisor || 1);
    const consistency = consistencyMultiplier(state.intervalCount, state.intervalSum, state.intervalSquares);
    const base = state.characters / divisor;
    const accuracy = state.characters / Math.max(1, state.characters + (state.attackErrors || 0));
    const orangeBonus = state.agencyOrange / divisor;
    const multiplier = consistency * accuracy * AGENCY_MOVES[move].scale;
    const attack = { base, power: base * multiplier + orangeBonus, multiplier, consistency, accuracy,
      orangeBonus, critical:false, moveId:move, moveLabel:AGENCY_MOVES[move].release, agencyMove:move, agencyTargetCode:state.agencyTargetCode };
    Object.assign(state, { wordsInAttack:0, characters:0, attackErrors:0, intervalCount:0, intervalSum:0,
      intervalSquares:0, agencyOrange:0, agencyMove:null, agencyTargetCode:null, consistency });
    if (state.summonPrefix) {
      state.summonWaiting = true;
      if (state.issuedWords) state.issuedWords = state.issuedWords.filter(word=>word.index<state.nextWord);
      if (state.previewWords) state.previewWords = state.previewWords.filter(word=>word.index<state.nextWord);
    }
    return attack;
  }
  const index=state.krakenAttackIndex || 0;
  const attack=releaseStandardAttack(state,random);
  if(state.summonPrefix) {
    // The next roster is authoritative. Pause at the boundary until its tickets arrive.
    state.summonWaiting=true;
    if(state.issuedWords)state.issuedWords=state.issuedWords.filter(word=>word.index<state.nextWord);
    if(state.previewWords)state.previewWords=state.previewWords.filter(word=>word.index<state.nextWord);
  }
  if(state.ability==='kraken') {
    attack.krakenAttackIndex=index;state.krakenAttackIndex=index+1;
    state.attackWords=state.krakenAttackIndex%3===0?8:10;
  }
  return attack;
}

function releaseAttack(state,random=Math.random) {
  return releaseSleepAttack(state,()=>releaseAttackCore(state,random));
}

module.exports = { randomAt, goldWordExtension, BALANCED_COLOR_CHANCES, MONK_BALANCED_COLOR_CHANCES, WORDS, GRADE_OPTIONS, wordsForGrades, wordAt, typingWord, attackWordLimit, isLastAttackWord, requiresWordSpace, consistencyMultiplier, createTypingState, finishWord, releaseAttack, attackProgress, typingAttackProgress, dodgeChance, effectiveDodgeChance, proportionalPlayerPoint, initializeBalanced, addAgencyLetters };

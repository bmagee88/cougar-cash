import {combatNumber} from './combatNumbers';
import { effectiveDodgeChance, typingWord } from "./proportionalRules";
import { TypingBossTypingState } from "./types";
import {AGENCY_CHARGE} from './agencyRules';

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function chargedLetters(state: TypingBossTypingState, typed: string) {
  if(typingWord(state).summonSlot!==undefined)typed='';
  if(state.balanced) {
    const word=typingWord(state);
    const correct=[...typed].filter((letter,index)=>letter===(word.text+' ')[index]).length;
    const earned=state.balancedRandomColors ? (word.color===null ? correct*1.25 : 0) : Math.min(correct,word.text.length);
    return Math.max(0,(state.balancedPower || 0)+earned/Math.max(1,state.combatDivisor || 1));
  }
  const expected = `${typingWord(state).text} `;
  const correct=[...typed].filter((letter,index)=>letter===expected[index]).length;
  return Math.max(0,state.characters+correct)/Math.max(1,state.combatDivisor || 1);
}

export function portraitDefense(state: Partial<TypingBossTypingState>, maxHp: number) {
  const guard = clamp((state.balancedGuard || 0) / (state.balancedGuardMax || maxHp || 100));
  return {
    dodge: clamp(effectiveDodgeChance(state)),
    shield: state.balanced ? clamp(guard + (state.paladinShield || 0) / (maxHp || 100)) : clamp((state.shield || 0) + (state.paladinShield || 0) / (maxHp || 100)),
  };
}

export type WordReward = { id: number; word: string; label: string; color: string; correct: boolean; bonus: boolean };

export function wordReward(before: TypingBossTypingState, after: TypingBossTypingState, word: string, correct: boolean, color: string | null): WordReward {
  const base = { id: before.nextWord, word, correct };
  if((before.sleepTurns || 0)>0)return {...base,label:typingWord(before).summonSlot!==undefined?'Zombie strikes':'Letters stored · keep typing',color:'#2dd4bf',bonus:false};
  const issued = typingWord(before);
  if(issued.summonSlot!==undefined)return {...base,label:correct?(before.ability==='rot'?'Rotcap claws!':'Zombie attacks!'):'Summon word missed',color:'#71952c',bonus:false};
  if(before.agency && color==='orange') {
    const gain=((after.agencyOrange || 0)-(before.agencyOrange || 0))/Math.max(1,before.combatDivisor || 1);
    return {...base,label:gain>0?`Power +${combatNumber(gain)}`:'Entered · no bonus',color:'#fdba74',bonus:gain>0};
  }
  if(before.agency && (color==='red' || color==='gold')) {
    const field=color==='red'?'agencyPower':'agencySpecial';
    const cost=(before.agencyCharge ?? AGENCY_CHARGE)[color==='red'?'power':'special'];
    const start=before[field] || 0, end=after[field] || 0;
    if (end>start) {
      const name=color==='red'?'Power':'Special';
      const ready=Math.floor(end/cost)>Math.floor(start/cost);
      return {...base,label:`${name} ${ready?'ready':`charge +${end-start}`}`,color:color==='red'?'#fda4af':'#fde047',bonus:true};
    }
  }
  if (!correct) return { ...base, label: "Entered · no bonus", color: "#94a3b8", bonus: false };
  if (before.agency && color==='green') return {...base,label:'Perfect word',color:'#86efac',bonus:false};
  if(before.ability==='rot' && color==='blue') {
    const trigger=!before.balanced || before.balancedRandomColors || issued.trigger;
    return {...base,label:trigger?'Rotcap summoned!':'Perfect word',color:'#7dd3fc',bonus:Boolean(trigger)};
  }
  if (color === "gold") return { ...base, label: "Special charged!", color: "#fde047", bonus: true };
  if (before.balanced) {
    if(!before.balancedRandomColors && (color==='blue' || color==='green')) {
      const gain=color==='blue'?(after.balancedGuard || 0)-(before.balancedGuard || 0):(after.dodgeBank || 0)-(before.dodgeBank || 0);
      return {...base,label:gain>0?`${color==='blue'?'Block':'Dodge'} ready`:'Perfect word',color:color==='blue'?'#7dd3fc':'#86efac',bonus:gain>0};
    }
    if(color==='orange' && before.ability==='cleric') {
      const gain=(after.balancedHealingDeposit || 0)-(before.balancedHealingDeposit || 0);
      return {...base,label:gain>0?`Prayer pool +${combatNumber(gain)}`:'Perfect word',color:'#facc15',bonus:gain>0};
    }
    if (color === "blue") return { ...base, label: "Block ready", color: "#7dd3fc", bonus: true };
    if (color === "red" || color === "orange") {
      const gain = color === "red" ? (after.balancedCritBonus || 0) - (before.balancedCritBonus || 0) :
        (after.balancedOrangePower || 0) - (before.balancedOrangePower || 0);
      return { ...base, label: gain > 0 ? `${color === "red" ? "Crit" : "Power"} +${color === "red" ? Number((gain * 100).toFixed(2)) : combatNumber(gain)}${color === "red" ? "%" : ""}` : "Perfect word",
        color: color === "red" ? "#fda4af" : "#fdba74", bonus: gain > 0 };
    }
    return { ...base, label: "Perfect word", color: "#86efac", bonus: false };
  }
  if (color === "blue") {
    const gain = after.shield - before.shield;
    return { ...base, label: gain ? "Block ready" : "Block full", color: "#7dd3fc", bonus: gain > 0 };
  }
  if (color === "orange") return { ...base, label: "Power +10%", color: "#fdba74", bonus: true };
  if (color === "red") {
    const gain = Math.round((after.red - before.red) * 100);
    return { ...base, label: gain ? `Crit +${gain}%` : "Crit full", color: "#fda4af", bonus: gain > 0 };
  }
  if (color === "green") return { ...base, label: "+4% per next perfect word", color: "#86efac", bonus: true };
  const growth = Math.round((after.growth - before.growth) * 100);
  if (growth > 0) return { ...base, label: `Power +${growth}%`, color: "#86efac", bonus: true };
  return { ...base, label: "Perfect word", color: "#86efac", bonus: false };
}

import React from 'react';
import {CombatAnimation} from './combatAnimation';
import {TypingBossPlayer} from './types';
export function sleepPose(player:Pick<TypingBossPlayer,'sleeping'|'sleepAt'>):CombatAnimation|undefined {
  return player.sleeping?{state:'defeated',id:`sleep:${player.sleepAt}`,at:player.sleepAt || 0,duration:0}:undefined;
}
export default function SleepStatus(){return <span className="rot-sleep-status" role="status" aria-label="Asleep — keep typing to wake up">Zzz</span>;}

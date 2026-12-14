import React from 'react';
import {expect, jest, test} from '@jest/globals';
import {render} from '@testing-library/react';
import * as combatCharacter from './CombatCharacter';
import {BattleScene} from './TypingBossApp';
import {applySessionPatch} from './sessionPatch';
import {TypingBossSessionSnapshot} from './types';

jest.mock('react-router-dom', () => ({Link:'a'}), {virtual:true});

test.each(['host','player'])('one dodge only updates affected sprites in the %s scene', (role:string) => {
  jest.useFakeTimers('modern');
  jest.setSystemTime(1000);
  const sprite = jest.spyOn(combatCharacter,'default');
  try {
    const session = {
      id:'bossABC', mode:'proportional', status:'active', agency:true, serverNow:1000,
      boss:{id:'emberWhelp', name:'Boss', hp:3000, maxHp:3000},
      players:Array.from({length:30}, (_,slot) => ({
        code:`hero${slot}`, name:`Hero ${slot}`, classId:slot===0?'paladin':'cleric',
        hp:100, maxHp:100, defeated:false, attackProgress:0,
        agency:{slot, position:{x:30+slot,y:74}, stepsRemaining:3},
      })),
      projectiles:[{id:'melee', source:'hero0', target:'hero1', kind:'damage', moveId:'weak',
        startedAt:900, impactAt:1400, result:'pending'}],
    } as TypingBossSessionSnapshot;
    const ownCode=role==='player'?'hero0':undefined;
    const view=render(<BattleScene session={session} ownCode={ownCode}/>);
    const initialMelee=sprite.mock.calls.find(([props])=>props.meleeTravel)?.[0].meleeTravel;
    expect(initialMelee).toBeDefined();
    sprite.mockClear();

    const dodge=applySessionPatch(session,{revision:2, positions:[[5,4100,7400,2]]});
    view.rerender(<BattleScene session={dodge} ownCode={ownCode}/>);
    expect(sprite).toHaveBeenCalledTimes(1);
    expect(sprite.mock.calls[0][0].meleeTravel).toBeUndefined();
    sprite.mockClear();

    const targetDodge=applySessionPatch(dodge,{revision:3, positions:[[1,3700,7400,2]]});
    view.rerender(<BattleScene session={targetDodge} ownCode={ownCode}/>);
    expect(sprite).toHaveBeenCalledTimes(2);
    const updatedMelee=sprite.mock.calls.find(([props])=>props.meleeTravel)?.[0].meleeTravel;
    expect(updatedMelee?.x).toBeGreaterThan(initialMelee!.x);
    view.unmount();
  } finally {
    sprite.mockRestore();
    jest.useRealTimers();
  }
});

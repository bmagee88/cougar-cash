import React from 'react';
import {act,fireEvent,render,screen} from '@testing-library/react';
import {ContinuousTyping} from './ContinuousBattle';
import {DragonPortrait} from './TypingPortrait';
import DragonCombatSprite from './DragonCombatSprite';
import {collectCombatAnimations} from './combatAnimation';
import {createTypingState} from './proportionalRules';
import {submitTypingBossWords} from './api';
import {ROT_ACTIONS,RotAttack} from './rotRules';
import RotcapSprites from './RotcapSprites';
import {ProjectileMotion} from './ProjectileMotion';
import {selectDragonCombatAnimation} from './useDragonCombatAnimation';
import {TypingBossProjectile} from './types';
declare const test:any,expect:any,jest:any,beforeEach:any;
jest.mock('./api');
beforeEach(()=>{(submitTypingBossWords as any).mockImplementation(async(_id:any,_auth:any,words:any[])=>({nextWord:words[words.length-1][0]+1}));});
const player={code:'hero',name:'Hero',classId:'barbarian',color:'red',hp:100,maxHp:100,defeated:false} as any;
test('sleep uses a held KO pose but leaves typing enabled and all letters teal without bonus triggers',async()=>{
  const state=createTypingState(123,'barbarian');Object.assign(state,{wordProtocol:1,sleepTurns:1,sleepAt:Date.now(),issuedWords:Array.from({length:14},(_,index)=>({index,text:'cat',color:index===1?'gold':'blue',ticket:'a'.repeat(32)}))});
  render(<ContinuousTyping sessionId="bossTest" credentials={{code:'hero',playerToken:'x'}} state={state} active profile={{player,events:[]}}/>);
  const input=screen.getByRole('textbox') as HTMLInputElement;
  expect(input.disabled).toBe(false);
  expect(screen.getByTestId('combat-character').getAttribute('data-animation')).toBe('defeated');
  expect(screen.queryByText('KO')).toBeNull();
  for(const word of screen.getAllByTestId('typing-word')){
    expect(word.getAttribute('data-trigger')).toBe('false');
    for(const letter of Array.from(word.querySelectorAll('span:not([data-testid])')))if(letter.textContent?.trim())expect((letter as HTMLElement).style.color).toBe('rgb(45, 212, 191)');
  }
  await act(async()=>{for(let i=0;i<12;i++)for(const key of i===11?'cat':'cat ')fireEvent.keyDown(input,{key});});
  expect(screen.queryByText('Asleep · finish this attack to wake up')).toBeNull();
  expect(screen.getByText(/Stored letters 47/)).toBeTruthy();
  expect(input.disabled).toBe(false);
  expect(screen.getByTestId('combat-character').getAttribute('data-animation')).toBe('idle');
  expect(screen.queryByText('Special charged!')).toBeNull();
});
test.each([0,1])('Kraken form %s explicitly uses the ocean profile background', (stage:number)=>{
  render(<DragonPortrait boss={{id:'kraken',name:'Young Kraken',formStage:stage,hp:100,maxHp:100,color:'teal',glow:'teal'} as any} events={[]}/>);
  const portrait=screen.getByTestId('dragon-portrait');
  expect(portrait.getAttribute('data-boss-id')).toBe('kraken');
  expect((portrait.querySelector('.portrait-scenery') as HTMLElement).style.backgroundImage).toContain('kraken-concept-v1/background.png');
  expect((portrait.querySelector('.portrait-scenery') as HTMLElement).style.backgroundImage).not.toContain('wyrm');
});
test.each(Object.keys(ROT_ACTIONS))('Lady of Rot routes %s into its own action row',(kind:RotAttack)=>{
  const now=Date.now(),shot={id:'cast',source:'boss',target:'hero',kind:'boss',bossId:'ladyOfRot',bossAttack:kind,moveId:'weak',moveLabel:kind,startedAt:now,impactAt:now+1000,resolvedAt:null,result:'pending',amount:null} as any;
  const event=collectCombatAnimations([shot]).get('boss')![0];
  expect(event.rotAttack).toBe(kind);expect(event.duration).toBe(ROT_ACTIONS[kind].duration);
  render(<DragonCombatSprite bossId="ladyOfRot" width={300} glow="teal" pose={{...event,action:event}}/>);
  expect(screen.getByTestId('rot-sprite').getAttribute('data-row')).toBe(String(ROT_ACTIONS[kind].row));
});
test('Lady of Rot has separate critical hurt and held defeat rows',()=>{
  const view=render(<DragonCombatSprite bossId="ladyOfRot" width={300} glow="teal" pose={{state:'hit',hurtTier:'critical',id:'hit',at:Date.now(),duration:1000}}/>);
  expect(screen.getByTestId('rot-sprite').getAttribute('data-row')).toBe('10');
  view.rerender(<DragonCombatSprite bossId="ladyOfRot" width={300} glow="teal" pose={{state:'defeated',id:'down',at:0,duration:0}}/>);
  expect(screen.getByTestId('rot-sprite').getAttribute('data-row')).toBe('11');
  expect((document.querySelector('.rot-frames') as HTMLElement).style.backgroundPositionX).toBe('100%');
});

test('Rotcap hit reactions select their atlas rows without displaying a health bar',()=>{
  const now=Date.now();
  render(<RotcapSprites summons={(['basic','power','critical'] as const).map((tier,slot)=>({slot,hp:10,maxHp:20,alive:true,changedAt:now-2000,hurt:{tier,at:now,id:tier}}))}
    origin={{x:80,y:52}} clock={{current:0}}/>);
  expect(screen.queryByRole('progressbar')).toBeNull();
  for(const [slot,tier] of ['basic','power','critical'].entries()) {
    const sprite=screen.getByRole('img',{name:`Rotcap ${slot+1}`});
    expect(sprite.getAttribute('data-rotcap-pose')).toBe(tier);
    expect((sprite.querySelector('i') as HTMLElement).style.backgroundPositionY).toBe(`${slot*50}%`);
  }
});

test('carryover damage is shown at Lady of Rot and plays her hit pose during an attack',()=>{
  const now=Date.now();
  const shot:TypingBossProjectile={id:'overflow',source:'hero',target:'boss',kind:'damage',bossId:'ladyOfRot',moveLabel:'Quick attack',moveId:'weak',
    amount:7,rotcapAbsorbed:3,rotcapGuardSlot:0,result:'hit',startedAt:now-700,impactAt:now,resolvedAt:now};
  render(<ProjectileMotion projectile={shot} from={{x:40,y:68}} to={{x:65,y:62}} hitPoint={{x:80,y:55}}
    art={null} serverOffset={0} showRotcapImpact/>);
  expect(screen.getByTestId('rotcap-damage').style.left).toBe('65%');
  expect(screen.getByText('−700').style.left).toBe('80%');
  const cast:TypingBossProjectile={...shot,id:'cast',source:'boss',target:'hero',kind:'boss',bossAttack:'claw',rotcapAbsorbed:undefined,rotcapGuardSlot:undefined,
    startedAt:now-100,impactAt:now+1000,result:'pending',resolvedAt:null,amount:null};
  const events=collectCombatAnimations([cast,shot]).get('boss')!;
  expect(selectDragonCombatAnimation(events,undefined,now).state).toBe('hit');
  const shielded=collectCombatAnimations([cast,{...shot,amount:0}]).get('boss')!;
  expect(selectDragonCombatAnimation(shielded,undefined,now).state).toBe('weakAttack');
});

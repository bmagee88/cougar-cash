import React from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {AgencyArea, AgencyMenu, AgencyMeters} from './AgencyBattleUI';
import {sendAgencyCommand} from './api';
import {TypingBossSessionSnapshot} from './types';

declare const test:any, expect:any, jest:any;
jest.mock('./api');

const room={id:'bossABC',agency:true,status:'active',boss:{id:'infernalDragon'},players:[
  {code:'self',name:'Ash',classId:'cleric',hp:100,maxHp:100,agency:{position:{x:32,y:70}}},
  {code:'ally',name:'Briar',classId:'paladin',hp:20,maxHp:100,agency:{position:{x:40,y:70}}},
]} as TypingBossSessionSnapshot;
const credentials={playerToken:'a'.repeat(64)};

test('Agency menu previews targets with Up and Down and only submits on Enter',async()=>{
  const send=sendAgencyCommand as any;
  const preview=jest.fn();
  send.mockClear().mockResolvedValue({ok:true});
  const view=render(<AgencyMenu session={room} credentials={credentials} actor={{power:24,special:39}} player={room.players[0]} enabled settling={false} onTargetPreview={preview}/>);
  expect((screen.getByRole('button',{name:/^Attack/}) as HTMLButtonElement).disabled).toBe(false);
  expect((screen.getByRole('button',{name:/Power attack/}) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button',{name:/SPECIAL/}) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.keyDown(window,{key:'ArrowLeft'});
  fireEvent.keyUp(window,{key:'ArrowLeft'});
  await waitFor(()=>expect(send).toHaveBeenCalledWith(room.id,credentials,{kind:'move',direction:'left'}));

  view.rerender(<AgencyMenu session={room} credentials={credentials} actor={{power:24,special:40}} player={room.players[0]} enabled settling={false} onTargetPreview={preview}/>);
  fireEvent.keyDown(window,{key:'d'});
  fireEvent.keyDown(window,{key:'Enter'});
  expect(screen.getByText('Choose who to heal')).toBeTruthy();
  expect(preview).toHaveBeenLastCalledWith('self');
  fireEvent.keyDown(window,{key:'f'});
  expect(preview).toHaveBeenLastCalledWith('self');
  fireEvent.keyDown(window,{key:'ArrowDown'});
  expect(preview).toHaveBeenLastCalledWith('ally');
  expect(send).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window,{key:'Enter'});
  await waitFor(()=>expect(send).toHaveBeenCalledWith(room.id,credentials,{kind:'select',move:'special',targetCode:'ally'}));
});

test('Paladin targeting only offers heroes without an active Paladin shield',()=>{
  const player=room.players[1];
  const shielded={...room,players:[{...room.players[0],paladinShielded:true},player]};
  render(<AgencyMenu session={shielded} credentials={credentials} actor={{power:0,special:40}} player={player} enabled settling={false}/>);
  fireEvent.click(screen.getByRole('button',{name:/SPECIAL/}));
  expect(screen.getByText('Choose who to shield')).toBeTruthy();
  expect(screen.queryByRole('button',{name:/Ash/})).toBeNull();
  expect(screen.getByRole('button',{name:/Briar/})).toBeTruthy();
});

test('player arrows take one step per press and stop sending movement when the allowance is empty',async()=>{
  const send=sendAgencyCommand as any;
  send.mockClear().mockResolvedValue({ok:true});
  const player=room.players[0];
  const props={session:room,credentials,actor:{power:0,special:0},enabled:true,settling:false};
  const view=render(<AgencyMenu {...props} player={{...player,agency:{...player.agency!,stepsRemaining:1}}}/>);
  expect(screen.getByRole('status').textContent).toContain('Steps left 1 / 3');
  fireEvent.keyDown(window,{key:'ArrowRight'});
  fireEvent.keyDown(window,{key:'ArrowRight',repeat:true});
  fireEvent.keyUp(window,{key:'ArrowRight'});
  await waitFor(()=>expect(send).toHaveBeenCalledTimes(1));
  view.rerender(<AgencyMenu {...props} player={{...player,agency:{...player.agency!,stepsRemaining:0}}}/>);
  fireEvent.keyDown(window,{key:'ArrowLeft'});
  expect(send).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status').textContent).toContain('Refills when the boss locks the next oval');
});

test('the boss can aim by ESDF and all screens show the same oval once locked',async()=>{
  const send=sendAgencyCommand as any, host={hostToken:'host-secret'};
  let finishMove:()=>void=()=>{};
  send.mockClear().mockResolvedValue({ok:true});
  send.mockImplementationOnce(()=>new Promise<void>(resolve=>{finishMove=resolve;}));
  const draft={...room,boss:{...room.boss,agencyAim:{x:32,y:73,rx:8,ry:10,locked:false,move:'weak' as const}}};
  const view=render(<><AgencyMenu session={draft} credentials={host} actor={{power:0,special:0}} enabled settling={false}/>
    <AgencyArea session={draft} host/><AgencyArea session={draft} host={false}/></>);
  expect(screen.getAllByTestId('agency-aim-area')).toHaveLength(1);
  fireEvent.keyDown(window,{key:'e'});
  fireEvent.keyUp(window,{key:'e'});
  await waitFor(()=>expect(send).toHaveBeenCalledWith(room.id,host,{kind:'move',direction:'up'}));
  fireEvent.keyDown(window,{key:'Enter'});
  expect(send).toHaveBeenCalledTimes(1);
  finishMove();
  await waitFor(()=>expect(send).toHaveBeenCalledWith(room.id,host,{kind:'confirm'}));
  const locked={...draft,boss:{...draft.boss,agencyAim:{...draft.boss.agencyAim,locked:true}}};
  view.rerender(<><AgencyArea session={locked} host/><AgencyArea session={locked} host={false}/></>);
  expect(screen.getAllByTestId('agency-aim-area').map(oval=>oval.getAttribute('cy'))).toEqual(['73','73']);
});

test('the boss can choose Power at 25 red letters while Special still needs 40 yellow letters',()=>{
  render(<AgencyMenu session={room} credentials={{hostToken:'host-secret'}} actor={{power:25,special:39}} enabled settling={false}/>);
  expect((screen.getByRole('button',{name:/Power attack/}) as HTMLButtonElement).disabled).toBe(false);
  expect((screen.getByRole('button',{name:/SPECIAL/}) as HTMLButtonElement).disabled).toBe(true);
});

test('three red letters fill 3 of 25 by default and custom costs control move availability',()=>{
  render(<AgencyMeters actor={{power:3,special:0}}/>);
  expect(screen.getByRole('progressbar',{name:'Power meter'}).getAttribute('aria-valuetext')).toBe('3 of 25 letters');
  expect(screen.getByRole('progressbar',{name:'Special meter'}).getAttribute('aria-valuetext')).toBe('0 of 40 letters');
  render(<AgencyMenu session={{...room,agencyCharge:{power:3,special:8}}} credentials={credentials} actor={{power:3,special:7}} enabled settling={false}/>);
  expect((screen.getByRole('button',{name:/Power attack/}) as HTMLButtonElement).disabled).toBe(false);
  expect((screen.getByRole('button',{name:/SPECIAL/}) as HTMLButtonElement).disabled).toBe(true);
});

test('charge bars use independent letter totals and show progress toward stacked charges',()=>{
  render(<AgencyMeters actor={{power:175,special:50,agencyCharge:{power:70,special:100}}} profile/>);
  const power=screen.getByRole('progressbar',{name:'Power meter'});
  expect(power.getAttribute('aria-valuetext')).toBe('2 ready, 35 of 70 toward next');
  expect(power.querySelector('b')?.style.width).toBe('50%');
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByRole('progressbar',{name:'Special meter'}).getAttribute('aria-valuenow')).toBe('50');
});

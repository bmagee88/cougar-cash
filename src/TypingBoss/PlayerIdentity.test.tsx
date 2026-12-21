import React from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import TypingBossApp from './TypingBossApp';
import {createTypingBossParticipant, verifyTypingBossParticipant} from './api';
import {saveCredential} from './credentials';
import {readDeviceNickname} from './joinNames';
import {createTypingState} from './proportionalRules';
import {TypingBossSessionSnapshot} from './types';

declare const test: any, expect: any, jest: any;

jest.mock('react-router-dom', () => {
  const {TextEncoder, TextDecoder} = require('util');
  Object.assign(globalThis, {TextEncoder, TextDecoder});
  // CRA's Jest resolver needs the CommonJS entry for the React Router 7 exports.
  return require('../../node_modules/react-router/dist/development/index.js');
}, {virtual:true});
jest.mock('./BattleMusic', () => () => null);
jest.mock('./api');

test('a live boss rename follows its player into a later character select and join', async () => {
  let stream: EventTarget | undefined;
  const originalEventSource = window.EventSource;
  Object.defineProperty(window, 'EventSource', {configurable:true, writable:true, value:class extends EventTarget {
    constructor() { super(); stream = this; }
    close() {}
  }});
  const room = {
    id:'bossABC', mode:'proportional', revision:1, status:'setup', serverNow:Date.now(), expiresAt:new Date(Date.now()+60000).toISOString(),
    boss:{id:'infernalDragon', name:'Dragon', hp:200, maxHp:200},
    typing:createTypingState(123,'cleric'), projectiles:[], log:[],
    players:[
      {code:'hero1', classId:'cleric', name:'CalmFox', hp:100, maxHp:100},
      {code:'hero2', classId:'rogue', name:'BraveOtter', hp:100, maxHp:100},
    ],
  } as TypingBossSessionSnapshot;
  const token = 'a'.repeat(64);
  const play = (entry:string) => render(<MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/typing-boss/*" element={<TypingBossApp/>}/>
  </Routes></MemoryRouter>);
  const send = (type:string, data:unknown) => act(()=>{
    stream?.dispatchEvent(new MessageEvent(type,{data:JSON.stringify(data)}));
  });

  try {
    window.localStorage.clear();
    saveCredential(room.id,'player',token,room.expiresAt);
    (verifyTypingBossParticipant as any).mockResolvedValue({code:'hero1',session:room});
    const view = play('/typing-boss/play/bossABC');
    await waitFor(()=>expect(stream).toBeDefined());
    send('session',room);
    expect(screen.getByRole('button',{name:/You.*CalmFox.*Battle menu/})).toBeTruthy();

    send('patch',{revision:2,players:[{code:'hero1',name:'Mint Owl',nicknameUpdatedAt:200}]});
    expect(screen.getByRole('button',{name:/You.*Mint Owl.*Battle menu/})).toBeTruthy();
    send('patch',{revision:3,players:[{code:'hero2',name:'Other Owl',nicknameUpdatedAt:300}]});
    expect(readDeviceNickname()).toBe('Mint Owl');
    view.unmount();

    (createTypingBossParticipant as any).mockRejectedValue(new Error('Test join complete'));
    play('/typing-boss/join?session=bossDEF');
    expect(screen.getByText('Mint Owl')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Join the battle'}));
    await screen.findByText('Test join complete');
    expect(createTypingBossParticipant).toHaveBeenCalledWith('bossDEF','Mint Owl','cleric');
  } finally {
    window.EventSource = originalEventSource;
    window.localStorage.clear();
  }
});

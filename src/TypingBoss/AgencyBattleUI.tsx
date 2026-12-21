import React, {useEffect, useRef, useState} from 'react';
import {sendAgencyCommand} from './api';
import {AGENCY_BOUNDS, AGENCY_CHARGE, AGENCY_MOVES, AGENCY_STEPS, AGENCY_STEP_MS, agencySupportKind} from './agencyRules';
import {AgencyActor, AgencyCommand, AgencyDirection, AgencyMove, TypingBossCredentials, TypingBossPlayer, TypingBossSessionSnapshot} from './types';
import './agencyBattle.css';

const MOVES: AgencyMove[] = ['weak','strong','special'];
const AIM_KEYS: Record<string, AgencyDirection> = {e:'up',s:'left',d:'down',f:'right'};
const MOVE_KEYS: Record<string, AgencyDirection> = {ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right'};

export function AgencyMeters({actor,profile=false}:{actor?:Pick<AgencyActor,'power'|'special'|'agencyCharge'>;profile?:boolean}) {
  if (!actor) return null;
  return <div className={`agency-meters${profile?' agency-meters-profile':''}`}>
    {(['power','special'] as const).map(type=>{
      const charge=actor[type] || 0, cost=(actor.agencyCharge ?? AGENCY_CHARGE)[type];
      const full=Math.floor(charge/cost), remainder=charge%cost, fill=Math.min(100,charge/cost*100);
      const progress=full ? `${full} ready${remainder ? `, ${remainder} of ${cost} toward next` : ''}` : `${charge} of ${cost} letters`;
      const name=type==='power'?'Power':'Special';
      return <div key={type} className={`agency-meter agency-${type}`} data-ready={full>0}>
        {full>1 && <span className="agency-charge-count" aria-hidden="true">{full}</span>}
        <div className="agency-meter-track" role="progressbar" aria-label={`${name} meter`} aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={fill} aria-valuetext={progress} title={`${name} · ${progress}`}>
          <i style={{width:`${fill}%`}}/>
          {full>0 && remainder>0 && <b style={{width:`${remainder/cost*100}%`}}/>}
        </div>
      </div>;
    })}
  </div>;
}

export function AgencyArea({session,host}:{session:TypingBossSessionSnapshot;host:boolean}) {
  if (!session.agency || session.status!=='active') return null;
  const aim=session.boss.agencyAim;
  const {left,right,top,bottom}=AGENCY_BOUNDS;
  return <svg className="agency-arena-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
    data-testid="agency-arena-overlay">
    <rect className="agency-walk-area" x={left} y={top} width={right-left} height={bottom-top} rx="1" vectorEffect="non-scaling-stroke"/>
    {aim && (host || aim.locked) && <ellipse className="agency-aim-area" data-testid="agency-aim-area" data-move={aim.move} data-locked={aim.locked}
      cx={aim.x} cy={aim.y} rx={aim.rx} ry={aim.ry} vectorEffect="non-scaling-stroke"/>}
  </svg>;
}

export function AgencyMenu({session,credentials,actor,player,enabled,settling,onTargetPreview}:{session:TypingBossSessionSnapshot;credentials:TypingBossCredentials;
  actor:Pick<AgencyActor,'power'|'special'|'agencyCharge'>;player?:TypingBossPlayer;enabled:boolean;settling:boolean;onTargetPreview?:(code?:string)=>void}) {
  const host=Boolean(credentials.hostToken), aim=host && session.boss.agencyAim && !session.boss.agencyAim.locked;
  const [moveIndex,setMoveIndex]=useState(0), [choosingTarget,setChoosingTarget]=useState(false), [targetCode,setTargetCode]=useState<string>();
  const [error,setError]=useState(''), [waiting,setWaiting]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const targetList=useRef<HTMLDivElement>(null), selectedRow=useRef<HTMLButtonElement>(null);
  const sending=useRef<AgencyCommand['kind']|null>(null);
  const queuedCommand=useRef<AgencyCommand|null>(null);
  const queuedSteps=useRef<AgencyDirection[]>([]);
  const held=useRef<{key:string;timer:number}|null>(null);
  const input=useRef<(event:KeyboardEvent)=>void>(()=>{});
  const support=agencySupportKind(player?.classId,session.teamMode);
  const now=session.serverNow || Date.now();
  const targets=session.players.filter(member=>!member.timedOut && !(Number(member.consumedUntil)>now) &&
    (support!=='buff' || !member.paladinShielded) &&
    (support==='resurrect' ? member.hp<=0 : member.hp>0));
  const picked=targets.find(member=>member.code===targetCode);
  const stepsRemaining=player?.agency?.stepsRemaining ?? AGENCY_STEPS;
  const costs=session.agencyCharge ?? AGENCY_CHARGE;
  const available=[true,actor.power>=costs.power,actor.special>=costs.special];
  const ready=enabled && !settling;
  const previewCode=ready && choosingTarget ? picked?.code : undefined;

  useEffect(()=>{onTargetPreview?.(previewCode);},[onTargetPreview,previewCode]);
  useEffect(()=>()=>onTargetPreview?.(),[onTargetPreview]);
  useEffect(()=>{if(choosingTarget)root.current?.focus({preventScroll:true});},[choosingTarget]);
  useEffect(()=>{
    if (!previewCode || !targetList.current || !selectedRow.current) return;
    const list=targetList.current, viewport=list.getBoundingClientRect(), row=selectedRow.current.getBoundingClientRect();
    if (row.top<viewport.top) list.scrollTop+=row.top-viewport.top;
    else if (row.bottom>viewport.bottom) list.scrollTop+=row.bottom-viewport.bottom;
  },[previewCode]);

  async function send(command:AgencyCommand) {
    if (!ready) return;
    if (command.kind==='move' && !host && stepsRemaining===0) return;
    if (sending.current) {
      if (sending.current==='move') {
        if (command.kind!=='move') {
          queuedSteps.current=[];
          queuedCommand.current=command;
        } else if (!host && !queuedCommand.current && queuedSteps.current.length<AGENCY_STEPS-1) {
          queuedSteps.current.push(command.direction);
        }
      }
      return;
    }
    sending.current=command.kind;
    if (command.kind!=='move') { setWaiting(true); setError(''); }
    try { await sendAgencyCommand(session.id,credentials,command); }
    catch (cause) { if (command.kind!=='move') setError(cause instanceof Error ? cause.message : 'Could not select the attack.'); }
    finally {
      sending.current=null;
      if (command.kind!=='move') setWaiting(false);
      const next=queuedCommand.current;
      queuedCommand.current=null;
      if (next) void moveRef.current(next);
      else {
        const direction=queuedSteps.current.shift();
        if (direction) void moveRef.current({kind:'move',direction});
      }
    }
  }

  const moveRef=useRef(send);
  moveRef.current=send;
  function releaseKey() {
    if (held.current) window.clearInterval(held.current.timer);
    held.current=null;
  }
  function walk(key:string,direction:AgencyDirection) {
    if (held.current?.key===key) return;
    releaseKey();
    const step=()=>{void moveRef.current({kind:'move',direction});};
    step();
    held.current={key,timer:window.setInterval(step,AGENCY_STEP_MS)};
  }
  function select(index:number) {
    if (!available[index] || !ready) return;
    releaseKey();
    queuedSteps.current=[];
    setMoveIndex(index);
    if (!host && MOVES[index]==='special' && support) {
      setTargetCode((targets.find(member=>member.code===player?.code) || targets[0])?.code);
      setChoosingTarget(true);
    } else void send({kind:'select',move:MOVES[index]});
  }

  input.current=event=>{
    if (!ready || event.ctrlKey || event.altKey || event.metaKey ||
      (event.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable=true], [role=dialog]')) return;
    if (event.key==='Enter' && (event.target as HTMLElement | null)?.closest?.('button')) return;
    const direction=AIM_KEYS[event.key.toLowerCase()], movement=MOVE_KEYS[event.key];
    if (choosingTarget) {
      const vertical=movement || direction;
      if (!vertical && !['Enter','Escape'].includes(event.key)) return;
      event.preventDefault();
      if (event.key==='Escape') setChoosingTarget(false);
      else if (event.key==='Enter' && !event.repeat && picked) void send({kind:'select',move:'special',targetCode:picked.code});
      else if (vertical==='up' || vertical==='down') {
        const index=picked ? targets.indexOf(picked)+(vertical==='up'?-1:1) : 0;
        setTargetCode(targets[Math.max(0,Math.min(targets.length-1,index))]?.code);
      }
      return;
    }
    if (!direction && !(movement && !host) && !['Enter','Escape'].includes(event.key)) return;
    event.preventDefault();
    if (aim && direction) { walk(event.key,direction); return; }
    if (!host && movement) {
      if (!event.repeat) void send({kind:'move',direction:movement});
      return;
    }
    if (event.repeat) return;
    if (event.key==='Escape') {
      releaseKey();
      if (aim) void send({kind:'cancel'});
    } else if (event.key==='Enter') {
      releaseKey();
      if (aim) void send({kind:'confirm'});
      else select(moveIndex);
    } else if (direction) {
      const step=direction==='up' || direction==='left' ? -1 : 1;
      for (let offset=1; offset<=MOVES.length; offset++) {
        const index=(moveIndex+step*offset+MOVES.length)%MOVES.length;
        if (available[index]) { setMoveIndex(index); break; }
      }
    }
  };

  useEffect(()=>{
    if (!ready) return;
    root.current?.focus({preventScroll:true});
    const onKey=(event:KeyboardEvent)=>input.current(event);
    const onUp=(event:KeyboardEvent)=>{if(held.current?.key===event.key)releaseKey();};
    window.addEventListener('keydown',onKey);
    window.addEventListener('keyup',onUp);
    window.addEventListener('blur',releaseKey);
    return ()=>{releaseKey();queuedCommand.current=null;queuedSteps.current=[];window.removeEventListener('keydown',onKey);window.removeEventListener('keyup',onUp);window.removeEventListener('blur',releaseKey);};
  },[ready]);

  return <div className="agency-menu typing-word-input" ref={root} tabIndex={-1} aria-label="Agency battle commands">
    {settling ? <p role="status">Releasing attack…</p> : aim ? <>
      <strong>Aim {AGENCY_MOVES[session.boss.agencyAim!.move].release}</strong>
      <p>ESDF moves the oval. Enter locks it.</p>
      <div className="agency-actions">
        {Object.entries(AIM_KEYS).map(([key,direction])=><button key={key} type="button" disabled={!ready}
          onClick={()=>void send({kind:'move',direction})} aria-label={`Aim ${direction}`}>{key.toUpperCase()}</button>)}
        <button type="button" disabled={!ready || waiting} onClick={()=>void send({kind:'confirm'})}>Lock area</button>
        <button type="button" disabled={!ready || waiting} onClick={()=>void send({kind:'cancel'})}>Back</button>
      </div>
    </> : choosingTarget ? <>
      <strong>{support==='heal'?'Choose who to heal':support==='buff'?'Choose who to shield':'Choose who to revive'}</strong>
      <div className="agency-targets" role="group" aria-label="Eligible teammates" ref={targetList}>
        {targets.map(member=><button key={member.code} ref={member===picked?selectedRow:undefined} type="button" aria-current={member===picked} disabled={!ready || waiting}
          onClick={()=>{setTargetCode(member.code);void send({kind:'select',move:'special',targetCode:member.code});}}>{member.name}{member.code===player?.code?' (you)':''} · {member.hp}/{member.maxHp} HP</button>)}
      </div>
      <p>{targets.length?'↑ / ↓ to highlight · Enter to select':'No eligible teammates'}</p>
      <button type="button" onClick={()=>setChoosingTarget(false)}>Back</button>
    </> : <>
      <div className="agency-commands">
        {MOVES.map((move,index)=><button key={move} type="button" data-move={move} aria-current={index===moveIndex}
          disabled={!ready || waiting || !available[index]} onClick={()=>select(index)}>
          <span>{AGENCY_MOVES[move].label}</span><small>{AGENCY_MOVES[move].words} words</small>
        </button>)}
      </div>
      <p>{host?'ESDF to choose · Enter to aim':'Tap an arrow key to step · ESDF to choose · Enter to select'}</p>
      {host && !!session.boss.agencyCarry && <p aria-live="polite">Carried damage {Math.round(session.boss.agencyCarry)}</p>}
    </>}
    {!host && <p role="status">Steps left {stepsRemaining} / {AGENCY_STEPS}{stepsRemaining===0?' · Refills when the boss locks the next oval':''}</p>}
    {error && <p role="alert" className="agency-command-error">{error}</p>}
  </div>;
}

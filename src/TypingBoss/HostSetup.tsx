import React from 'react';
import {Alert,Button,TextField} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import WavesIcon from '@mui/icons-material/Waves';
import TerrainIcon from '@mui/icons-material/Terrain';
import ForestIcon from '@mui/icons-material/Forest';
import RotScenery,{ROT_SCENERY} from './RotScenery';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import MenuFrame from './MenuFrame';
import {TypingBossId,TypingBossMode} from './types';
import './hostSetup.css';

export interface HostBossChoice {
  id:TypingBossId;name:string;difficulty:string;hp:number;attackIntervalMs:number;color:string;description:string;image:string;
}
export default function HostSetup({bosses,bossId,onBossChange,formStage=0,onFormChange,mode,onModeChange,name,onNameChange,onCreate,busy,error}:{
  formStage?:number;onFormChange?:(stage:number)=>void;
  bosses:HostBossChoice[];bossId:TypingBossId;onBossChange:(id:TypingBossId)=>void;mode:TypingBossMode;
  onModeChange:(mode:TypingBossMode)=>void;name:string;onNameChange:(name:string)=>void;onCreate:()=>void;busy:boolean;error:string;
}) {
  const cleanPortrait=(boss:HostBossChoice)=>boss.id==='emberWhelp'?{...boss,image:`${process.env.PUBLIC_URL || ''}/assets/typing-boss/dragons/ember-whelp-portrait.webp`}:boss;
  const selected=cleanPortrait(bosses.find(boss=>boss.id===bossId) || bosses[0]);
  const kraken=selected.id==='kraken',wyrm=selected.id==='giantSandWyrm';
  const asset=`${process.env.PUBLIC_URL || ''}/assets/typing-boss`;
  const dragonForms=bosses.filter(b=>!['kraken','giantSandWyrm','ladyOfRot'].includes(b.id)).map(cleanPortrait).sort((a,b)=>['emberWhelp','cindermaw','infernalDragon'].indexOf(a.id)-['emberWhelp','cindermaw','infernalDragon'].indexOf(b.id));
  const families=[{id:'dragon',label:'Dragon',Icon:LocalFireDepartmentIcon,forms:dragonForms},
    ...(mode!=='old' && bosses.some(b=>b.id==='ladyOfRot')?[{id:'ladyOfRot',label:'Lady of Rot',Icon:ForestIcon,forms:[bosses.find(b=>b.id==='ladyOfRot')!]}]:[]),
    ...(['kraken','giantSandWyrm'] as TypingBossId[]).filter(id=>mode!=='old'&&bosses.some(b=>b.id===id)).map(id=>{
      const parent=bosses.find(b=>b.id===id)!;
      const names=id==='kraken'?['Tidelet','Stormcoil','Abyssal Kraken']:['Duneling','Dunereaver','Giant Sand Wyrm'];
      const files=id==='kraken'?['tidelet','stormcoil']:['duneling','dunereaver'];
      return {id,label:id==='kraken'?'Kraken':'Sand Wyrm',Icon:id==='kraken'?WavesIcon:TerrainIcon,forms:names.map((name,i)=>({...parent,name,image:i<2?`${asset}/forms/${files[i]}-portrait.webp`:parent.image}))};
    })];
  const activeFamily=selected.id==='ladyOfRot'?'ladyOfRot':kraken?'kraken':wyrm?'giantSandWyrm':'dragon';
  const evolution=kraken||wyrm?families.find(f=>f.id===activeFamily)?.forms[formStage]:selected;

  const arenaStyle={'--dragon-accent':selected.color,...(selected.id==='ladyOfRot'?{'--host-arena-landscape':`url("${ROT_SCENERY.distance}")`}:{}),...(wyrm?{'--host-arena-landscape':`url("${process.env.PUBLIC_URL || ''}/assets/typing-boss/wyrm/desert.webp")`}:{}),...(kraken?{'--host-arena-landscape':`url("${(process.env.PUBLIC_URL || '').replace(/\/$/,'')}/assets/typing-boss/kraken-concept-v1/background.png")`}:{})} as React.CSSProperties;
  return <MenuFrame className="tb-host-setup" backHref="/typing-boss" backLabel="Main menu">
    <header className="tb-host-heading">
      <div><p className="tb-menu-eyebrow"><span/> THE BATTLE BEGINS WITH YOU</p><h1>Set the <em>stage.</em></h1>
        <p className="tb-menu-intro">Choose your boss. Name your battle. Bring your class together.</p></div>
      <span className="tb-host-unlocked"><LockOpenIcon fontSize="small"/> HOST ACCESS UNLOCKED</span>
    </header>
    <div className="tb-host-layout">
      <section className="tb-host-dragon-picker" aria-label="Choose your boss">
        <div className="tb-host-arena" data-boss-id={selected.id} style={arenaStyle}>
          {selected.id==='ladyOfRot' && <><RotScenery/><RotScenery foreground/></>}
          <div className="tb-host-arena-copy"><span className="tb-menu-card-label">YOUR BOSS</span><h2>{evolution?.name || selected.name}</h2>
            <p>{mode==='proportional'?(wyrm?'You are the boss. Your words awaken the sands.':selected.id==='ladyOfRot'?'You are the boss. Your words stir the spores.':selected.id==='kraken'?'You are the boss. Your words command the deep.':'You are the boss. Your words fuel the fire.'):selected.description}</p>
            <span className="tb-host-arena-rule">{mode==='proportional'?'10,000 HP per hero · Attacks powered by typing':`${(selected.hp*100).toLocaleString()} HP · ${Math.round(selected.attackIntervalMs/1000)} second charge`}</span>
          </div>
          <div className="tb-host-dragon-glow"/>
          <img className="tb-host-dragon-art" key={evolution?.name || selected.id} src={evolution?.image || selected.image} style={selected.id==='kraken'?{imageRendering:'auto'}:undefined} alt={evolution?.name || selected.name} draggable={false}/>
          <div className="tb-host-arena-caption">{mode==='proportional'?`THE CLASS VS. THE ${selected.id==='ladyOfRot'?'LADY OF ROT':wyrm?'SAND WYRM':kraken?'KRAKEN':'DRAGON'}`:'THE ORIGINAL CLASSROOM QUEST'}</div>
        </div>
        <div className="tb-host-picker-label"><span className="tb-menu-card-label"><span>01</span> CHOOSE YOUR BOSS</span><span>Choose your opponent.</span></div>
        <div className="tb-host-family-cards">
          {families.map(family=><section key={family.id} className={`tb-host-family-card${family.id===activeFamily?' tb-host-family-selected':''}`} aria-label={`${family.label} evolutions`}>
            <header><span className="tb-host-family-symbol" aria-hidden="true"><family.Icon/></span><div><h3>{family.label}</h3><p>Choose an evolution</p></div></header>
            <div className="tb-host-evolutions">{family.forms.map((boss,index)=>{
              const active=family.id===activeFamily&&(family.id==='dragon'||family.id==='ladyOfRot'?bossId===boss.id:formStage===index);
              return <button key={boss.name} type="button" className="tb-host-evolution" aria-label={boss.name} aria-pressed={active} disabled={busy} onClick={()=>{onBossChange(boss.id);if(family.id!=='dragon')onFormChange?.(family.id==='ladyOfRot'?2:index);}}>
                <img src={boss.image} alt="" draggable={false}/><span><small>{['Child','Juvenile','Adult'][family.id==='ladyOfRot'?2:family.id==='dragon'?['emberWhelp','cindermaw','infernalDragon'].indexOf(boss.id):index]}</small><strong>{boss.name}</strong><em>{mode==='old'?boss.difficulty:(family.id==='dragon'?boss.id==='cindermaw':index===1)?'×2 damage':'Normal damage'}{(family.id==='ladyOfRot'||(family.id==='dragon'?boss.id!=='emberWhelp':index>0))?' (uses touch typing)':''}</em></span>
              </button>;
            })}</div>
          </section>)}
        </div>
      </section>
      <form className="tb-host-config" onSubmit={event=>{event.preventDefault();if(name.trim() && !busy)onCreate();}}>
        <span className="tb-menu-card-label"><span>02</span> BUILD YOUR BATTLE</span>
        <h2>Make it yours.</h2><p>A name, a dragon, a room full of heroes.</p>
        <TextField fullWidth label="Game name" value={name} disabled={busy} onChange={event=>onNameChange(event.target.value)} inputProps={{maxLength:64}}/>
        <fieldset className="tb-host-modes"><legend>Battle mode</legend>
          <button type="button" aria-pressed={mode==='proportional'} disabled={busy} onClick={()=>onModeChange('proportional')}>
            <span className="tb-host-mode-dot"/><span><strong>Host vs. players</strong><small>You type as the dragon. The class fights back.</small></span>
          </button>
          <button type="button" aria-pressed={mode==='old'} disabled={busy} onClick={()=>{if(['kraken','giantSandWyrm','ladyOfRot'].includes(bossId))onBossChange('infernalDragon');onModeChange('old');}}>
            <span className="tb-host-mode-dot"/><span><strong>Classic quiz battle</strong><small>Answer questions and use class moves.</small></span>
          </button>
        </fieldset>
        <div className="tb-host-next"><span>NEXT STOP: THE LOBBY</span><p>{mode==='proportional'?'Pick word levels, Balanced mode, and auto revive. Then share your room code.':'Share your room code and gather your heroes before you start.'}</p></div>
        {error && <Alert severity="error">{error}</Alert>}
        <Button className="tb-menu-primary" type="submit" variant="contained" disabled={busy || !name.trim()} endIcon={<ArrowForwardIcon/>}>{busy?'Creating your lobby...':'Create lobby'}</Button>
        <p className="tb-host-no-rush">Creating a room does not start the fight.</p>
        <a className="tb-host-join-link" href="/typing-boss/join">Playing instead? Join a battle <ArrowForwardIcon fontSize="small"/></a>
      </form>
    </div>
    <footer className="tb-menu-footer"><span>YOUR ROOM. YOUR RAID.</span><ol><li><b>1</b> Create a lobby</li><li><b>2</b> Invite your heroes</li><li><b>3</b> Start the battle</li></ol></footer>
  </MenuFrame>;
}

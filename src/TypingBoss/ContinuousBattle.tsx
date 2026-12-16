import {combatNumber} from './combatNumbers';
import React, { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { submitTypingBossWords } from "./api";
import { BALANCED_COLOR_CHANCES, MONK_BALANCED_COLOR_CHANCES, addAgencyLetters, goldWordExtension, attackWordLimit, consistencyMultiplier, effectiveDodgeChance, finishWord, requiresWordSpace, releaseAttack, typingAttackProgress, typingWord } from "./proportionalRules";
import {ROTCAP_SLOTS} from './rotcapRules';
import { usePublishAttackProgress } from "./AttackProgress";
import { TypingBossCredentials, TypingBossSessionSnapshot, TypingBossTypingState, TypingBossWordResult } from "./types";
import "./continuousBattle.css";
import { combatFeedback, COMBAT_COLORS } from "./combatFeedback";
import TypingPortrait, { DragonPortrait, DragonPortraitProps, TypingPortraitProps } from "./TypingPortrait";
import { chargedLetters, WordReward, wordReward } from "./typingFeedback";
import { previewBalancedWord } from "./balancedRules";
import {useBattleCountdown} from "./BattleCountdown";
import {useTypingActivity} from './InactivityWarning';
import TeamActivityCue from './TeamActivityCue';
import {promotionLevel,promotionDamageMultiplier} from './promotion';
import useImpactShake from './useImpactShake';
import {AgencyMenu} from './AgencyBattleUI';
import {AGENCY_CHARGE,AGENCY_MOVES,agencySupportKind} from './agencyRules';

const colors = { blue: "#7dd3fc", orange: "#fdba74", red: "#ff6b6b", green: "#86efac", gold: "#fde047" };
const goldAbilityText = {
  rot: "Gold releases Sleep Spore on the class. Sleeping players keep typing teal letters. Their completed attack wakes them; letters and earned bonuses carry into the next attack. Repeated sleeps compound stored multipliers.",
  wyrm: "Gold prepares Burrow. Stay underground for the next full attack sequence, then release Consume. The target keeps typing inside the Wyrm and takes ten damage ticks over thirty seconds before being spat out. Overrun makes incoming attacks miss immediately.",
  cleric: "Turn your attack into a heal for the lowest-HP wounded player.",
  barbarian: "Each perfect gold adds two words to this run. Type them to earn more damage and color bonuses. No gold damage multiplier or carryover.",
  necromancer: "Turn your attack into a revival for a knocked-out player.",
  monk: "Gold words appear twice as often for Monks. Halve the next attack's word count per gold word, rounding up. It resets to ten unless you earn gold again.",
  paladin: "Turn your attack into Block for an ally. It absorbs damage from one boss hit.",
  rogue: "Earn one extra roll per gold word for your next incoming hit.",
  kraken: "Gold curses this attack’s targets for 15 seconds. The curse types your next correct key every 2–4 seconds, shifting your place in the word. Attacks repeat: 8-word Slam, 10-word Multi-tentacle Assault, 10-word Wave.",
  dragon: "Dragon: each perfect gold adds five words to this run. Extra words can have their own colors and must be typed to count.",
};
const number = (value: number) => Number(value.toFixed(2)).toString();
function mergeWordWindows(a: TypingBossTypingState['issuedWords'], b: TypingBossTypingState['issuedWords'], start:number) {
  if(!a && !b)return undefined;
  return [...new Map([...(a || []),...(b || [])].map(word=>[word.index,word])).values()].filter(word=>word.index>=start);
}

function WordRewardBurst({ reward, onDone }: { reward: WordReward; onDone: (id: number) => void }) {
  useEffect(() => {
    // Also removes the notice when reduced motion disables its CSS animation.
    const timer = window.setTimeout(() => onDone(reward.id), 1100);
    return () => window.clearTimeout(timer);
  }, [reward.id, onDone]);
  return <div className="typing-word-reward" data-testid="word-reward" data-bonus={reward.bonus}
    style={{ color: reward.color }} onAnimationEnd={event => { if (event.target === event.currentTarget) onDone(reward.id); }}>
    <strong>{reward.word} {reward.correct ? "✓" : "·"}</strong><span>{reward.label}</span>
  </div>;
}

export function ContinuousTyping({ sessionId, credentials, state, active, profile, dragonProfile, hostProfile, healingPool=0, countdownEndsAt, serverNow, teamActivity, agencySession, onTargetPreview }: {
  sessionId: string; credentials: TypingBossCredentials; state: TypingBossTypingState; active: boolean; profile?: TypingPortraitProps; dragonProfile?: DragonPortraitProps; hostProfile?: DragonPortraitProps; healingPool?:number; countdownEndsAt?:number|null; serverNow?:number;teamActivity?:TypingBossSessionSnapshot['teamActivity'];
  agencySession?: TypingBossSessionSnapshot;
  onTargetPreview?: (code?:string)=>void;
}) {
  const [agencyFinishing,setAgencyFinishing]=useState(false);
  const seconds=useBattleCountdown(countdownEndsAt,serverNow),proneSeconds=useBattleCountdown(profile?.player.proneUntil,serverNow);
  const battleReady=active && !profile?.player.timedOut && seconds===0 && proneSeconds===0;
  const canType=battleReady && (!state.agency || (Boolean(state.agencyMove) && !agencyFinishing));
  const shake = useImpactShake(hostProfile?.events || profile?.events, serverNow, Boolean(hostProfile));
  const model = useRef({ ...state });
  const queue = useRef<TypingBossWordResult[]>([]);
  const acknowledged = useRef(state.nextWord);
  const inFlight = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const wordDescriptionId = React.useId();
  const typed = useRef("");
  const awaitingSpace = useRef(false);
  const completedText = useRef<Record<number, string>>({});
  const timing = useRef({ count: 0, sum: 0, squares: 0, mistakes:0, last: null as number | null, transitionMs: undefined as number | undefined, gaps: [] as number[] });
  const mistyped = useRef<number[]>([]);
  const publishProgress = usePublishAttackProgress(sessionId, credentials, canType);
  const recordActivity=useTypingActivity(sessionId,credentials,canType);
  const [, redraw] = useState(0);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const [wrongLetter,setWrongLetter] = useState<{word:number;position:number}|null>(null);
  const [rewards, setRewards] = useState<WordReward[]>([]);
  const clearReward = React.useCallback((id: number) => setRewards(items => items.filter(item => item.id !== id)), []);
  const credentialsRef = useRef(credentials);
  credentialsRef.current = credentials;
  const activeRef = useRef(canType);
  activeRef.current = battleReady;
  const rotcapCount = hostProfile?.boss.rotcaps?.filter(summon=>summon.alive).length || 0;

  useEffect(() => {
    if (canType) input.current?.focus({ preventScroll: true });
  }, [canType]);

  useEffect(()=>{if (!state.agencyMove) setAgencyFinishing(false);},[state.agencyMove]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; if (retryTimer.current) clearTimeout(retryTimer.current); };
  }, []);

  // A reconnect starts with an authoritative snapshot. Keep unacknowledged local words.
  useEffect(() => {
    if (state.nextWord < acknowledged.current || state.nextWord > model.current.nextWord) return;
    const attackStart=state.nextWord-state.wordsInAttack;
    const previewWords=[...new Map([...(state.previewWords || []),...(model.current.previewWords || [])].map(word=>[word.index,word])).values()].filter(word=>word.index>=attackStart);
    const next = { ...state,previewWords,issuedWords:mergeWordWindows(model.current.issuedWords,state.issuedWords,attackStart) };
    queue.current = queue.current.filter(record => record[0] >= state.nextWord);
    for (const [, text, count, sum, squares, transitionMs, gaps,proof] of queue.current) {
      finishWord(next, text, count, sum, squares, transitionMs ?? undefined, gaps,proof?.mistakes || 0,proof?.mistyped);
      if (next.wordsInAttack === attackWordLimit(next)) releaseAttack(next, () => 1);
    }
    acknowledged.current = Math.max(acknowledged.current, state.nextWord);
    if (!queue.current.length) setError("");
    model.current = next;
    redraw(value => value + 1);
  }, [state]);

  const lastCurseKey=useRef<string|undefined>(undefined);
  const curseKey=profile?.player.curseKey;
  const pauseStarted=useRef<number|null>(null);
  const flushAfterPause=useRef<()=>Promise<void>>(async()=>{});
  const keyDownRef=useRef(keyDown);
  keyDownRef.current=keyDown;
  useEffect(()=>{
    if(!curseKey || lastCurseKey.current===curseKey.id)return;
    lastCurseKey.current=curseKey.id;
    if(!canType)return;
    const word=typingWord(model.current);
    if(word.pending)return;
    const key=awaitingSpace.current?' ':(word.text+' ')[typed.current.length];
    if(!key)return;
    keyDownRef.current({key,repeat:false,ctrlKey:false,metaKey:false,altKey:false,preventDefault:()=>{},nativeEvent:{timeStamp:performance.now()}} as React.KeyboardEvent<HTMLInputElement>,true);
  },[curseKey,canType]);
  useEffect(()=>{
    if(proneSeconds>0) {if(pauseStarted.current===null)pauseStarted.current=performance.now();}
    else {
      if(pauseStarted.current!==null) {
        if(timing.current.last!==null)timing.current.last+=performance.now()-pauseStarted.current;
        pauseStarted.current=null;
      }
      if(battleReady && queue.current.length)void flushAfterPause.current();
    }
  },[proneSeconds,battleReady]);

  async function flush() {
    if (inFlight.current || !queue.current.length || !activeRef.current || !mounted.current) return;
    inFlight.current = true;
    const batch:TypingBossWordResult[]=[];
    let batchCharacters=0;
    for(const record of queue.current) {
      if(batch.length && (batch.length>=20 || batchCharacters+record[1].length>64))break;
      batch.push(record);batchCharacters+=record[1].length;
    }
    try {
      const result = await submitTypingBossWords(sessionId, credentialsRef.current, batch);
      if (!mounted.current) return;
      acknowledged.current = Math.max(acknowledged.current, result.nextWord);
      queue.current = queue.current.filter(record => record[0] >= result.nextWord);
      if(model.current.summonWaiting && result.nextWord===model.current.nextWord && result.summonPrefix) {
        model.current.summonPrefix=result.summonPrefix;model.current.summonWaiting=false;
        redraw(value=>value+1);
      }
      if(result.issuedWords) {
        const current=model.current;
        if(result.previewWords)current.previewWords=result.previewWords;
        current.issuedWords=mergeWordWindows(current.issuedWords,result.issuedWords,current.nextWord-current.wordsInAttack);
        redraw(value=>value+1);
      }
      setError("");
    } catch (caught) {
      if (!mounted.current || !activeRef.current) return;
      setError(caught instanceof Error ? caught.message : "Your words are waiting to reconnect.");
      retryTimer.current = setTimeout(() => { retryTimer.current = null; flush(); }, 1500);
    } finally {
      inFlight.current = false;
    }
    // Words can finish while the request is in flight. A blue shield must not wait.
    if (queue.current.length && !retryTimer.current && mounted.current) flush();
  }

  flushAfterPause.current=flush;
  function keyDown(event: React.KeyboardEvent<HTMLInputElement>,automated=false) {
    if (event.key === "Tab") return;
    if (event.key === "Backspace" || event.key === "Delete" || event.key === "Enter") {
      event.preventDefault(); return;
    }
    if (!canType || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    if(!automated)recordActivity();
    event.preventDefault();
    const current = model.current;
    const scheduled=current.balanced && !current.balancedRandomColors;
    if(scheduled && awaitingSpace.current) {
      if(event.key===' ') {
        awaitingSpace.current=false;
        timing.current.last=event.nativeEvent.timeStamp;
        publishProgress(current.nextWord,0,typingAttackProgress(current,0),false);
        redraw(value=>value+1);
      }
      return;
    }
    // A separator after the final word must not become the next attack's typo.
    if(scheduled && !typed.current.length && event.key===' ')return;
    const expectedWord = typingWord(current);
    if(expectedWord.pending)return;
    if(current.wordProtocol===1 && event.key!==(expectedWord.text+' ')[typed.current.length]) {
      timing.current.mistakes++;
      if (current.agency && !mistyped.current.includes(typed.current.length)) mistyped.current.push(typed.current.length);
      setWrongLetter({word:current.nextWord,position:typed.current.length});
      return;
    }
    setWrongLetter(null);
    // All letter positions must be entered, followed by the required space.
    if (typed.current.length === expectedWord.text.length && event.key !== " ") return;
    // Native event timestamps measure the key event, not a delayed React handler.
    const timestamp = event.nativeEvent.timeStamp;
    const now = Number.isFinite(timestamp) ? timestamp : performance.now();
    const currentTiming = timing.current;
    if (currentTiming.last !== null) {
      const interval = Math.max(0, now - currentTiming.last);
      if (!typed.current.length && current.wordsInAttack !== 0 && current.dodgeSamples) {
        currentTiming.transitionMs = interval;
      }
      if (current.balanced) currentTiming.gaps.push(interval);
      currentTiming.count += 1;
      currentTiming.sum += interval;
      currentTiming.squares += interval * interval;
    }
    currentTiming.last = now;
    typed.current += event.key;
    let released = false;
    if (typed.current.length === expectedWord.text.length + (requiresWordSpace(current, typed.current) ? 1 : 0)) {
      const record: TypingBossWordResult = [current.nextWord, typed.current, currentTiming.count, currentTiming.sum, currentTiming.squares];
      if (current.balanced) { record[5] = currentTiming.transitionMs ?? null; record[6] = [...currentTiming.gaps]; }
      else if (currentTiming.transitionMs !== undefined) record[5] = currentTiming.transitionMs;
      if(current.wordProtocol===1) {
        record[5]=currentTiming.transitionMs ?? null;record[6]=current.balanced?[...currentTiming.gaps]:null;
        record[7]={ticket:expectedWord.ticket!,mistakes:currentTiming.mistakes,...(current.agency?{mistyped:mistyped.current}:{})};
      }
      const previousDodge = effectiveDodgeChance(current);
      const before = { ...current };
      const result = finishWord(current, typed.current, currentTiming.count, currentTiming.sum, currentTiming.squares, record[5] ?? undefined, record[6],record[7]?.mistakes || 0,record[7]?.mistyped);
      const reward = wordReward(before, current, expectedWord.text, result.correct, result.color);
      const summons=current.ability==='rot' ? hostProfile?.boss.rotcaps : profile?.player.summons;
      if(result.summonSlot!==undefined && summons?.some(summon=>summon.slot===result.summonSlot && !summon.alive)) {
        reward.label='Summon is KO';reward.color='#64748b';
      }
      if(result.rotcapBlock && rotcapCount>=ROTCAP_SLOTS)reward.label='Rotcaps reinforced!';
      setRewards([reward]);
      completedText.current[record[0]] = typed.current;
      queue.current.push(record);
      released = current.wordsInAttack === attackWordLimit(current);
      if (released) {
        releaseAttack(current, () => 1);
        if (current.agency) setAgencyFinishing(true);
        completedText.current = {};
        // Rest between attacks is free; the first key starts a new clock.
        currentTiming.last = null;
      }
      if(scheduled)awaitingSpace.current=!released;
      typed.current = "";
      mistyped.current = [];
      currentTiming.count = 0; currentTiming.sum = 0; currentTiming.squares = 0; currentTiming.mistakes=0; currentTiming.transitionMs = undefined; currentTiming.gaps = [];
      if ((profile?.player.secondWindWordsRemaining || 0)>0 || current.wordProtocol===1 || scheduled || released || (result.correct && result.summonSlot!==undefined) || effectiveDodgeChance(current) !== previousDodge || (result.correct && result.color === "gold") || (current.balanced && result.correct && (result.color === "red" || result.color === "blue" || (result.color==='orange' && current.ability==='cleric'))) || (!current.balanced && result.correct && result.color === "blue") || queue.current.length >= 20) flush();
    }
    publishProgress(current.nextWord, typed.current.length, typingAttackProgress(current, typed.current.length), released);
    redraw(value => value + 1);
  }

  const current = model.current;
  const rot = current.ability==='rot';
  const sleeping=(current.sleepTurns || 0)>0;
  const damageScale=promotionDamageMultiplier(current);
  const scheduled=current.balanced && !current.balancedRandomColors;
  const word = typingWord(current);
  const live = current.balanced && word.summonSlot===undefined ? previewBalancedWord(current,typed.current,word.text+" ",timing.current.gaps,word.color) : current;
  const multiplier = scheduled ? 1+(live.balancedCadenceBonus || 0) : current.balanced ? current.characters ? Math.max(0,current.balancedPower || 0) * Math.max(1,current.combatDivisor || 1) / current.characters : current.balancedQuality || 1.25 : consistencyMultiplier(current.intervalCount + timing.current.count,
    current.intervalSum + timing.current.sum, current.intervalSquares + timing.current.squares);
  const costs=current.agencyCharge ?? AGENCY_CHARGE;
  const profileState=current.agency ? {...current} : current;
  if (current.agency) addAgencyLetters(profileState,word,typed.current,mistyped.current);
  const cycleStart = current.nextWord - current.wordsInAttack;
  // Reveal the extension on the gold word's last correct letter. The separator
  // still commits the word normally; finishWord then owns the same extra slots.
  // This is display-only, so snapshots/retries cannot award the ability twice.
  const previewExtension = !current.agency && (current.ability === "barbarian" || current.ability === "dragon") && word.color === "gold" && typed.current === word.text && timing.current.mistakes===0;
  const rowWords = Array.from({ length: attackWordLimit(current) + (previewExtension ? goldWordExtension(current) : 0) }, (_, offset) => typingWord(current, cycleStart + offset));
  const cursor = rowWords.slice(0, current.wordsInAttack).reduce((total, item) => total + item.text.length + 1, 0) + typed.current.length - (awaitingSpace.current ? 1 : 0);
  const agencyTarget=state.agencyTargetCode && agencySession?.players.find(player=>player.code===state.agencyTargetCode);
  const support=agencyTarget && agencySupportKind(profile?.player.classId,agencySession?.teamMode);

  return <Paper className={`continuous-typing${sleeping?' sleep-typing':''}`} elevation={0} sx={{ p: { xs: 2, md: 2.5 }, border: "1px solid #50627a", borderRadius: 2 }}>
    <Stack direction="row" flexWrap="wrap" gap={1}>
      {sleeping?<Chip label="Asleep · finish this attack to wake up" sx={{color:'#2dd4bf'}}/>:<>
      {promotionLevel(current)>0 && <Chip label={promotionLevel(current)===2?'Double Promoted · Normal damage':'Promoted · 2× damage'} sx={{color:promotionLevel(current)===2?'#a5f3fc':'#fde68a',border:'1px solid currentColor'}}/>}
      {(scheduled || multiplier !== 1) && <Chip label={`${scheduled ? "Cadence" : current.balanced ? "Quality" : "Rhythm"} ×${multiplier.toFixed(scheduled ? 4 : 2)}`} sx={{ color: "#e9d5ff" }} />}
      {scheduled && <Chip label={`ATK ${combatNumber(chargedLetters(current,typed.current)*damageScale)}`} />}
      {current.balanced ? <>
        {scheduled && <Chip label={`${current.ability==='cleric'?'Prayer ready':'Extra attack'} +${combatNumber(((current.ability==='cleric'?current.balancedHealingDeposit:(current.balancedOrangePower || 0)*damageScale) || 0))}`} sx={{color:colors.orange}}/>}
        {scheduled && <Chip label={`Crit +${number((current.balancedCritBonus || 0)*100)}%`} sx={{color:colors.red}}/>}
        <Chip label={`${current.ability==='cleric'?'Prayer':'Charge'} +${combatNumber((current.ability==='cleric'?live.balancedHealingBank:live.balancedOrangeBank) || 0)}`} sx={{ color:current.ability==='cleric'?'#facc15':colors.orange }} />
        {current.ability==='cleric' && <Chip label={`Prayer pool ${combatNumber(healingPool)}`} sx={{color:'#facc15'}}/>}
        <Box sx={{ minWidth: 110, alignSelf: "center", color: colors.red }}>
          <Typography variant="caption">Crit charge +{number(live.balancedCritCharge || 0)}%</Typography>
          {!current.balancedRandomColors && <LinearProgress aria-label="Crit power charge" variant="determinate" value={Math.max(0, Math.min(100, 100 * (1 - ((current.balancedCritAt || 131) - (live.balancedCharacters || 0)) / 131)))} sx={{ bgcolor: "#4c1525", "& .MuiLinearProgress-bar": { bgcolor: colors.red } }} />}
        </Box>
      </> : null}
      {!scheduled && !!current.dodgeExtraRolls && <Chip label={`${1 + current.dodgeExtraRolls} dodge rolls`} sx={{ color: colors.gold }} />}
      {credentials.hostToken && !!current.gold && <Chip label={`Gold ×${current.gold}`} sx={{ color: colors.gold }} />}
      {current.red > 0 && <Chip label={`Crit ${Math.round(current.red * 100)}%`} sx={{ color: colors.red }} />}
      {current.green > 0 && <Chip label={`+${current.green * 4}% per correct word`} sx={{ color: colors.green }} />}
      </>}
      {(current.sleepBankCharacters || 0)>0 && <Chip label={`Stored letters ${current.sleepBankCharacters} · ×${(current.sleepBankMultiplier || 1).toFixed(2)}`} sx={{color:'#5eead4'}}/>}
    </Stack>
    {proneSeconds>0 && !profile?.battleDefeatPose && <Alert severity="info" role="status">Knocked prone · {proneSeconds}s. Typing resumes when you stand.</Alert>}
    {teamActivity && <TeamActivityCue activity={teamActivity} />}
    <div {...shake} className={`battle-impact-shake${profile || hostProfile ? ` typing-input-deck${dragonProfile ? " typing-input-deck-dual" : ""}` : ''}`}>
    {hostProfile && <DragonPortrait {...hostProfile} state={profileState} letters={(current.balanced ? live.balancedPower || 0 : chargedLetters(current,typed.current))*damageScale}/>}
    {profile && <TypingPortrait {...profile} state={profileState} letters={(current.balanced ? live.balancedPower || 0 : chargedLetters(current, typed.current))*damageScale} />}
    {current.agency && agencySession && (!state.agencyMove || agencyFinishing) ? <AgencyMenu session={agencySession} credentials={credentials}
      actor={{power:state.agencyPower || 0,special:state.agencySpecial || 0}} player={profile?.player} enabled={battleReady} settling={agencyFinishing} onTargetPreview={onTargetPreview}/> :
    <Box className={`typing-word-input${current.agency && wrongLetter ? ' agency-typing-error':''}`} onClick={() => input.current?.focus()} sx={{ mt: 2, position: "relative", cursor: active ? "text" : "default", border: `2px solid ${focused ? "#7dd3fc" : "#344256"}`, borderRadius: 2, p: 2, bgcolor: "#0b1220" }}>
      {state.agencyMove && <Typography component="div" variant="caption" sx={{color:'#dce7ff',fontWeight:800}}>
        {agencyTarget && support ? `${support==='heal'?'Heal':support==='buff'?'Shield':'Revive'} ${agencyTarget.name}` : AGENCY_MOVES[state.agencyMove].release}
        {profile?.player.agency?.stepsRemaining!==undefined && ` · Steps left ${profile.player.agency.stepsRemaining}`}
      </Typography>}
      <div className="typing-word-rewards" aria-hidden="true">{rewards.map(reward => <WordRewardBurst key={reward.id} reward={reward} onDone={clearReward} />)}</div>
      <span id={wordDescriptionId} hidden>{word.text}{sleeping?' — sleep word; letters are stored':<>
        {word.summonSlot!==undefined && ` — ${rot?'Rotcap claw':'zombie summon'} word`}
        {current.agency && word.color==='red' && ' — charges Power'}
        {word.color === "gold" && (current.agency?' — charges Special':" — golden ability word")}
        {rot && !current.agency && word.color==='blue' && (!scheduled || word.trigger) ? ' — summon a Rotcap' : word.trigger && word.color!=="gold" && ` — ${word.color} bonus trigger word`}
        {!scheduled && current.balanced && word.color === "red" && " — critical attack trigger word"}
      </>}</span>
      <Box className="typing-word-window" sx={{ overflow: "hidden", my: 1, fontSize: { xs: 28, md: 36 }, fontFamily: "monospace", lineHeight: 1.5 }}>
        <Box key={cycleStart} data-testid="ten-word-row" aria-hidden="true" sx={{ whiteSpace: "pre", letterSpacing: 0, width: "max-content", transform: `translate3d(-${cursor}ch, 0, 0)`, transition: "transform 60ms linear", "@media (prefers-reduced-motion: reduce)": { transition: "none" } }}>
          {rowWords.map((item, offset) => {
            const index = cycleStart + offset;
            const prayerWord=current.balanced && current.ability==="cleric" && item.color==="orange";
            const text = index === current.nextWord ? typed.current : completedText.current[index] || "";
            const glowing=!sleeping && !current.agency && (scheduled ? item.trigger : item.color==='gold' || item.color==='red');
            return <span key={index} data-testid="typing-word" data-word-index={index} data-summon-slot={item.summonSlot} data-trigger={Boolean(glowing)} aria-label={item.summonSlot!==undefined?`${rot?'Rotcap':'Zombie'} ${item.summonSlot+1}: ${item.text}`:undefined}>{item.text.split("").map((letter, position) => {
              const done = index < current.nextWord || position < text.length;
              const wrong = (position < text.length && text[position] !== letter) || (wrongLetter?.word===index && wrongLetter.position===position);
              return <span key={position} data-incorrect={wrong || undefined} style={{ color: sleeping ? "#2dd4bf" : wrong ? "#fda4af" : done ? "#64748b" : item.summonSlot!==undefined ? '#71952c' : prayerWord ? "#facc15" : item.color ? colors[item.color] : "#f8fafc", fontWeight: glowing ? 800 : undefined, textShadow: !wrong && !done && glowing && item.color ? `0 0 8px ${prayerWord ? '#facc15' : colors[item.color]}` : 'none', borderBottom: !awaitingSpace.current && index === current.nextWord && position === text.length ? "3px solid #fff" : "3px solid transparent" }}>{letter}</span>;
            })}<span data-testid={awaitingSpace.current && index===current.nextWord-1 ? 'pending-word-space' : undefined} style={{ borderBottom: (awaitingSpace.current && index===current.nextWord-1) || (index === current.nextWord && text.length === item.text.length) ? "3px solid #fff" : "3px solid transparent" }}>{" "}</span></span>;
          })}
        </Box>
      </Box>
      <input ref={input} aria-label="Type the displayed word" aria-describedby={wordDescriptionId} value="" onChange={() => {}} disabled={!canType} autoComplete="off" autoCapitalize="off" spellCheck={false}
        onKeyDown={keyDown} onPaste={event => event.preventDefault()} onDrop={event => event.preventDefault()}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "text", width: "100%" }} />
    </Box>}
    {dragonProfile && <DragonPortrait {...dragonProfile} />}
    </div>
    {rot && !current.agency && <Chip size="small" label={`Rotcaps ${rotcapCount} / ${ROTCAP_SLOTS} · Blue summons or reinforces`} sx={{mt:1,color:'#a3e635'}}/>}
    <Box component="details" sx={{ mt: 1, color: "text.secondary", fontSize: 13 }}>
      <Box component="summary" sx={{ cursor: "pointer", width: "fit-content" }}>Help</Box>
      {current.agency ? <Typography variant="body2">Type {costs.power} red letters for a Power attack or {costs.special} yellow letters for a Special. Each letter you get right on the first try counts. Spaces don’t count. Extra letters carry over. Orange letters add immediate power. Accuracy and rhythm determine attack strength. Finish your words before moving. The boss hits the heroes inside the locked oval when the final word is finished.</Typography> : <>
      <Typography variant="body2">Correct letters earn attack power. Mistakes earn nothing and never subtract earned ATK or drain saved color banks. A bonus trigger still requires a fully correct word. Cadence and rhythm can add power, never reduce base damage.</Typography>
      {current.balanced && current.balancedRandomColors && <Typography variant="body2">Random colors: {Object.entries(current.ability==='monk'?MONK_BALANCED_COLOR_CHANCES:BALANCED_COLOR_CHANCES).map(([color,chance])=>`${color==='red'?'crit':color==='gold'?'special':color} ${Number(chance.toFixed(2))}%`).join(', ')}. Quality adds up to 25% to white-letter power and orange, blue, and red bank earnings when the gap is within twice your recent median plus 100 ms, with at least 300 ms allowed. Charge and crit banks still accumulate; perfect colored words activate bonuses. Colors are fixed for each generated word.</Typography>}
      {current.balanced && !scheduled && <Typography variant="body2" sx={{mt:1}}>White words build ATK. Orange words build Charge (yellow Prayer for Clerics); blue {rot?'builds HP for Rotcaps':'builds Block'}; red builds crit; green earns Dodge from smooth word transitions. Each character builds only its color category. Perfect colored words confirm their bonus immediately. Special words activate class abilities. Mistakes never drain saved power.</Typography>}
      {scheduled && <Typography variant="body2" sx={{mt:1}}>All colors build ATK. Red banks crit, blue {rot?'banks HP for Rotcaps':'banks Block'}, orange banks extra attack (Prayer for Clerics), and green banks Dodge. Glowing triggers activate saved power. Cadence rewards low deviation from each word’s running mean, adds to this attack at release, and resets with the next attack. Dodge measures Space-to-first-letter smoothness against the new word’s letter pace, banking up to half a point per perfect green word. Banked defense has no active visual until triggered.</Typography>}
      <Typography variant="body2" sx={{ mt: 1 }}>
        Click the words to focus. Press space between words; the final word fires on its last letter. {scheduled ? "Correct letters add damage; each word commits on its last letter. Space moves to the next word." : "Correct letters and spaces add damage."} {current.wordProtocol===1 ? "Wrong keys keep the cursor in place; backspace is disabled." : "Errors stay; backspace is disabled."}
        Rest between attacks is free. {!current.balanced && "Rhythm allows 200 ms of timing variation."}
      </Typography>
      {!scheduled && current.dodgeSamples && <Typography variant="body2" sx={{ mt: 1 }}>
        Start each new word promptly after Space to bank up to 1 Dodge point per transition, with no storage cap. Smooth transitions earn more; slower transitions never remove saved dodge. Banked points give up to a 100% dodge chance. A successful dodge avoids the entire incoming hit, spends 100 points (minimum zero), and keeps your Block. Rest between attacks does not count.
      </Typography>}
      {!current.balanced && <Typography variant="body2" sx={{ mt: 1 }}>
        30% colored words: perfect blue words {rot?'summon a Rotcap':'block 10% of the next hit'}; orange adds 10% attack; red adds 10% crit chance; green adds 4% per following correct word.
        Bonuses stack. Attack bonuses reset when you fire. {!rot && 'Block lasts until hit.'}
        {credentials.hostToken && !['wyrm','rot','kraken'].includes(current.ability || '') && " Dragon attacks: 50% Tail Whip targets a nearby group, 40% Bite or Fireball targets one player, and 10% Flamethrower targets everyone standing. Damage splits evenly among targets before defenses."}
      </Typography>}
      {rot && <Typography variant="body2" sx={{mt:1}}>Perfect blue triggers spend Block HP to summon a Rotcap. When all three are standing, blue restores their HP and adds any extra to the front Rotcap. A Rotcap takes the incoming hit, and damage beyond its remaining HP carries through to Lady of Rot. Each living Rotcap adds a green word to the next attack. Type it perfectly for a claw strike at base damage.</Typography>}
      {current.ability && <Typography variant="body2" sx={{ mt: 1 }}>
        {current.balanced ? "Master earned gold words to activate your class ability." : `Gold words appear ${current.ability==='monk'?10:5}% of the time. Type them perfectly to earn your ability.`} {!rot && current.summonPrefix ? "Each special raises one zombie, up to three. Perfect rancid-green summon words attack before your ten words without adding to your ATK or color bonuses. Taking damage knocks out one zombie; later specials resurrect fallen summons. More living zombies draw more boss attention." : current.balanced && current.ability==='cleric' ? "Prayer replaces Charge. Yellow words build Prayer and ATK in scheduled mode; mistakes preserve saved Prayer. Perfect yellow triggers deposit the saved amount into the shared Prayer pool. On attack release, a gold special turns ATK including bonuses into shared healing, divided by all Clerics in the battle. It heals one random wounded living player from the accumulated pool, spending only their missing HP and saving the rest. That special deals no damage to the dragon." : current.balanced && ["paladin","necromancer","rogue"].includes(current.ability) ? "Necromancer gold picks a random player: a downed target is revived using full ATK divided by the Necromancer count, with leftover healing saved. A standing target means normal boss damage, with no saved revive charge. Paladin gives an ally Block using the 20% support budget. Rogue specials add extra dodge rolls." : goldAbilityText[current.ability]} {scheduled ? "Gold extensions commit on the last letter." : "A gold word extending a run needs Space even if it was previously the last word."}
      </Typography>}
      </>}
    </Box>
    {error && <Alert severity="warning" sx={{ mt: 1 }}>{error} Your completed words will retry automatically. <Button onClick={flush}>Retry</Button></Alert>}
  </Paper>;
}

export function DamageBoard({ session, personal = false }: { session: TypingBossSessionSnapshot; personal?: boolean }) {
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);
  useEffect(() => { if (session.serverNow) offset.current = session.serverNow - Date.now(); }, [session.serverNow]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const hits = session.projectiles.filter(item => (item.kind === "damage" || item.kind === "boss") && item.resolvedAt && now + offset.current - item.resolvedAt < 4500).slice().reverse();
  return <Paper elevation={0} sx={{ p: 2, border: "1px solid #31394a", borderRadius: 2 }}>
    <Typography variant="h6" fontWeight={900}>{personal ? "Your damage" : "All player damage"}</Typography>
    <Box sx={{ display: "grid", gridTemplateColumns: personal ? "1fr" : { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 1, mt: 1 }}>
      {session.players.map(player => {
        const dealt = hits.find(hit => hit.source === player.code);
        const taken = hits.find(hit => hit.target === player.code);
        return <Box key={player.code} sx={{ border: "1px solid #344256", borderRadius: 1, px: 1.5, py: 1, minWidth: 0, bgcolor: player.defeated ? "#28151f" : "#101a2a" }}>
          <Stack direction="row" justifyContent="space-between" gap={1} flexWrap="wrap">
            <Typography fontWeight={900} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{player.name}</Typography>
            <Typography variant="body2" whiteSpace="nowrap">{combatNumber(player.hp)} / {combatNumber(player.maxHp)} HP</Typography>
          </Stack>
          <Stack direction="row" gap={2} sx={{ mt: 0.5 }}>
            <Typography sx={{ color: COMBAT_COLORS.damage }}>Dealt {combatNumber(player.totalDamage)} {dealt && <strong key={dealt.id} className="damage-flash" style={{ color: combatFeedback(dealt).color }}>{combatFeedback(dealt).label}</strong>}</Typography>
            <Typography sx={{ color: COMBAT_COLORS.damage }}>Taken {combatNumber(player.totalTaken || 0)} {taken && <strong key={taken.id} className="damage-flash" style={{ color: combatFeedback(taken).color }}>{combatFeedback(taken).label}</strong>}</Typography>
          </Stack>
        </Box>;
      })}
    </Box>
  </Paper>;
}

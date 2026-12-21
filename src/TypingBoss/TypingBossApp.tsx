import {bossEvolutionSize,bossEvolutionImpactPoint} from './bossEvolutionSize';
import useMediaQuery from '@mui/material/useMediaQuery';
import {WyrmScenery,WyrmSceneEffects,ConsumeNotice} from './WyrmVisuals';
import PromotionButton from './PromotionButton';
import HostPromotionMenu from './HostPromotionMenu';
import RetreatNotice from './RetreatNotice';
import {promotionContributions,promotionVisualClass} from './promotion';
import {changeTypingBoss} from './api';
import {KrakenScenery} from './KrakenVisuals';
import BossHealthFill from './BossHealthFill';
import {combatNumber} from './combatNumbers';
import HostSetup from './HostSetup';
import CharacterSelect from './CharacterSelect';
import RecoveryBar from './RecoveryBar';
import RecoveryNotice from './RecoveryNotice';
import SummonParty from './SummonSprites';
import WordFilterChips, { WordFilters, filteredWordCount } from "../typingProject/components/WordFilterChips";
import { SENTIMENTS } from "../typingProject/resources/homeRowWordBank";
import { initializeBalanced, proportionalPlayerPoint } from "./proportionalRules";
import { generateJoinName, readDeviceNickname, saveDeviceNickname, shortJoinCode } from "./joinNames";
import { VolcanicBackdrop, VolcanicForeground } from "./VolcanicScenery";
import RotScenery from './RotScenery';
import RotcapSprites, { rotcapPoint } from './RotcapSprites';
import BattleCountdown,{useBattleCountdown} from "./BattleCountdown";
import BattleStatus from './BattleStatus';
import {BATTLE_WIDTH,BATTLE_HEIGHT,battleScale} from './battleLayout';
import InactivityWarning from './InactivityWarning';
import {damageMultiplier,teamStartingHp} from './battleRules';
import TimeLimitSettings, {timeLimitSeconds} from './TimeLimitSettings';
import BattleMusic from './BattleMusic';
import BossAttackNameBar from './BossAttackNameBar';
import {AgencyArea,AgencyMeters} from './AgencyBattleUI';
import {AGENCY_CHARGE, validAgencyCharge} from './agencyRules';
import {partyVictoryAt,playerVictoryPose} from './victoryAnimation';
import useVictoryCelebration from './useVictoryCelebration';
import useBossVictoryColor from './useBossVictoryColor';
import useImpactShake from './useImpactShake';
import DragonVictoryBlast, {dragonFinisherPose, partyDefeatPose, useDragonEnding} from './DragonBattleEnding';
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import BoltIcon from "@mui/icons-material/Bolt";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FavoriteIcon from "@mui/icons-material/Favorite";
import HomeIcon from "@mui/icons-material/Home";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ShieldIcon from "@mui/icons-material/Shield";
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  createTheme,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  FormControlLabel,
  Switch,
  IconButton,
  LinearProgress,
  Paper,
  Slider,
  Stack,
  TextField,
  ThemeProvider,
  Tooltip,
  Typography,
} from "@mui/material";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Link as RouterLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  closeTypingBossSession,
  rematchTypingBossSession,
  createTypingBossChallenge,
  createTypingBossParticipant,
  createTypingBossSession,
  getTypingBossEventSourceUrl,
  getTypingBossSession,
  startTypingBossSession,
  submitTypingBossAction,
  verifyTypingBossParticipant,
} from "./api";
import {
  TypingBossChallenge,
  TypingBossClassId,
  TypingBossCredentials,
  TypingBossId,
  TypingBossMoveId,
  TypingBossPlayer,
  TypingBossProjectile,
  TypingBossSessionSnapshot,
  TypingBossStatus,
  TypingBossMode,
} from "./types";
import { ProjectileMotion } from "./ProjectileMotion";
import { ContinuousTyping, DamageBoard } from "./ContinuousBattle";
import BattleLeaderboard from "./BattleLeaderboard";
import { AttackProgressBar } from "./AttackProgress";
import { acceptSessionSnapshot, applySessionPatch, SessionPatch } from "./sessionPatch";
import { pruneSavedCredentials, readSavedCredential, removeSavedCredential, saveCredential } from "./credentials";
import { COMBAT_COLORS, projectileEndpoints } from "./combatFeedback";
import HostBattleLog from "./HostBattleLog";
import RoomCreationGate from "./RoomCreationGate";
import DragonCombatSprite from "./DragonCombatSprite";
import { useDragonCombatAnimation } from "./useDragonCombatAnimation";
import { usePortraitProjectileLayout } from "./usePortraitProjectileLayout";
import SleepStatus,{sleepPose} from './SleepStatus';
import CombatCharacter, { useCombatAnimation, useCombatClock } from "./CombatCharacter";
import { collectCombatAnimations, CombatAnimation, CombatAnimationEvent, NO_ANIMATION_EVENTS } from "./combatAnimation";
import { isMeleeAttack } from "./meleeAnimation";
const KrakenPreview = process.env.NODE_ENV === "development" ? React.lazy(() => import("./KrakenPreview")) : null;
const AnimationPreview = React.lazy(() => import("./AnimationPreview"));
const BattleLayoutPreview = process.env.NODE_ENV === 'development' ? React.lazy(()=>import('./BattleLayoutPreview')) : null;

const SESSION_ID_PATTERN = /^boss[0-9A-F]{3}$/;
const PLAYER_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const MAX_RECONNECT_ATTEMPTS = 5;
const PUBLIC_ASSET_BASE = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
const TYPING_BOSS_ASSETS = {
  boss: `${PUBLIC_ASSET_BASE}/assets/typing-boss/red-dragon-sprite.png`,
  emberWhelpBoss: `${PUBLIC_ASSET_BASE}/assets/typing-boss/ember-whelp-sprite.png`,
  cindermawBoss: `${PUBLIC_ASSET_BASE}/assets/typing-boss/red-dragon-sprite.png`,
  ancientRedDragonBoss: `${PUBLIC_ASSET_BASE}/assets/typing-boss/ancient-red-dragon-sprite.png`,
  cleric: `${PUBLIC_ASSET_BASE}/assets/typing-boss/cleric-sprite.png`,
  barbarian: `${PUBLIC_ASSET_BASE}/assets/typing-boss/barbarian-school-portrait.png`,
  paladin: `${PUBLIC_ASSET_BASE}/assets/typing-boss/paladin-sprite.png`,
  rogue: `${PUBLIC_ASSET_BASE}/assets/typing-boss/rogue-school-portrait.png`,
  necromancer: `${PUBLIC_ASSET_BASE}/assets/typing-boss/necromancer-sprite.png`,
  monk: `${PUBLIC_ASSET_BASE}/assets/typing-boss/monk-sprite.png`,
  clericIdleAnimation: `${PUBLIC_ASSET_BASE}/assets/typing-boss/cleric-idle-sprite.png`,
  barbarianIdleAnimation: `${PUBLIC_ASSET_BASE}/assets/typing-boss/characters/barbarian-school-idle.webp`,
  paladinIdleAnimation: `${PUBLIC_ASSET_BASE}/assets/typing-boss/paladin-idle-sprite.png`,
  clericAnimationSheet: `${PUBLIC_ASSET_BASE}/assets/typing-boss/cleric-animation-sheet.png`,
  barbarianWeakAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/barbarian-school-burst.png`,
  barbarianStrongAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/barbarian-school-burst-strong.png`,
  clericWeakAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/cleric-weak-attack-sprite.png`,
  clericStrongAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/cleric-strong-attack-sprite.png`,
  rogueWeakAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/rogue-school-star.png`,
  rogueStrongAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/rogue-school-star-strong.png`,
  necromancerWeakAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/necromancer-weak-attack-sprite.png`,
  necromancerStrongAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/necromancer-strong-attack-sprite.png`,
  paladinWeakAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/paladin-weak-attack-sprite.png`,
  paladinStrongAttack: `${PUBLIC_ASSET_BASE}/assets/typing-boss/paladin-strong-attack-sprite.png`,
  fireballWhelp: `${PUBLIC_ASSET_BASE}/assets/typing-boss/fireball-whelp.png`,
  fireballCindermaw: `${PUBLIC_ASSET_BASE}/assets/typing-boss/fireball-cindermaw.png`,
  fireballAncientRedDragon: `${PUBLIC_ASSET_BASE}/assets/typing-boss/fireball-ancient-red-dragon.png`,
} as const;

const BOSS_SPRITE_ASSETS: Record<TypingBossId, string> = {
  ladyOfRot:`${PUBLIC_ASSET_BASE}/assets/typing-boss/rot/portrait.webp`,
  giantSandWyrm:`${PUBLIC_ASSET_BASE}/assets/typing-boss/wyrm/portrait-v2.webp`,
  kraken:`${PUBLIC_ASSET_BASE}/assets/typing-boss/kraken-concept-v1/kraken-clean-v2.png`,
  emberWhelp: TYPING_BOSS_ASSETS.emberWhelpBoss,
  cindermaw: TYPING_BOSS_ASSETS.cindermawBoss,
  infernalDragon: TYPING_BOSS_ASSETS.ancientRedDragonBoss,
};

const BOSS_FIREBALL_ASSETS: Record<TypingBossId, string> = {
  ladyOfRot:`${PUBLIC_ASSET_BASE}/assets/typing-boss/rot/portrait.webp`,
  giantSandWyrm:`${PUBLIC_ASSET_BASE}/assets/typing-boss/wyrm/portrait-v2.webp`,
  kraken:`${PUBLIC_ASSET_BASE}/assets/typing-boss/kraken-concept-v1/foreground.png`,
  emberWhelp: TYPING_BOSS_ASSETS.fireballWhelp,
  cindermaw: TYPING_BOSS_ASSETS.fireballCindermaw,
  infernalDragon: TYPING_BOSS_ASSETS.fireballAncientRedDragon,
};

const CLASS_PROJECTILE_ASSETS: Record<
  TypingBossClassId,
  { weak: string; strong: string }
> = {
  cleric: {
    weak: TYPING_BOSS_ASSETS.clericWeakAttack,
    strong: TYPING_BOSS_ASSETS.clericStrongAttack,
  },
  barbarian: {
    weak: TYPING_BOSS_ASSETS.barbarianWeakAttack,
    strong: TYPING_BOSS_ASSETS.barbarianStrongAttack,
  },
  paladin: {
    weak: TYPING_BOSS_ASSETS.paladinWeakAttack,
    strong: TYPING_BOSS_ASSETS.paladinStrongAttack,
  },
  rogue: {
    weak: TYPING_BOSS_ASSETS.rogueWeakAttack,
    strong: TYPING_BOSS_ASSETS.rogueStrongAttack,
  },
  necromancer: {
    weak: TYPING_BOSS_ASSETS.necromancerWeakAttack,
    strong: TYPING_BOSS_ASSETS.necromancerStrongAttack,
  },
  monk: {
    weak: TYPING_BOSS_ASSETS.barbarianWeakAttack,
    strong: TYPING_BOSS_ASSETS.clericStrongAttack,
  },
};

const CLASS_INFO: Record<
  TypingBossClassId,
  {
    label: string;
    special: string;
    detail: string;
    specialDetail: string;
    color: string;
  }
> = {
  cleric: {
    label: "Cleric",
    special: "Radiant Mend",
    detail: "Ally healing through medium questions.",
    specialDetail: "Heal an ally.",
    color: "#facc15",
  },
  barbarian: {
    label: "Barbarian",
    special: "Rage Breaker",
    detail: "A longer hard question for bigger damage.",
    specialDetail: "Hard+ damage.",
    color: "#fb7185",
  },
  paladin: {
    label: "Paladin",
    special: "Blessed Rally",
    detail: "Buff another player's next attack by 50%.",
    specialDetail: "Buff ally.",
    color: "#fbbf24",
  },
  rogue: {
    label: "Rogue",
    special: "Shadow Veil",
    detail: "Prepare one special evade that halves a boss hit chance.",
    specialDetail: "Ready evade.",
    color: "#a78bfa",
  },
  necromancer: {
    label: "Necromancer",
    special: "Soul Return",
    detail: "Resurrect a fallen player at half HP.",
    specialDetail: "Resurrect ally.",
    color: "#86efac",
  },
  monk: {
    label: "Monk",
    special: "Third Palm",
    detail: "No speed penalty, with a powerful easy special every third turn.",
    specialDetail: "Every 3rd turn.",
    color: "#fb923c",
  },
};

const BOSS_CHOICES: {
  id: TypingBossId;
  name: string;
  difficulty: "easy" | "medium" | "hard";
  hp: number;
  attackIntervalMs: number;
  color: string;
  description: string;
}[] = [
  {id:"ladyOfRot",name:"Lady of Rot",difficulty:"hard",hp:1550,attackIntervalMs:18000,color:"#2dd4bf",description:"Claw Attack, Spore Bomb, Spore Wave, and Sleep Spore."},
  {id:"giantSandWyrm",name:"Giant Sand Wyrm",difficulty:"hard",hp:1550,attackIntervalMs:18000,color:"#d6a44c",description:"Bite, Slam, Overrun, and the Burrow–Consume special."},
  {id:"kraken",name:"Abyssal Kraken",difficulty:"hard",hp:1550,attackIntervalMs:18000,color:"#22d3ee",description:"Tentacle strikes, sweeping waves, and a typing curse."},
  {
    id: "emberWhelp",
    name: "Ember Whelp",
    difficulty: "easy",
    hp: 900,
    attackIntervalMs: 24000,
    color: "#f97316",
    description: "Slow charge bar, lighter fire attacks.",
  },
  {
    id: "cindermaw",
    name: "Cindermaw",
    difficulty: "medium",
    hp: 1200,
    attackIntervalMs: 18000,
    color: "#ef4444",
    description: "Balanced raid pace for a full class.",
  },
  {
    id: "infernalDragon",
    name: "Ancient Red Dragon",
    difficulty: "hard",
    hp: 1550,
    attackIntervalMs: 12000,
    color: "#dc2626",
    description: "Fast charge bar and punishing fireballs.",
  },
];

type ArenaLayout = {
  hostBossPoint: Point;
  playerBossPoint: Point;
  hostSpawns: Point[];
  playerSpawns: Point[];
};

const VOLCANIC_HOST_SPAWNS: Point[] = Array.from({ length: 15 }, (_, index) => ({
  x: 12 + (index % 5) * 11,
  y: 61 + Math.floor(index / 5) * 9,
}));

const VOLCANIC_PLAYER_SPAWNS: Point[] = [
  { x: 26, y: 67 },
  { x: 12, y: 61 }, { x: 43, y: 61 }, { x: 57, y: 65 },
  { x: 12, y: 78 }, { x: 43, y: 78 }, { x: 57, y: 79 },
  { x: 26, y: 81 }, { x: 35, y: 56 }, { x: 54, y: 55 },
];

const BOSS_ARENAS: Record<TypingBossId, ArenaLayout> = {
  ladyOfRot:{hostBossPoint:{x:80,y:52},playerBossPoint:{x:80,y:52},hostSpawns:VOLCANIC_HOST_SPAWNS,playerSpawns:VOLCANIC_PLAYER_SPAWNS},
  giantSandWyrm:{hostBossPoint:{x:80,y:52},playerBossPoint:{x:80,y:52},hostSpawns:VOLCANIC_HOST_SPAWNS,playerSpawns:VOLCANIC_PLAYER_SPAWNS},
  kraken:{hostBossPoint:{x:76,y:80},playerBossPoint:{x:76,y:80},hostSpawns:VOLCANIC_HOST_SPAWNS,playerSpawns:VOLCANIC_PLAYER_SPAWNS},
  emberWhelp: {
    hostBossPoint: { x: 80, y: 52 },
    playerBossPoint: { x: 80, y: 52 },
    hostSpawns: VOLCANIC_HOST_SPAWNS,
    playerSpawns: VOLCANIC_PLAYER_SPAWNS,
  },
  cindermaw: {
    hostBossPoint: { x: 80, y: 52 },
    playerBossPoint: { x: 78, y: 50 },
    hostSpawns: VOLCANIC_HOST_SPAWNS,
    playerSpawns: VOLCANIC_PLAYER_SPAWNS,
  },
  infernalDragon: {
    hostBossPoint: { x: 80, y: 52 },
    playerBossPoint: { x: 78, y: 50 },
    hostSpawns: VOLCANIC_HOST_SPAWNS,
    playerSpawns: VOLCANIC_PLAYER_SPAWNS,
  },
};

function arenaForBoss(bossId: TypingBossId): ArenaLayout {
  return BOSS_ARENAS[bossId] || BOSS_ARENAS.cindermaw;
}

type TypingProgressStats = {
  accepted: number;
  mistakes: number;
  missedTypes: MissedCharacterTypeCounts;
  startedAt: number;
  updatedAt: number;
};

type MissedCharacterType =
  | "capital"
  | "letter"
  | "number"
  | "punctuation"
  | "space"
  | "symbol"
  | "extra";

type MissedCharacterTypeCounts = Record<MissedCharacterType, number>;

const MISSED_CHARACTER_TYPE_LABELS: Record<MissedCharacterType, string> = {
  capital: "Capital",
  letter: "Letter",
  number: "Number",
  punctuation: "Punctuation",
  space: "Space",
  symbol: "Symbol",
  extra: "Extra",
};

type BonusStep = {
  label: string;
  value: string;
};

const bossTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#67e8f9",
      contrastText: "#03141a",
    },
    secondary: {
      main: "#facc15",
    },
    background: {
      default: "#10131a",
      paper: "#171b24",
    },
    text: {
      primary: "#f8fafc",
      secondary: "#aab4c4",
    },
    divider: "#31394a",
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          letterSpacing: 0,
          textTransform: "none",
          fontWeight: 800,
        },
      },
    },
  },
});

type Point = { x: number; y: number };

function normalizeSessionAlias(value: string) {
  const hex = value
    .replace(/^boss/i, "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 3);

  return hex ? `boss${hex}` : "";
}



function messageFromError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function getErrorStatus(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error
    ? Number((error as { status?: number }).status)
    : undefined;
}

function formatRemaining(seconds: number) {
  const safeSeconds = Math.max(0, seconds);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function joinUrlForSession(sessionId: string) {
  return `${window.location.origin}/typing-boss/join?session=${sessionId}`;
}

function hpPercent(current: number, max: number) {
  return max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeAnswerText(value: string) {
  return value;
}

function keyMatches(key: string, expected: string) {
  return key === expected;
}

function createMissedTypeCounts(): MissedCharacterTypeCounts {
  return {
    capital: 0,
    letter: 0,
    number: 0,
    punctuation: 0,
    space: 0,
    symbol: 0,
    extra: 0,
  };
}

function classifyCharacterType(char: string): MissedCharacterType {
  if (!char) return "extra";
  if (char === " ") return "space";
  if (/^[A-Z]$/.test(char)) return "capital";
  if (/^[a-z]$/.test(char)) return "letter";
  if (/^[0-9]$/.test(char)) return "number";
  if (`.,!?;:'"()[]{}-`.includes(char)) return "punctuation";
  return "symbol";
}

function countMatchingCharacters(input: string, target: string) {
  let count = 0;
  const length = Math.min(input.length, target.length);
  for (let index = 0; index < length; index += 1) {
    if (input[index] === target[index]) {
      count += 1;
    }
  }
  return count;
}

function bestAnswerMatchingCharacters(input: string, answers: string[]) {
  return answers.reduce(
    (best, answer) => Math.max(best, countMatchingCharacters(input, answer)),
    0
  );
}

function acceptedCharactersForInputs(
  challenge: TypingBossChallenge,
  questionInput: string,
  answerInput: string
) {
  const questionAccepted = countMatchingCharacters(questionInput, challenge.question);
  const answerAccepted =
    questionInput === challenge.question
      ? bestAnswerMatchingCharacters(answerInput, challenge.answers)
      : 0;
  return questionAccepted + answerAccepted;
}

function answerPrefixMatches(answers: string[], input: string) {
  return answers.some((answer) => normalizeAnswerText(answer).startsWith(input));
}

function answerCharacterIsValidPrefix(
  answers: string[],
  input: string,
  index: number
) {
  return answerPrefixMatches(answers, input.slice(0, index + 1));
}

function missedTypeEntries(counts: MissedCharacterTypeCounts) {
  return (Object.keys(MISSED_CHARACTER_TYPE_LABELS) as MissedCharacterType[])
    .map((type) => ({ type, count: counts[type] }))
    .filter((entry) => entry.count > 0);
}

function accuracyBonusMultiplier(accuracy: number) {
  const pct = Math.floor(clamp(accuracy, 0, 1) * 100);
  if (pct >= 100) return 1.16;
  if (pct >= 99) return 1.11;
  if (pct >= 98) return 1.07;
  if (pct >= 97) return 1.04;
  if (pct >= 96) return 1.02;
  if (pct >= 95) return 1.01;
  return 1;
}

function bossHitChanceFromAccuracy(accuracy: number) {
  return clamp(1 - accuracy + accuracy / 2, 0.35, 0.95);
}

function effectiveBossHitChance(player: TypingBossPlayer) {
  const base = bossHitChanceFromAccuracy(player.accuracy);
  return player.classId === "rogue" && player.evadeReady ? base / 2 : base;
}

function defensePercentForPlayer(player: TypingBossPlayer) {
  return Math.round((1 - effectiveBossHitChance(player)) * 100);
}

function attackStrengthForPlayer(player: TypingBossPlayer) {
  const speed = player.averageDps > 0 ? player.averageDps : 1;
  return Math.max(
    1,
    Math.round(
      speed *
        (1 + player.correctStreak * 0.05) *
        (player.nextAttackMultiplier || 1) *
        10
    )
  );
}

function speedMultiplierForPlayer(player: TypingBossPlayer, effectiveDps: number) {
  if (player.averageDps <= 0) return 1;
  if (player.classId === "monk") {
    return clamp(effectiveDps / player.averageDps, 1, 1.75);
  }
  return clamp(effectiveDps / player.averageDps, 0.65, 1.6);
}

function liveAttackStats(
  challenge: TypingBossChallenge,
  player: TypingBossPlayer,
  stats: TypingProgressStats,
  answerInput: string,
  now: number,
  battleStart?: number
) {
  const totalKeystrokes = Math.max(stats.accepted + stats.mistakes, 1);
  const accuracy = clamp(stats.accepted / totalKeystrokes, 0, 1);
  const durationSec = clamp((now - stats.startedAt) / 1000, 0.6, 180);
  const effectiveDps = stats.accepted / durationSec;
  const speedMultiplier = speedMultiplierForPlayer(player, effectiveDps);
  const accuracyMultiplier = accuracyBonusMultiplier(accuracy);
  const nextStreak = player.correctStreak + 1;
  const streakMultiplier = 1 + nextStreak * 0.05;
  const answerLength = answerInput.length || Math.max(...challenge.answers.map((answer) => answer.length));
  const baseCharacters = challenge.question.length + answerLength;
  const buffMultiplier =
    challenge.kind === "damage" ? player.nextAttackMultiplier || 1 : 1;
  const ramp = challenge.kind === "damage" ? damageMultiplier(battleStart, now) : 1;
  const totalMultiplier =
    challenge.movePower *
    speedMultiplier *
    accuracyMultiplier *
    streakMultiplier *
    buffMultiplier *
    ramp;
  const estimatedAmount = Math.max(1, Math.round(baseCharacters * totalMultiplier));

  return {
    accuracy,
    effectiveDps,
    speedMultiplier,
    accuracyMultiplier,
    streakMultiplier,
    totalMultiplier,
    baseCharacters,
    estimatedAmount,
  };
}

function challengeEffectLabel(challenge: TypingBossChallenge) {
  if (challenge.kind === "heal-self" || challenge.kind === "heal-other") return "Healing";
  if (challenge.kind === "buff-other") return "Buff";
  if (challenge.kind === "evade-self") return "Evade";
  if (challenge.kind === "resurrect") return "Revive";
  return "Attack";
}

function challengeEffectValue(
  challenge: TypingBossChallenge,
  preview: ReturnType<typeof liveAttackStats>
) {
  if (challenge.kind === "buff-other") return "+50%";
  if (challenge.kind === "evade-self") return "Ready";
  if (challenge.kind === "resurrect") return "Half HP";
  return combatNumber(preview.estimatedAmount);
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function useNow(intervalMs = 250) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}

function useTypingBossSessionStream(
  sessionId: string | undefined,
  credentials: TypingBossCredentials | null
) {
  const [session, setSession] = useState<TypingBossSessionSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [streamError, setStreamError] = useState("");
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [terminalReason, setTerminalReason] = useState<
    "" | "not-found" | "reconnect-limit"
  >("");
  const hostToken = credentials?.hostToken;
  const code = credentials?.code;
  const playerToken = credentials?.playerToken;

  useEffect(() => {
    if (!sessionId || (!hostToken && !playerToken)) {
      return undefined;
    }

    let closed = false;
    let attempts = 0;
    const activeCredentials = { hostToken, code, playerToken };
    const source = new EventSource(
      getTypingBossEventSourceUrl(sessionId, activeCredentials)
    );
    const role = hostToken ? "host" : "player";
    const credential = hostToken || playerToken || "";
    function rememberExpiry(incoming: TypingBossSessionSnapshot) {
      if (incoming.status === "expired") removeSavedCredential(sessionId!, role, credential);
      else saveCredential(sessionId!, role, credential, incoming.expiresAt);
      if (["closed", "expired"].includes(incoming.status)) source.close();
    }

    async function checkSessionStillExists() {
      try {
        await getTypingBossSession(sessionId, activeCredentials);
      } catch (caught) {
        const status = getErrorStatus(caught);
        if (closed) return;
        if (status === 401 || status === 403 || status === 404 || status === 410) {
          source.close();
          removeSavedCredential(sessionId!, role, credential);
          setConnected(false);
          setTerminalReason("not-found");
          setStreamError("This boss game is no longer available.");
        }
      }
    }

    source.addEventListener("session", (event) => {
      if (closed) return;
      const message = event as MessageEvent<string>;
      const incoming = JSON.parse(message.data) as TypingBossSessionSnapshot;
      rememberExpiry(incoming);
      setSession(previous => acceptSessionSnapshot(previous, incoming));
      setConnected(true);
      setStreamError("");
      setReconnectAttempts(0);
      setTerminalReason("");
      attempts = 0;
    });

    source.addEventListener("patch", (event) => {
      if (closed) return;
      const patch = JSON.parse((event as MessageEvent<string>).data) as SessionPatch;
      if (patch.expiresAt) saveCredential(sessionId!, role, credential, patch.expiresAt);
      if (patch.status && ["closed", "expired"].includes(patch.status)) {
        if (patch.status === "expired") removeSavedCredential(sessionId!, role, credential);
        source.close();
      }
      setSession(previous => previous ? applySessionPatch(previous, patch) : previous);
      setConnected(true);
      setStreamError("");
      attempts = 0;
      setReconnectAttempts(0);
      setTerminalReason("");
    });

    source.onerror = () => {
      if (closed) return;
      attempts += 1;
      setConnected(false);
      setReconnectAttempts(attempts);
      setStreamError("Updates are reconnecting.");
      checkSessionStillExists();

      if (attempts >= MAX_RECONNECT_ATTEMPTS) {
        source.close();
        setTerminalReason("reconnect-limit");
        setStreamError("The connection could not be restored.");
      }
    };

    return () => {
      closed = true;
      source.close();
    };
  }, [code, hostToken, playerToken, sessionId]);

  return {
    connected,
    reconnectAttempts,
    reconnecting: Boolean(streamError && !terminalReason),
    session,
    setSession,
    streamError,
    terminalReason,
  };
}

export function PageFrame({ children, wide=false, battle=false }: { children: React.ReactNode; wide?:boolean; battle?:boolean }) {
  return (
    <Box className={battle ? 'battle-live-page' : undefined}
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
        color: "text.primary",
        py: { xs: 2, md: 3 },
      }}
    >
      <Container maxWidth={wide ? false : "xl"}>{children}</Container>
    </Box>
  );
}

export function BattleMenu({status,children,playerName}:{status:string;children:React.ReactNode;playerName?:string}) {
  const [expanded,setExpanded]=useState(status==='setup');
  useEffect(()=>{setExpanded(status==='setup');},[status]);
  return <Accordion className="battle-menu" disableGutters expanded={expanded} onChange={(_event,value)=>setExpanded(value)}>
    <AccordionSummary expandIcon={<ExpandMoreIcon/>}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={2} rowGap={0}>
        {playerName && <Typography component="span" sx={{fontSize:{xs:16,sm:18},fontWeight:900,color:'#a5f3fc',overflowWrap:'anywhere'}}><Box component="span" sx={{fontSize:'.8em',mr:0.75,color:'text.secondary'}}>You</Box>{playerName}</Typography>}
        <Typography fontWeight={800}>Battle menu</Typography>
      </Stack>
    </AccordionSummary>
    <AccordionDetails><Button component={RouterLink} to="/typing-boss/animations" sx={{mb:1}}>Preview animations</Button>{children}</AccordionDetails>
  </Accordion>;
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <PageFrame>
      <Paper
        elevation={0}
        sx={{
          border: "1px solid #31394a",
          borderRadius: 2,
          p: 3,
          display: "flex",
          alignItems: "center",
          gap: 2,
        }}
      >
        <CircularProgress size={24} />
        <Typography>{label}</Typography>
      </Paper>
    </PageFrame>
  );
}

function ReconnectOverlay({ show }: { show: boolean }) {
  if (!show) return null;

  return (
    <Box
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1300,
        bgcolor: "rgba(7, 9, 14, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          border: "1px solid #31394a",
          borderRadius: 2,
          p: 2,
          minWidth: 220,
          textAlign: "center",
        }}
      >
        <CircularProgress size={30} sx={{ mb: 1 }} />
        <Typography sx={{ fontWeight: 900 }}>Reconnecting</Typography>
      </Paper>
    </Box>
  );
}

function StatusChip({ status }: { status: TypingBossStatus }) {
  const colors: Record<TypingBossStatus, { bg: string; color: string }> = {
    setup: { bg: "#3b2f18", color: "#fde68a" },
    active: { bg: "#123828", color: "#86efac" },
    closed: { bg: "#34212a", color: "#fda4af" },
    expired: { bg: "#34212a", color: "#fda4af" },
    victory: { bg: "#14313a", color: "#67e8f9" },
    defeat: { bg: "#391f1f", color: "#fca5a5" },
    draw: { bg: "#3b2f18", color: "#fde68a" },
  };

  return (
    <Chip
      size="small"
      label={status.toUpperCase()}
      sx={{
        bgcolor: colors[status].bg,
        color: colors[status].color,
        border: `1px solid ${colors[status].color}`,
        fontWeight: 900,
        letterSpacing: 0,
      }}
    />
  );
}

function bossBattleWidth(bossId: TypingBossId, size: "host" | "player") {
  if (bossId === "emberWhelp") {
    return size === "host" ? { xs: 170, md: 220 } : { xs: 190, md: 250 };
  }
  if (bossId === "infernalDragon") {
    return size === "host" ? { xs: 320, md: 430 } : { xs: 340, md: 470 };
  }
  return size === "host" ? { xs: 260, md: 340 } : { xs: 280, md: 380 };
}

function ClassMark({
  classId,
  size = 42,
}: {
  classId: TypingBossClassId;
  size?: number;
}) {
  const info = CLASS_INFO[classId];
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        bgcolor: `${info.color}22`,
        color: info.color,
        border: `2px solid ${info.color}`,
        boxShadow: `0 0 18px ${info.color}3d`,
      }}
    >
      {classIcon(classId)}
    </Box>
  );
}

function classIcon(classId: TypingBossClassId) {
  if (classId === "cleric" || classId === "paladin") return <ShieldIcon />;
  if (classId === "barbarian") return <LocalFireDepartmentIcon />;
  if (classId === "rogue") return <AutoFixHighIcon />;
  if (classId === "necromancer") return <FavoriteIcon />;
  return <BoltIcon />;
}

function playerHealthColor(hp:number,maxHp:number,defeated=false) {
  if(defeated)return "#64748b";
  const ratio=maxHp>0?hp/maxHp:0;
  return ratio<.15?"#ef4444":ratio<.5?"#f97316":"#22c55e";
}

function StatBar({
  value,
  max,
  color,
  height = 10,
  boss = false,
}: {
  value: number;
  max: number;
  color: string;
  height?: number;
  boss?: boolean;
}) {
  return (
    <Box
      sx={{
        height,
        bgcolor: "rgba(148, 163, 184, 0.2)",
        borderRadius: 999,
        overflow: "hidden",
      }}
    >
      {boss?<BossHealthFill hp={value} maxHp={max} color={color}/>:<Box
        sx={{
          width: `${hpPercent(value, max)}%`,
          height: "100%",
          bgcolor: color,
          transition: "width 0.35s ease",
        }}
      />}
    </Box>
  );
}

function moveIcon(moveId: TypingBossMoveId, classId: TypingBossClassId) {
  if (moveId === "weak") return <BoltIcon />;
  if (moveId === "strong") return <AutoFixHighIcon />;
  if (moveId === "potion") return <FavoriteIcon />;
  return classIcon(classId);
}

function CreateGamePage() {
  return <RoomCreationGate>{password => <UnlockedCreateGamePage creationPassword={password} />}</RoomCreationGate>;
}

function UnlockedCreateGamePage({ creationPassword }: { creationPassword: string }) {
  const navigate = useNavigate();
  const [gameName, setGameName] = useState("Typing Boss Battle");
  const [selectedFormStage,setSelectedFormStage]=useState(0);
  const [selectedBossId, setSelectedBossId] =
    useState<TypingBossId>("infernalDragon");
  const [mode, setMode] = useState<TypingBossMode>("proportional");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate() {
    const name = gameName.trim();
    if (!name) return;

    setBusy(true);
    setError("");
    try {
      const response = await createTypingBossSession(name, selectedBossId, mode, creationPassword, selectedFormStage);
      saveCredential(response.sessionId, "host", response.hostToken, response.session.expiresAt);
      navigate(`/typing-boss/host/${response.sessionId}`);
    } catch (caught) {
      setError(messageFromError(caught));
    } finally {
      setBusy(false);
    }
  }

  return <HostSetup bosses={BOSS_CHOICES.map(boss=>({...boss,image:BOSS_SPRITE_ASSETS[boss.id]}))}
    bossId={selectedBossId} onBossChange={setSelectedBossId} formStage={selectedFormStage} onFormChange={setSelectedFormStage} mode={mode} onModeChange={setMode}
    name={gameName} onNameChange={setGameName} onCreate={handleCreate} busy={busy} error={error}/>;
}

function HostSessionPage() {
  const { sessionId } = useParams();
  const normalizedSessionId = normalizeSessionAlias(sessionId || "");
  const hostToken = normalizedSessionId
    ? readSavedCredential(normalizedSessionId, "host")
    : "";
  const {
    connected,
    reconnecting,
    session,
    setSession,
    streamError,
    terminalReason,
  } = useTypingBossSessionStream(
    normalizedSessionId,
    hostToken ? { hostToken } : null
  );
  const [copied, setCopied] = useState(false);
  const [hpMultiplier, setHpMultiplier] = useState(1);
  const [networkMode, setNetworkMode] = useState<'lan'|'wan'>('lan');
  const [bossFormStage,setBossFormStage]=useState(0);
  const [teamMode, setTeamMode] = useState(true);
  const [timePreset, setTimePreset] = useState('300');
  const [customMinutes, setCustomMinutes] = useState('10');
  const selectedTimeLimit = timeLimitSeconds(timePreset, customMinutes);
  const [balanced, setBalanced] = useState(false);
  const [agency, setAgency] = useState(false);
  const [agencyLetters,setAgencyLetters] = useState({power:String(AGENCY_CHARGE.power),special:String(AGENCY_CHARGE.special)});
  const agencyCharge = {power:Number(agencyLetters.power),special:Number(agencyLetters.special)};
  const savedPower=session?.agencyCharge?.power, savedSpecial=session?.agencyCharge?.special;
  useEffect(()=>{
    if (savedPower && savedSpecial) setAgencyLetters({power:String(savedPower),special:String(savedSpecial)});
  },[savedPower,savedSpecial]);
  const [balancedRandomColors,setBalancedRandomColors] = useState(true);
  const [wordFilters, setWordFilters] = useState<WordFilters>({});
  const lobbyPreview = useMemo(() => {
    if (!session || session.mode !== "proportional" || session.status !== "setup") return session;
    const playerHp = 100 * hpMultiplier;
    const bossHp = teamMode?teamStartingHp(session.players.length,hpMultiplier):playerHp*promotionContributions(session.players);
    const sharedHp=teamMode?bossHp:playerHp;
    return { ...session, teamMode, teamHealth:teamMode?{hp:sharedHp,maxHp:sharedHp}:null, typing: session.typing ? (balanced ? initializeBalanced({ ...session.typing, ...wordFilters, ability: session.boss.id==='ladyOfRot'?'rot':session.boss.id==='giantSandWyrm'?'wyrm':session.boss.id==='kraken'?'kraken':"dragon", balancedRandomColors }) : { ...session.typing, ...wordFilters, balanced:false }) : session.typing, boss: { ...session.boss, ...(['kraken','giantSandWyrm'].includes(session.boss.id)?{formStage:bossFormStage,name:(session.boss.id==='kraken'?['Tidelet','Stormcoil','Abyssal Kraken']:['Duneling','Dunereaver','Giant Sand Wyrm'])[bossFormStage]}:{}), hp: bossHp, maxHp: bossHp },
      players: session.players.map(player => ({ ...player, hp: sharedHp, maxHp: sharedHp })) };
  }, [session, hpMultiplier, wordFilters, balanced, balancedRandomColors, teamMode, bossFormStage]);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [outcomeDismissed, setOutcomeDismissed] = useState(false);

  useEffect(()=>{if(session?.teamMode!==undefined)setTeamMode(session.teamMode);},[session?.teamMode]);
  useEffect(()=>{if(session?.agency!==undefined)setAgency(session.agency);},[session?.agency]);
  useEffect(()=>{if(session?.networkMode)setNetworkMode(session.networkMode);},[session?.networkMode]);
  useEffect(()=>{if(session?.boss.formStage!==undefined)setBossFormStage(session.boss.formStage);},[session?.boss.formStage]);

  useEffect(() => {
    if (session?.timeLimitSeconds === undefined) return;
    const seconds = session.timeLimitSeconds;
    setTimePreset(seconds === null ? 'unlimited' : [180, 300, 420].includes(seconds) ? String(seconds) : 'custom');
    if (seconds !== null) setCustomMinutes(String(seconds / 60));
  }, [session?.timeLimitSeconds]);

  useEffect(() => {
    if (session?.status === "active") {
      setOutcomeDismissed(false);
    }
  }, [session?.status]);

  if (!normalizedSessionId || !SESSION_ID_PATTERN.test(normalizedSessionId)) {
    return <Navigate to="/typing-boss" replace />;
  }

  if (!hostToken) {
    return (
      <PageFrame>
        <Alert severity="warning">
          Host access for this game is not saved in this browser.
        </Alert>
      </PageFrame>
    );
  }

  async function copyJoinLink() {
    try {
      await navigator.clipboard.writeText(joinUrlForSession(normalizedSessionId));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch (caught) {
      setActionError(messageFromError(caught));
    }
  }

  async function runHostAction(action: () => Promise<{ session: TypingBossSessionSnapshot }>) {
    setBusy(true);
    setActionError("");
    try {
      const response = await action();
      setSession(previous => acceptSessionSnapshot(previous, response.session));
    } catch (caught) {
      setActionError(messageFromError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (!session && !terminalReason) {
    return <LoadingPanel label="Loading boss game..." />;
  }

  if (!session) {
    return (
      <PageFrame>
        <Alert severity="error">{streamError || "This game is unavailable."}</Alert>
      </PageFrame>
    );
  }

  return (
    <PageFrame wide battle={session.mode==='proportional' && session.status==='active'}>
      <ReconnectOverlay show={reconnecting} />
      {session.mode==='proportional' && <HostPromotionMenu session={session} hostToken={hostToken} onUpdate={incoming=>setSession(previous=>acceptSessionSnapshot(previous,incoming))}/>}
      <Stack spacing={2} className="battle-session-stack">
        <BattleMenu status={session.status}>
          <TextField select label="Boss type" value={session.boss.id} disabled={session.status!=='setup' || busy} SelectProps={{native:true}} InputLabelProps={{shrink:true}}
            sx={{minWidth:240,mb:2}} onChange={event=>runHostAction(()=>changeTypingBoss(normalizedSessionId,hostToken,event.target.value as TypingBossId))}>
            {BOSS_CHOICES.filter(boss=>session.mode==='proportional' || !['kraken','giantSandWyrm','ladyOfRot'].includes(boss.id)).map(boss=><option key={boss.id} value={boss.id}>{boss.name}</option>)}
          </TextField>
      {session.mode==='proportional' && ['kraken','giantSandWyrm'].includes(session.boss.id) && <TextField select label="Boss form" value={bossFormStage} disabled={session.status!=='setup'||busy} onChange={e=>setBossFormStage(Number(e.target.value))} SelectProps={{native:true}} sx={{minWidth:240,mb:2}}>
        {(session.boss.id==='kraken'?['Tidelet · Child · Normal damage','Stormcoil · Juvenile · ×2 damage','Abyssal Kraken · Adult · Normal damage']:['Duneling · Child · Normal damage','Dunereaver · Juvenile · ×2 damage','Giant Sand Wyrm · Adult · Normal damage']).map((name,index)=><option key={index} value={index}>{name}</option>)}
      </TextField>}
      <Button component={RouterLink} to="/typing-boss" startIcon={<HomeIcon />} sx={{ mb: 2, alignSelf: "flex-start" }}>Main menu</Button>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          spacing={2}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant={session.mode === "proportional" ? "h5" : "h4"} sx={{ fontWeight: 950, letterSpacing: 0 }}>
                {session.name}
              </Typography>
              <StatusChip status={session.status} />
              {session.mode === "proportional" && session.status !== "setup" && <Chip label={session.agency ? "Agency" : session.balanced ? "Balanced" : "Randomized"} size="small" />}
              <Chip
                size="small"
                label={connected ? "LIVE" : "OFFLINE"}
                sx={{
                  bgcolor: connected ? "#123828" : "#34212a",
                  color: connected ? "#86efac" : "#fda4af",
                  fontWeight: 900,
                }}
              />
            </Stack>
            <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
              {shortJoinCode(normalizedSessionId)} · {session.players.length} players ·{" "}
              {session.mode === "proportional" ? <SessionRemainingTime expiresAt={session.expiresAt} /> : formatRemaining(session.remainingSeconds)}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Tooltip title="Copy join link">
              <span>
                <IconButton onClick={copyJoinLink}>
                  <ContentCopyIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Chip
              label={copied ? "Copied" : joinUrlForSession(normalizedSessionId)}
              variant="outlined"
              sx={{ maxWidth: { xs: "100%", md: 420 }, fontFamily: "monospace" }}
            />
            <Button variant="outlined" onClick={() => setCodeModalOpen(true)}>
              Display Code
            </Button>
            <Button variant="outlined" onClick={() => setStatsOpen(true)}>
              Stats
            </Button>
            <Button
              variant="contained"
              startIcon={<PlayArrowIcon />}
              disabled={busy || Number.isNaN(selectedTimeLimit) || session.status !== "setup" || (session.mode === "proportional" && (!filteredWordCount(wordFilters) || (agency && !validAgencyCharge(agencyCharge))))}
              onClick={() =>
                runHostAction(() =>
                  startTypingBossSession(normalizedSessionId, hostToken, hpMultiplier, wordFilters.gradeMask === undefined ? undefined : Array.from({length:13}, (_, i) => i).filter(i => wordFilters.gradeMask! & (1 << i)), wordFilters.sentimentMask === undefined ? undefined : SENTIMENTS.filter((_, i) => wordFilters.sentimentMask! & (1 << i)), balanced, balancedRandomColors, teamMode, selectedTimeLimit, networkMode, ['kraken','giantSandWyrm'].includes(session.boss.id)?bossFormStage:session.boss.id==='emberWhelp'?0:session.boss.id==='cindermaw'?1:2, session.mode==='proportional' ? agency : undefined, session.mode==='proportional' && agency ? agencyCharge : undefined)
                )
              }
            >
              Start
            </Button>
            {["victory", "defeat", "draw"].includes(session.status) && <Button variant="contained" disabled={busy}
              onClick={() => runHostAction(() => rematchTypingBossSession(normalizedSessionId, hostToken))}>Rematch</Button>}
            <Button
              variant="outlined"
              color="error"
              startIcon={<CloseIcon />}
              disabled={busy || ["closed", "expired"].includes(session.status)}
              onClick={() =>
                runHostAction(() =>
                  closeTypingBossSession(normalizedSessionId, hostToken)
                )
              }
            >
              Close
            </Button>
          </Stack>
        </Stack>

          {session.status === 'setup' && <Paper variant="outlined" sx={{p: 2.5}}>
            <Stack direction="row" spacing={1} role="group" aria-label="Battle music network" sx={{mb:1}}>
              {(['lan','wan'] as const).map(value=><Chip key={value} label={value.toUpperCase()} aria-pressed={networkMode===value} color={networkMode===value?'primary':'default'} variant={networkMode===value?'filled':'outlined'} disabled={busy} onClick={()=>setNetworkMode(value)}/>)}
            </Stack>
            <Typography variant="body2" sx={{mb:2}}>{networkMode==='lan'?'LAN: battle music plays on the host computer.':'WAN: battle music plays on every connected device.'} Music starts with the countdown.</Typography>
            <TimeLimitSettings preset={timePreset} customMinutes={customMinutes} onPresetChange={setTimePreset}
              onCustomChange={setCustomMinutes} disabled={busy} />
            <Typography variant="body2">Damage for both sides starts at ×1.00 and increases by ×0.01 each second after the countdown.</Typography>
          </Paper>}
          {session.mode === "proportional" && session.status === "setup" && <Paper variant="outlined" sx={{ p: 2.5 }}>
            <FormControlLabel label="Team mode" control={<Switch checked={teamMode} onChange={(_event,checked)=>setTeamMode(checked)} disabled={busy} inputProps={{'aria-label':'Team mode'}}/>}/>
            <Typography variant="body2">{teamMode ? 'One shared team HP bar, equal to the boss’s starting HP. Both HP totals scale with the number of players: three players means ×3 HP for each side. Each hero deals normal damage divided by the number of players. Each hero also has individual HP. Fallen heroes kneel and keep typing; three recovery words restore them to their feet. The round ends when either side runs out of HP.' : 'Second Wind replaces knockouts: keep typing at 75% damage, complete three words to recover to 40% HP, then gain five seconds of protection.'}</Typography>
            <FormControlLabel label="Agency" control={<Switch checked={agency} onChange={(_event,checked)=>setAgency(checked)} disabled={busy} inputProps={{'aria-label':'Agency'}}/>}/>
            {agency ? <>
              <Typography variant="body2">Players choose their move and support targets. The boss aims each attack area, and heroes can move between typing runs.</Typography>
              <Stack direction={{xs:'column',sm:'row'}} spacing={2} sx={{mt:2,mb:1}}>
                {(['power','special'] as const).map(key=>{
                  const invalid=!Number.isSafeInteger(agencyCharge[key]) || agencyCharge[key]<1;
                  return <TextField key={key} type="number" label={key==='power'?'Power attack (red letters)':'Special (yellow letters)'}
                    inputProps={{min:1,step:1}} value={agencyLetters[key]} disabled={busy} error={invalid}
                    helperText={invalid?'Enter a whole number of at least 1.':undefined} sx={{minWidth:240}}
                    onChange={event=>setAgencyLetters({...agencyLetters,[key]:event.target.value})}/>;
                })}
              </Stack>
              <Typography variant="body2" color="text.secondary">These counts apply to the boss and all heroes. Each letter typed correctly on the first try counts.</Typography>
            </> : <>
              <Typography variant="body2">Dragon moves are 50% Tail Whip, 40% Bite/Fireball combined and 10% all-player attack.</Typography>
              <FormControlLabel label="Balanced" control={<Switch checked={balanced} onChange={(_event, checked) => setBalanced(checked)} disabled={busy} inputProps={{ "aria-label": "Balanced" }} />} />
              {balanced && <FormControlLabel label="Random colors" control={<Switch checked={balancedRandomColors} onChange={(_event,checked)=>setBalancedRandomColors(checked)} disabled={busy} inputProps={{"aria-label":"Random colors"}}/>}/>}
              {balanced && <Typography variant="body2">{balancedRandomColors ? "Color chances per word: white 40%, orange 20%, blue 18%, green 15%, crit 4%, special 3%. Monks get 6% specials; their other chances scale down to keep the total at 100%. Banking stays active." : "Glowing triggers: extra attack every 127 correct letters, crit 131, Block 137, special 139, Dodge 149. First triggers are staggered; a trigger appears by every third attack. Monk specials repeat twice as often. Ordinary colored words bank power until their trigger."}</Typography>}
              <Typography variant="body2" sx={{ color:"text.secondary" }}>{balanced ? "Skill-earned power, shared words and banking. Color settings lock at Start." : "Randomized colors, critical hits, dodges, and boss patterns."}</Typography>
            </>}
            <WordFilterChips value={wordFilters} onChange={setWordFilters} disabled={busy} />
            <Typography id="hp-multiplier-label" fontWeight={900}>HP multiplier: ×{hpMultiplier}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
              {teamMode ? `The team and boss each start with ${combatNumber(teamStartingHp(session.players.length,hpMultiplier))} HP (${Math.max(1,session.players.length)} player${session.players.length===1?'':'s'} × base HP × HP multiplier).` : `Players start with ${combatNumber(100*hpMultiplier)} HP each. The boss starts with ${combatNumber(100*hpMultiplier*promotionContributions(session.players))} HP. Each promoted hero adds an extra HP share.`} This HP setting does not change attack damage.
            </Typography>
            <Slider aria-labelledby="hp-multiplier-label" value={hpMultiplier} min={1} max={1.5} step={0.05}
              disabled={busy} valueLabelDisplay="auto" onChange={(_event, value) => setHpMultiplier(value as number)}
              marks={[{ value: 1, label: "1×" }, { value: 1.25, label: "1.25×" }, { value: 1.5, label: "1.5×" }]} />
          </Paper>}
        <HostBattleLog key={session.id} session={session} />
        </BattleMenu>
        {actionError && <Alert severity="error">{actionError}</Alert>}
        {streamError && !reconnecting && <Alert severity="warning">{streamError}</Alert>}

        <BattleStatus session={lobbyPreview!} />

        {session.mode === "proportional" ? <>
          <HostBattlefield session={lobbyPreview!} />
          {filteredWordCount(wordFilters) > 0 && <ContinuousTyping key={`${normalizedSessionId}:${session.status}:${lobbyPreview!.typing!.seed}:${lobbyPreview!.typing!.gradeMask}:${lobbyPreview!.typing!.sentimentMask}:${balanced}:${balancedRandomColors}`} sessionId={normalizedSessionId} countdownEndsAt={session.countdownEndsAt} serverNow={session.serverNow} healingPool={session.clericHealingPool} credentials={{ hostToken }} state={lobbyPreview!.typing!} active={session.status === "active" && connected} agencySession={session.agency?session:undefined}
            hostProfile={{boss:lobbyPreview!.boss,events:collectCombatAnimations(session.projectiles).get("boss") || NO_ANIMATION_EVENTS,serverNow:session.serverNow}} />}
        </> : <Grid container spacing={2}>
          <Grid item xs={12} lg={8}>
            <HostBattlefield session={session} />
          </Grid>
          <Grid item xs={12} lg={4}>
            <Stack spacing={2}>
              <PlayerRoster players={session.players} />
              <BattleLog session={session} />
            </Stack>
          </Grid>
        </Grid>}
      </Stack>
      <HostCodeModal
        open={codeModalOpen}
        sessionId={normalizedSessionId}
        onClose={() => setCodeModalOpen(false)}
      />
      <BattleStatsModal
        open={statsOpen}
        session={session}
        onClose={() => setStatsOpen(false)}
      />
      <BattleOutcomeModal
        onRematch={() => runHostAction(() => rematchTypingBossSession(normalizedSessionId, hostToken))}
        busy={busy}
        host
        open={
          ["victory", "defeat", "draw"].includes(session.status) &&
          !outcomeDismissed &&
          !statsOpen
        }
        session={session}
        onClose={() => setOutcomeDismissed(true)}
        onStats={() => setStatsOpen(true)}
      />
    </PageFrame>
  );
}

function JoinPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const querySession = normalizeSessionAlias(searchParams.get("session") || "");
  const [sessionDigits, setSessionDigits] = useState(
    querySession.replace(/^boss/i, "")
  );
  const [nickname] = useState(readDeviceNickname);
  const [generatedName, setGeneratedName] = useState(() => generateJoinName());
  const name = nickname || generatedName;
  const [classId, setClassId] = useState<TypingBossClassId>("cleric");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const normalizedSessionId = normalizeSessionAlias(sessionDigits);

  async function handleJoin() {
    if (!SESSION_ID_PATTERN.test(normalizedSessionId)) {
      setError("Enter a valid boss session code.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await createTypingBossParticipant(
        normalizedSessionId,
        name,
        classId
      );
      saveCredential(normalizedSessionId, "player", response.playerToken, response.session.expiresAt);
      navigate(`/typing-boss/play/${normalizedSessionId}`);
    } catch (caught) {
      setError(messageFromError(caught));
    } finally {
      setBusy(false);
    }
  }

  return <CharacterSelect classId={classId} onClassChange={setClassId} name={name}
    onShuffle={nickname ? undefined : ()=>setGeneratedName(previous=>generateJoinName(previous))} code={sessionDigits}
    onCodeChange={value=>setSessionDigits(value.replace(/^boss/i,'').toUpperCase().replace(/[^0-9A-F]/g,'').slice(0,3))}
    onJoin={handleJoin} busy={busy} error={error} canJoin={SESSION_ID_PATTERN.test(normalizedSessionId)}/>;
}

function PlayerSessionPage() {
  const { sessionId } = useParams();
  const normalizedSessionId = normalizeSessionAlias(sessionId || "");
  const [playerToken, setPlayerToken] = useState(() =>
    normalizedSessionId
      ? readSavedCredential(normalizedSessionId, "player")
      : ""
  );
  const [playerCode,setPlayerCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [statsOpen, setStatsOpen] = useState(false);
  const [outcomeDismissed, setOutcomeDismissed] = useState(false);
  const {
    reconnecting,
    session,
    streamError,
    terminalReason,
  } = useTypingBossSessionStream(
    normalizedSessionId,
    verified && playerToken ? { playerToken, code:playerCode } : null
  );
  const me = session?.id === normalizedSessionId ? session.players.find(player=>player.code===playerCode) : undefined;
  const myName = me?.name;
  const nicknameUpdatedAt = me?.nicknameUpdatedAt;

  useEffect(() => {
    if (!normalizedSessionId || !playerToken) return;

    let cancelled = false;
    setVerified(false);
    setVerifyError("");
    verifyTypingBossParticipant(normalizedSessionId, playerToken)
      .then(response => {
        if (!cancelled) {
          saveCredential(normalizedSessionId, "player", playerToken, response.session.expiresAt);
          const player = response.session.players.find(item=>item.code===response.code);
          if (player) saveDeviceNickname(player.name, player.nicknameUpdatedAt);
          setPlayerCode(response.code);
          setVerified(true);
        }
      })
      .catch((caught) => {
        if (cancelled) return;
        if ([401, 403, 404, 410].includes(getErrorStatus(caught) || 0)) {
          removeSavedCredential(normalizedSessionId, "player", playerToken);
          setPlayerToken("");
        }
        setVerifyError(messageFromError(caught));
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedSessionId, playerToken]);

  useEffect(() => {
    if (verified && myName) saveDeviceNickname(myName, nicknameUpdatedAt);
  }, [verified, myName, nicknameUpdatedAt]);

  useEffect(() => {
    if (session?.status === "active") {
      setOutcomeDismissed(false);
    }
  }, [session?.status]);

  if (!normalizedSessionId || !SESSION_ID_PATTERN.test(normalizedSessionId)) {
    return <Navigate to="/typing-boss/join" replace />;
  }

  if (!playerToken || !PLAYER_TOKEN_PATTERN.test(playerToken)) {
    return (
      <Navigate
        to={`/typing-boss/join?session=${normalizedSessionId}`}
        replace
      />
    );
  }

  if (verifyError) {
    return (
      <PageFrame>
        <Alert severity="warning">{verifyError}</Alert>
        <Button component={RouterLink} to={`/typing-boss/join?session=${normalizedSessionId}`}>Choose a character</Button>
      </PageFrame>
    );
  }

  if (!verified || (!session && !terminalReason)) {
    return <LoadingPanel label="Joining boss game..." />;
  }

  if (!session) {
    return (
      <PageFrame>
        <Alert severity="error">{streamError || "This game is unavailable."}</Alert>
      </PageFrame>
    );
  }

  if (!me) {
    return (
      <Navigate
        to={`/typing-boss/join?session=${normalizedSessionId}`}
        replace
      />
    );
  }

  if (["closed", "expired"].includes(session.status)) {
    return <PageFrame><Alert severity="info">{session.status === "closed" ? "The host closed this room." : "This room has expired."}</Alert>
      <Button component={RouterLink} to="/typing-boss/join">Join another room</Button></PageFrame>;
  }

  return (
    <PageFrame wide battle={session.mode==='proportional' && session.status==='active'}>
      <BattleMenu status={session.status} playerName={me.name}><Button component={RouterLink} to="/typing-boss" startIcon={<HomeIcon />} sx={{ mb: 2, alignSelf: "flex-start" }}>Main menu</Button>
        {session.mode==='proportional' && <PromotionButton sessionId={normalizedSessionId} playerToken={playerToken} promoted={me.promoted} promotionLevel={me.promotionLevel} disabled={!['setup','active'].includes(session.status)}/>}</BattleMenu>
      <ReconnectOverlay show={reconnecting} />
      <BattleStatus session={session} />
      {session.mode === "proportional" ? <Stack spacing={2} className="battle-session-stack">
        <PlayerTypingBattle session={session} me={me} code={playerCode} playerToken={playerToken} active={session.status === "active" && !me.defeated && !me.timedOut && !reconnecting} />
        {session.leaderboard && <BattleLeaderboard entries={session.leaderboard} />}
      </Stack> : <PlayerBattlePanel
        session={session}
        me={me}
        sessionId={normalizedSessionId}
        code={playerToken}
        onOpenStats={() => setStatsOpen(true)}
      />}
      <BattleStatsModal
        open={statsOpen}
        session={session}
        me={me}
        onClose={() => setStatsOpen(false)}
      />
      <BattleOutcomeModal
        open={
          ["victory", "defeat", "draw"].includes(session.status) &&
          !outcomeDismissed &&
          !statsOpen
        }
        session={session}
        onClose={() => setOutcomeDismissed(true)}
        onStats={() => {
          setOutcomeDismissed(true);
          setStatsOpen(true);
        }}
      />
    </PageFrame>
  );
}

function specialTargetMode(classId: TypingBossClassId) {
  if (classId === "cleric") return "heal";
  if (classId === "paladin") return "buff";
  if (classId === "necromancer") return "resurrect";
  return "";
}

function specialTargetTitle(classId: TypingBossClassId) {
  if (classId === "paladin") return "Buff Target";
  if (classId === "necromancer") return "Resurrection Target";
  return "Heal Target";
}

function specialTargetError(classId: TypingBossClassId) {
  if (classId === "paladin") return "Blessed Rally needs another living player.";
  if (classId === "necromancer") return "Soul Return needs a fallen player.";
  return "Radiant Mend needs a valid target.";
}

function PlayerBattlePanel({
  session,
  me,
  sessionId,
  code,
  onOpenStats,
}: {
  session: TypingBossSessionSnapshot;
  me: TypingBossPlayer;
  sessionId: string;
  code: string;
  onOpenStats: () => void;
}) {
  const [menuIndex, setMenuIndex] = useState(0);
  const [mode, setMode] = useState<"menu" | "target" | "typing">("menu");
  const [challenge, setChallenge] = useState<TypingBossChallenge | null>(null);
  const [typedQuestion, setTypedQuestion] = useState("");
  const [answerInput, setAnswerInput] = useState("");
  const [targetIndex, setTargetIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusText, setStatusText] = useState("");
  const [typingStats, setTypingStats] = useState<TypingProgressStats>({
    accepted: 0,
    mistakes: 0,
    missedTypes: createMissedTypeCounts(),
    startedAt: Date.now(),
    updatedAt: Date.now(),
  });
  const [bonusAnimation, setBonusAnimation] = useState<{
    steps: BonusStep[];
    activeIndex: number;
  } | null>(null);
  const typingRef = useRef({
    question: "",
    answer: "",
    accepted: 0,
    mistakes: 0,
    missedTypes: createMissedTypeCounts(),
    startedAt: 0,
    submitting: false,
  });
  const challengeRef = useRef<TypingBossChallenge | null>(null);
  const modeRef = useRef(mode);
  const meRef = useRef(me);

  useEffect(() => {
    challengeRef.current = challenge;
  }, [challenge]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  const publishTypingStats = useCallback(() => {
    const activeChallenge = challengeRef.current;
    const accepted = activeChallenge
      ? acceptedCharactersForInputs(
          activeChallenge,
          typingRef.current.question,
          typingRef.current.answer
        )
      : typingRef.current.accepted;
    typingRef.current.accepted = accepted;
    setTypingStats({
      accepted,
      mistakes: typingRef.current.mistakes,
      missedTypes: { ...typingRef.current.missedTypes },
      startedAt: typingRef.current.startedAt || Date.now(),
      updatedAt: Date.now(),
    });
  }, []);

  const moves = useMemo(
    () => {
      const info = CLASS_INFO[me.classId];
      const specialDetail = me.specialReady
        ? info.specialDetail
        : me.classId === "monk"
        ? `Ready in ${Math.max(1, 2 - me.monkSpecialCharge)} turn`
        : "Already active";

      return [
        {
          id: "weak" as TypingBossMoveId,
          label: "Weak Attack",
          detail: "Easy",
        },
        {
          id: "strong" as TypingBossMoveId,
          label: "Strong Attack",
          detail: "Medium",
        },
        {
          id: "special" as TypingBossMoveId,
          label: info.special,
          detail: specialDetail,
          disabled: !me.specialReady,
        },
        {
          id: "potion" as TypingBossMoveId,
          label: "Potion",
          detail: "Self heal",
        },
      ];
    },
    [me.classId, me.monkSpecialCharge, me.specialReady]
  );

  const targetCandidates = useMemo(() => {
    const alive = session.players.filter((player) => !player.defeated);
    const allies = alive.filter((player) => player.code !== me.code);
    const targetMode = specialTargetMode(me.classId);
    if (targetMode === "buff") return allies;
    if (targetMode === "resurrect") {
      return session.players.filter((player) => player.defeated && player.code !== me.code);
    }
    if (targetMode === "heal") return allies.length > 0 ? allies : alive;
    return [];
  }, [me.classId, me.code, session.players]);

  const countdown=useBattleCountdown(session.countdownEndsAt,session.serverNow);
  const clock=useCombatClock(session.serverNow);
  const battleStart=session.countdownEndsAt == null ? undefined : session.countdownEndsAt-clock.current;
  const canAct = session.status === "active" && countdown===0 && !me.defeated && !busy;

  const startChallenge = useCallback(
    async (moveId: TypingBossMoveId, targetCode?: string) => {
      if (!canAct) return;

      setBusy(true);
      setError("");
      setStatusText("");
      try {
        const response = await createTypingBossChallenge(
          sessionId,
          code,
          moveId,
          targetCode
        );
        typingRef.current = {
          question: "",
          answer: "",
          accepted: 0,
          mistakes: 0,
          missedTypes: createMissedTypeCounts(),
          startedAt: Date.now(),
          submitting: false,
        };
        setTypingStats({
          accepted: 0,
          mistakes: 0,
          missedTypes: createMissedTypeCounts(),
          startedAt: typingRef.current.startedAt,
          updatedAt: Date.now(),
        });
        setBonusAnimation(null);
        setChallenge(response.challenge);
        setTypedQuestion("");
        setAnswerInput("");
        setMode("typing");
      } catch (caught) {
        setError(messageFromError(caught));
      } finally {
        setBusy(false);
      }
    },
    [canAct, code, sessionId]
  );

  const chooseSelectedMove = useCallback(() => {
    const move = moves[menuIndex];
    if (!move || !canAct) return;
    if (move.disabled) {
      setError(
        meRef.current.classId === "monk"
          ? "Third Palm is ready every third turn."
          : "That special is already active."
      );
      return;
    }

    if (move.id === "special" && specialTargetMode(meRef.current.classId)) {
      if (targetCandidates.length === 0) {
        setError(specialTargetError(meRef.current.classId));
        return;
      }
      setTargetIndex(0);
      setMode("target");
      return;
    }

    startChallenge(move.id);
  }, [canAct, menuIndex, moves, startChallenge, targetCandidates.length]);

  const recordMistake = useCallback((type: MissedCharacterType) => {
    typingRef.current.mistakes += 1;
    typingRef.current.missedTypes[type] += 1;
    publishTypingStats();
  }, [publishTypingStats]);

  const completeAnswer = useCallback(
    async (answerText: string) => {
      const activeChallenge = challengeRef.current;
      if (!activeChallenge || typingRef.current.submitting) return;

      typingRef.current.submitting = true;
      setBusy(true);
      setError("");
      setStatusText("Adding attack bonuses.");
      const acceptedCharacters = acceptedCharactersForInputs(
        activeChallenge,
        typingRef.current.question,
        typingRef.current.answer
      );
      typingRef.current.accepted = acceptedCharacters;
      const finalTypingStats = {
        accepted: acceptedCharacters,
        mistakes: typingRef.current.mistakes,
        missedTypes: { ...typingRef.current.missedTypes },
        startedAt: typingRef.current.startedAt,
        updatedAt: Date.now(),
      };
      const preview = liveAttackStats(
        activeChallenge,
        meRef.current,
        finalTypingStats,
        answerText,
        Date.now(),
        battleStart
      );
      const steps: BonusStep[] = [
        {
          label: "Characters",
          value: `${preview.baseCharacters}`,
        },
        {
          label: "Move Power",
          value: `x${activeChallenge.movePower.toFixed(2)}`,
        },
        {
          label: "Speed",
          value: `x${preview.speedMultiplier.toFixed(2)}`,
        },
        {
          label: "Accuracy",
          value: `x${preview.accuracyMultiplier.toFixed(2)}`,
        },
        {
          label: "Streak",
          value: `x${preview.streakMultiplier.toFixed(2)}`,
        },
        {
          label: challengeEffectLabel(activeChallenge),
          value: challengeEffectValue(activeChallenge, preview),
        },
      ];
      if (
        activeChallenge.kind === "damage" &&
        (meRef.current.nextAttackMultiplier || 1) > 1
      ) {
        steps.splice(5, 0, {
          label: "Paladin Buff",
          value: `x${meRef.current.nextAttackMultiplier.toFixed(2)}`,
        });
      }
      setBonusAnimation({ steps, activeIndex: -1 });
      for (let index = 0; index < steps.length; index += 1) {
        setBonusAnimation({ steps, activeIndex: index });
        await sleep(360);
      }
      setStatusText("Projectile launched.");
      try {
        await submitTypingBossAction(sessionId, code, {
          challengeId: activeChallenge.id,
          answerText,
          durationMs: Date.now() - typingRef.current.startedAt,
          acceptedCharacters,
          mistakes: typingRef.current.mistakes,
        });
        setChallenge(null);
        setTypedQuestion("");
        setAnswerInput("");
        setBonusAnimation(null);
        setTypingStats({
          accepted: 0,
          mistakes: 0,
          missedTypes: createMissedTypeCounts(),
          startedAt: Date.now(),
          updatedAt: Date.now(),
        });
        setMode("menu");
      } catch (caught) {
        setError(messageFromError(caught));
        setBonusAnimation(null);
        typingRef.current.submitting = false;
      } finally {
        setBusy(false);
      }
    },
    [battleStart, code, sessionId]
  );

  const processTypingKey = useCallback(
    (event: KeyboardEvent) => {
      const activeChallenge = challengeRef.current;
      if (!activeChallenge || typingRef.current.submitting) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setChallenge(null);
        setTypedQuestion("");
        setAnswerInput("");
        setMode("menu");
        return;
      }

      if (event.key === "Backspace") {
        event.preventDefault();
        if (typingRef.current.answer.length > 0) {
          const next = typingRef.current.answer.slice(0, -1);
          typingRef.current.answer = next;
          setAnswerInput(next);
          publishTypingStats();
          return;
        }

        if (typingRef.current.question.length > 0) {
          const next = typingRef.current.question.slice(0, -1);
          typingRef.current.question = next;
          setTypedQuestion(next);
          publishTypingStats();
        }
        return;
      }

      if (event.key.length !== 1) return;
      event.preventDefault();

      const typedQuestionValue = typingRef.current.question;
      const questionComplete = typedQuestionValue === activeChallenge.question;
      if (!questionComplete) {
        if (typedQuestionValue.length >= activeChallenge.question.length) {
          recordMistake("extra");
          return;
        }

        const expected = activeChallenge.question[typedQuestionValue.length];
        const next = typedQuestionValue + event.key;
        typingRef.current.question = next;
        setTypedQuestion(next);
        if (!keyMatches(event.key, expected)) {
          recordMistake(classifyCharacterType(expected));
          return;
        }
        publishTypingStats();
        return;
      }

      const proposed = typingRef.current.answer + event.key;
      const maxAnswerLength = Math.max(
        ...activeChallenge.answers.map((answer) => answer.length)
      );
      if (typingRef.current.answer.length >= maxAnswerLength) {
        recordMistake("extra");
        return;
      }

      const matches = activeChallenge.answers.filter((answer) =>
        normalizeAnswerText(answer).startsWith(proposed)
      );

      typingRef.current.answer = proposed;
      setAnswerInput(proposed);
      if (matches.length === 0) {
        recordMistake(classifyCharacterType(event.key));
        return;
      }
      publishTypingStats();

      const exact = matches.filter((answer) => normalizeAnswerText(answer) === proposed);
      if (matches.length === 1 && exact.length === 1) {
        completeAnswer(exact[0]);
      }
    },
    [completeAnswer, publishTypingStats, recordMistake]
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      if (modeRef.current === "typing") {
        processTypingKey(event);
        return;
      }

      if (!canAct) return;

      if (modeRef.current === "target") {
        if (["s", "e"].includes(event.key.toLowerCase())) {
          event.preventDefault();
          setTargetIndex((value) =>
            targetCandidates.length
              ? (value - 1 + targetCandidates.length) % targetCandidates.length
              : 0
          );
        } else if (["f", "d"].includes(event.key.toLowerCase())) {
          event.preventDefault();
          setTargetIndex((value) =>
            targetCandidates.length ? (value + 1) % targetCandidates.length : 0
          );
        } else if (event.key === "Enter") {
          event.preventDefault();
          const target = targetCandidates[targetIndex];
          if (target) startChallenge("special", target.code);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setMode("menu");
        }
        return;
      }

      const key = event.key.toLowerCase();
      if (["s", "d", "f", "e"].includes(key)) {
        event.preventDefault();
        setMenuIndex((value) => {
          const row = Math.floor(value / 2);
          const col = value % 2;
          if (key === "s") return row * 2 + Math.max(0, col - 1);
          if (key === "f") return row * 2 + Math.min(1, col + 1);
          if (key === "e") return Math.max(0, row - 1) * 2 + col;
          return Math.min(1, row + 1) * 2 + col;
        });
      } else if (event.key === "Enter") {
        event.preventDefault();
        chooseSelectedMove();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canAct,
    chooseSelectedMove,
    processTypingKey,
    startChallenge,
    targetCandidates,
    targetIndex,
  ]);

  useEffect(() => {
    if (mode === "target" && targetIndex >= targetCandidates.length) {
      setTargetIndex(0);
    }
  }, [mode, targetCandidates.length, targetIndex]);

  const activeAnswerMatches = challenge
    ? challenge.answers.filter((answer) =>
        normalizeAnswerText(answer).startsWith(answerInput)
      )
    : [];

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between">
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Typography variant="h4" sx={{ fontWeight: 950, letterSpacing: 0 }}>
              {session.name}
            </Typography>
            <StatusChip status={session.status} />
            <Chip
              label={me.code}
              variant="outlined"
              sx={{ fontFamily: "monospace", fontWeight: 900 }}
            />
          </Stack>
          <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
            {me.name} · {me.classLabel} · {formatRemaining(session.remainingSeconds)}
          </Typography>
        </Box>

        <Button
          variant="outlined"
          onClick={onOpenStats}
          sx={{ alignSelf: { xs: "stretch", md: "flex-start" } }}
        >
          Stats
        </Button>

        <Paper
          elevation={0}
          sx={{
            minWidth: { xs: "100%", md: 300 },
            border: "1px solid #31394a",
            borderRadius: 2,
            p: 1.5,
          }}
        >
          <Stack spacing={0.75}>
            <Stack direction="row" spacing={1} alignItems="center">
              <ClassMark classId={me.classId} size={38} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 950 }}>{me.name}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Accuracy {Math.round(me.accuracy * 100)}% · Streak{" "}
                  {me.correctStreak}
                </Typography>
              </Box>
            </Stack>
            <StatBar value={me.hp} max={me.maxHp} color={playerHealthColor(me.hp,me.maxHp,me.defeated)} />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              HP {combatNumber(me.hp)}/{combatNumber(me.maxHp)}
            </Typography>
          </Stack>
        </Paper>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {statusText && <Alert severity="info">{statusText}</Alert>}

      <Grid container spacing={2} alignItems="flex-start">
        <Grid item xs={12} lg={8}>
          <Stack spacing={2}>
            <PlayerBattlefield session={session} me={me} />
            <Paper
              elevation={0}
              sx={{
                border: "1px solid #31394a",
                borderRadius: 2,
                p: { xs: 1.25, md: 2 },
                bgcolor: "#071018",
                boxShadow: "0 0 0 2px #080b10, inset 0 0 0 2px #c08b32",
              }}
            >
              {mode === "typing" && challenge ? (
                <TypingChallengeView
                  challenge={challenge}
                  battleStart={battleStart}
                  player={me}
                  typingStats={typingStats}
                  typedQuestion={typedQuestion}
                  answerInput={answerInput}
                  activeAnswerMatches={activeAnswerMatches}
                  bonusAnimation={bonusAnimation}
                  busy={busy}
                />
              ) : mode === "target" ? (
                <TargetSelector
                  title={specialTargetTitle(me.classId)}
                  emptyLabel={specialTargetError(me.classId)}
                  targets={targetCandidates}
                  selectedIndex={targetIndex}
                  onSelect={(index) => setTargetIndex(index)}
                  onConfirm={() => {
                    const target = targetCandidates[targetIndex];
                    if (target) startChallenge("special", target.code);
                  }}
                />
              ) : (
                <MoveMenu
                  moves={moves}
                  selectedIndex={menuIndex}
                  classId={me.classId}
                  disabled={!canAct}
                  onSelect={(index) => setMenuIndex(index)}
                  onConfirm={chooseSelectedMove}
                />
              )}
            </Paper>
          </Stack>
        </Grid>
        <Grid item xs={12} lg={4}>
          <Stack spacing={2}>
            <PlayerRoster players={session.players} />
            <BattleLog session={session} compact />
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}

function MoveMenu({
  moves,
  selectedIndex,
  classId,
  disabled,
  onSelect,
  onConfirm,
}: {
  moves: { id: TypingBossMoveId; label: string; detail: string; disabled?: boolean }[];
  selectedIndex: number;
  classId: TypingBossClassId;
  disabled: boolean;
  onSelect: (index: number) => void;
  onConfirm: () => void;
}) {
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6" sx={{ fontWeight: 950 }}>
          Action Menu
        </Typography>
        <Chip
          size="small"
          icon={<KeyboardIcon />}
          label="S D F E"
          variant="outlined"
          sx={{ fontWeight: 900 }}
        />
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 1,
        }}
      >
        {moves.map((move, index) => {
          const selected = index === selectedIndex;
          return (
            <Button
              key={move.id}
              variant={selected ? "contained" : "outlined"}
              disabled={disabled || move.disabled}
              onClick={() => onSelect(index)}
              onDoubleClick={onConfirm}
              sx={{
                minHeight: 96,
                borderRadius: 2,
                justifyContent: "flex-start",
                textAlign: "left",
                p: 1.25,
                outline: selected ? "2px solid #facc15" : "none",
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ width: "100%" }}>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: "50%",
                    display: "grid",
                    placeItems: "center",
                    bgcolor: selected ? "rgba(15,23,42,.22)" : "rgba(103,232,249,.08)",
                  }}
                >
                  {moveIcon(move.id, classId)}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 950, lineHeight: 1.15 }}>
                    {move.label}
                  </Typography>
                  <Typography variant="caption" sx={{ opacity: 0.82 }}>
                    {move.detail}
                  </Typography>
                </Box>
              </Stack>
            </Button>
          );
        })}
      </Box>
      <Button
        variant="contained"
        disabled={disabled || Boolean(moves[selectedIndex]?.disabled)}
        onClick={onConfirm}
      >
        Select
      </Button>
    </Stack>
  );
}

function TargetSelector({
  title,
  emptyLabel,
  targets,
  selectedIndex,
  onSelect,
  onConfirm,
}: {
  title: string;
  emptyLabel: string;
  targets: TypingBossPlayer[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onConfirm: () => void;
}) {
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6" sx={{ fontWeight: 950 }}>
          {title}
        </Typography>
        <Chip size="small" label="Enter" variant="outlined" sx={{ fontWeight: 900 }} />
      </Stack>
      <Stack spacing={1}>
        {targets.length === 0 && (
          <Alert severity="info">{emptyLabel}</Alert>
        )}
        {targets.map((target, index) => (
          <Button
            key={target.code}
            variant={index === selectedIndex ? "contained" : "outlined"}
            onClick={() => onSelect(index)}
            sx={{ justifyContent: "stretch", borderRadius: 2, p: 1 }}
          >
            <Stack spacing={0.75} sx={{ width: "100%" }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography sx={{ fontWeight: 950 }}>{target.name}</Typography>
                <Typography>{combatNumber(target.hp)}/{combatNumber(target.maxHp)}</Typography>
              </Stack>
              <StatBar value={target.hp} max={target.maxHp} color={playerHealthColor(target.hp,target.maxHp,target.defeated)} />
            </Stack>
          </Button>
        ))}
      </Stack>
      <Button variant="contained" onClick={onConfirm} disabled={targets.length === 0}>
        Select Target
      </Button>
    </Stack>
  );
}

function TypingChallengeView({
  challenge,
  battleStart,
  player,
  typingStats,
  typedQuestion,
  answerInput,
  activeAnswerMatches,
  bonusAnimation,
  busy,
}: {
  challenge: TypingBossChallenge;
  battleStart?: number;
  player: TypingBossPlayer;
  typingStats: TypingProgressStats;
  typedQuestion: string;
  answerInput: string;
  activeAnswerMatches: string[];
  bonusAnimation: { steps: BonusStep[]; activeIndex: number } | null;
  busy: boolean;
}) {
  const now = useNow(120);
  const questionDone = typedQuestion === challenge.question;
  const uniqueAnswer =
    answerInput && activeAnswerMatches.length === 1
      ? activeAnswerMatches[0]
      : "";
  const missedEntries = missedTypeEntries(typingStats.missedTypes);
  const preview = liveAttackStats(
    challenge,
    player,
    typingStats,
    answerInput,
    now,
    battleStart
  );

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6" sx={{ fontWeight: 950 }}>
          {challenge.moveLabel}
        </Typography>
        <Chip size="small" label={challenge.difficulty.toUpperCase()} />
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(4, minmax(0, 1fr))",
          },
          gap: 1,
        }}
      >
        {[
          {
            label: "Live Accuracy",
            value: `${Math.round(preview.accuracy * 100)}%`,
          },
          {
            label: "DPS",
            value: combatNumber(preview.effectiveDps),
          },
          {
            label: "Multiplier",
            value: `x${preview.totalMultiplier.toFixed(2)}`,
          },
          {
            label: "Misses",
            value: `${typingStats.mistakes}`,
          },
          {
            label: challengeEffectLabel(challenge),
            value: challengeEffectValue(challenge, preview),
          },
        ].map((stat) => (
          <Box
            key={stat.label}
            sx={{
              border: "1px solid #31394a",
              borderRadius: 1,
              p: 0.75,
              bgcolor: "#0f151f",
            }}
          >
            <Typography
              variant="caption"
              sx={{ color: "text.secondary", fontWeight: 800 }}
            >
              {stat.label}
            </Typography>
            <Typography sx={{ fontWeight: 950, fontSize: 18 }}>
              {stat.value}
            </Typography>
          </Box>
        ))}
      </Box>

      {missedEntries.length > 0 && (
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
          <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 900 }}>
            Missed Types
          </Typography>
          {missedEntries.map((entry) => (
            <Chip
              key={entry.type}
              size="small"
              label={`${MISSED_CHARACTER_TYPE_LABELS[entry.type]} ${entry.count}`}
              sx={{
                height: 22,
                bgcolor: "rgba(251,113,133,.12)",
                color: "#fecdd3",
                border: "1px solid rgba(251,113,133,.45)",
                fontWeight: 900,
              }}
            />
          ))}
        </Stack>
      )}

      <Box
        sx={{
          border: "1px solid #31394a",
          borderRadius: 2,
          p: 1.5,
          bgcolor: "#0f151f",
        }}
      >
        <Typography
          component="div"
          sx={{
            fontFamily: "monospace",
            fontSize: 19,
            lineHeight: 1.55,
            overflowWrap: "anywhere",
          }}
        >
          {challenge.question.split("").map((char, index) => {
            const typed = index < typedQuestion.length;
            const typedChar = typed ? typedQuestion[index] : "";
            const correct = typed && keyMatches(typedChar, char);
            const wrong = typed && !correct;
            const active = !typed && index === typedQuestion.length;
            return (
              <Box
                key={`${char}-${index}`}
                component="span"
                title={wrong ? `Expected ${char === " " ? "space" : char}` : undefined}
                sx={{
                  color: wrong
                    ? "#fb7185"
                    : correct
                    ? "#facc15"
                    : active
                    ? "#f8fafc"
                    : "#94a3b8",
                  bgcolor: wrong
                    ? "rgba(251,113,133,.16)"
                    : active
                    ? "rgba(103,232,249,.18)"
                    : "transparent",
                  borderBottom: wrong ? "2px solid #fb7185" : "none",
                  borderRadius: active || wrong ? 1 : 0,
                  px: active || wrong ? 0.25 : 0,
                }}
              >
                {(typed ? typedChar : char) === " " ? "\u00a0" : typed ? typedChar : char}
              </Box>
            );
          })}
        </Typography>
      </Box>

      {questionDone && (
        <Stack spacing={1}>
          <Typography sx={{ color: "text.secondary", fontWeight: 800 }}>
            Answer
          </Typography>
          <Box
            sx={{
              minHeight: 38,
              border: "1px solid #31394a",
              borderRadius: 2,
              px: 1.25,
              display: "flex",
              alignItems: "center",
              fontFamily: "monospace",
              fontSize: 20,
              color: "#67e8f9",
            }}
          >
            {answerInput ? (
              answerInput.split("").map((char, index) => {
                const valid = answerCharacterIsValidPrefix(
                  challenge.answers,
                  answerInput,
                  index
                );
                return (
                  <Box
                    key={`${char}-${index}`}
                    component="span"
                    sx={{
                      color: valid ? "#67e8f9" : "#fb7185",
                      bgcolor: valid ? "transparent" : "rgba(251,113,133,.16)",
                      borderBottom: valid ? "none" : "2px solid #fb7185",
                      borderRadius: valid ? 0 : 1,
                      px: valid ? 0 : 0.25,
                    }}
                  >
                    {char === " " ? "\u00a0" : char}
                  </Box>
                );
              })
            ) : (
              "\u00a0"
            )}
          </Box>
          <Grid container spacing={1}>
            {challenge.answers.map((answer) => {
              const shouldHighlight =
                Boolean(answerInput) &&
                normalizeAnswerText(answer).startsWith(answerInput) &&
                (!uniqueAnswer || uniqueAnswer === answer);

              return (
                <Grid item xs={12} sm={6} key={answer}>
                  <Paper
                    elevation={0}
                    sx={{
                      border: shouldHighlight
                        ? "1px solid #67e8f9"
                        : "1px solid #31394a",
                      borderRadius: 2,
                      p: 1,
                      bgcolor: shouldHighlight
                        ? "rgba(103,232,249,.12)"
                        : "#151b25",
                    }}
                  >
                    <Typography
                      sx={{
                        fontFamily: "monospace",
                        fontSize: 17,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {answer.split("").map((char, index) => (
                        <Box
                          key={`${answer}-${index}`}
                          component="span"
                          sx={{
                            color:
                              shouldHighlight && index < answerInput.length
                                ? "#facc15"
                                : "#dbe4f0",
                            bgcolor:
                              shouldHighlight && index < answerInput.length
                                ? "rgba(250,204,21,.12)"
                                : "transparent",
                          }}
                        >
                          {char === " " ? "\u00a0" : char}
                        </Box>
                      ))}
                    </Typography>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </Stack>
      )}

      {bonusAnimation && (
        <Box
          sx={{
            border: "1px solid #c08b32",
            borderRadius: 1,
            p: 1,
            bgcolor: "rgba(192,139,50,.12)",
          }}
        >
          <Typography sx={{ fontWeight: 950, mb: 0.75 }}>
            Bonus Roll-Up
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
              },
              gap: 0.75,
            }}
          >
            {bonusAnimation.steps.map((step, index) => (
              <Box
                key={step.label}
                sx={{
                  border:
                    index <= bonusAnimation.activeIndex
                      ? "1px solid #facc15"
                      : "1px solid #31394a",
                  borderRadius: 1,
                  p: 0.75,
                  bgcolor:
                    index <= bonusAnimation.activeIndex
                      ? "rgba(250,204,21,.16)"
                      : "rgba(15,23,42,.65)",
                  transform:
                    index === bonusAnimation.activeIndex
                      ? "translateY(-2px)"
                      : "none",
                  transition: "all .18s ease",
                }}
              >
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {step.label}
                </Typography>
                <Typography sx={{ fontWeight: 950 }}>{step.value}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {busy && (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={18} />
          <Typography sx={{ color: "text.secondary" }}>Launching</Typography>
        </Stack>
      )}
    </Stack>
  );
}

function PlayerRoster({ players }: { players: TypingBossPlayer[] }) {
  return (
    <Paper
      elevation={0}
      sx={{ border: "1px solid #31394a", borderRadius: 2, p: 2 }}
    >
      <Typography variant="h6" sx={{ fontWeight: 950, mb: 1.5 }}>
        Party
      </Typography>
      <Stack spacing={1}>
        {players.length === 0 && (
          <Typography sx={{ color: "text.secondary" }}>Waiting for players.</Typography>
        )}
        {players.map((player) => (
          <Box key={player.code}>
            <Stack direction="row" spacing={1} alignItems="center">
              <ClassMark classId={player.classId} size={36} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" justifyContent="space-between" spacing={1}>
                  <Typography sx={{ fontWeight: 900, overflowWrap: "anywhere" }}>
                    {player.name}
                  </Typography>
                  <Typography sx={{ color: "text.secondary" }}>
                    {combatNumber(player.hp)}/{combatNumber(player.maxHp)}
                  </Typography>
                </Stack>
                <StatBar
                  value={player.hp}
                  max={player.maxHp}
                  color={playerHealthColor(player.hp,player.maxHp,player.defeated)}
                />
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {Math.round(player.accuracy * 100)}% · DPS{" "}
                  {combatNumber(player.averageDps)} · Dmg {combatNumber(player.totalDamage)} · Heal{" "}
                  {combatNumber(player.totalHealing)}
                </Typography>
              </Box>
            </Stack>
            <Divider sx={{ mt: 1, borderColor: "#262f3d" }} />
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

function BattleLog({
  session,
  compact = false,
}: {
  session: TypingBossSessionSnapshot;
  compact?: boolean;
}) {
  const colorByTone: Record<string, string> = {
    info: "#aab4c4",
    hit: COMBAT_COLORS.damage,
    miss: "#fda4af",
    heal: COMBAT_COLORS.healing,
    danger: COMBAT_COLORS.damage,
    evade: COMBAT_COLORS.dodge,
    victory: "#67e8f9",
  };

  return (
    <Accordion
      elevation={0}
      disableGutters
      sx={{
        border: "1px solid #31394a",
        borderRadius: 2,
        bgcolor: "background.paper",
        overflow: "hidden",
        "&:before": { display: "none" },
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="h6" sx={{ fontWeight: 950 }}>
            Battle Log
          </Typography>
          <Chip size="small" label={session.log.length} />
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0 }}>
        <Stack
          spacing={0.75}
          sx={{ maxHeight: compact ? 240 : 380, overflowY: "auto" }}
        >
          {session.log.length === 0 && (
            <Typography sx={{ color: "text.secondary" }}>
              No actions yet.
            </Typography>
          )}
          {session.log
            .slice()
            .reverse()
            .map((entry) => (
              <Typography
                key={entry.id}
                sx={{
                  color: colorByTone[entry.tone] || "text.secondary",
                  fontWeight: entry.tone === "victory" ? 950 : 700,
                  fontSize: compact ? 14 : 15,
                }}
              >
                {entry.message}
              </Typography>
            ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

function HostCodeModal({
  open,
  sessionId,
  onClose,
}: {
  open: boolean;
  sessionId: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    await navigator.clipboard.writeText(shortJoinCode(sessionId));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 950 }}>Game Code</DialogTitle>
      <DialogContent>
        <Stack spacing={2} alignItems="center" sx={{ py: 1 }}>
          <Typography
            sx={{
              fontFamily: "'Courier New', monospace",
              fontSize: { xs: 48, md: 76 },
              fontWeight: 950,
              color: "#67e8f9",
              textShadow: "0 4px 0 #000",
              letterSpacing: 0,
            }}
          >
            {shortJoinCode(sessionId)}
          </Typography>
          <Typography sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
            Enter these three characters in the join menu.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={copyCode}>{copied ? "Copied" : "Copy Code"}</Button>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function BattleOutcomeModal({
  open,
  session,
  onClose,
  onStats,
  host = false,
  onRematch,
  busy = false,
}: {
  onRematch?: () => void;
  busy?: boolean;
  open: boolean;
  session: TypingBossSessionSnapshot;
  onClose: () => void;
  onStats: () => void;
  host?: boolean;
}) {
  const victory = session.mode === "proportional" && host ? session.status === "defeat" : session.status === "victory";
  const draw = session.status === 'draw';
  const ending = useDragonEnding(session);
  const celebrating = useVictoryCelebration(session);
  const openPlayerStats = !host && session.status === 'victory';
  useEffect(()=>{
    if(open && openPlayerStats && !celebrating)onStats();
  },[open,openPlayerStats,celebrating,onStats]);
  return (
    <Dialog open={open && !openPlayerStats && !ending.playing && !celebrating} onClose={onClose} maxWidth={session.mode === "proportional" ? "md" : "sm"} fullWidth>
      <DialogTitle
        sx={{
          fontWeight: 950,
          color: draw ? '#fde68a' : victory ? "#67e8f9" : "#fb7185",
          textAlign: "center",
          fontSize: { xs: 30, md: 42 },
          letterSpacing: 0,
        }}
      >
        {draw ? 'DRAW' : victory ? "VICTORY" : "DEFEAT"}
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ textAlign: "center", color: "text.secondary" }}>
          {session.endReason === 'time-limit' ? `Time is up! Team HP: ${session.timedResult?.teamHpPercent.toFixed(1)}% · Boss HP: ${session.timedResult?.bossHpPercent.toFixed(1)}%. ${draw ? 'Both sides finished with the same HP percentage.' : session.status === 'victory' ? 'The team wins with the higher remaining HP percentage.' : 'The boss wins with the higher remaining HP percentage.'}` : session.mode === "proportional" && host ? victory ? "Your dragon defeated the party." : "The players defeated your dragon." : victory
            ? `${session.boss.name} has fallen.`
            : "The party was knocked out."}
        </Typography>
        {session.leaderboard && <BattleLeaderboard entries={session.leaderboard} />}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", pb: 2 }}>
        <Button onClick={onStats} variant="outlined">
          See Stats
        </Button>
        {onRematch ? <Button onClick={onRematch} disabled={busy} variant="contained">Rematch</Button> :
          <Typography color="text.secondary">Waiting for the host to start a rematch.</Typography>}
        <Button onClick={onClose}>Back to battle</Button>
      </DialogActions>
    </Dialog>
  );
}

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <Box
      sx={{
        border: "1px solid #31394a",
        borderRadius: 1,
        p: 1,
        bgcolor: "#0f151f",
      }}
    >
      <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 800 }}>
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 950, fontSize: 20, color: label === "Damage" || label === "Avg DPS" || label === "Boss Hits" ? COMBAT_COLORS.damage : label === "Healing" || label === "Revives" ? COMBAT_COLORS.healing : label === "Buffs" ? COMBAT_COLORS.shield : label === "Evades" || label === "Dodges" ? COMBAT_COLORS.dodge : undefined }}>{value}</Typography>
    </Box>
  );
}

export function BattleStatsModal({
  open,
  session,
  me,
  onClose,
}: {
  open: boolean;
  session: TypingBossSessionSnapshot;
  me?: TypingBossPlayer;
  onClose: () => void;
}) {
  if (session.mode === "proportional") {
    return <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ fontWeight: 950 }}>Proportional Battle Stats</DialogTitle>
      <DialogContent>{session.leaderboard ? <BattleLeaderboard entries={session.leaderboard} /> : <DamageBoard session={session} personal={Boolean(me)} />}</DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>;
  }
  const rankedPlayers = [...session.players].sort(
    (a, b) => b.totalDamage - a.totalDamage
  );
  const focus = me || rankedPlayers[0] || null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 950 }}>
        {me ? "Personal Stats" : "Battle Stats"}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {focus && (
            <Paper
              elevation={0}
              sx={{ border: "1px solid #31394a", borderRadius: 2, p: 2 }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                <ClassMark classId={focus.classId} size={42} />
                <Box>
                  <Typography sx={{ fontWeight: 950 }}>{focus.name}</Typography>
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    {focus.classLabel}
                  </Typography>
                </Box>
              </Stack>
              <Grid container spacing={1}>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Damage" value={combatNumber(focus.totalDamage)} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Healing" value={combatNumber(focus.totalHealing)} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Accuracy" value={`${Math.round(focus.accuracy * 100)}%`} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Avg DPS" value={combatNumber(focus.averageDps)} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Turns" value={focus.turnsTaken} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Buffs" value={focus.totalBuffs} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Revives" value={focus.totalResurrections} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Evades" value={focus.specialEvades} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Boss Hits" value={focus.bossHitsTaken} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <StatTile label="Dodges" value={focus.regularBossMisses} />
                </Grid>
              </Grid>
            </Paper>
          )}

          <Stack spacing={1}>
            <Typography sx={{ fontWeight: 950 }}>Party Ranking</Typography>
            {rankedPlayers.map((player, index) => (
              <Paper
                key={player.code}
                elevation={0}
                sx={{ border: "1px solid #31394a", borderRadius: 1, p: 1 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography sx={{ fontWeight: 950, width: 28 }}>
                    #{index + 1}
                  </Typography>
                  <ClassMark classId={player.classId} size={34} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography sx={{ fontWeight: 900, overflowWrap: "anywhere" }}>{player.name}</Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      Dmg {combatNumber(player.totalDamage)} | Heal {combatNumber(player.totalHealing)} | Buff{" "}
                      {player.totalBuffs} | Revive {player.totalResurrections}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button component={RouterLink} to="/typing-boss/join">
          Join a Game
        </Button>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function SessionRemainingTime({ expiresAt }: { expiresAt: string }) {
  const now = useNow(1000);
  return <>{formatRemaining(Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)))}</>;
}

function bossChargePercent(session: TypingBossSessionSnapshot, now: number) {
  if (session.status !== "active") return 0;
  const start = session.boss.lastAttackAt;
  const end = session.boss.nextAttackAt;
  return clamp(((now - start) / Math.max(1, end - start)) * 100, 0, 100);
}

function playerHostPositions(players: Pick<TypingBossPlayer, 'code'>[], spawns: Point[]) {
  const positions = new Map<string, Point>();

  players.forEach((player, index) => {
    const base = spawns[index % spawns.length] || { x: 44, y: 84 };
    const rowOffset = Math.floor(index / spawns.length) * 2.5;
    positions.set(player.code, { x: base.x, y: Math.min(95, base.y + rowOffset) });
  });

  return positions;
}

function useBattlePositions(players: TypingBossPlayer[], spawns: Point[], proportional = true, agency = false) {
  // HP and charge updates replace roster objects, but never move formation slots.
  const rosterKey = JSON.stringify(players.map(player => [player.code,agency ? player.agency?.position : null]));
  return useMemo(() => {
    const roster: [string,Point|null][] = JSON.parse(rosterKey);
    return proportional ? new Map(roster.map(([code,point],index) => [code, point || proportionalPlayerPoint(index,roster.length)])) :
      playerHostPositions(roster.map(([code]) => ({code})),spawns);
  }, [rosterKey, spawns, proportional]);
}

type ProjectileArt = {
  src: string;
  size: number;
  glow: string;
};

function projectileArtFor(
  projectile: TypingBossProjectile,
  playerByCode: Map<string, TypingBossPlayer>
): ProjectileArt | null {
  if(projectile.bossId==='ladyOfRot' && projectile.kind==='boss')return null;
  if(projectile.bossId==='giantSandWyrm' && projectile.kind==='boss')return null;
  if (projectile.kind === "boss") {
    const bossId = projectile.bossId || "cindermaw";
    const sizeByBoss: Record<TypingBossId, number> = {
      emberWhelp: 42,
      cindermaw: 54,
      infernalDragon: 68,
      ladyOfRot:68,kraken:68,giantSandWyrm:68,
    };
    return {
      src: BOSS_FIREBALL_ASSETS[bossId],
      size: sizeByBoss[bossId],
      glow: "#fb923c",
    };
  }

  if (projectile.kind === "resurrect") {
    return {
      src: TYPING_BOSS_ASSETS.necromancerStrongAttack,
      size: 58,
      glow: "#86efac",
    };
  }

  if (projectile.kind === "buff") {
    return {
      src: TYPING_BOSS_ASSETS.paladinStrongAttack,
      size: 54,
      glow: "#facc15",
    };
  }

  if (projectile.kind === "heal") {
    return {
      src: TYPING_BOSS_ASSETS.clericWeakAttack,
      size: 46,
      glow: "#fde68a",
    };
  }

  if (projectile.kind !== "damage") {
    return null;
  }

  const sourceClass = playerByCode.get(projectile.source)?.classId || "barbarian";
  const moveTier = projectile.moveId === "weak" ? "weak" : "strong";
  return {
    src: CLASS_PROJECTILE_ASSETS[sourceClass][moveTier],
    size: moveTier === "weak" ? 48 : 64,
    glow: moveTier === "weak" ? "#fbbf24" : "#f97316",
  };
}

function HostBattlefield({ session }: { session: TypingBossSessionSnapshot }) {
  return <BattleScene session={session} />;
}

function PlayerBattlefield({ session, me }: { session: TypingBossSessionSnapshot; me: TypingBossPlayer }) {
  return <BattleScene session={session} ownCode={me.code} />;
}

export function PlayerTypingBattle({ session, me, code, playerToken, active }: {
  session: TypingBossSessionSnapshot; me: TypingBossPlayer; code: string; playerToken?:string; active: boolean;
}) {
  const [supportTarget,setSupportTarget]=useState<string>();
  const rootRef = useRef<HTMLDivElement>(null), sceneRef = useRef<HTMLDivElement>(null), profileRef = useRef<HTMLDivElement>(null), dragonRef = useRef<HTMLDivElement>(null);
  const arena = arenaForBoss(session.boss.id);
  const positions = useBattlePositions(session.players, arena.hostSpawns, true, session.agency);
  const layout = usePortraitProjectileLayout(rootRef, sceneRef, profileRef, positions, arena.hostBossPoint, me.code, dragonRef);
  const ownProjectiles = useMemo(()=>session.projectiles.filter(shot=>shot.source===me.code || shot.target===me.code),[session.projectiles,me.code]);
  const personalAnimations=useMemo(()=>collectCombatAnimations(ownProjectiles,new Map([[me.code,me.classId]])),[ownProjectiles,me.code,me.classId]);
  const ending=useDragonEnding(session);
  const events=personalAnimations.get(me.code) || NO_ANIMATION_EVENTS;
  const dragonEvents=personalAnimations.get('boss') || NO_ANIMATION_EVENTS;
  const personalBoss=useMemo(()=>({...session.boss,hurt:undefined,flameBreath:undefined,queuedStrongReactions:undefined,queuedAttacks:undefined}),[session.boss]);
  const personalPositions=useMemo(()=>layout ? new Map([[me.code,layout.positions.get(me.code)!]]) : new Map<string,Point>(),[layout,me.code]);
  return <Stack spacing={2} className="player-battle-stack">
    {session.inactivityRetreats !== false && <InactivityWarning sessionId={session.id} player={me} active={session.status==='active'} countdownEndsAt={session.countdownEndsAt} serverNow={session.serverNow}/>}
    {session.boss.id==='giantSandWyrm' && <ConsumeNotice player={me} serverNow={session.serverNow} active={session.status==='active'}/>}
    <RecoveryNotice teamMode={session.teamMode} player={me} active={session.status==='active'} serverNow={session.serverNow}/>
    {me.classId==='necromancer' && <Chip label={session.teamMode ? `Zombies ${me.summons?.filter(summon=>summon.alive).length || 0} / 3 · Gold raises a summon` : `Revival healing bank ${combatNumber(session.necroHealingPool || 0)}`} />}
    <BattleScene session={session} ownCode={me.code} sceneRef={sceneRef} supportTarget={active ? supportTarget : undefined} />
    <Box ref={rootRef} data-testid="personal-typing-stage" className="personal-typing-stage" sx={{ position: "relative" }}>
      <ContinuousTyping key={`${session.id}:${session.typing!.seed}:${session.typing!.balanced}:${session.agency}`} sessionId={session.id} countdownEndsAt={session.countdownEndsAt} serverNow={session.serverNow} healingPool={session.clericHealingPool} teamActivity={session.teamActivity} credentials={{ code, playerToken }} state={session.typing!} active={active} agencySession={session.agency?session:undefined}
        profile={{ player: me, events, serverNow: session.serverNow, anchorRef: profileRef, teamMode:session.teamMode, victoryAt:partyVictoryAt(session), battleDefeatPose:partyDefeatPose(session,ending.now) }}
        dragonProfile={{ boss: personalBoss, events: dragonEvents, serverNow: session.serverNow, anchorRef: dragonRef }} onTargetPreview={setSupportTarget} />
    {layout && <Box data-testid="portrait-projectile-layer" sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 8 }}>
      <ProjectileLayer projectiles={ownProjectiles} positions={personalPositions} bossPoint={layout.bossPoint} players={session.players} serverNow={session.serverNow} personal />
    </Box>}
    </Box>
  </Stack>;
}

// Every screen shares the same animated battlefield.
export function BattleScene({ session, ownCode, sceneRef, supportTarget }: {
  session: TypingBossSessionSnapshot; ownCode?: string; sceneRef?: React.Ref<HTMLDivElement>;
  supportTarget?: string;
}) {
  const arena = arenaForBoss(session.boss.id);
  const bossPoint = arena.hostBossPoint;
  const wideBoss=useMediaQuery('(min-width:900px)');
  const {id:bossId,formStage}=session.boss;
  const impactPoint=useMemo(()=>session.mode==='proportional'?bossEvolutionImpactPoint({id:bossId,formStage},bossPoint,wideBoss,BATTLE_HEIGHT):bossPoint,
    [session.mode,bossId,formStage,bossPoint,wideBoss]);
  const clock = useCombatClock(session.serverNow);
  const quiet=false;
  const ending = useDragonEnding(session);
  const finisherAt = ending.ending?.kind==='blast' ? ending.ending.at : undefined;
  const victoryColor = useBossVictoryColor(session);
  const classRoster = JSON.stringify(session.players.map(({code,classId}) => [code,classId]));
  const animations = useMemo(() => quiet ? new Map<string,CombatAnimationEvent[]>() :
    collectCombatAnimations(session.projectiles,new Map<string,TypingBossClassId>(JSON.parse(classRoster))),
  [session.projectiles,classRoster,quiet]);
  const basePositions = useBattlePositions(session.players, arena.hostSpawns, session.mode === 'proportional', session.agency);
  const positions=useMemo(()=>session.mode==='proportional'&&!session.agency?new Map([...basePositions].map(([id,p])=>[id,{x:p.x-(session.boss.id==='kraken'?3.5:0),y:session.boss.id==='kraken'?64+(p.y-60)*.65:58+(p.y-60)*1.25}])):basePositions,[basePositions,session.boss.id,session.mode,session.agency]);
  const stageRef=useRef<HTMLDivElement>(null),[stageWidth,setStageWidth]=useState(BATTLE_WIDTH),[stageHeight,setStageHeight]=useState(BATTLE_HEIGHT);
  useEffect(()=>{
    const node=stageRef.current;
    if(!node)return;
    const measure=(width:number,height:number)=>{if(width>0)setStageWidth(Math.floor(width));if(height>0)setStageHeight(Math.floor(height));};
    const bounds=node.getBoundingClientRect();measure(bounds.width,bounds.height);
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(entries=>measure(entries[0].contentRect.width,entries[0].contentRect.height));
    observer.observe(node);
    return ()=>observer.disconnect();
  },[]);
  const worldScale=battleScale(stageWidth,stageHeight);
  const proportional=session.mode==='proportional';
  const sceneWidth=proportional?BATTLE_WIDTH:stageWidth;
  const sceneHeight=proportional?BATTLE_HEIGHT:stageHeight;
  const rotcapOrigin=session.boss.id==='ladyOfRot'?bossPoint:undefined;
  const attackTargets = session.status === 'active' ? session.boss.attackTargetCodes : undefined;
  const consumedSeconds=useBattleCountdown(session.status==='active'?session.players.find(p=>p.code===ownCode)?.consumedUntil:null,session.serverNow);
  const density = session.players.length > 20 && !quiet ? "minimal" : session.players.length > 10 ? "compact" : "normal";

  return (
    <Box data-overview={quiet} className={`battle-scene ${consumedSeconds>0?'consumed-player-scene ':''}${quiet ? 'typing-battle-overview ' : ''}${density !== 'normal' ? 'typing-battle-crowd' : ''}`} ref={stageRef} sx={{ width:"100%", maxWidth:"100%", minWidth:0, overflow:"hidden" }} role="region" aria-label={ownCode ? "Player battle scene" : "Host battle scene"} tabIndex={0}>
      <BattleMusic session={session} host={!ownCode}/>
      <BattleCountdown session={session}/>
      <RetreatNotice key={session.id} players={session.players}/>
      <Box className={`${proportional?'battle-world ':''}${victoryColor.className}`} data-world-scale={proportional?worldScale:undefined}
        style={{...(proportional?{position:'absolute' as const,left:'50%',top:'50%',width:BATTLE_WIDTH,height:BATTLE_HEIGHT,transform:`translate(-50%, -50%) scale(${worldScale})`,transformOrigin:'center'}:{}),...victoryColor.style}}>
      <BattlefieldShell rot={session.boss.id==='ladyOfRot'} desert={session.boss.id==='giantSandWyrm'} kraken={session.boss.id==='kraken'} sceneRef={sceneRef} minHeight={proportional?BATTLE_HEIGHT:640}>
        <AgencyArea session={session} host={!ownCode}/>
        <BossNode consumePoint={positions.get(session.boss.wyrmAction?.targetCode || '')} quiet={quiet} session={session} point={bossPoint} size="host" events={animations.get("boss") || NO_ANIMATION_EVENTS} clock={clock} />
        {session.boss.id==='ladyOfRot' && <RotcapSprites summons={session.boss.rotcaps} origin={bossPoint} clock={clock}
          defeatedAt={session.boss.hp<=0 && session.closedAt ? Date.parse(session.closedAt) : undefined}/>}
        <BossAttackNameBar session={session}/>
        <WyrmSceneEffects session={session} positions={positions}/>
        {session.players.map((player) => (
          <PlayerNode
            key={player.code}
            player={player}
            victoryAt={partyVictoryAt(session)}
            defeatPose={partyDefeatPose(session,ending.now)}
            teamMode={session.teamMode}
            quiet={quiet}
            point={positions.get(player.code) || { x: 50, y: 80 }}
            positions={positions}
            bossPoint={impactPoint}
            rotcapOrigin={rotcapOrigin}
            sceneWidth={sceneWidth}
            sceneHeight={sceneHeight}
            compact={session.mode === "proportional" || session.players.length > 6}
            proportional={session.mode === "proportional"}
            density={density}
            sessionId={session.id}
            highlight={player.code === ownCode}
            targeted={!player.timedOut && attackTargets?.includes(player.code)}
            supportSelected={session.status==='active' && !player.timedOut && player.code===supportTarget}
            typingMove={session.status==='active' && !player.timedOut ? player.agency?.move : null}
            events={animations.get(player.code) || NO_ANIMATION_EVENTS}
            clock={clock}
          />
        ))}
        {!quiet && <ProjectileLayer projectiles={session.projectiles} positions={positions} bossPoint={impactPoint} players={session.players} serverNow={session.serverNow}
          rotcapOrigin={rotcapOrigin}/>}
        {finisherAt!==undefined && ending.playing && <DragonVictoryBlast at={finisherAt} now={ending.now} bossPoint={impactPoint}/>}
      </BattlefieldShell>
      </Box>
    </Box>
  );
}

function BattlefieldShell({
  kraken=false,
  rot=false,
  desert=false,
  children,
  minHeight,
  minWidth,
  sceneRef,
}: {
  kraken?:boolean;
  rot?:boolean;
  desert?:boolean;
  children: React.ReactNode;
  minHeight: number;
  minWidth?: number;
  sceneRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <Box
      ref={sceneRef}
      className="battlefield-shell"
      sx={{
        position: "relative",
        minHeight,
        minWidth: minWidth || 0,
        width:"100%",
        maxWidth:"100%",
        boxSizing:"border-box",
        height: { xs: minHeight, md: minHeight },
        border: "2px solid #120707",
        borderRadius: 2,
        overflow: "hidden",
        bgcolor: "#10080a",
        boxShadow: "inset 0 0 0 2px #c08b32",
      }}
    >
      {rot?<RotScenery/>:desert?<WyrmScenery/>:kraken?<KrakenScenery/>:<VolcanicBackdrop />}
      {children}
      {rot?<RotScenery foreground/>:!desert && (kraken?<KrakenScenery foreground/>:<VolcanicForeground />)}
    </Box>
  );
}

function BossNode({
  consumePoint,
  session,
  point,
  size,
  events,
  clock,
  quiet=false,
  visualScale=1,
}: {
  consumePoint?:Point;
  visualScale?:number;
  quiet?:boolean;
  session: TypingBossSessionSnapshot;
  point: Point;
  size: "host" | "player";
  events: readonly CombatAnimationEvent[];
  clock: React.MutableRefObject<number>;
}) {
  const combatPose = useDragonCombatAnimation(quiet ? NO_ANIMATION_EVENTS : events, quiet ? null : session.boss.hurt, session.status !== "setup" && session.boss.hp <= 0, clock, quiet ? null : session.boss.id==='kraken'?session.boss.krakenWave:session.boss.flameBreath);
  const ending = useDragonEnding(session);
  const finishing = ending.playing && ending.ending?.kind==='blast';
  const pose = session.boss.id==='ladyOfRot' && session.status==='defeat' ? {state:'victory' as const,id:'rot-victory',at:Date.parse(session.closedAt || '') || Date.now(),duration:4000} : finishing ? dragonFinisherPose(ending.ending!.at) : ending.playing && ending.ending?.kind==='collapse' ? {id:`dragon-collapse:${ending.ending.at}`,state:'death' as const,at:ending.ending.at,duration:ending.ending.duration} : combatPose;
  const shake = useImpactShake(events, session.serverNow, true);
  const dragonWidth = session.mode === "proportional" ? 300*visualScale : bossBattleWidth(session.boss.id, size);
  const evolutionSize=bossEvolutionSize(session.boss);
  return (
    <>
      <Box className="battle-boss-hud"
        sx={{
          position: "absolute",
          right: "3%",
          top: "4%",
          width: { xs: "55%", md: "44%" },
          textAlign: "center",
          zIndex: 5,
        }}
      >
        <Typography
          sx={{
            fontFamily: "'Courier New', monospace",
            fontWeight: 950,
            fontSize: { xs: 17, md: 26 },
            letterSpacing: 0,
            textShadow: "0 3px 0 #000",
          }}
        >
          {session.boss.name.toUpperCase()}
        </Typography>
        {session.mode === "proportional" && !quiet && <AttackProgressBar sessionId={session.id} actor="boss" progress={session.boss.attackProgress} label="Dragon attack progress" />}
        {session.boss.agency && <Box sx={{mx:1,mb:.5}}><AgencyMeters actor={session.boss.agency}/></Box>}
        <Box
          sx={{
            border: "2px solid #c08b32",
            bgcolor: "#250707",
            p: 0.5,
            boxShadow: "0 0 0 2px #120707, 0 6px 0 rgba(0,0,0,.35)",
          }}
        >
          <StatBar
            value={session.boss.hp}
            max={session.boss.maxHp}
            color={session.boss.color}
            height={20}
            boss
          />
        </Box>
        <Typography
          sx={{
            fontFamily: "'Courier New', monospace",
            color: "#f8fafc",
            fontWeight: 950,
            mt: -2.7,
            position: "relative",
            textShadow: "0 2px 0 #000",
          }}
        >
          {combatNumber(session.boss.hp)} / {combatNumber(session.boss.maxHp)} HP
        </Typography>
        {session.mode !== "proportional" && <BossChargeBar session={session} />}
        {!quiet && !!session.boss.queuedAttacks && <Typography variant="caption" sx={{ display: "block", color: "#fbbf24", mt: .5 }}>
          {session.boss.queuedAttacks} {session.boss.queuedAttacks === 1 ? "attack" : "attacks"} queued · recovering
        </Typography>}
        {!quiet && !!session.boss.queuedStrongReactions && <Typography variant="caption" sx={{ display: "block", color: "#fca5a5", mt: .5 }}>
          {session.boss.queuedStrongReactions} strong {session.boss.queuedStrongReactions === 1 ? "reaction" : "reactions"} queued
        </Typography>}
      </Box>
      <Box
        sx={{
          position: "absolute",
          left: `${point.x}%`,
          top: `${point.y}%`,
          transform: session.boss.id==='kraken'?"translate(-50%, -100%)":"translate(-50%, -50%)",
          zIndex: 2,

        }}
      >
        <div {...shake} className={`battle-impact-shake${finishing?' dragon-finishing-boss':''}`} style={{...shake.style,'--impact-distance':'2px',
          '--wyrm-target-x':`${consumePoint?(consumePoint.x-point.x)*BATTLE_WIDTH/100:0}px`,
          '--wyrm-target-y':`${consumePoint?(consumePoint.y+4-point.y)*BATTLE_HEIGHT/100-175*visualScale:0}px`} as React.CSSProperties}>
          <Box data-testid="boss-evolution-size" sx={session.mode==='proportional'?{'--boss-evolution-scale':{xs:evolutionSize.xs,md:evolutionSize.md},transform:'scale(var(--boss-evolution-scale))',transformOrigin:`50% ${evolutionSize.ground}`,'--wyrm-run-distance':'calc(-1500px / var(--boss-evolution-scale))','--wyrm-consume-x':'calc(var(--wyrm-target-x, 0px) / var(--boss-evolution-scale))','--wyrm-consume-y':'calc(var(--wyrm-target-y, 0px) / var(--boss-evolution-scale))','--wyrm-leap-height':'calc(250px / var(--boss-evolution-scale))','--wyrm-return-height':'calc(140px / var(--boss-evolution-scale))'}:{}}>
          {session.status==='active' && session.boss.agency?.move && <span className="agency-ground-cursor agency-boss-cursor" data-move={session.boss.agency.move} aria-hidden="true"/>}
          <div className={session.status==='active' && session.boss.agency?.move && pose.state==='idle' ? 'agency-boss-ready' : undefined}>
            <DragonCombatSprite bossId={session.boss.id} bossState={session.boss} krakenCast={quiet?null:session.boss.krakenCast} width={session.boss.id==='kraken'?{xs:300*visualScale,md:420*visualScale}:session.boss.id==='giantSandWyrm'?400*visualScale:dragonWidth} glow={session.boss.color} pose={pose} clock={clock} inspectFrame={quiet ? 0 : undefined} />
          </div>
          </Box>
        </div>
      </Box>
    </>
  );
}

function BossChargeBar({ session }: { session: TypingBossSessionSnapshot }) {
  const now = useNow(120);
  return (
    <Box sx={{ width: { xs: "72%", md: 380 }, mx: "auto", mt: 0.75 }}>
      <LinearProgress
        variant="determinate"
        value={bossChargePercent(session, now)}
        sx={{
          height: 8,
          borderRadius: 999,
          bgcolor: "rgba(250,204,21,.13)",
          "& .MuiLinearProgress-bar": {
            bgcolor: "#facc15",
          },
        }}
      />
    </Box>
  );
}

type PlayerNodeProps = {
  victoryAt?:number;
  defeatPose?:CombatAnimation;
  teamMode?: boolean;
  player: TypingBossPlayer;
  point: Point;
  positions: ReadonlyMap<string, Point>;
  bossPoint: Point;
  rotcapOrigin?: Point;
  sceneWidth: number;
  sceneHeight: number;
  compact?: boolean;
  quiet?:boolean;
  highlight?: boolean;
  targeted?: boolean;
  supportSelected?: boolean;
  typingMove?: TypingBossPlayer['agency']['move'];
  events?: readonly CombatAnimationEvent[];
  clock: React.MutableRefObject<number>;
  proportional?: boolean;
  sessionId?: string;
  density?: "normal" | "compact" | "minimal";
};

function sameBattlePoint(previous?: Point, next?: Point) {
  return previous?.x === next?.x && previous?.y === next?.y;
}

const PlayerNode = React.memo(function PlayerNode({
  victoryAt,
  defeatPose,
  teamMode=false,
  player,
  point,
  positions,
  bossPoint,
  rotcapOrigin,
  sceneWidth,
  sceneHeight,
  compact = false,
  quiet = false,
  highlight = false,
  targeted = false,
  supportSelected = false,
  typingMove,
  events = NO_ANIMATION_EVENTS,
  clock,
  proportional = false,
  sessionId = "",
  density = "normal",
}: PlayerNodeProps) {
  const consumed=useBattleCountdown(player.consumedUntil,Date.now()+clock.current)>0;
  const spatOut=useBattleCountdown(player.spitOutAt?player.spitOutAt+1800:null,Date.now()+clock.current)>0;
  const victoryPose=playerVictoryPose(player,victoryAt);
  const prone=!victoryPose && !defeatPose && player.proneUntil && player.proneUntil>Date.now()+clock.current;
  const formation = proportional && compact;
  const width = formation ? "5.8%" : compact ? 132 : 170;
  const nameRef = useRef<HTMLParagraphElement>(null);
  const nameLineHeight = 1.1;
  React.useLayoutEffect(() => {
    const label = nameRef.current;
    if (!formation || !label) return;
    // The Kraken's rows are the tightest. Fit the full name in two lines so
    // it stays above the next row's label without moving the actor's slot.
    label.style.removeProperty("font-size");
    if (player.name.includes(" ")) label.style.overflowWrap = "normal";
    for (let size = 12; size > 5 && (label.offsetHeight > 2 * size * nameLineHeight + 1 || label.scrollWidth > label.clientWidth);) {
      size -= 1;
      if (size === 8) label.style.removeProperty("overflow-wrap");
      label.style.fontSize = `${size}px`;
    }
    label.style.removeProperty("overflow-wrap");
  }, [formation, player.name]);
  const defense = defensePercentForPlayer(player);
  const attack = attackStrengthForPlayer(player);
  const combatPose = useCombatAnimation(quiet || player.timedOut ? NO_ANIMATION_EVENTS : events, player.defeated && !player.timedOut, clock);
  const finishingAttack = combatPose.melee && victoryAt!==undefined && combatPose.melee.impactAt<=victoryAt;
  const pose = defeatPose || (finishingAttack ? combatPose : victoryPose) || (!victoryAt?sleepPose(player):undefined) || combatPose;
  const guardSlot = pose.melee?.rotcapGuardSlot;
  const guardPoint = rotcapOrigin && guardSlot!==undefined ? rotcapPoint(rotcapOrigin,guardSlot) : undefined;
  const target = !pose.melee || consumed || prone ? undefined : pose.melee.target === "boss"
    ? guardPoint || bossPoint
    : positions.get(pose.melee.target);
  let meleeTravel: Point | undefined;
  if (target) {
    const dx = (target.x-point.x)*sceneWidth/100;
    const clearance = Math.min(Math.abs(dx)*.55, guardPoint ? 30 : 65);
    meleeTravel = {
      x: dx - Math.sign(dx)*clearance,
      y: (target.y-point.y)*sceneHeight/100 + (guardPoint ? 12 : 26),
    };
  }
  return (
    <Box
      sx={{
        position: "absolute",
        left: `${point.x}%`,
        top: formation ? `calc(${point.y}% - ${player.agency ? 64 : 44}px)` : `${point.y}%`,
        marginLeft: formation ? "-2.9%" : undefined,
        transform: formation ? undefined : "translate(-50%, -50%)",
        width,
        zIndex: formation ? undefined : meleeTravel ? 7 : 5,
        transition: player.agency ? 'top 85ms linear, left 85ms linear' : undefined,
      }}
    >
      <Stack className={defeatPose?'dragon-finishing-party':consumed && !victoryPose?'wyrm-consumed-actor':spatOut && !victoryPose?'wyrm-spat-out':undefined} direction="column" spacing={0.5} alignItems="center" sx={player.timedOut?{animation:'tb-retreat 900ms ease-in forwards','@keyframes tb-retreat':{'0%':{transform:'translateX(0)',opacity:1},'100%':{transform:'translateX(-1200px)',opacity:0,visibility:'hidden'}}}:undefined}>
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          justifyContent="center"
          sx={formation ? { position: "relative", zIndex: meleeTravel ? 7 : 5 } : undefined}
        >
          <Box data-prone={Boolean(prone)} className={promotionVisualClass(player)} sx={{ position: "relative", flexShrink: 0 }}>
          {player.paladinShielded && !player.timedOut && <Box role="img" aria-label={`${player.name} has a Paladin shield`}
            title="Paladin shield" sx={{position:'absolute',right:-3,bottom:3,zIndex:8,display:'grid',placeItems:'center',
              width:18,height:18,borderRadius:'50%',bgcolor:'#173250',color:'#f7da82',border:'1px solid currentColor',boxShadow:'0 1px 5px #0009',pointerEvents:'none'}}>
            <ShieldIcon aria-hidden="true" sx={{fontSize:13}}/>
          </Box>}
          {player.agency && !player.timedOut && <>
            <div className="agency-meters-scene"><AgencyMeters actor={player.agency}/></div>
            {typingMove && <span className="agency-ground-cursor" data-move={typingMove} aria-hidden="true"/>}
          </>}
          <RecoveryBar player={player} clock={clock}/>
          {player.sleeping && !defeatPose && !victoryAt && <SleepStatus/>}
          {[targeted ? 'boss' : highlight && !supportSelected ? 'own' : null,supportSelected ? 'support' : null].map(marker=>marker &&
          <Box key={marker} role="img" aria-label={marker==='support' ? `${player.name} is selected for support` : marker==='boss' ? `${player.name} is targeted by the boss` : 'Your character'}
            className={`own-character-arrow ${marker==='support' ? 'agency-support-arrow' : marker==='boss' ? 'boss-target-arrow' : ''}${targeted && supportSelected ? ' paired-character-arrow' : ''}`}>
            <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true">
              <path d="M2 2 L22 2 L12 28 Z" fill="var(--arrow-fill)" stroke="var(--arrow-stroke)" strokeWidth="2" strokeLinejoin="round" />
              <path d="M3 3 L12 27 L12 3 Z" fill="var(--arrow-light)" />
              <path d="M12 3 L21 3 L12 27 Z" fill="var(--arrow-shade)" />
            </svg>
          </Box>)}
          {teamMode && <SummonParty summons={player.summons} clock={clock} defeatPose={defeatPose} victoryAt={victoryAt}/>}
          <CombatCharacter
            kneeling={Boolean(teamMode && (player.secondWindWordsRemaining || 0)>0)}
            classId={player.classId}
            color={highlight ? "#67e8f9" : player.color}
            size={proportional && compact ? 64 : compact ? 62 : 86}
            highlight={highlight}
            inspectFrame={quiet ? (player.defeated && !player.timedOut ? 5 : 0) : undefined}
            pose={pose}
            typing={Boolean(typingMove)}
            clock={clock}
            meleeTravel={meleeTravel}
          />
          </Box>
          {!proportional && density === "normal" && <Stack spacing={0.35}>
            <Chip
              size="small"
              label={`DEF ${defense}%`}
              sx={{
                height: compact ? 20 : 22,
                bgcolor: "rgba(15,23,42,.86)",
                color: "#86efac",
                border: "1px solid #166534",
                fontSize: compact ? 10 : 11,
                fontWeight: 950,
              }}
            />
            <Chip
              size="small"
              label={`ATK ${attack}`}
              sx={{
                height: compact ? 20 : 22,
                bgcolor: "rgba(15,23,42,.86)",
                color: "#facc15",
                border: "1px solid #92400e",
                fontSize: compact ? 10 : 11,
                fontWeight: 950,
              }}
            />
            {player.nextAttackMultiplier > 1 && (
              <Chip
                size="small"
                label={`BUFF x${player.nextAttackMultiplier.toFixed(1)}`}
                sx={{
                  height: compact ? 20 : 22,
                  bgcolor: "rgba(250,204,21,.12)",
                  color: "#facc15",
                  border: "1px solid #facc15",
                  fontSize: compact ? 10 : 11,
                  fontWeight: 950,
                }}
              />
            )}
            {player.evadeReady && (
              <Chip
                size="small"
                label="EVADE"
                sx={{
                  height: compact ? 20 : 22,
                  bgcolor: "rgba(167,139,250,.12)",
                  color: "#c4b5fd",
                  border: "1px solid #a78bfa",
                  fontSize: compact ? 10 : 11,
                  fontWeight: 950,
                }}
              />
            )}
          </Stack>}
        </Stack>
        {(proportional || density !== "minimal") && <Box sx={{ width: proportional ? "100%" : quiet && density === "compact" ? 32 : density === "compact" ? "65%" : "100%", minWidth:0, flexShrink: 0, textAlign: "center",pt:teamMode && player.summons?.length?3:0,
          position: formation ? "relative" : undefined, zIndex: formation ? 6 : undefined }}>
          {(proportional || density === "normal") && <Typography
            ref={nameRef}
            sx={{
              fontWeight: 950,
              fontSize: compact ? 12 : 14,
              lineHeight: formation ? nameLineHeight : undefined,
              color: "#f8fafc",
              overflowWrap: "anywhere",
              textWrap: "balance",
              textShadow: "0 2px 3px #000, 0 0 6px #000",
            }}
            title={player.name}
          >
            {player.name}
          </Typography>}
          {proportional && !quiet && density !== "minimal" && <AttackProgressBar sessionId={sessionId} actor={player.code} progress={player.attackProgress} label={`${player.name} attack progress`} compact={compact} dense={density === "compact"} />}
          <StatBar
            value={player.hp}
            max={player.maxHp}
            color={playerHealthColor(player.hp,player.maxHp,player.defeated)}
            height={density === "compact" ? 3 : compact ? 6 : 8}
          />
          {!compact && density === "normal" && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {combatNumber(player.hp)}/{combatNumber(player.maxHp)}
            </Typography>
          )}

        </Box>}
      </Stack>
    </Box>
  );
}, (previous, next) => {
  const keys = Object.keys(next) as (keyof PlayerNodeProps)[];
  if (!sameBattlePoint(previous.point,next.point) || Object.keys(previous).length !== keys.length ||
    keys.some(key => key !== 'point' && key !== 'positions' && !Object.is(previous[key],next[key]))) return false;

  // A dodge changes the shared map. Only melee attacks aimed at another hero read its other points.
  return previous.positions === next.positions || !next.events?.some(({melee}) =>
    melee && melee.target !== 'boss' && !sameBattlePoint(previous.positions.get(melee.target),next.positions.get(melee.target)));
});

function ProjectileLayer({ projectiles, positions, bossPoint, players, serverNow, personal = false, rotcapOrigin }: {
  projectiles: TypingBossProjectile[];
  positions: Map<string, Point>;
  bossPoint: Point;
  players: TypingBossPlayer[];
  serverNow?: number;
  personal?: boolean;
  rotcapOrigin?: Point;
}) {
  const playerByCode = useMemo(() => new Map(players.map(player => [player.code, player])), [players]);
  const offset = useRef(0);
  if (serverNow) offset.current = serverNow - Date.now();
  return <>{projectiles.map(projectile => {
    const { from, to, targetOffscreen } = projectileEndpoints(projectile, positions, bossPoint, rotcapOrigin);
    const intercepted=projectile.rotcapGuardSlot!==undefined;
    const melee=isMeleeAttack(projectile,playerByCode.get(projectile.source)?.classId);
    return <ProjectileMotion key={projectile.id} projectile={projectile} from={from} to={to}
      art={melee ? null : projectileArtFor(projectile, playerByCode)} serverOffset={offset.current}
      targetOffscreen={targetOffscreen}
      showFlight={!melee && (!personal || !intercepted)}
      showRotcapImpact={!personal && Boolean(rotcapOrigin)}
      hitPoint={intercepted ? bossPoint : !personal && serverNow && players.length > 1 && projectile.target === "boss" ? from : undefined}
      labelOffset={personal ? 0 : serverNow && players.length > 1 ? projectile.target === "boss" ? -5 : 4 : 0} />;
  })}</>;
}

export default function TypingBossApp() {
  useEffect(() => {
    pruneSavedCredentials();
    const timer = window.setInterval(pruneSavedCredentials, 60000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <ThemeProvider theme={bossTheme}>
      <CssBaseline />
      <Routes>
        {BattleLayoutPreview && <Route path="layout-preview" element={<React.Suspense fallback={null}><BattleLayoutPreview/></React.Suspense>}/>}
        {KrakenPreview && <Route path="kraken-preview" element={<React.Suspense fallback={<LoadingPanel label="Loading Kraken..." />}><KrakenPreview/></React.Suspense>}/>}
        <Route path="animations" element={<React.Suspense fallback={<LoadingPanel label="Loading animations..." />}><AnimationPreview /></React.Suspense>} />
        <Route index element={<CreateGamePage />} />
        <Route path="host/:sessionId" element={<HostSessionPage />} />
        <Route path="join" element={<JoinPage />} />
        <Route path="play/:sessionId" element={<PlayerSessionPage />} />
        <Route path="*" element={<Navigate to="/typing-boss" replace />} />
      </Routes>
    </ThemeProvider>
  );
}

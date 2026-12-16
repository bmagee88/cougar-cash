const {issuePromotionToken,promotionLevelFromToken,setPlayerPromotion}=require('./typingBossPromotion');
const {promotionLevel:getPromotionLevel,validPromotionLevel}=require('../src/TypingBoss/promotionRules');
const crypto = require("crypto");
const https = require("https");
const http = require("http");
const { URL } = require("url");
const {
  closePatternSessionsForShutdown,
  handlePatternRequest,
  refreshAllPatternSessionStatuses,
} = require("./patternGame");
const { closePawPassPool, handlePawPassRequest } = require("./pawPass");
const { handleDictionaryLookup } = require("./wordWeb");
const proportionalBoss = require("./proportionalBoss");
const { damageMultiplier } = require("../src/TypingBoss/battleRules");
const { requestDragonAttack, recordDragonHurt } = require("./dragonCombat");
const { DRAGON_FLAME, dragonAttackDuration } = require("../src/TypingBoss/dragonHurtRules");
const typingBossLifecycle = require("./typingBossLifecycle");
const {recordTypingActivity,timeoutInactivePlayers}=require('./typingBossInactivity');
const { queueBattleBroadcast } = require('./typingBossBroadcast');
const { issuePlayerToken, playerForToken, checkCreationPassword } = require('./typingBossAuth');
const { publicTypingState } = require('./typingBossIntegrity');
const typingBossAgency = require('./typingBossAgency');
const { AGENCY_CHARGE, validAgencyCharge } = require('../src/TypingBoss/agencyRules');
const { studentView } = require('./typingBossAudience');

const PORT = Number(
  process.env.APP_SERVER_PORT ||
    process.env.COUGAR_API_PORT ||
    process.env.PADLET_PORT ||
    process.env.PORT ||
    4000
);
const TIME_SYNC_CACHE_MS = 10 * 60 * 1000;
const TIME_SYNC_TIMEOUT_MS = 1800;
const TIME_SYNC_URLS = [
  "https://www.cloudflare.com/cdn-cgi/trace",
  "https://www.google.com/generate_204",
  "https://www.microsoft.com/favicon.ico",
];
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_POST_LENGTH = 32;
const SOFT_POST_LENGTH = 16;
const MAX_PROMPT_LENGTH = 240;
const MAX_BOARD_NAME_LENGTH = 64;
const DELETE_EXPIRED_AFTER_MS = 30 * 1000;
const SESSION_PREFIX = "session";
const USER_PREFIX = "user";
const POST_COOLDOWN_MS = 2500;
const POST_WINDOW_MS = 60 * 1000;
const MAX_POSTS_PER_WINDOW = 8;
const DUPLICATE_POST_WINDOW_MS = 2 * 60 * 1000;

const sessions = new Map();
const typingBossSessions = new Map();
let timeSyncCache = null;

const TYPING_BOSS_PREFIX = "boss";
const TYPING_BOSS_PLAYER_PREFIX = "hero";
const TYPING_BOSS_SESSION_MS = 2 * 60 * 60 * 1000;
const TYPING_BOSS_DELETE_EXPIRED_AFTER_MS = 60 * 1000;
const TYPING_BOSS_JOIN_NAME_MAX = 24;
const TYPING_BOSS_PROJECTILE_TRAVEL_MS = 1800;
const TYPING_BOSS_BOSS_TRAVEL_MS = 2200;
const TYPING_BOSS_DEFAULT_ACCURACY = 0.7;
const TYPING_BOSS_PLAYER_MAX_HP = 140;

const TYPING_BOSS_PROFILES = {
  emberWhelp: {
    id: "emberWhelp",
    name: "Ember Whelp",
    difficulty: "easy",
    maxHp: 900,
    attackIntervalMs: 24000,
    color: "#f97316",
    glow: "rgba(249, 115, 22, 0.45)",
    moves: [
      { id: "ember-snap", label: "Ember Snap", damageMin: 12, damageMax: 18 },
      { id: "smoke-burst", label: "Smoke Burst", damageMin: 14, damageMax: 20 },
      { id: "small-flame", label: "Small Flame", damageMin: 16, damageMax: 22 },
    ],
  },
  cindermaw: {
    id: "cindermaw",
    name: "Cindermaw",
    difficulty: "medium",
    maxHp: 1200,
    attackIntervalMs: 18000,
    color: "#ef4444",
    glow: "rgba(239, 68, 68, 0.5)",
    moves: [
      { id: "ember-storm", label: "Ember Storm", damageMin: 16, damageMax: 24 },
      { id: "scorching-roar", label: "Scorching Roar", damageMin: 20, damageMax: 30 },
      { id: "cinder-claw", label: "Cinder Claw", damageMin: 24, damageMax: 34 },
    ],
  },
  ladyOfRot: {id:'ladyOfRot',name:'Lady of Rot',difficulty:'hard',maxHp:1550,attackIntervalMs:18000,color:'#2dd4bf',glow:'rgba(45,212,191,.55)',moves:[{id:'claw',label:'Claw Attack',damageMin:24,damageMax:36}]},
  giantSandWyrm: {id:'giantSandWyrm',name:'Giant Sand Wyrm',difficulty:'hard',maxHp:1550,attackIntervalMs:18000,color:'#d6a44c',glow:'rgba(234,179,8,.55)',moves:[{id:'bite',label:'Bite',damageMin:24,damageMax:36}]},
  kraken: {id:'kraken',name:'Abyssal Kraken',difficulty:'hard',maxHp:1550,attackIntervalMs:18000,color:'#22d3ee',glow:'rgba(34,211,238,.55)',moves:[{id:'tentacle-slam',label:'Tentacle Slam',damageMin:24,damageMax:36}]},
  infernalDragon: {
    id: "infernalDragon",
    name: "Ancient Red Dragon",
    difficulty: "hard",
    maxHp: 1550,
    attackIntervalMs: 12000,
    color: "#dc2626",
    glow: "rgba(220, 38, 38, 0.62)",
    moves: [
      { id: "inferno-wave", label: "Inferno Wave", damageMin: 24, damageMax: 36 },
      { id: "molten-gaze", label: "Molten Gaze", damageMin: 28, damageMax: 40 },
      { id: "cataclysm-breath", label: "Cataclysm Breath", damageMin: 32, damageMax: 46 },
    ],
  },
};

const TYPING_BOSS_CLASSES = {
  cleric: {
    id: "cleric",
    label: "Cleric",
    maxHp: 135,
    color: "#facc15",
    specialLabel: "Radiant Mend",
  },
  barbarian: {
    id: "barbarian",
    label: "Barbarian",
    maxHp: 165,
    color: "#fb7185",
    specialLabel: "Rage Breaker",
  },
  paladin: {
    id: "paladin",
    label: "Paladin",
    maxHp: 155,
    color: "#fbbf24",
    specialLabel: "Blessed Rally",
  },
  rogue: {
    id: "rogue",
    label: "Rogue",
    maxHp: 125,
    color: "#a78bfa",
    specialLabel: "Shadow Veil",
  },
  necromancer: {
    id: "necromancer",
    label: "Necromancer",
    maxHp: 130,
    color: "#86efac",
    specialLabel: "Soul Return",
  },
  monk: {
    id: "monk",
    label: "Monk",
    maxHp: 140,
    color: "#fb923c",
    specialLabel: "Third Palm",
  },
};
const TYPING_BOSS_CLASS_IDS = Object.keys(TYPING_BOSS_CLASSES);

const TYPING_BOSS_MOVES = {
  weak: {
    id: "weak",
    label: "Quick Strike",
    kind: "damage",
    difficulty: "easy",
    power: 0.7,
  },
  strong: {
    id: "strong",
    label: "Heavy Strike",
    kind: "damage",
    difficulty: "medium",
    power: 1.08,
  },
  clericSpecial: {
    id: "clericSpecial",
    label: "Radiant Mend",
    kind: "heal-other",
    difficulty: "medium",
    power: 1.22,
  },
  barbarianSpecial: {
    id: "barbarianSpecial",
    label: "Rage Breaker",
    kind: "damage",
    difficulty: "hard",
    power: 1.72,
    extraLong: true,
  },
  paladinSpecial: {
    id: "paladinSpecial",
    label: "Blessed Rally",
    kind: "buff-other",
    difficulty: "medium",
    power: 1,
  },
  rogueSpecial: {
    id: "rogueSpecial",
    label: "Shadow Veil",
    kind: "evade-self",
    difficulty: "easy",
    power: 1,
  },
  necromancerSpecial: {
    id: "necromancerSpecial",
    label: "Soul Return",
    kind: "resurrect",
    difficulty: "medium",
    power: 1,
  },
  monkSpecial: {
    id: "monkSpecial",
    label: "Third Palm",
    kind: "damage",
    difficulty: "easy",
    power: 1.48,
  },
  potion: {
    id: "potion",
    label: "Potion",
    kind: "heal-self",
    difficulty: "easy",
    power: 0.95,
  },
};


const TYPING_BOSS_QUESTIONS = {
  easy: [
    {
      id: "easy-01",
      question: "What is 7 + 5?",
      answers: ["12", "10", "13", "11"],
      correctAnswer: "12",
    },
    {
      id: "easy-02",
      question: "Which planet is known as the Red Planet?",
      answers: ["Mars", "Venus", "Earth", "Jupiter"],
      correctAnswer: "Mars",
    },
    {
      id: "easy-03",
      question: "How many sides does a triangle have?",
      answers: ["three", "four", "five", "six"],
      correctAnswer: "three",
    },
    {
      id: "easy-04",
      question: "What is the past tense of run?",
      answers: ["ran", "runned", "runs", "running"],
      correctAnswer: "ran",
    },
    {
      id: "easy-05",
      question: "Which punctuation mark ends a question?",
      answers: ["question mark", "period", "comma", "semicolon"],
      correctAnswer: "question mark",
    },
    {
      id: "easy-06",
      question: "What is 9 x 4?",
      answers: ["36", "32", "34", "40"],
      correctAnswer: "36",
    },
    {
      id: "easy-07",
      question: "Which word is a noun?",
      answers: ["river", "quickly", "blue", "jump"],
      correctAnswer: "river",
    },
    {
      id: "easy-08",
      question: "Water freezes at what temperature in Celsius?",
      answers: ["0", "100", "32", "10"],
      correctAnswer: "0",
    },
    {
      id: "easy-09",
      question: "Which tool is used to measure length?",
      answers: ["ruler", "scale", "thermometer", "clock"],
      correctAnswer: "ruler",
    },
    {
      id: "easy-10",
      question: "What is the opposite of increase?",
      answers: ["decrease", "expand", "collect", "create"],
      correctAnswer: "decrease",
    },
  ],
  medium: [
    {
      id: "medium-01",
      question: "What fraction is equivalent to one half?",
      answers: ["2/4", "2/3", "3/5", "4/6"],
      correctAnswer: "2/4",
    },
    {
      id: "medium-02",
      question: "Which part of speech describes an action?",
      answers: ["verb", "noun", "adjective", "preposition"],
      correctAnswer: "verb",
    },
    {
      id: "medium-03",
      question: "What gas do plants take in during photosynthesis?",
      answers: ["carbon dioxide", "oxygen", "nitrogen", "hydrogen"],
      correctAnswer: "carbon dioxide",
    },
    {
      id: "medium-04",
      question: "What is the area of a rectangle that is 6 by 8 units?",
      answers: ["48 square units", "28 square units", "14 square units", "36 square units"],
      correctAnswer: "48 square units",
    },
    {
      id: "medium-05",
      question: "Which sentence uses a comma correctly?",
      answers: ["After lunch, we read.", "After, lunch we read.", "After lunch we, read.", "After lunch we read,"],
      correctAnswer: "After lunch, we read.",
    },
    {
      id: "medium-06",
      question: "What is the main idea of a paragraph?",
      answers: ["the central point", "the longest sentence", "the final word", "the page number"],
      correctAnswer: "the central point",
    },
    {
      id: "medium-07",
      question: "Which number is prime?",
      answers: ["17", "21", "27", "33"],
      correctAnswer: "17",
    },
    {
      id: "medium-08",
      question: "What force pulls objects toward Earth?",
      answers: ["gravity", "friction", "magnetism", "electricity"],
      correctAnswer: "gravity",
    },
    {
      id: "medium-09",
      question: "Which word means to compare two unlike things using like or as?",
      answers: ["simile", "metaphor", "theme", "setting"],
      correctAnswer: "simile",
    },
    {
      id: "medium-10",
      question: "What is 15 percent of 200?",
      answers: ["30", "15", "20", "45"],
      correctAnswer: "30",
    },
  ],
  hard: [
    {
      id: "hard-01",
      question: "Which process describes water changing from a liquid into a gas?",
      answers: ["evaporation", "condensation", "precipitation", "collection"],
      correctAnswer: "evaporation",
    },
    {
      id: "hard-02",
      question: "What is the result of multiplying three fourths by eight?",
      answers: ["six", "four", "eight", "twelve"],
      correctAnswer: "six",
    },
    {
      id: "hard-03",
      question: "Which literary term means a lesson or message about life?",
      answers: ["theme", "conflict", "narrator", "dialogue"],
      correctAnswer: "theme",
    },
    {
      id: "hard-04",
      question: "What is the volume of a rectangular prism measuring 4 by 5 by 6?",
      answers: ["120 cubic units", "90 cubic units", "30 cubic units", "15 cubic units"],
      correctAnswer: "120 cubic units",
    },
    {
      id: "hard-05",
      question: "Which body system moves oxygen from the lungs into the blood?",
      answers: ["respiratory system", "digestive system", "skeletal system", "nervous system"],
      correctAnswer: "respiratory system",
    },
    {
      id: "hard-06",
      question: "Which equation has the solution x equals seven?",
      answers: ["x + 5 = 12", "x - 5 = 1", "2x = 16", "x/7 = 7"],
      correctAnswer: "x + 5 = 12",
    },
    {
      id: "hard-07",
      question: "Which word best describes evidence that can be measured or counted?",
      answers: ["quantitative", "figurative", "persuasive", "chronological"],
      correctAnswer: "quantitative",
    },
    {
      id: "hard-08",
      question: "What is the name for a comparison that does not use like or as?",
      answers: ["metaphor", "simile", "alliteration", "hyperbole"],
      correctAnswer: "metaphor",
    },
    {
      id: "hard-09",
      question: "Which layer of Earth is made mostly of solid iron and nickel?",
      answers: ["inner core", "outer core", "mantle", "crust"],
      correctAnswer: "inner core",
    },
    {
      id: "hard-10",
      question: "Which strategy is best for checking whether a source is trustworthy?",
      answers: ["compare it with reliable sources", "choose the first result", "count every picture", "ignore the author"],
      correctAnswer: "compare it with reliable sources",
    },
  ],
};

function randomHex(length) {
  return crypto
    .randomBytes(Math.ceil(length / 2))
    .toString("hex")
    .slice(0, length)
    .toUpperCase();
}

function createSessionId() {
  for (let attempt = 0; attempt < 256; attempt += 1) {
    const id = `${SESSION_PREFIX}${randomHex(3)}`;
    if (!sessions.has(id)) {
      return id;
    }
  }

  throw new Error("No session ids are available right now.");
}

function createParticipantCode(session) {
  for (let attempt = 0; attempt < 256; attempt += 1) {
    const code = `${USER_PREFIX}${randomHex(4)}`;
    if (!session.participants.has(code)) {
      return code;
    }
  }

  throw new Error("No participant codes are available for this session.");
}

function createTypingBossSessionId() {
  for (let attempt = 0; attempt < 256; attempt += 1) {
    const id = `${TYPING_BOSS_PREFIX}${randomHex(3)}`;
    if (!typingBossSessions.has(id)) {
      return id;
    }
  }

  throw new Error("No boss game ids are available right now.");
}

function createTypingBossPlayerCode(session) {
  for (let attempt = 0; attempt < 256; attempt += 1) {
    const code = `${TYPING_BOSS_PLAYER_PREFIX}${randomHex(4)}`;
    if (!session.players.has(code)) {
      return code;
    }
  }

  throw new Error("No player codes are available for this boss game.");
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, status, payload) {
  setCors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function readHttpDateOffset(targetUrl) {
  return new Promise((resolve, reject) => {
    const requestedAtMs = Date.now();
    const provider = new URL(targetUrl).hostname;
    const req = https.request(
      targetUrl,
      {
        method: "GET",
        timeout: TIME_SYNC_TIMEOUT_MS,
        headers: {
          "Cache-Control": "no-cache",
          "User-Agent": "cougar-classroom-time-sync/1.0",
        },
      },
      (response) => {
        const receivedAtMs = Date.now();
        const dateHeader = Array.isArray(response.headers.date)
          ? response.headers.date[0]
          : response.headers.date;
        response.resume();

        if (!dateHeader) {
          reject(new Error(`${provider} did not return a Date header.`));
          return;
        }

        const remoteMs = Date.parse(dateHeader);
        if (!Number.isFinite(remoteMs)) {
          reject(new Error(`${provider} returned an invalid Date header.`));
          return;
        }

        const midpointMs = requestedAtMs + (receivedAtMs - requestedAtMs) / 2;
        resolve({
          offsetMs: remoteMs - midpointMs,
          provider,
          syncedAtMs: receivedAtMs,
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error(`${provider} timed out.`));
    });
    req.on("error", reject);
    req.end();
  });
}

function getFirstNetworkTimeOffset() {
  return new Promise((resolve, reject) => {
    const errors = [];
    let pending = TIME_SYNC_URLS.length;
    let resolved = false;

    TIME_SYNC_URLS.forEach((targetUrl) => {
      readHttpDateOffset(targetUrl)
        .then((sample) => {
          if (resolved) return;
          resolved = true;
          resolve(sample);
        })
        .catch((error) => {
          errors.push(error);
          pending -= 1;
          if (pending === 0 && !resolved) {
            reject(errors[0] || new Error("No network time sources responded."));
          }
        });
    });
  });
}

async function getTimeSnapshot() {
  const nowMs = Date.now();

  if (timeSyncCache && nowMs - timeSyncCache.syncedAtMs < TIME_SYNC_CACHE_MS) {
    return {
      source: "network",
      nowMs: nowMs + timeSyncCache.offsetMs,
      offsetMs: timeSyncCache.offsetMs,
      provider: timeSyncCache.provider,
      syncedAtMs: timeSyncCache.syncedAtMs,
    };
  }

  try {
    const sample = await getFirstNetworkTimeOffset();
    timeSyncCache = sample;
    return {
      source: "network",
      nowMs: Date.now() + sample.offsetMs,
      offsetMs: sample.offsetMs,
      provider: sample.provider,
      syncedAtMs: sample.syncedAtMs,
    };
  } catch (error) {
    if (timeSyncCache) {
      return {
        source: "network",
        nowMs: Date.now() + timeSyncCache.offsetMs,
        offsetMs: timeSyncCache.offsetMs,
        provider: `${timeSyncCache.provider} cached`,
        syncedAtMs: timeSyncCache.syncedAtMs,
        error: "Fresh network sync failed; using the last synced offset.",
      };
    }

    return {
      source: "server",
      nowMs: Date.now(),
      offsetMs: 0,
      provider: "local server",
      syncedAtMs: Date.now(),
      error: "Network time unavailable; using the local backend clock.",
    };
  }
}

async function handleTimeRequest(res) {
  const snapshot = await getTimeSnapshot();
  sendJson(res, 200, {
    ...snapshot,
    iso: new Date(snapshot.nowMs).toISOString(),
  });
}

async function readJson(req) {
  let raw = "";

  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1024 * 1024) {
      throw new Error("Request body is too large.");
    }
  }

  if (!raw.trim()) {
    return {};
  }

  return JSON.parse(raw);
}

function toSafeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeSessionId(value) {
  const raw = toSafeString(value);
  const hex = raw
    .replace(new RegExp(`^${SESSION_PREFIX}`, "i"), "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 3);

  return hex.length === 3 ? `${SESSION_PREFIX}${hex}` : raw;
}

function normalizeParticipantCode(value) {
  const raw = toSafeString(value);
  const hex = raw
    .replace(new RegExp(`^${USER_PREFIX}`, "i"), "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 4);

  return hex.length === 4 ? `${USER_PREFIX}${hex}` : raw;
}

function normalizeTypingBossSessionId(value) {
  const raw = toSafeString(value);
  const hex = raw
    .replace(new RegExp(`^${TYPING_BOSS_PREFIX}`, "i"), "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 3);

  return hex.length === 3 ? `${TYPING_BOSS_PREFIX}${hex}` : raw;
}

function normalizeTypingBossPlayerCode(value) {
  const raw = toSafeString(value);
  const hex = raw
    .replace(new RegExp(`^${TYPING_BOSS_PLAYER_PREFIX}`, "i"), "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 4);

  return hex.length === 4 ? `${TYPING_BOSS_PLAYER_PREFIX}${hex}` : raw;
}

function normalizeTypingBossPlayerName(value, fallback) {
  const cleaned = toSafeString(value)
    .replace(/\s+/g, " ")
    .slice(0, TYPING_BOSS_JOIN_NAME_MAX);
  return cleaned || fallback;
}

function normalizeTypingBossClass(value) {
  const raw = toSafeString(value);
  if (!raw) return "cleric";

  const compact = raw.toLowerCase().replace(/[^a-z]/g, "");
  return (
    TYPING_BOSS_CLASS_IDS.find((classId) => {
      const classInfo = TYPING_BOSS_CLASSES[classId];
      return (
        classId.toLowerCase() === compact ||
        classInfo.label.toLowerCase().replace(/[^a-z]/g, "") === compact
      );
    }) || ""
  );
}

function normalizeTypingBossProfile(value) {
  return TYPING_BOSS_PROFILES[value] || TYPING_BOSS_PROFILES.cindermaw;
}

function normalizeTypedAnswer(value) {
  return toSafeString(value);
}

function normalizeColumnTitle(value, fallback) {
  const title = toSafeString(value).slice(0, MAX_POST_LENGTH);
  return title || fallback;
}

function normalizePostText(value) {
  return toSafeString(value).slice(0, MAX_POST_LENGTH);
}

function normalizePrompt(value, fallback = "") {
  const prompt = toSafeString(value).slice(0, MAX_PROMPT_LENGTH);
  return prompt || fallback;
}

function normalizeBoardName(value, fallback = "Class Board") {
  const name = toSafeString(value).slice(0, MAX_BOARD_NAME_LENGTH);
  return name || fallback;
}

function normalizeSessionType(value) {
  return value === "one-q-many-a" ? "one-q-many-a" : "good-not-good";
}

function createAvatarUrl(code) {
  const lock = parseInt(code.replace(new RegExp(`^${USER_PREFIX}`, "i"), ""), 16);
  return `https://loremflickr.com/96/96/animals?lock=${lock}`;
}

function avatarUrlForCode(session, code) {
  if (code === "HOST") return "";
  return session.participants.get(code)?.avatarUrl || "";
}

function isHostToken(session, token) {
  return typeof token === "string" && token.length > 0 && token === session.hostToken;
}

function authenticate(session, url, body = {}) {
  const hostToken = body.hostToken || url.searchParams.get("hostToken");
  if (isHostToken(session, hostToken)) {
    return { role: "host", actorCode: "HOST" };
  }

  const code = normalizeParticipantCode(body.code || url.searchParams.get("code"));
  if (code && session.participants.has(code)) {
    return { role: "participant", actorCode: code };
  }

  return null;
}

function getParticipantSnapshot(session) {
  return [...session.participants.values()].map((participant) => ({
    code: participant.code,
    avatarUrl: participant.avatarUrl,
    showMe: Boolean(participant.showMe),
    issuedAt: new Date(participant.issuedAt).toISOString(),
    joinedAt: participant.joinedAt
      ? new Date(participant.joinedAt).toISOString()
      : null,
    lastSeenAt: participant.lastSeenAt
      ? new Date(participant.lastSeenAt).toISOString()
      : null,
  }));
}

function getParticipantProfiles(session) {
  return [...session.participants.values()].map((participant) => ({
    code: participant.code,
    avatarUrl: participant.avatarUrl,
    showMe: Boolean(participant.showMe),
  }));
}

function getPostSnapshot(session, post) {
  const author = session.participants.get(post.authorCode);
  return {
    ...post,
    authorAvatarUrl: post.authorAvatarUrl || avatarUrlForCode(session, post.authorCode),
    authorShowMe: post.authorCode === "HOST" || Boolean(author?.showMe),
    plusOnes: [...post.plusOnes],
  };
}

function getSnapshot(session, options = {}) {
  const now = Date.now();
  const includeParticipants = Boolean(options.includeParticipants);

  const snapshot = {
    id: session.id,
    name: session.name,
    type: session.type,
    status: session.status,
    prompt: session.prompt,
    createdAt: new Date(session.createdAt).toISOString(),
    expiresAt: new Date(session.expiresAt).toISOString(),
    closedAt: session.closedAt ? new Date(session.closedAt).toISOString() : null,
    remainingSeconds: Math.max(0, Math.ceil((session.expiresAt - now) / 1000)),
    columns: session.columns.map((column) => ({ ...column })),
    posts: session.posts.map((post) => getPostSnapshot(session, post)),
    participantCount: session.participants.size,
    participantProfiles: getParticipantProfiles(session),
    limits: {
      maxPostLength: MAX_POST_LENGTH,
      softPostLength: SOFT_POST_LENGTH,
    },
  };

  if (includeParticipants) {
    snapshot.participants = getParticipantSnapshot(session);
  }

  return snapshot;
}

function getSnapshotForAuth(session, auth) {
  return getSnapshot(session, { includeParticipants: auth?.role === "host" });
}

function getSessionSummary(session) {
  const now = Date.now();

  return {
    id: session.id,
    name: session.name,
    type: session.type,
    status: session.status,
    prompt: session.prompt,
    createdAt: new Date(session.createdAt).toISOString(),
    expiresAt: new Date(session.expiresAt).toISOString(),
    closedAt: session.closedAt ? new Date(session.closedAt).toISOString() : null,
    remainingSeconds: Math.max(0, Math.ceil((session.expiresAt - now) / 1000)),
    columns: session.columns.map((column) => ({ ...column })),
    postCount: session.posts.length,
    participantCount: session.participants.size,
  };
}

function writeSessionEvent(subscriber, session) {
  const event = `event: session\ndata: ${JSON.stringify(
    getSnapshot(session, { includeParticipants: subscriber.auth?.role === "host" })
  )}\n\n`;

  subscriber.res.write(event);
}

function broadcastSession(session) {
  for (const subscriber of [...session.subscribers]) {
    try {
      writeSessionEvent(subscriber, session);
    } catch (error) {
      clearInterval(subscriber.pingTimer);
      session.subscribers.delete(subscriber);
    }
  }
}

function expireSession(session) {
  if (!sessions.has(session.id) || session.status === "expired") {
    return;
  }

  session.status = "expired";
  session.closedAt = Date.now();
  broadcastSession(session);

  setTimeout(() => {
    for (const subscriber of [...session.subscribers]) {
      clearInterval(subscriber.pingTimer);
      subscriber.res.end();
      session.subscribers.delete(subscriber);
    }
    sessions.delete(session.id);
  }, DELETE_EXPIRED_AFTER_MS).unref?.();
}

function refreshSessionStatus(session) {
  if (Date.now() >= session.expiresAt) {
    expireSession(session);
  }
}

function refreshAllSessionStatuses() {
  for (const session of [...sessions.values()]) {
    refreshSessionStatus(session);
  }
}

function closeSessionsForShutdown() {
  const now = Date.now();

  for (const session of sessions.values()) {
    if (session.status === "setup" || session.status === "active") {
      session.status = "closed";
      session.closedAt = session.closedAt || now;
      broadcastSession(session);
    }

    for (const subscriber of [...session.subscribers]) {
      clearInterval(subscriber.pingTimer);
      subscriber.res.end();
      session.subscribers.delete(subscriber);
    }
  }

  closeTypingBossSessionsForShutdown();
}

function findSession(id) {
  const session = sessions.get(normalizeSessionId(id));
  if (session) {
    refreshSessionStatus(session);
  }
  return session;
}

function requireHost(res, session, auth) {
  if (!auth || auth.role !== "host") {
    sendError(res, 403, "Host access is required.");
    return false;
  }

  if (session.status === "expired") {
    sendError(res, 410, "This session has expired.");
    return false;
  }

  return true;
}

function requireActiveSession(res, session) {
  if (session.status === "expired") {
    sendError(res, 410, "This session has expired.");
    return false;
  }

  if (session.status === "closed") {
    sendError(res, 409, "This session is closed.");
    return false;
  }

  if (session.status !== "active") {
    sendError(res, 409, "The host has not opened this session yet.");
    return false;
  }

  return true;
}

function findPost(session, postId) {
  return session.posts.find((post) => post.id === postId);
}

function getOtherColumnId(session, columnId) {
  const otherColumn = session.columns.find((column) => column.id !== columnId);
  return otherColumn?.id || columnId;
}

function looksLikeNonsense(text) {
  const compact = text.replace(/\s+/g, "");
  const alnum = text.replace(/[^a-z0-9]/gi, "");

  if (alnum.length < 2) {
    return true;
  }

  if (/(.)\1{5,}/i.test(compact)) {
    return true;
  }

  if (alnum.length >= 8 && new Set(alnum.toLowerCase()).size <= 2) {
    return true;
  }

  return false;
}

function checkPostThrottle(session, auth, text) {
  if (auth.role === "host") {
    return null;
  }

  const participant = session.participants.get(auth.actorCode);
  if (!participant) {
    return { status: 401, message: "A valid participant code is required." };
  }

  if (looksLikeNonsense(text)) {
    return {
      status: 400,
      message: "Add a more complete response before posting.",
    };
  }

  const now = Date.now();
  participant.postTimestamps = (participant.postTimestamps || []).filter(
    (postedAt) => now - postedAt < POST_WINDOW_MS
  );

  const lastPostAt = participant.postTimestamps.at?.(-1);
  if (lastPostAt && now - lastPostAt < POST_COOLDOWN_MS) {
    return {
      status: 429,
      message: "Pause for a moment before posting again.",
    };
  }

  if (participant.postTimestamps.length >= MAX_POSTS_PER_WINDOW) {
    return {
      status: 429,
      message: "Posting is temporarily slowed for this alias.",
    };
  }

  const normalized = text.toLowerCase();
  const duplicate = session.posts.some(
    (post) =>
      post.authorCode === auth.actorCode &&
      post.text.toLowerCase() === normalized &&
      now - post.createdAt < DUPLICATE_POST_WINDOW_MS
  );

  if (duplicate) {
    return {
      status: 429,
      message: "That response was already posted recently.",
    };
  }

  return null;
}

function recordAcceptedPost(session, auth) {
  if (auth.role === "host") {
    return;
  }

  const participant = session.participants.get(auth.actorCode);
  if (!participant) {
    return;
  }

  participant.postTimestamps = [
    ...(participant.postTimestamps || []),
    Date.now(),
  ].filter((postedAt) => Date.now() - postedAt < POST_WINDOW_MS);
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function sessionToCsv(session) {
  const header = [
    "session_id",
    "board_name",
    "session_type",
    "status",
    "prompt",
    "column",
    "post_type",
    "parent_question",
    "text",
    "author_code",
    "plus_one_count",
    "plus_one_codes",
    "created_at",
  ];

  const rows = session.posts.map((post) => {
    const column = session.columns.find((item) => item.id === post.columnId);
    const parent = post.parentPostId
      ? session.posts.find((item) => item.id === post.parentPostId)
      : null;

    return [
      session.id,
      session.name,
      session.type,
      session.status,
      session.prompt || "",
      column?.title || post.columnId,
      post.postType || "reflection",
      parent?.text || "",
      post.text,
      post.authorCode,
      post.plusOnes.length,
      post.plusOnes.join(" "),
      new Date(post.createdAt).toISOString(),
    ];
  });

  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffleCopy(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function typingBossMoveForPlayer(player, moveId) {
  if (moveId === "special") {
    const moveByClass = {
      barbarian: TYPING_BOSS_MOVES.barbarianSpecial,
      paladin: TYPING_BOSS_MOVES.paladinSpecial,
      rogue: TYPING_BOSS_MOVES.rogueSpecial,
      necromancer: TYPING_BOSS_MOVES.necromancerSpecial,
      monk: TYPING_BOSS_MOVES.monkSpecial,
      cleric: TYPING_BOSS_MOVES.clericSpecial,
    };
    return moveByClass[player.classId] || TYPING_BOSS_MOVES.clericSpecial;
  }

  return TYPING_BOSS_MOVES[moveId] || TYPING_BOSS_MOVES.weak;
}

function typingBossSpecialReady(player) {
  if (player.classId === "monk") {
    return (player.monkSpecialCharge || 0) >= 2;
  }

  if (player.classId === "rogue") {
    return !player.evadeReady;
  }

  return true;
}

function typingBossSpeedMultiplier(player, effectiveDps, previousAverage) {
  if (!player.averageDps) {
    return 1;
  }

  if (player.classId === "monk") {
    return clampNumber(effectiveDps / previousAverage, 1, 1.75);
  }

  return clampNumber(effectiveDps / previousAverage, 0.65, 1.6);
}

function advanceTypingBossPlayerTurn(player, move) {
  player.turnsTaken = (player.turnsTaken || 0) + 1;

  if (player.classId === "monk") {
    player.monkSpecialCharge =
      move.id === "monkSpecial"
        ? 0
        : Math.min(2, (player.monkSpecialCharge || 0) + 1);
  }
}

function typingBossQuestionById(questionId) {
  for (const questions of Object.values(TYPING_BOSS_QUESTIONS)) {
    const question = questions.find((item) => item.id === questionId);
    if (question) {
      return question;
    }
  }

  return null;
}

function pickTypingBossQuestion(move) {
  const bank = TYPING_BOSS_QUESTIONS[move.difficulty] || TYPING_BOSS_QUESTIONS.easy;
  const base = bank[Math.floor(Math.random() * bank.length)];
  const answers = shuffleCopy(base.answers);

  if (!move.extraLong) {
    return { ...base, answers };
  }

  return {
    ...base,
    question: `${base.question} Type with battle focus before choosing the answer.`,
    answers,
  };
}

function typingBossAccuracy(player) {
  if (!player.totalKeystrokes) {
    return TYPING_BOSS_DEFAULT_ACCURACY;
  }

  return clampNumber(player.correctKeystrokes / player.totalKeystrokes, 0, 1);
}

function typingBossAccuracyBonus(attackAccuracy) {
  const pct = Math.floor(clampNumber(attackAccuracy, 0, 1) * 100);
  let bonus = 0;

  if (pct >= 100) bonus = 16;
  else if (pct >= 99) bonus = 11;
  else if (pct >= 98) bonus = 7;
  else if (pct >= 97) bonus = 4;
  else if (pct >= 96) bonus = 2;
  else if (pct >= 95) bonus = 1;

  return 1 + bonus / 100;
}

function typingBossResolveTarget(session, player, move, requestedTargetCode) {
  if (move.kind === "heal-self") {
    return player.code;
  }

  if (move.kind === "evade-self") {
    return player.code;
  }

  if (move.kind === "buff-other") {
    const requested = session.players.get(normalizeTypingBossPlayerCode(requestedTargetCode));
    if (requested && requested.hp > 0 && requested.code !== player.code) {
      return requested.code;
    }

    const ally = [...session.players.values()].find(
      (candidate) => candidate.hp > 0 && candidate.code !== player.code
    );

    return ally?.code || null;
  }

  if (move.kind === "resurrect") {
    const requested = session.players.get(normalizeTypingBossPlayerCode(requestedTargetCode));
    if (requested && requested.hp <= 0) {
      return requested.code;
    }

    const defeated = [...session.players.values()].find(
      (candidate) => candidate.hp <= 0 && candidate.code !== player.code
    );

    return defeated?.code || null;
  }

  if (move.kind === "heal-other") {
    const requested = session.players.get(normalizeTypingBossPlayerCode(requestedTargetCode));
    if (requested && requested.hp > 0 && requested.hp < requested.maxHp) {
      return requested.code;
    }

    const injuredAlly = [...session.players.values()]
      .filter((candidate) => candidate.hp > 0 && candidate.hp < candidate.maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];

    return injuredAlly?.code || player.code;
  }

  return "boss";
}

function createTypingBossSession(body) {
  const id = createTypingBossSessionId();
  const now = Date.now();
  const mode = body.mode === "proportional" ? "proportional" : "old";
  const bossProfile = normalizeTypingBossProfile(body.bossId || body.bossType || (mode === "proportional" ? "infernalDragon" : undefined));
  if(['kraken','giantSandWyrm','ladyOfRot'].includes(bossProfile.id) && mode!=='proportional')throw new Error('This boss requires Host vs. players mode.');
  const forms=require('./bossForms');
  const initialStage=forms.names[bossProfile.id]?(body.formStage ?? 0):forms.level({id:bossProfile.id});
  if(![0,1,2].includes(initialStage))throw new Error('Choose Child, Juvenile or Adult.');
  const session = {
    id,
    mode,
    revision: 0,
    inactivityRetreats: process.env.NODE_ENV !== 'development',
    typingHost: mode === "proportional" ? proportionalBoss.newState(bossProfile.id==='ladyOfRot'?'rot':bossProfile.id==='giantSandWyrm'?'wyrm':bossProfile.id==='kraken'?'kraken':body.goldWords === true ? "dragon" : undefined) : null,
    hostToken: randomHex(32),
    name: normalizeBoardName(body.name || body.gameName, "Typing Boss Battle"),
    status: "setup",
    networkMode: "lan",
    teamMode: mode === 'proportional',
    teamHealth: mode === 'proportional' ? {hp:100,maxHp:100} : null,
    timeLimitSeconds: 300,
    battleEndsAt: null,
    endReason: null,
    timedResult: null,
    createdAt: now,
    expiresAt: now + TYPING_BOSS_SESSION_MS,
    lastActivityAt: now,
    closedAt: null,
    boss: {
      id: bossProfile.id,
      name: forms.names[bossProfile.id]?.[initialStage] || bossProfile.name,
      formStage:initialStage,
      difficulty: bossProfile.difficulty,
      hp: mode === 'proportional' ? 100 : bossProfile.maxHp,
      maxHp: mode === 'proportional' ? 100 : bossProfile.maxHp,
      attackIntervalMs: bossProfile.attackIntervalMs,
      lastAttackAt: now,
      nextAttackAt: now + bossProfile.attackIntervalMs,
      currentMoveLabel: bossProfile.moves[0].label,
      color: bossProfile.color,
      glow: bossProfile.glow,
    },
    players: new Map(),
    challenges: new Map(),
    projectiles: [],
    log: [],
    subscribers: new Set(),
    timers: new Set(),
    bossTimer: null,
  };

  session.expireTimer = setTimeout(
    () => expireTypingBossSession(session),
    TYPING_BOSS_SESSION_MS
  );
  session.expireTimer.unref?.();
  typingBossSessions.set(id, session);
  return session;
}

function getTypingBossPlayerSnapshot(player) {
  return {
    code: player.code,
    name: player.name,
    ...(player.nicknameUpdatedAt ? { nicknameUpdatedAt: player.nicknameUpdatedAt } : {}),
    classId: player.classId,
    classLabel: TYPING_BOSS_CLASSES[player.classId]?.label || "Hero",
    color: TYPING_BOSS_CLASSES[player.classId]?.color || "#7dd3fc",
    hp: Math.max(0, Math.round(player.hp)),
    maxHp: player.maxHp,
    joinedAt: new Date(player.joinedAt).toISOString(),
    lastSeenAt: player.lastSeenAt
      ? new Date(player.lastSeenAt).toISOString()
      : null,
    averageDps: Number(player.averageDps.toFixed(2)),
    accuracy: Number(typingBossAccuracy(player).toFixed(3)),
    correctStreak: player.correctStreak,
    totalDamage: Math.round(player.totalDamage),
    totalHealing: Math.round(player.totalHealing),
    totalBuffs: player.totalBuffs || 0,
    totalResurrections: player.totalResurrections || 0,
    bossHitsTaken: player.bossHitsTaken || 0,
    regularBossMisses: player.regularBossMisses || 0,
    specialEvades: player.specialEvades || 0,
    turnsTaken: player.turnsTaken || 0,
    nextAttackMultiplier: Number((player.nextAttackMultiplier || 1).toFixed(2)),
    evadeReady: Boolean(player.evadeReady),
    monkSpecialCharge: player.monkSpecialCharge || 0,
    specialReady: typingBossSpecialReady(player),
    promoted:Boolean(player.promoted),
    promotionLevel:getPromotionLevel(player),
    sleeping:(player.typing?.sleepTurns || 0)>0,sleepAt:player.typing?.sleepAt || null,
    consumedAt:player.consumedAt || null,consumedUntil:player.consumedUntil || null,spitOutAt:player.spitOutAt || null,
    ...(player.summons?{summons:player.summons}:{}),
    defeated: Boolean(player.timedOut) || (player.hp <= 0 && !(player.secondWindWordsRemaining>0) && !player.sharedHealth),
    timedOut: Boolean(player.timedOut),
    secondWindWordsRemaining: player.secondWindWordsRemaining || 0,
    protectedUntil: player.protectedUntil || null,
    proneUntil:player.hp>0 ? player.proneUntil || null : null,
    curseUntil:player.hp>0 ? player.curseUntil || null : null,
    curseKey:player.hp>0 ? player.curseKey || null : null,
    knockouts: player.knockouts || 0,
    recoverAt: player.hp <= 0 ? player.recoverAt || null : null,
    recoverDurationMs: player.hp <= 0 ? player.recoverDurationMs || null : null,
    ...(player.typing ? { attackProgress: player.attackProgress || 0 } : {}),
    ...(player.typing ? { paladinShielded: player.typing.paladinShield > 0 } : {}),
    ...(player.typing?.agency ? { agency: typingBossAgency.actorView(player.typing, player.agencyPosition, player.agencySteps, player.agencySlot) } : {}),
    ...(player.typing ? { hp: Math.round(player.hp * 100) / 100,
      totalDamage: Math.round(player.totalDamage * 100) / 100,
      totalHealing: Math.round(player.totalHealing * 100) / 100,
      totalTaken: Math.round(player.typing.totalTaken * 100) / 100 } : {}),
  };
}

function getTypingBossProjectileSnapshot(projectile) {
  const pending = !projectile.resolvedAt;
  const result = pending
    ? "pending"
    : projectile.willHit
    ? "hit"
    : projectile.evadeType === "special" || projectile.evadeType === "dodge" || projectile.evadeType === "prone" || projectile.evadeType === 'secondWind'
    ? "evade"
    : "miss";
  return {
    id: projectile.id,
    ...(projectile.consumeTick?{consumeTick:true}:{}),
    source: projectile.source,
    target: projectile.target,
    kind: projectile.kind,
    moveId: projectile.moveId || null,
    bossId: projectile.bossId || null,
    ...(projectile.promoted?{promoted:true}:{}),
    ...(projectile.summonSlot!==undefined?{summonSlot:projectile.summonSlot}:{}),
    ...(projectile.rotcapGuardSlot!==undefined?{rotcapGuardSlot:projectile.rotcapGuardSlot}:{}),
    ...(projectile.rotcapAbsorbed>0?{rotcapAbsorbed:projectile.rotcapAbsorbed}:{}),
    moveLabel: projectile.moveLabel,
    ...(["heal", "resurrect", "buff"].includes(projectile.kind) ? { targetName: projectile.targetName } : {}),
    ...(projectile.bossAttack ? { bossAttack: projectile.bossAttack } : {}),
    startedAt: projectile.startedAt,
    ...(projectile.animationStartedAt !== undefined ? { animationStartedAt: projectile.animationStartedAt } : {}),
    impactAt: projectile.impactAt,
    resolvedAt: projectile.resolvedAt || null,
    result,
    amount: pending ? null : projectile.amount,
    evadeType: projectile.evadeType || null,
    ...(projectile.multiplier !== undefined ? { multiplier: projectile.multiplier, sourceName: projectile.sourceName } : {}),
    ...(projectile.critical ? { critical: true } : {}),
    ...(projectile.balanced ? { balanced:true } : {}),
    ...(projectile.blockedAmount ? { blockedAmount:projectile.blockedAmount } : {}),
  };
}

function getTypingBossSnapshot(session, options = {}) {
  const now = Date.now();
  typingBossLifecycle.maintainSession(session, now);
  const includeHostToken = Boolean(options.includeHostToken);
  const includeChallengesFor = options.includeChallengesFor || "";

  session.projectiles = session.projectiles.filter(
    (projectile) => !projectile.resolvedAt || now - projectile.resolvedAt < 4500
  );

  const snapshot = {
    id: session.id,
    name: session.name,
    status: session.status,
    createdAt: new Date(session.createdAt).toISOString(),
    expiresAt: new Date(session.expiresAt).toISOString(),
    closedAt: session.closedAt ? new Date(session.closedAt).toISOString() : null,
    remainingSeconds: Math.max(0, Math.ceil((session.expiresAt - now) / 1000)),
    serverNow: now,
    countdownEndsAt: session.countdownEndsAt || null,
    networkMode: session.networkMode || "lan",
    timeLimitSeconds: session.timeLimitSeconds ?? null,
    battleEndsAt: session.battleEndsAt || null,
    endReason: session.endReason || null,
    timedResult: session.timedResult || null,
    boss: { ...session.boss },
    players: [...session.players.values()]
      .map(getTypingBossPlayerSnapshot),
    projectiles: session.projectiles
      .map(getTypingBossProjectileSnapshot),
    log: session.log.slice(-14),
  };

  snapshot.mode = session.mode || "old";
  if (session.mode === "proportional") {
    snapshot.boss.attackTargetCodes = proportionalBoss.bossAttackTargetCodes(session, now);
    if (session.inactivityRetreats === false) snapshot.inactivityRetreats = false;
    snapshot.agency = Boolean(session.agency);
    if (session.agency) {
      snapshot.agencyCharge = session.agencyCharge;
      snapshot.boss.agency = typingBossAgency.actorView(session.typingHost);
      snapshot.boss.agencyAim = session.agencyAim;
      snapshot.boss.agencyCarry = Math.round(session.agencyCarry * 100) / 100;
    }
    snapshot.battleView='full';
    snapshot.revision = session.revision;
    // Battle summaries travel in the ending leaderboard, not every live patch.
    delete snapshot.boss.totalDamage;
    delete snapshot.boss.strongestAttack;
    delete snapshot.boss.turnsTaken;
    snapshot.serverNow = now;
    snapshot.startingPlayers = session.startingPlayers || session.players.size;
    snapshot.hpMultiplier = session.hpMultiplier || 1;
    snapshot.balanced = Boolean(session.balanced);
    snapshot.balancedRandomColors = Boolean(session.balancedRandomColors);
    snapshot.teamMode = Boolean(session.teamMode);
    snapshot.teamHealth = session.teamHealth ? {...session.teamHealth} : null;
    snapshot.necroHealingPool = session.necroHealingPool || 0;
    snapshot.clericHealingPool = Math.round((session.clericHealingPool || 0)*100)/100;
    snapshot.clericHealingAllowance = Math.round((session.clericHealingAllowance || 0)*100)/100;
    if (["victory", "defeat", "draw", "closed", "expired"].includes(session.status)) snapshot.leaderboard = proportionalBoss.leaderboard(session);
    snapshot.boss.hp = Math.round(session.boss.hp * 100) / 100;
    // Public combat status only: never send the host's word seed, cursor or timings.
    snapshot.boss.profile = Object.fromEntries([
      'balanced','balancedOrangePower','balancedCritBonus','balancedGuard','balancedGuardMax',
      'dodgeBank','dodgeSamples','dodgeExtraRolls','shield','paladinShield','gold','orange','growth',
    ].map(key=>[key,session.typingHost[key]]).filter(([,value])=>value!==undefined));
    snapshot.boss.maxHp = session.status === "setup" ? (session.teamMode?Math.max(1,session.players.size):session.players.size) * 100 * (session.hpMultiplier || 1) : session.boss.maxHp;
    snapshot.boss.hp = session.status === "setup" ? snapshot.boss.maxHp : snapshot.boss.hp;
    snapshot.log = [];
    if (includeChallengesFor) {
      snapshot.typing = publicTypingState(session,session.players.get(includeChallengesFor).typing);
    } else {
      snapshot.typing = publicTypingState(session,session.typingHost);
    }
  }

  if (includeHostToken) {
    snapshot.hostToken = session.hostToken;
  }

  if (includeChallengesFor) {
    snapshot.activeChallengeIds = [...session.challenges.values()]
      .filter((challenge) => challenge.playerCode === includeChallengesFor)
      .map((challenge) => challenge.id);
  }

  return session.mode==='proportional' && includeChallengesFor
    ? studentView(snapshot,includeChallengesFor,session.players.get(includeChallengesFor)?.lastTypingAt).snapshot
    : snapshot;
}

function isTypingBossHostToken(session, token) {
  return typeof token === "string" && token.length > 0 && token === session.hostToken;
}

function authenticateTypingBoss(session, url, body = {}) {
  const hostToken = body.hostToken || url.searchParams.get("hostToken");
  if (isTypingBossHostToken(session, hostToken)) {
    typingBossLifecycle.touchSession(session);
    return { role: "host", actorCode: "HOST" };
  }

  const player = playerForToken(session, body.playerToken || url.searchParams.get('playerToken'));
  const suppliedCode = body.code || url.searchParams.get('code');
  if (player && (!suppliedCode || normalizeTypingBossPlayerCode(suppliedCode) === player.code)) {
    typingBossLifecycle.touchSession(session);
    return { role: "player", actorCode: player.code };
  }

  return null;
}

function getTypingBossSnapshotForAuth(session, auth) {
  return getTypingBossSnapshot(session, {
    includeChallengesFor: auth?.role === "player" ? auth.actorCode : "",
  });
}

function findTypingBossSession(id) {
  const session = typingBossSessions.get(normalizeTypingBossSessionId(id));
  if (session) {
    refreshTypingBossSessionStatus(session);
  }
  return session;
}

function addTypingBossLog(session, message, tone = "info") {
  session.log.push({
    id: randomHex(10),
    message,
    tone,
    createdAt: new Date().toISOString(),
  });

  if (session.log.length > 40) {
    session.log = session.log.slice(-40);
  }
}

function getTypingBossSubscriberSnapshotKey(subscriber) {
  return subscriber.auth?.role === "player"
    ? `player:${subscriber.auth.actorCode}`
    : "shared";
}

function writeTypingBossEvent(subscriber, session, snapshotCache = null) {
  // Stop buffering a slow connection in either mode; reconnect starts from a snapshot.
  if (subscriber.res.writableNeedDrain || subscriber.res.destroyed || subscriber.res.writableEnded) {
    typingBossLifecycle.detachSubscriber(session, subscriber);
    subscriber.res.destroy();
    return;
  }
  if (session.mode === "proportional") {
    // Build the public roster/projectiles/profile once per room flush, then
    // attach this subscriber's private typing state and activity. Cache never holds either.
    let publicState = snapshotCache?.get('proportional-public');
    if (!publicState) {
      publicState = getTypingBossSnapshot(session);
      delete publicState.typing;
      snapshotCache?.set('proportional-public', publicState);
    }
    const playerCode = subscriber.auth?.role === 'player' ? subscriber.auth.actorCode : null;
    const player = playerCode ? session.players.get(playerCode) : null;
    let current = { ...publicState, typing: playerCode && !player ? undefined : publicTypingState(session,playerCode ? player.typing : session.typingHost),
      ...(playerCode ? { activeChallengeIds: [] } : {}) };
    if(playerCode)current=studentView(current,playerCode,player?.lastTypingAt).snapshot;
    const delta = subscriber.previous ? proportionalBoss.diffSnapshot(subscriber.previous, current, subscriber.packedPositions) : null;
    if (!subscriber.previous) {
      subscriber.res.write(`event: session\ndata: ${JSON.stringify(current)}\n\n`);
    } else if (delta) {
      subscriber.res.write(`event: patch\ndata: ${JSON.stringify({ ...delta, revision: session.revision, serverNow: Date.now() })}\n\n`);
    }
    subscriber.previous = current;
    return;
  }
  const includeChallengesFor =
    subscriber.auth?.role === "player" ? subscriber.auth.actorCode : "";
  const cacheKey = getTypingBossSubscriberSnapshotKey(subscriber);
  let payload = snapshotCache?.get(cacheKey);

  if (!payload) {
    payload = JSON.stringify(
      getTypingBossSnapshot(session, {
        includeChallengesFor,
      })
    );
    snapshotCache?.set(cacheKey, payload);
  }

  const event = `event: session\ndata: ${payload}\n\n`;

  subscriber.res.write(event);
}

function broadcastTypingBossSession(session, options = {}) {
  typingBossLifecycle.maintainSession(session);
  if (session.mode === "proportional") {
    queueBattleBroadcast(session, () => {
      session.revision += 1;
      const snapshotCache = new Map();
      for (const subscriber of [...session.subscribers]) {
        try { writeTypingBossEvent(subscriber, session, snapshotCache); }
        catch { typingBossLifecycle.detachSubscriber(session, subscriber); subscriber.res.destroy(); }
      }
    }, scheduleTypingBossTimer, options);
    return;
  }
  const snapshotCache = new Map();
  for (const subscriber of [...session.subscribers]) {
    try {
      writeTypingBossEvent(subscriber, session, snapshotCache);
    } catch (error) {
      typingBossLifecycle.detachSubscriber(session, subscriber);
      subscriber.res.destroy();
    }
  }
}

function clearTypingBossTimers(session) {
  typingBossLifecycle.clearSessionTimers(session);
}

function expireTypingBossSession(session) {
  if (!typingBossSessions.has(session.id) || session.status === "expired") {
    return;
  }

  session.status = "expired";
  session.closedAt = Date.now();
  session.expiresAt = Math.min(session.expiresAt, session.closedAt);
  clearTypingBossTimers(session);
  session.challenges.clear();
  broadcastTypingBossSession(session);

  session.deleteTimer = setTimeout(() => {
    typingBossLifecycle.removeSession(typingBossSessions, session);
  }, TYPING_BOSS_DELETE_EXPIRED_AFTER_MS).unref?.();
}

function refreshTypingBossSessionStatus(session) {
  if(timeoutInactivePlayers(session).length)broadcastTypingBossSession(session);
  if (typingBossLifecycle.maintainSession(session)) {
    expireTypingBossSession(session);
  }
}

function refreshAllTypingBossSessionStatuses() {
  for (const session of [...typingBossSessions.values()]) {
    refreshTypingBossSessionStatus(session);
  }
}

function requireTypingBossHost(res, session, auth) {
  if (!auth || auth.role !== "host") {
    sendError(res, 403, "Host access is required.");
    return false;
  }

  if (session.status === "expired") {
    sendError(res, 410, "This boss game has expired.");
    return false;
  }

  return true;
}

function requireTypingBossActive(res, session) {
  if (session.status === "expired") {
    sendError(res, 410, "This boss game has expired.");
    return false;
  }

  if (session.status === "closed") {
    sendError(res, 409, "This boss game is closed.");
    return false;
  }

  if (session.status !== "active") {
    sendError(res, 409, "The host has not started the boss fight yet.");
    return false;
  }

  if(session.countdownEndsAt>Date.now()) {
    sendError(res,409,"The battle countdown is still running.");return false;
  }

  return true;
}

function scheduleTypingBossTimer(session, callback, delayMs) {
  const timer = setTimeout(() => {
    session.timers.delete(timer);
    callback();
  }, delayMs);
  timer.unref?.();
  session.timers.add(timer);
  return timer;
}

function scheduleTypingBossAttack(session) {
  if (session.mode === "proportional") return;
  clearTimeout(session.bossTimer);

  if (session.status !== "active" || session.boss.hp <= 0) {
    return;
  }

  const delay = Math.max(500, session.boss.nextAttackAt - Date.now());
  session.bossTimer = setTimeout(() => triggerTypingBossAttack(session), delay);
  session.bossTimer.unref?.();
}

function resolveTypingBossProjectile(session, projectileId) {
  if (typingBossLifecycle.finishTimedBattle(session)) broadcastTypingBossSession(session);
  if (session.status !== 'active') return;
  const projectile = session.projectiles.find((item) => item.id === projectileId);
  if (!projectile || projectile.resolvedAt || session.status === "expired") {
    return;
  }

  projectile.resolvedAt = Date.now();

  if (
    ["damage", "heal", "resurrect", "buff"].includes(projectile.kind) &&
    typeof projectile.nextStreak === "number"
  ) {
    const source = session.players.get(projectile.source);
    if (source) {
      source.correctStreak = projectile.nextStreak;
    }
  }

  if (projectile.kind === "damage" && projectile.target === "boss") {
    if (projectile.willHit && session.boss.hp > 0) {
      const before = session.boss.hp;
      session.boss.hp = Math.max(0, session.boss.hp - projectile.amount);
      const actualDamage = Math.round(before - session.boss.hp);
      recordDragonHurt(session, { ...projectile, amount: actualDamage });
      const source = session.players.get(projectile.source);
      if (source) {
        source.totalDamage += actualDamage;
      }
      addTypingBossLog(
        session,
        `${projectile.sourceName} hit ${session.boss.name} for ${actualDamage}.`,
        "hit"
      );

      if (session.boss.hp <= 0) {
        session.status = "victory";
        session.closedAt = Date.now();
        clearTimeout(session.bossTimer);
        addTypingBossLog(session, `${session.boss.name} was defeated!`, "victory");
      }
    } else {
      addTypingBossLog(
        session,
        `${projectile.sourceName}'s ${projectile.moveLabel} missed.`,
        "miss"
      );
    }
  } else if (projectile.kind === "heal") {
    const target = session.players.get(projectile.target);
    if (projectile.willHit && target && target.hp > 0) {
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + projectile.amount);
      const healed = Math.round(target.hp - before);
      const source = session.players.get(projectile.source);
      if (source) {
        source.totalHealing += healed;
      }
      addTypingBossLog(
        session,
        `${projectile.sourceName} restored ${healed} HP to ${target.name}.`,
        "heal"
      );
    } else {
      addTypingBossLog(session, `${projectile.sourceName}'s heal fizzled.`, "miss");
    }
  } else if (projectile.kind === "resurrect") {
    const target = session.players.get(projectile.target);
    if (projectile.willHit && target && target.hp <= 0) {
      target.hp = Math.max(1, Math.ceil(target.maxHp / 2));
      const source = session.players.get(projectile.source);
      if (source) {
        source.totalHealing += target.hp;
        source.totalResurrections = (source.totalResurrections || 0) + 1;
      }
      addTypingBossLog(
        session,
        `${projectile.sourceName} resurrected ${target.name} with ${target.hp} HP.`,
        "heal"
      );
    } else {
      addTypingBossLog(session, `${projectile.sourceName}'s resurrection failed.`, "miss");
    }
  } else if (projectile.kind === "buff") {
    const target = session.players.get(projectile.target);
    const source = session.players.get(projectile.source);
    if (projectile.willHit && target) {
      if (projectile.buffType === "attack") {
        target.nextAttackMultiplier = Math.max(
          target.nextAttackMultiplier || 1,
          projectile.multiplier || 1.5
        );
        if (source) {
          source.totalBuffs = (source.totalBuffs || 0) + 1;
        }
        addTypingBossLog(
          session,
          `${projectile.sourceName} buffed ${target.name}'s next attack by 50%.`,
          "heal"
        );
      } else if (projectile.buffType === "evade") {
        target.evadeReady = true;
        if (source) {
          source.totalBuffs = (source.totalBuffs || 0) + 1;
        }
        addTypingBossLog(
          session,
          `${target.name} prepared a special evade.`,
          "evade"
        );
      }
    } else {
      addTypingBossLog(session, `${projectile.sourceName}'s buff fizzled.`, "miss");
    }
  } else if (projectile.kind === "boss") {
    const target = session.players.get(projectile.target);
    if (projectile.willHit && target && target.hp > 0) {
      target.hp = Math.max(0, target.hp - projectile.amount);
      target.bossHitsTaken = (target.bossHitsTaken || 0) + 1;
      addTypingBossLog(
        session,
        `${session.boss.name}'s ${projectile.moveLabel} hit ${target.name} for ${projectile.amount}.`,
        "danger"
      );
    } else if (target) {
      if (projectile.evadeType === "special") {
        target.evadeReady = false;
        target.specialEvades = (target.specialEvades || 0) + 1;
        addTypingBossLog(
          session,
          `${target.name} special-evaded ${session.boss.name}'s ${projectile.moveLabel}.`,
          "evade"
        );
      } else {
        target.regularBossMisses = (target.regularBossMisses || 0) + 1;
        addTypingBossLog(
          session,
          `${target.name} dodged ${session.boss.name}'s ${projectile.moveLabel}.`,
          "miss"
        );
      }
    }

  }

  const anyAlive = [...session.players.values()].some((player) => player.hp > 0);
  const pendingResurrection = session.projectiles.some(
    (item) => item.kind === "resurrect" && !item.resolvedAt && item.willHit
  );
  if (
    !anyAlive &&
    session.players.size > 0 &&
    session.status === "active" &&
    !pendingResurrection
  ) {
    session.status = "defeat";
    session.closedAt = Date.now();
    clearTimeout(session.bossTimer);
    addTypingBossLog(session, "The party was knocked out.", "danger");
  }

  broadcastTypingBossSession(session);
}

function createTypingBossProjectile(session, projectile) {
  const fullProjectile = {
    id: randomHex(12),
    startedAt: Date.now(),
    impactAt: Date.now() + projectile.travelMs,
    resolvedAt: null,
    ...projectile,
    ...(["heal", "resurrect", "buff"].includes(projectile.kind) ? { targetName: session.players.get(projectile.target)?.name } : {}),
  };

  session.projectiles.push(fullProjectile);
  scheduleTypingBossTimer(
    session,
    () => resolveTypingBossProjectile(session, fullProjectile.id),
    projectile.travelMs
  );

  return fullProjectile;
}

function triggerTypingBossAttack(session) {
  requestDragonAttack(session, () => performTypingBossAttack(session), {
    schedule: scheduleTypingBossTimer, broadcast: broadcastTypingBossSession,
  });
}

function performTypingBossAttack(session) {
  if (session.status !== "active" || session.boss.hp <= 0) {
    return;
  }

  const alivePlayers = [...session.players.values()].filter((player) => player.hp > 0);
  const now = Date.now();
  const bossProfile = normalizeTypingBossProfile(session.boss.id);
  const move = bossProfile.moves[Math.floor(Math.random() * bossProfile.moves.length)];
  const breath = ["small-flame", "inferno-wave", "cataclysm-breath", "scorching-roar"].includes(move.id);
  const windup = breath ? DRAGON_FLAME.windup : 0;
  let firstProjectile;

  session.boss.currentMoveLabel = move.label;
  session.boss.lastAttackAt = now;
  session.boss.nextAttackAt = now + session.boss.attackIntervalMs;
  const ramp = damageMultiplier(session.countdownEndsAt, now);

  alivePlayers.forEach((player) => {
    const accuracy = typingBossAccuracy(player);
    const baseHitChance = clampNumber(1 - accuracy + accuracy / 2, 0.35, 0.95);
    const hitChance =
      player.classId === "rogue" && player.evadeReady
        ? baseHitChance / 2
        : baseHitChance;
    const roll = Math.random();
    const willHit = roll < hitChance;
    const evadeType =
      !willHit && player.classId === "rogue" && player.evadeReady && roll < baseHitChance
        ? "special"
        : "regular";
    const amount = Math.round(randomInt(move.damageMin, move.damageMax) * ramp);

    const projectile = createTypingBossProjectile(session, {
      source: "boss",
      sourceName: session.boss.name,
      target: player.code,
      kind: "boss",
      bossId: session.boss.id,
      moveId: move.id,
      moveLabel: move.label,
      ...(breath ? { bossAttack: "flamethrower", animationStartedAt: now, startedAt: now + windup } : {}),
      amount,
      willHit,
      evadeType: willHit ? null : evadeType,
      travelMs: windup + (breath ? DRAGON_FLAME.flight : TYPING_BOSS_BOSS_TRAVEL_MS),
    });
    if (!firstProjectile) firstProjectile = projectile;
  });

  addTypingBossLog(session, `${session.boss.name} launched ${move.label}.`, "danger");
  broadcastTypingBossSession(session);
  scheduleTypingBossAttack(session);
  return { duration: dragonAttackDuration({ moveId: move.id, ...(breath ? { bossAttack: "flamethrower" } : {}) }), kind: breath ? "flamethrower" : "fireball", id: firstProjectile?.id };
}

function closeTypingBossSessionsForShutdown() {
  const now = Date.now();

  for (const session of typingBossSessions.values()) {
    if (session.status === "setup" || session.status === "active") {
      session.status = "closed";
      session.closedAt = session.closedAt || now;
      broadcastTypingBossSession(session);
    }

    for (const subscriber of [...session.subscribers]) {
      clearInterval(subscriber.pingTimer);
      subscriber.res.end();
      session.subscribers.delete(subscriber);
    }

    clearTypingBossTimers(session);
  }
}

function requirePromotionPassword(res,value) {
  if(!process.env.TYPING_BOSS_PROMOTION_PASSWORD?.trim()){sendError(res,503,'Promotion access is not configured on the backend.');return false;}
  if(require('./bossForms').passwordMatches(value))return true;
  sendError(res,403,'Incorrect promotion password.');return false;
}
function requireTypingBossCreationPassword(res,value) {
  const allowed=checkCreationPassword(value);
  if(allowed===null) {
    sendError(res,503,'Room creation is not configured. Set TYPING_BOSS_CREATION_PASSWORD on the backend.');
    return false;
  }
  if(!allowed) {
    sendError(res, 403, "Incorrect room creation password.");
    return false;
  }
  return true;
}

async function handleCreateTypingBossSession(req, res) {
  const body = await readJson(req);
  if(!requireTypingBossCreationPassword(res,body.creationPassword))return;
  const session = createTypingBossSession(body);

  sendJson(res, 201, {
    session: getTypingBossSnapshot(session, { includeHostToken: true }),
    sessionId: session.id,
    hostToken: session.hostToken,
  });
}

function handleTypingBossEvents(req, res, session, url) {
  const auth = authenticateTypingBoss(session, url);
  if (!auth) {
    sendError(res, 401, "A valid host or private player token is required.");
    return;
  }

  if (auth.role === "player") {
    const player = session.players.get(auth.actorCode);
    if (player) {
      player.lastSeenAt = Date.now();
      broadcastTypingBossSession(session);
    }
  }

  setCors(res);
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  const subscriber = {
    res,
    auth,
    packedPositions: url.searchParams.get('agencyPositions') === 'packed',
    pingTimer: setInterval(() => {
      if (res.writableNeedDrain || res.destroyed || res.writableEnded) {
        typingBossLifecycle.detachSubscriber(session, subscriber);
        res.destroy();
        return;
      }
      try { res.write(": ping\n\n"); }
      catch { typingBossLifecycle.detachSubscriber(session, subscriber); res.destroy(); }
    }, 25 * 1000),
  };

  session.subscribers.add(subscriber);
  writeTypingBossEvent(subscriber, session);

  req.on("close", () => {
    typingBossLifecycle.detachSubscriber(session, subscriber);
  });
}

async function handleCreateTypingBossParticipant(req, res, session) {
  const body = await readJson(req);

  const countdownOpen = session.status === "active" && session.countdownEndsAt > Date.now();
  if (session.mode === "proportional" && ((session.status !== "setup" && !countdownOpen) || session.players.size >= 30)) {
    sendError(res, 409, session.players.size >= 30 ? "This game already has 30 players." : "This fight has started. Join the next game.");
    return;
  }

  if (["closed", "victory", "defeat", "draw"].includes(session.status)) {
    sendError(res, 409, "This boss game is no longer accepting players.");
    return;
  }

  if (session.status === "expired") {
    sendError(res, 410, "This boss game has expired.");
    return;
  }

  const code = createTypingBossPlayerCode(session);
  const classId = normalizeTypingBossClass(body.classId);
  if (!classId) {
    sendError(
      res,
      400,
      `Choose a valid class: ${TYPING_BOSS_CLASS_IDS.map(
        (id) => TYPING_BOSS_CLASSES[id].label
      ).join(", ")}.`
    );
    return;
  }

  const heroClass = TYPING_BOSS_CLASSES[classId] || TYPING_BOSS_CLASSES.cleric;
  const credential = issuePlayerToken();
  const promotionLevel=session.mode==='proportional'?(promotionLevelFromToken(body.promotionToken) ?? 0):0;
  const player = {
    code,
    tokenHash: credential.hash,
    promoted:promotionLevel===1,
    promotionLevel,
    name: normalizeTypingBossPlayerName(body.name, heroClass.label),
    classId,
    hp: session.mode === "proportional" ? 100 : heroClass.maxHp || TYPING_BOSS_PLAYER_MAX_HP,
    maxHp: session.mode === "proportional" ? 100 : heroClass.maxHp || TYPING_BOSS_PLAYER_MAX_HP,
    typing: session.mode === "proportional" ? proportionalBoss.newState(body.goldWords === true ? classId : undefined) : null,
    joinedAt: Date.now(),
    lastSeenAt: Date.now(),
    averageDps: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    correctStreak: 0,
    totalDamage: 0,
    totalHealing: 0,
    totalBuffs: 0,
    totalResurrections: 0,
    bossHitsTaken: 0,
    regularBossMisses: 0,
    specialEvades: 0,
    turnsTaken: 0,
    nextAttackMultiplier: 1,
    evadeReady: false,
    monkSpecialCharge: 0,
  };

  if(player.typing){player.typing.promoted=Boolean(player.promoted);player.typing.promotionLevel=promotionLevel;}
  session.players.set(code, player);
  if (session.mode === 'proportional' && session.status === 'setup' && session.teamMode) proportionalBoss.applyHpMultiplier(session,session.hpMultiplier || 1);
  if (session.mode === "proportional" && countdownOpen) proportionalBoss.addCountdownPlayer(session, player);
  typingBossLifecycle.touchSession(session);
  addTypingBossLog(session, `${player.name} joined as ${heroClass.label}.`, "info");
  broadcastTypingBossSession(session);

  sendJson(res, 201, {
    code,
    playerToken: credential.token,
    session: getTypingBossSnapshot(session, { includeChallengesFor: code }),
  });
}

async function handleVerifyTypingBossParticipant(req, res, session) {
  const body = await readJson(req);
  const player = playerForToken(session,body.playerToken);

  if (!player) {
    sendError(res, 401, "Your private player credential is missing or invalid. Join the next game.");
    return;
  }

  player.lastSeenAt = Date.now();
  typingBossLifecycle.touchSession(session);
  broadcastTypingBossSession(session);
  sendJson(res, 200, {
    code: player.code,
    playerToken: body.playerToken,
    session: getTypingBossSnapshot(session, { includeChallengesFor: player.code }),
  });
}

async function handleStartTypingBossSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);
  if (!requireTypingBossHost(res, session, auth)) {
    return;
  }

  if (session.status !== "setup") {
    sendError(res, 409, "This fight has already started or ended.");
    return;
  }

  if (session.status === "closed") {
    sendError(res, 409, "This boss game has already been closed.");
    return;
  }

  if (session.players.size === 0) {
    sendError(res, 409, "At least one player must join before the fight starts.");
    return;
  }

  const forms=require('./bossForms');
  const formStage=forms.level(session.boss,body.formStage);
  if(!forms.names[session.boss.id] && formStage!==forms.level(session.boss)){sendError(res,400,'This dragon has a fixed promotion tier.');return;}
  if(![0,1,2].includes(formStage)){sendError(res,400,'Choose Child, Juvenile or Adult.');return;}
  if(session.mode==='proportional' && formStage>0 && !requirePromotionPassword(res,body.promotionPassword))return;
  session.boss.formStage=formStage;
  if(forms.names[session.boss.id])session.boss.name=forms.names[session.boss.id][formStage];
  const now = Date.now();
  const timeLimitSeconds = body.timeLimitSeconds === undefined ? 300 : body.timeLimitSeconds;
  if (body.networkMode !== undefined && !['lan','wan'].includes(body.networkMode)) {
    sendError(res, 400, 'Choose LAN or WAN for battle music.');
    return;
  }
  if (timeLimitSeconds !== null && (!Number.isInteger(timeLimitSeconds) || timeLimitSeconds < 60 || timeLimitSeconds > 7200)) {
    sendError(res, 400, 'Choose Unlimited or a time limit from 1 to 120 minutes.');
    return;
  }
  if (body.agency !== undefined && (typeof body.agency !== 'boolean' || (body.agency && session.mode !== 'proportional'))) {
    sendError(res, 400, 'Agency is available in Host vs. Players battles.');
    return;
  }
  if (session.mode === "proportional") {
    const agency = body.agency ?? Boolean(session.agency);
    const charge = body.agencyCharge === undefined ? session.agencyCharge || AGENCY_CHARGE : body.agencyCharge;
    if (agency && !validAgencyCharge(charge)) {
      sendError(res,400,'Power and Special require positive whole numbers of letters.');
      return;
    }
    if(body.teamMode !== undefined && typeof body.teamMode !== 'boolean') {sendError(res,400,'Team mode must be true or false.');return;}
    session.teamMode=body.teamMode !== false;
    if (body.balanced !== undefined && typeof body.balanced !== "boolean") { sendError(res,400,"Balanced must be true or false."); return; }
    if (body.balancedRandomColors !== undefined && typeof body.balancedRandomColors !== "boolean") { sendError(res,400,"Random colors must be true or false."); return; }
    proportionalBoss.applyWordFilters(session, body.gradeLevels, body.sentiments);
    proportionalBoss.applyHpMultiplier(session, body.hpMultiplier === undefined ? 1 : body.hpMultiplier);
    session.agency = agency;
    session.agencyCharge = agency ? {power:charge.power, special:charge.special} : undefined;
    proportionalBoss.applyBalanced(session, !session.agency && body.balanced, body.balancedRandomColors);
    if (session.agency) typingBossAgency.initializeAgency(session);
    session.startingPlayers = session.players.size;
    session.startedAt = now + 5000;
  }
  session.status = "active";
  session.networkMode = body.networkMode || session.networkMode || 'lan';
  session.countdownEndsAt = now + 5000;
  if(session.mode==='proportional' && session.inactivityRetreats!==false) {
    session.inactivityTimer=setInterval(()=>{
      if(timeoutInactivePlayers(session).length)broadcastTypingBossSession(session);
    },1000);
    session.inactivityTimer.unref?.();
  }
  session.timeLimitSeconds = timeLimitSeconds;
  session.battleEndsAt = timeLimitSeconds === null ? null : session.countdownEndsAt + timeLimitSeconds * 1000;
  session.endReason = session.timedResult = null;
  if (session.battleEndsAt) {
    session.battleTimer = scheduleTypingBossTimer(session, () => {
      session.battleTimer = null;
      if (typingBossLifecycle.finishTimedBattle(session) || session.endReason === 'time-limit') {
        addTypingBossLog(session, 'Time is up. The battle was decided by remaining HP percentages.', 'info');
        broadcastTypingBossSession(session);
      }
    }, session.battleEndsAt - now);
  }
  session.boss.lastAttackAt = session.countdownEndsAt;
  session.boss.nextAttackAt = session.countdownEndsAt + session.boss.attackIntervalMs;
  addTypingBossLog(session, "Starting in 5 seconds.", "info");
  scheduleTypingBossTimer(session,()=>{
    if(session.status!=="active")return;
    addTypingBossLog(session,"The fight has begun.","info");
    broadcastTypingBossSession(session);
  },5000);
  broadcastTypingBossSession(session);
  scheduleTypingBossAttack(session);
  sendJson(res, 200, { session: getTypingBossSnapshotForAuth(session, auth) });
}

async function handleRematchTypingBossSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);
  if (!requireTypingBossHost(res, session, auth)) return;
  if (!["victory", "defeat", "draw"].includes(session.status) || Date.now() >= session.expiresAt) {
    sendError(res, 409, "Only a completed battle in an open, unexpired room can be rematched.");
    return;
  }
  const profile = normalizeTypingBossProfile(session.boss.id);
  typingBossLifecycle.resetForRematch(session);
  session.boss = {id:profile.id, name:profile.name, difficulty:profile.difficulty, color:profile.color, glow:profile.glow, attackIntervalMs:profile.attackIntervalMs, hp:profile.maxHp, maxHp:profile.maxHp,
    lastAttackAt:Date.now(), nextAttackAt:Date.now()+profile.attackIntervalMs,
    currentMoveLabel:profile.moves[0].label};
  session.typingHost = session.mode === "proportional" ? proportionalBoss.newState(session.typingHost?.ability) : null;
  addTypingBossLog(session, "Rematch: choose your characters and rejoin using the same room code.", "info");
  broadcastTypingBossSession(session);
  sendJson(res, 200, {session:getTypingBossSnapshotForAuth(session, auth)});
}

async function handleCloseTypingBossSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);
  if (!requireTypingBossHost(res, session, auth)) {
    return;
  }

  session.status = "closed";
  session.closedAt = Date.now();
  clearTimeout(session.bossTimer);
  addTypingBossLog(session, "The host closed the fight.", "info");
  broadcastTypingBossSession(session);
  sendJson(res, 200, { session: getTypingBossSnapshotForAuth(session, auth) });
}

async function handlePromoteTypingBossPlayer(req,res,session,url) {
  const body=await readJson(req),auth=authenticateTypingBoss(session,url,body);
  if(!auth || auth.role!=='player'){sendError(res,401,'A private player token is required.');return;}
  if(!requirePromotionPassword(res,body.password))return;
  if(session.mode!=='proportional' || !['setup','active'].includes(session.status)){sendError(res,409,'Promotion requires an open Host vs. Players battle.');return;}
  const level=body.promotionLevel===undefined?1:body.promotionLevel;
  if(!validPromotionLevel(level)){sendError(res,400,'Choose Normal, Promoted or Double Promoted.');return;}
  const player=session.players.get(auth.actorCode);
  setPlayerPromotion(session,player,level);broadcastTypingBossSession(session);
  sendJson(res,200,{promotionToken:issuePromotionToken(undefined,level),session:getTypingBossSnapshotForAuth(session,auth)});
}

async function handleHostPlayerPromotion(req,res,session,url) {
  const body=await readJson(req),auth=authenticateTypingBoss(session,url,body);
  if(!requireTypingBossHost(res,session,auth))return;
  if(!requirePromotionPassword(res,body.password))return;
  if(session.mode!=='proportional' || !['setup','active'].includes(session.status)){sendError(res,409,'Promotion requires an open Host vs. Players battle.');return;}
  const level=body.promotionLevel===undefined && typeof body.promoted==='boolean'?(body.promoted?1:0):body.promotionLevel;
  if(!validPromotionLevel(level)){sendError(res,400,'Choose Normal, Promoted or Double Promoted.');return;}
  const player=session.players.get(body.playerCode);
  if(!player){sendError(res,404,'Player not found.');return;}
  setPlayerPromotion(session,player,level);
  broadcastTypingBossSession(session);
  sendJson(res,200,{session:getTypingBossSnapshotForAuth(session,auth)});
}

async function handleHostPlayerRename(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);
  if (!requireTypingBossHost(res, session, auth)) return;
  if (session.status === "closed") { sendError(res, 409, "This boss game is closed."); return; }
  const player = session.players.get(body.playerCode);
  if (!player) { sendError(res, 404, "Player not found."); return; }
  const name = normalizeTypingBossPlayerName(body.name, "");
  if (!name) { sendError(res, 400, "Enter a player name."); return; }

  if (name !== player.name || !player.nicknameUpdatedAt) {
    player.name = name;
    player.nicknameUpdatedAt = Math.max(Date.now(), (player.nicknameUpdatedAt || 0) + 1);
    broadcastTypingBossSession(session);
  }
  sendJson(res, 200, { session: getTypingBossSnapshotForAuth(session, auth) });
}

async function handleChangeTypingBoss(req,res,session,url) {
  const body=await readJson(req),auth=authenticateTypingBoss(session,url,body);
  if(!requireTypingBossHost(res,session,auth))return;
  if(session.status!=='setup'){sendError(res,409,'Choose the boss before starting the battle.');return;}
  const profile=TYPING_BOSS_PROFILES[body.bossId];
  if(!profile || (['kraken','giantSandWyrm'].includes(profile.id) && session.mode!=='proportional')){sendError(res,400,'Choose a boss available in this battle mode.');return;}
  session.boss={id:profile.id,name:profile.name,difficulty:profile.difficulty,color:profile.color,glow:profile.glow,hp:profile.maxHp,maxHp:profile.maxHp,attackIntervalMs:profile.attackIntervalMs,lastAttackAt:Date.now(),nextAttackAt:Date.now()+profile.attackIntervalMs,currentMoveLabel:profile.moves[0].label};
  if(session.mode==='proportional') {
    const prior=session.typingHost;
    session.typingHost=proportionalBoss.newState(profile.id==='ladyOfRot'?'rot':profile.id==='giantSandWyrm'?'wyrm':profile.id==='kraken'?'kraken':'dragon');
    if(profile.id!=='kraken' && session.typingHost.ability==='kraken')session.typingHost.ability='dragon';
    session.typingHost.gradeMask=prior.gradeMask;session.typingHost.sentimentMask=prior.sentimentMask;
    proportionalBoss.applyHpMultiplier(session,session.hpMultiplier || 1);
    proportionalBoss.applyBalanced(session,Boolean(session.balanced),Boolean(session.balancedRandomColors));
  }
  broadcastTypingBossSession(session);sendJson(res,200,{session:getTypingBossSnapshotForAuth(session,auth)});
}

async function handleCreateTypingBossChallenge(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);

  if (!auth || auth.role !== "player") {
    sendError(res, 403, "A valid private player token is required.");
    return;
  }

  if (!requireTypingBossActive(res, session)) {
    return;
  }

  const player = session.players.get(auth.actorCode);
  if (!player || player.hp <= 0) {
    sendError(res, 409, "Defeated players cannot take actions yet.");
    return;
  }

  const move = typingBossMoveForPlayer(player, body.moveId);
  if (body.moveId === "special" && !typingBossSpecialReady(player)) {
    sendError(
      res,
      409,
      player.classId === "monk"
        ? "The monk special is ready every third turn."
        : "That special is already active."
    );
    return;
  }

  const targetCode = typingBossResolveTarget(session, player, move, body.targetCode);
  if (!targetCode) {
    sendError(res, 409, "That move needs a valid target.");
    return;
  }
  const question = pickTypingBossQuestion(move);
  const challenge = {
    id: randomHex(12),
    playerCode: player.code,
    moveId: move.id,
    requestedMoveId: body.moveId,
    targetCode,
    questionId: question.id,
    questionText: question.question,
    correctAnswer: question.correctAnswer,
    createdAt: Date.now(),
  };

  typingBossLifecycle.storeChallenge(session, challenge);
  player.lastSeenAt = Date.now();

  sendJson(res, 201, {
    challenge: {
      id: challenge.id,
      moveId: move.id,
      moveLabel: move.label,
      movePower: move.power,
      kind: move.kind,
      targetCode,
      questionId: question.id,
      question: question.question,
      answers: question.answers,
      difficulty: move.difficulty,
      createdAt: challenge.createdAt,
    },
    session: getTypingBossSnapshot(session, { includeChallengesFor: player.code }),
  });
}

async function handleSubmitTypingBossAction(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticateTypingBoss(session, url, body);

  if (!auth || auth.role !== "player") {
    sendError(res, 403, "A valid private player token is required.");
    return;
  }

  if (!requireTypingBossActive(res, session)) {
    return;
  }

  const player = session.players.get(auth.actorCode);
  if (!player || player.hp <= 0) {
    sendError(res, 409, "Defeated players cannot take actions yet.");
    return;
  }

  typingBossLifecycle.pruneChallenges(session);
  const challenge = session.challenges.get(toSafeString(body.challengeId));
  if (!challenge || challenge.playerCode !== player.code) {
    sendError(res, 404, "That typing challenge is no longer active.");
    return;
  }

  const question = typingBossQuestionById(challenge.questionId);
  if (!question) {
    sendError(res, 400, "That question is no longer available.");
    return;
  }

  session.challenges.delete(challenge.id);

  const move =
    TYPING_BOSS_MOVES[challenge.moveId] ||
    typingBossMoveForPlayer(player, challenge.requestedMoveId);
  const answerText = toSafeString(body.answerText);
  const isCorrect =
    normalizeTypedAnswer(answerText) === normalizeTypedAnswer(challenge.correctAnswer);
  const acceptedCharacters = clampNumber(
    Number(body.acceptedCharacters) || 0,
    0,
    1000
  );
  const mistakes = clampNumber(Number(body.mistakes) || 0, 0, 1000);
  const totalKeystrokes = Math.max(acceptedCharacters + mistakes, 1);
  const durationSec = clampNumber((Number(body.durationMs) || 1000) / 1000, 0.6, 180);
  const effectiveDps = acceptedCharacters / durationSec;
  const previousAverage = player.averageDps || effectiveDps || 1;
  const speedMultiplier = typingBossSpeedMultiplier(player, effectiveDps, previousAverage);
  const attackAccuracy = clampNumber(acceptedCharacters / totalKeystrokes, 0, 1);
  const accuracyMultiplier = typingBossAccuracyBonus(attackAccuracy);
  const nextStreak = isCorrect ? player.correctStreak + 1 : Math.floor(player.correctStreak / 2);
  const streakMultiplier = isCorrect ? 1 + nextStreak * 0.05 : 1;
  const buffMultiplier =
    move.kind === "damage" ? player.nextAttackMultiplier || 1 : 1;
  const ramp = move.kind === "damage" ? damageMultiplier(session.countdownEndsAt) : 1;
  const typedCharBase = Math.max(
    challenge.questionText.length + answerText.length,
    challenge.questionText.length + challenge.correctAnswer.length
  );
  const amount = Math.max(
    1,
    Math.round(
      typedCharBase *
        move.power *
        speedMultiplier *
        accuracyMultiplier *
        streakMultiplier *
        buffMultiplier *
        ramp
    )
  );
  const targetCode = challenge.targetCode;
  const isHeal = move.kind === "heal-self" || move.kind === "heal-other";
  const isResurrect = move.kind === "resurrect";
  const isBuff = move.kind === "buff-other" || move.kind === "evade-self";
  const targetPlayer =
    isHeal || isResurrect || isBuff ? session.players.get(targetCode) : null;
  const willHit =
    isCorrect &&
    (move.kind === "damage" ||
      (isHeal && Boolean(targetPlayer && targetPlayer.hp > 0)) ||
      (isResurrect && Boolean(targetPlayer && targetPlayer.hp <= 0)) ||
      (move.kind === "buff-other" && Boolean(targetPlayer && targetPlayer.hp > 0)) ||
      (move.kind === "evade-self" && Boolean(targetPlayer && targetPlayer.code === player.code)));

  player.totalKeystrokes += totalKeystrokes;
  player.correctKeystrokes += acceptedCharacters;
  player.averageDps = player.averageDps
    ? player.averageDps * 0.78 + effectiveDps * 0.22
    : effectiveDps;
  player.lastSeenAt = Date.now();
  advanceTypingBossPlayerTurn(player, move);

  if (move.kind === "damage" && buffMultiplier > 1) {
    player.nextAttackMultiplier = 1;
  }

  const projectileKind = isResurrect ? "resurrect" : isBuff ? "buff" : isHeal ? "heal" : "damage";
  const projectileAmount = isResurrect && targetPlayer
    ? Math.ceil(targetPlayer.maxHp / 2)
    : isBuff
    ? move.kind === "buff-other"
      ? 50
      : 0
    : willHit
    ? amount
    : 0;

  const projectile = createTypingBossProjectile(session, {
    source: player.code,
    sourceName: player.name,
    target: move.kind === "damage" ? "boss" : targetCode,
    kind: projectileKind,
    moveId: move.id,
    moveLabel: move.label,
    amount: willHit ? projectileAmount : 0,
    willHit,
    nextStreak,
    buffType:
      move.kind === "buff-other"
        ? "attack"
        : move.kind === "evade-self"
        ? "evade"
        : null,
    multiplier: move.kind === "buff-other" ? 1.5 : null,
    travelMs: TYPING_BOSS_PROJECTILE_TRAVEL_MS,
  });

  addTypingBossLog(
    session,
    `${player.name} launched ${move.label}.`,
    isHeal || isResurrect || isBuff ? "heal" : "info"
  );
  broadcastTypingBossSession(session);

  sendJson(res, 201, {
    projectile: getTypingBossProjectileSnapshot(projectile),
    stats: {
      correct: isCorrect,
      effectiveDps: Number(effectiveDps.toFixed(2)),
      speedMultiplier: Number(speedMultiplier.toFixed(2)),
      accuracy: Number(attackAccuracy.toFixed(3)),
      streak: nextStreak,
    },
    session: getTypingBossSnapshot(session, { includeChallengesFor: player.code }),
  });
}

async function handleTypingBossRequest(req, res, url, parts) {
  if (req.method === "POST" && parts.length === 3 && parts[2] === "creation-access") {
    const body = await readJson(req);
    if(requireTypingBossCreationPassword(res,body.password))sendJson(res,200,{allowed:true});
    return;
  }
  if (parts[2] !== "sessions") {
    sendError(res, 404, "Not found.");
    return;
  }

  if (req.method === "POST" && parts.length === 3) {
    await handleCreateTypingBossSession(req, res);
    return;
  }

  if (req.method === "GET" && parts.length === 4 && parts[3] === "active") {
    refreshAllTypingBossSessionStatuses();
    const activeSessions = [...typingBossSessions.values()]
      .filter((session) => session.status === "setup" || session.status === "active")
      .map((session) => ({
        id: session.id,
        name: session.name,
        status: session.status,
        playerCount: session.players.size,
        bossName: session.boss.name,
        bossDifficulty: session.boss.difficulty,
        bossHp: session.boss.hp,
        bossMaxHp: session.boss.maxHp,
        createdAt: new Date(session.createdAt).toISOString(),
        remainingSeconds: Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000)),
      }));
    sendJson(res, 200, { sessions: activeSessions });
    return;
  }

  const session = findTypingBossSession(parts[3]);
  if (!session) {
    sendJson(res, 404, {
      error: "That boss game was not found.",
      sessionClosed: true,
    });
    return;
  }

  if (req.method === "GET" && parts.length === 4) {
    const auth = authenticateTypingBoss(session, url);
    if (!auth) {
      sendError(res, 401, "A valid host or private player token is required.");
      return;
    }
    sendJson(res, 200, { session: getTypingBossSnapshotForAuth(session, auth) });
    return;
  }

  if (req.method === "GET" && parts[4] === "events") {
    handleTypingBossEvents(req, res, session, url);
    return;
  }

  if (req.method === "POST" && parts[4] === "participants") {
    await handleCreateTypingBossParticipant(req, res, session);
    return;
  }

  if (req.method === "POST" && parts[4] === "verify") {
    await handleVerifyTypingBossParticipant(req, res, session);
    return;
  }

  if(req.method==='POST' && parts[4]==='promote'){await handlePromoteTypingBossPlayer(req,res,session,url);return;}
  if(req.method==='POST' && parts[4]==='player-promotion'){await handleHostPlayerPromotion(req,res,session,url);return;}
  if(req.method==='POST' && parts[4]==='player-name'){await handleHostPlayerRename(req,res,session,url);return;}
  if(req.method==='POST' && parts[4]==='boss'){await handleChangeTypingBoss(req,res,session,url);return;}

  if (req.method === "POST" && parts[4] === "start") {
    await handleStartTypingBossSession(req, res, session, url);
    return;
  }

  if (req.method === "POST" && parts[4] === "rematch") {
    await handleRematchTypingBossSession(req, res, session, url);
    return;
  }

  if (req.method === "POST" && parts[4] === "close") {
    await handleCloseTypingBossSession(req, res, session, url);
    return;
  }

  if (req.method === "POST" && parts[4] === "challenge") {
    if (session.mode === "proportional") { sendError(res, 409, "This mode uses continuous words."); return; }
    await handleCreateTypingBossChallenge(req, res, session, url);
    return;
  }

  if (req.method === "POST" && parts[4] === "actions") {
    if (session.mode === "proportional") { sendError(res, 409, "This mode uses continuous words."); return; }
    await handleSubmitTypingBossAction(req, res, session, url);
    return;
  }

  if (req.method === 'POST' && parts[4] === 'activity') {
    const body=await readJson(req),auth=authenticateTypingBoss(session,url,body);
    if(!auth || auth.role!=='player'){sendError(res,401,'A private player token is required.');return;}
    if(session.mode==='proportional' && recordTypingActivity(session,session.players.get(auth.actorCode)))broadcastTypingBossSession(session,{progressOnly:true});
    sendJson(res,200,{ok:true});return;
  }
  if (req.method === 'POST' && parts[4] === 'agency') {
    const body = await readJson(req), auth = authenticateTypingBoss(session,url,body);
    if (!auth) { sendError(res,401,'A valid host or private player token is required.'); return; }
    if (typingBossLifecycle.finishTimedBattle(session)) broadcastTypingBossSession(session);
    try {
      if (typingBossAgency.command(session,auth,body)) broadcastTypingBossSession(session);
      sendJson(res,200,{ok:true});
    } catch(error) { sendError(res,409,error.message); }
    return;
  }
  if (req.method === "POST" && parts[4] === "progress") {
    const body = await readJson(req);
    const auth = authenticateTypingBoss(session, url, body);
    if (!auth) { sendError(res, 401, "A valid host or private player token is required."); return; }
    proportionalBoss.updateProgress(session, auth, body.wordIndex, body.characters, broadcastTypingBossSession);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && parts[4] === "words") {
    const body = await readJson(req);
    const auth = authenticateTypingBoss(session, url, body);
    if (!auth) { sendError(res, 401, "A valid host or private player token is required."); return; }
    if (session.mode !== "proportional") { sendError(res, 409, "Choose proportional mode for continuous words."); return; }
    const result = proportionalBoss.submitWords(session, auth, body.words, {
      schedule: scheduleTypingBossTimer, broadcast: broadcastTypingBossSession,
    });
    sendJson(res, 200, result);
    return;
  }

  sendError(res, 404, "Not found.");
}

function createSession(body) {
  const id = createSessionId();
  const now = Date.now();
  const type = normalizeSessionType(body.type);
  const columns =
    type === "one-q-many-a"
      ? [
          {
            id: "questions",
            title: "Questions",
          },
          {
            id: "answers",
            title: "Answers",
          },
        ]
      : [
          {
            id: "good-at",
            title: normalizeColumnTitle(body.columnTitles?.[0], "Good At"),
          },
          {
            id: "not-good-at",
            title: normalizeColumnTitle(body.columnTitles?.[1], "Not Good At"),
          },
        ];

  const session = {
    id,
    hostToken: randomHex(32),
    name: normalizeBoardName(body.name || body.boardName, "Class Board"),
    type,
    status: "setup",
    prompt:
      type === "one-q-many-a"
        ? normalizePrompt(body.prompt, "What questions do you have?")
        : "",
    createdAt: now,
    expiresAt: now + ONE_HOUR_MS,
    closedAt: null,
    columns,
    posts: [],
    participants: new Map(),
    subscribers: new Set(),
  };

  session.expireTimer = setTimeout(() => expireSession(session), ONE_HOUR_MS);
  session.expireTimer.unref?.();
  sessions.set(id, session);
  return session;
}

async function handleCreateSession(req, res) {
  const body = await readJson(req);
  const session = createSession(body);

  sendJson(res, 201, {
    session: getSnapshot(session, { includeParticipants: true }),
    sessionId: session.id,
    hostToken: session.hostToken,
  });
}

function handleListActiveSessions(res) {
  const activeSessions = [];

  for (const session of sessions.values()) {
    refreshSessionStatus(session);
    if (session.status === "setup" || session.status === "active") {
      activeSessions.push(getSessionSummary(session));
    }
  }

  activeSessions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  sendJson(res, 200, { sessions: activeSessions });
}

function handleEvents(req, res, session, url) {
  const auth = authenticate(session, url);
  if (!auth) {
    sendError(res, 401, "A valid host token or participant code is required.");
    return;
  }

  if (auth.role === "participant") {
    const participant = session.participants.get(auth.actorCode);
    if (participant) {
      participant.joinedAt = participant.joinedAt || Date.now();
      participant.lastSeenAt = Date.now();
      broadcastSession(session);
    }
  }

  setCors(res);
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });

  const subscriber = {
    res,
    auth,
    pingTimer: setInterval(() => {
      res.write(": ping\n\n");
    }, 25 * 1000),
  };

  session.subscribers.add(subscriber);
  writeSessionEvent(subscriber, session);

  req.on("close", () => {
    clearInterval(subscriber.pingTimer);
    session.subscribers.delete(subscriber);
  });
}

async function handleCreateParticipant(req, res, session) {
  const code = createParticipantCode(session);
  const avatarUrl = createAvatarUrl(code);
  session.participants.set(code, {
    code,
    avatarUrl,
    showMe: false,
    postTimestamps: [],
    issuedAt: Date.now(),
    joinedAt: null,
    lastSeenAt: null,
  });
  broadcastSession(session);

  sendJson(res, 201, {
    code,
    avatarUrl,
    session: getSnapshot(session),
  });
}

async function handleVerifyParticipant(req, res, session) {
  const body = await readJson(req);
  const code = normalizeParticipantCode(body.code);

  if (!session.participants.has(code)) {
    sendError(res, 401, "That participant code is not valid for this session.");
    return;
  }

  const participant = session.participants.get(code);
  participant.joinedAt = participant.joinedAt || Date.now();
  participant.lastSeenAt = Date.now();
  broadcastSession(session);

  sendJson(res, 200, {
    code,
    avatarUrl: participant.avatarUrl,
    session: getSnapshot(session),
  });
}

async function handleStartSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  if (session.status === "closed") {
    sendError(res, 409, "This session has already been closed.");
    return;
  }

  session.status = "active";
  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleCloseSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  session.status = "closed";
  session.closedAt = Date.now();
  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleRenameSession(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  if (session.status === "closed") {
    sendError(res, 409, "Closed sessions cannot be renamed.");
    return;
  }

  session.name = normalizeBoardName(body.name, session.name);
  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleRenameColumns(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  if (session.status === "closed") {
    sendError(res, 409, "Closed sessions cannot be edited.");
    return;
  }

  const updates = Array.isArray(body.columns) ? body.columns : [];
  for (const update of updates) {
    const column = session.columns.find((item) => item.id === update.id);
    if (column) {
      column.title = normalizeColumnTitle(update.title, column.title);
    }
  }

  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleUpdateShowMe(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);

  if (!auth || auth.role !== "participant") {
    sendError(res, 403, "A valid participant alias is required.");
    return;
  }

  const participant = session.participants.get(auth.actorCode);
  if (!participant) {
    sendError(res, 401, "A valid participant alias is required.");
    return;
  }

  participant.showMe = Boolean(body.showMe);
  participant.lastSeenAt = Date.now();
  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleCreatePost(req, res, session, url) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);

  if (!auth) {
    sendError(res, 401, "A valid participant code is required.");
    return;
  }

  if (!requireActiveSession(res, session)) {
    return;
  }

  const column = session.columns.find((item) => item.id === body.columnId);
  if (!column) {
    sendError(res, 400, "Choose a valid column.");
    return;
  }

  let postType = "reflection";
  let parentPostId = null;

  if (session.type === "one-q-many-a") {
    if (column.id === "questions") {
      postType = "question";
    } else if (column.id === "answers") {
      const parent = findPost(session, body.parentPostId);
      if (!parent || parent.postType !== "question") {
        sendError(res, 400, "Choose a question before adding an answer.");
        return;
      }
      postType = "answer";
      parentPostId = parent.id;
    } else {
      sendError(res, 400, "Choose a valid question or answer column.");
      return;
    }
  }

  const text = normalizePostText(body.text);
  if (!text) {
    sendError(res, 400, "Post text is required.");
    return;
  }

  const throttleError = checkPostThrottle(session, auth, text);
  if (throttleError) {
    sendError(res, throttleError.status, throttleError.message);
    return;
  }

  const post = {
    id: randomHex(12),
    columnId: column.id,
    text,
    authorCode: auth.actorCode,
    authorAvatarUrl: avatarUrlForCode(session, auth.actorCode),
    postType,
    parentPostId,
    restrictedPlusOneCodes: auth.role === "host" ? [] : [auth.actorCode],
    createdAt: Date.now(),
    plusOnes: [],
  };

  session.posts.push(post);
  recordAcceptedPost(session, auth);
  broadcastSession(session);
  sendJson(res, 201, { post, session: getSnapshotForAuth(session, auth) });
}

async function handleUpdatePost(req, res, session, url, postId) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  if (!requireActiveSession(res, session)) {
    return;
  }

  const post = findPost(session, postId);
  if (!post) {
    sendError(res, 404, "That post was not found.");
    return;
  }

  if (typeof body.text === "string") {
    const text = normalizePostText(body.text);
    if (!text) {
      sendError(res, 400, "Post text is required.");
      return;
    }
    post.text = text;
  }

  if (typeof body.columnId === "string") {
    const column = session.columns.find((item) => item.id === body.columnId);
    if (!column) {
      sendError(res, 400, "Choose a valid column.");
      return;
    }
    post.columnId = column.id;
  }

  broadcastSession(session);
  sendJson(res, 200, { post, session: getSnapshotForAuth(session, auth) });
}

async function handleDeletePost(req, res, session, url, postId) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  if (!requireActiveSession(res, session)) {
    return;
  }

  const index = session.posts.findIndex((post) => post.id === postId);
  if (index === -1) {
    sendError(res, 404, "That post was not found.");
    return;
  }

  const post = session.posts[index];
  const removeIds = new Set([post.id]);
  if (session.type === "one-q-many-a" && post.postType === "question") {
    session.posts.forEach((item) => {
      if (item.parentPostId === post.id) {
        removeIds.add(item.id);
      }
    });
  }

  session.posts = session.posts.filter((item) => !removeIds.has(item.id));
  broadcastSession(session);
  sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
}

async function handleFlagPost(req, res, session, url, postId) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);
  if (!requireHost(res, session, auth)) {
    return;
  }

  const post = findPost(session, postId);
  if (!post) {
    sendError(res, 404, "That post was not found.");
    return;
  }

  const removeIds = new Set([post.id]);
  if (session.type === "one-q-many-a" && post.postType === "question") {
    session.posts.forEach((item) => {
      if (item.parentPostId === post.id) {
        removeIds.add(item.id);
      }
    });
  }

  const flaggedAt = Date.now();
  const flaggedPosts = session.posts
    .filter((item) => removeIds.has(item.id))
    .map((item) => ({
      ...item,
      plusOnes: [...item.plusOnes],
      sessionId: session.id,
      sessionName: session.name,
      sessionType: session.type,
      sessionCreatedAt: new Date(session.createdAt).toISOString(),
      prompt: session.prompt,
      flaggedAt: new Date(flaggedAt).toISOString(),
      flaggedBy: auth.actorCode,
    }));

  session.posts = session.posts.filter((item) => !removeIds.has(item.id));
  broadcastSession(session);
  sendJson(res, 200, {
    flaggedPosts,
    session: getSnapshotForAuth(session, auth),
  });
}

async function handlePlusOne(req, res, session, url, postId) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);

  if (!auth) {
    sendError(res, 401, "A valid participant code is required.");
    return;
  }

  if (!requireActiveSession(res, session)) {
    return;
  }

  const post = findPost(session, postId);
  if (!post) {
    sendError(res, 404, "That post was not found.");
    return;
  }

  const restrictedCodes = post.restrictedPlusOneCodes || [post.authorCode];
  if (
    session.type === "good-not-good" &&
    auth.role !== "host" &&
    restrictedCodes.includes(auth.actorCode)
  ) {
    sendError(res, 403, "Students cannot +1 their own post or copied post.");
    return;
  }

  if (!post.plusOnes.includes(auth.actorCode)) {
    post.plusOnes.push(auth.actorCode);
    broadcastSession(session);
  }

  sendJson(res, 200, { post, session: getSnapshotForAuth(session, auth) });
}

async function handleCopyPost(req, res, session, url, postId) {
  const body = await readJson(req);
  const auth = authenticate(session, url, body);

  if (!auth) {
    sendError(res, 401, "A valid participant code is required.");
    return;
  }

  if (!requireActiveSession(res, session)) {
    return;
  }

  const source = findPost(session, postId);
  if (!source) {
    sendError(res, 404, "That post was not found.");
    return;
  }

  if (session.type === "one-q-many-a") {
    sendError(res, 400, "This session type does not support copying posts.");
    return;
  }

  const targetColumnId = body.targetColumnId || getOtherColumnId(session, source.columnId);
  const targetColumn = session.columns.find((column) => column.id === targetColumnId);
  if (!targetColumn) {
    sendError(res, 400, "Choose a valid target column.");
    return;
  }

  const post = {
    id: randomHex(12),
    columnId: targetColumn.id,
    text: source.text,
    authorCode: auth.actorCode,
    authorAvatarUrl: avatarUrlForCode(session, auth.actorCode),
    copiedFromPostId: source.id,
    sourceAuthorCode: source.sourceAuthorCode || source.authorCode,
    restrictedPlusOneCodes: [
      ...new Set([
        ...(source.restrictedPlusOneCodes || [source.authorCode]),
        ...(auth.role === "host" ? [] : [auth.actorCode]),
      ]),
    ],
    createdAt: Date.now(),
    plusOnes: [],
  };

  session.posts.push(post);
  broadcastSession(session);
  sendJson(res, 201, { post, session: getSnapshotForAuth(session, auth) });
}

function handleExportCsv(res, session, url) {
  const auth = authenticate(session, url);
  if (!requireHost(res, session, auth)) {
    return;
  }

  setCors(res);
  res.writeHead(200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${session.id}-responses.csv"`,
  });
  res.end(sessionToCsv(session));
}

async function requestHandler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const parts = url.pathname.split("/").filter(Boolean);

  try {
    if (url.pathname === "/api/word-web/dictionary") {
      const result = await handleDictionaryLookup({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) });
      res.writeHead(result.statusCode, result.headers);
      res.end(result.body);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/time") {
      await handleTimeRequest(res);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        service: "cougar-classroom-backend",
        features: ["padlet-sessions", "typing-boss", "the-pattern", "paw-pass"],
        typingBossModes: ["old", "proportional"],
      });
      return;
    }

    if (parts[0] === "api" && parts[1] === "paw-pass") {
      await handlePawPassRequest(req, res, url, parts);
      return;
    }

    if (parts[0] === "api" && parts[1] === "pattern") {
      await handlePatternRequest(req, res, url, parts);
      return;
    }

    if (parts[0] === "api" && parts[1] === "typing-boss") {
      await handleTypingBossRequest(req, res, url, parts);
      return;
    }

    if (parts[0] !== "api" || parts[1] !== "sessions") {
      sendError(res, 404, "Not found.");
      return;
    }

    if (req.method === "GET" && parts.length === 3 && parts[2] === "active") {
      handleListActiveSessions(res);
      return;
    }

    if (req.method === "POST" && parts.length === 2) {
      await handleCreateSession(req, res);
      return;
    }

    const session = findSession(parts[2]);
    if (!session) {
      sendJson(res, 404, {
        error: "That session was not found.",
        sessionClosed: true,
      });
      return;
    }

    if (req.method === "GET" && parts.length === 3) {
      const auth = authenticate(session, url);
      if (!auth) {
        sendError(res, 401, "A valid host token or participant code is required.");
        return;
      }
      sendJson(res, 200, { session: getSnapshotForAuth(session, auth) });
      return;
    }

    if (req.method === "GET" && parts[3] === "events") {
      handleEvents(req, res, session, url);
      return;
    }

    if (req.method === "GET" && parts[3] === "export.csv") {
      handleExportCsv(res, session, url);
      return;
    }

    if (req.method === "POST" && parts[3] === "participants") {
      if (session.status === "closed") {
        sendError(res, 409, "This session is closed.");
        return;
      }
      if (session.status === "expired") {
        sendError(res, 410, "This session has expired.");
        return;
      }
      await handleCreateParticipant(req, res, session);
      return;
    }

    if (req.method === "POST" && parts[3] === "verify") {
      await handleVerifyParticipant(req, res, session);
      return;
    }

    if (req.method === "POST" && parts[3] === "start") {
      await handleStartSession(req, res, session, url);
      return;
    }

    if (req.method === "POST" && parts[3] === "close") {
      await handleCloseSession(req, res, session, url);
      return;
    }

    if (req.method === "PATCH" && parts[3] === "name") {
      await handleRenameSession(req, res, session, url);
      return;
    }

    if (req.method === "PATCH" && parts[3] === "columns") {
      await handleRenameColumns(req, res, session, url);
      return;
    }

    if (req.method === "PATCH" && parts[3] === "show-me") {
      await handleUpdateShowMe(req, res, session, url);
      return;
    }

    if (req.method === "POST" && parts[3] === "posts" && parts.length === 4) {
      await handleCreatePost(req, res, session, url);
      return;
    }

    if (parts[3] === "posts" && parts[4]) {
      const postId = parts[4];

      if (req.method === "PATCH" && parts.length === 5) {
        await handleUpdatePost(req, res, session, url, postId);
        return;
      }

      if (req.method === "DELETE" && parts.length === 5) {
        await handleDeletePost(req, res, session, url, postId);
        return;
      }

      if (req.method === "POST" && parts[5] === "flag") {
        await handleFlagPost(req, res, session, url, postId);
        return;
      }

      if (req.method === "POST" && parts[5] === "plus-one") {
        await handlePlusOne(req, res, session, url, postId);
        return;
      }

      if (req.method === "POST" && parts[5] === "copy") {
        await handleCopyPost(req, res, session, url, postId);
        return;
      }
    }

    sendError(res, 404, "Not found.");
  } catch (error) {
    const message = error instanceof SyntaxError ? "Invalid JSON." : error.message;
    sendError(res, 400, message || "Request failed.");
  }
}

const server = http.createServer(requestHandler);
const statusSweepTimer = setInterval(() => {
  refreshAllSessionStatuses();
  refreshAllTypingBossSessionStatuses();
  refreshAllPatternSessionStatuses();
}, 15 * 1000);
statusSweepTimer.unref?.();

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Cougar classroom backend could not start because port ${PORT} is already in use.`
    );
    console.error(`Stop the process using ${PORT}, or set APP_SERVER_PORT.`);
    process.exit(1);
  }

  console.error("Cougar classroom backend failed to start.", error);
  process.exit(1);
});

server.listen(PORT, process.env.APP_SERVER_HOST, () => {
  console.log(`Cougar classroom backend listening on http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(
    `Cougar classroom backend received ${signal}; closing active sessions.`
  );
  clearInterval(statusSweepTimer);
  closeSessionsForShutdown();
  closePatternSessionsForShutdown();
  closePawPassPool().catch((error) => {
    console.error("Paw Pass pool did not close cleanly.", error);
  });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref?.();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

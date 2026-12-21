import {askPromotionPassword} from './promotionPassword';
import {readDevicePromotion,promotionLevel as getPromotionLevel} from './promotion';
import {
  AgencyCommand,
  AgencyCharge,
  CreateTypingBossSessionResponse,
  TypingBossActionResponse,
  TypingBossChallengeResponse,
  TypingBossClassId,
  TypingBossCredentials,
  TypingBossId,
  TypingBossMode,
  TypingBossPromotionLevel,
  BattleNetworkMode,
  TypingBossWordResult,
  TypingBossParticipantResponse,
  TypingBossIssuedWord,
  TypingBossSessionResponse,
} from "./types";

const API_BASE = (
  process.env.REACT_APP_TYPING_BOSS_API_URL ||
  process.env.REACT_APP_COUGAR_API_URL ||
  process.env.REACT_APP_PADLET_API_URL ||
  ""
).replace(/\/$/, "");

const isLocalFrontend =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

function withBase(path: string) {
  return `${API_BASE}${path}`;
}

function withQuery(path: string, params: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      query.set(key, value);
    }
  });

  const suffix = query.toString();
  return suffix ? `${withBase(path)}?${suffix}` : withBase(path);
}

function describeNetworkFailure(path: string) {
  const target = withBase(path);

  if (!API_BASE && !isLocalFrontend) {
    return "The Typing Boss backend URL is missing. In Netlify, set REACT_APP_TYPING_BOSS_API_URL to your Render backend URL and redeploy.";
  }

  if (
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    target.startsWith("http://")
  ) {
    return `The Typing Boss backend URL must use https, not http. Current URL: ${target}`;
  }

  return `Could not reach the Typing Boss backend at ${target}. Check that npm run start:backend is running locally or that the deployed classroom backend is awake.`;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const contentType = response.headers.get("content-type") || "";

  if (text.trim().startsWith("<!DOCTYPE") || !contentType.includes("json")) {
    throw new Error(
      isLocalFrontend
        ? "The Typing Boss backend did not return JSON. Make sure npm run start:backend is running on port 4000."
        : "The Typing Boss backend is not configured for this deployed site. Set REACT_APP_TYPING_BOSS_API_URL in Netlify and redeploy."
    );
  }

  const payload = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const error = new Error(payload.error || "Request failed.") as Error & {
      status?: number;
      payload?: unknown;
    };
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload as T;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { json?: unknown; timeoutMs?: number } = {}
) {
  const { json, headers, timeoutMs, ...rest } = options;
  const controller = timeoutMs ? new AbortController() : undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const request = async () => {
    let response: Response;
    try {
      response = await fetch(withBase(path), {
        ...rest,
        ...(controller ? { signal: controller.signal } : {}),
        headers: {
          ...(json === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        body: json === undefined ? rest.body : JSON.stringify(json),
      });
    } catch {
      throw new Error(describeNetworkFailure(path));
    }
    return parseResponse<T>(response);
  };

  try {
    if (!timeoutMs) return await request();
    return await Promise.race([
      request(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`The Typing Boss backend did not respond within ${timeoutMs / 1000} seconds (${withBase(path)}). Please try again. If this keeps happening, check the Render service status and logs.`));
          controller?.abort();
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    controller?.abort();
  }
}

function credentialsBody(credentials: TypingBossCredentials) {
  return credentials.hostToken
    ? { hostToken: credentials.hostToken }
    : { code: credentials.code, playerToken: credentials.playerToken };
}

export function getTypingBossEventSourceUrl(
  sessionId: string,
  credentials: TypingBossCredentials
) {
  return withQuery(`/api/typing-boss/sessions/${sessionId}/events`, {
    hostToken: credentials.hostToken,
    code: credentials.code,
    playerToken: credentials.playerToken,
    agencyPositions: 'packed',
  });
}

export function unlockTypingBossCreation(password: string) {
  return apiFetch<{ allowed: boolean }>("/api/typing-boss/creation-access", { method: "POST", json: { password }, timeoutMs: 30000 });
}

export async function createTypingBossSession(name: string, bossId: TypingBossId, mode: TypingBossMode = "proportional", creationPassword?: string, formStage?:number) {
  const response = await apiFetch<CreateTypingBossSessionResponse>("/api/typing-boss/sessions", {
    method: "POST",
    json: { name, bossId, mode, creationPassword, formStage, ...(mode === "proportional" ? { goldWords: true } : {}) },
  });
  if ((response.session?.mode ?? "old") !== mode) {
    throw new Error("The Typing Boss backend returned a different battle mode. Update the backend to match this version of the game, then try again.");
  }
  if(response.session.boss.id!==bossId) {
    throw new Error("The backend did not use the selected boss. Restart or deploy the matching Typing Boss backend, then create a fresh room.");
  }
  return response;
}

export function submitTypingBossWords(sessionId: string, credentials: TypingBossCredentials, words: TypingBossWordResult[]) {
  return apiFetch<{ nextWord: number;summonPrefix?:number[];summonWaiting?:boolean;issuedWords?:TypingBossIssuedWord[];previewWords?:Omit<TypingBossIssuedWord,'ticket'>[] }>(`/api/typing-boss/sessions/${sessionId}/words`, {
    method: "POST", json: { ...credentialsBody(credentials), words },
  });
}

export function submitTypingBossProgress(sessionId: string, credentials: TypingBossCredentials, wordIndex: number, characters: number) {
  return apiFetch<{ ok: boolean }>(`/api/typing-boss/sessions/${sessionId}/progress`, {
    method: "POST", json: { ...credentialsBody(credentials), wordIndex, characters },
  });
}

export function sendAgencyCommand(sessionId:string, credentials:TypingBossCredentials, command:AgencyCommand) {
  return apiFetch<{ok:boolean}>(`/api/typing-boss/sessions/${sessionId}/agency`, {
    method:'POST', json:{ ...credentialsBody(credentials), ...command }, timeoutMs:5000,
  });
}

export function getTypingBossSession(
  sessionId: string,
  credentials: TypingBossCredentials
) {
  const query = new URLSearchParams();
  if (credentials.hostToken) query.set("hostToken", credentials.hostToken);
  if (credentials.code) query.set("code", credentials.code);
  if (credentials.playerToken) query.set('playerToken', credentials.playerToken);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiFetch<TypingBossSessionResponse>(
    `/api/typing-boss/sessions/${sessionId}${suffix}`
  );
}

export async function createTypingBossParticipant(
  sessionId: string,
  name: string,
  classId: TypingBossClassId
) {
  const result = await apiFetch<TypingBossParticipantResponse>(
    `/api/typing-boss/sessions/${sessionId}/participants`,
    {
      method: "POST",
      json: { name, classId, goldWords: true, promotionToken:readDevicePromotion() || undefined },
    }
  );
  if(!/^[a-f0-9]{64}$/.test(result.playerToken || ''))throw new Error('Update the Typing Boss backend before joining this game. Private player credentials are required.');
  return result;
}

export function verifyTypingBossParticipant(sessionId: string, playerToken: string) {
  return apiFetch<TypingBossParticipantResponse>(
    `/api/typing-boss/sessions/${sessionId}/verify`,
    {
      method: "POST",
      json: { playerToken },
    }
  );
}

export function submitTypingBossActivity(sessionId:string,credentials:TypingBossCredentials) {
  return apiFetch(`/api/typing-boss/sessions/${sessionId}/activity`,{method:'POST',json:credentialsBody(credentials)});
}

export async function startTypingBossSession(sessionId: string, hostToken: string, hpMultiplier = 1, gradeLevels?: number[], sentiments?: string[], balanced = false, balancedRandomColors = true, teamMode = true, timeLimitSeconds: number | null = 300, networkMode: BattleNetworkMode = 'lan', formStage?:number, agency?:boolean, agencyCharge?:AgencyCharge) {
  const stage=formStage ?? 2;
  const promotionPassword=stage>0?await askPromotionPassword():undefined;
  if(stage>0 && promotionPassword===null)throw new Error('Start cancelled.');
  const response = await apiFetch<TypingBossSessionResponse>(
    `/api/typing-boss/sessions/${sessionId}/start`,
    {
      method: "POST",
      json: { hostToken, hpMultiplier, gradeLevels, sentiments, balanced, balancedRandomColors, teamMode, timeLimitSeconds, networkMode, formStage, promotionPassword, agency, agencyCharge },
    }
  );
  if (agency !== undefined && Boolean(response.session.agency) !== agency) throw new Error('The backend did not apply Agency mode.');
  if (agency && agencyCharge && (response.session.agencyCharge?.power !== agencyCharge.power || response.session.agencyCharge?.special !== agencyCharge.special)) {
    throw new Error('The backend did not apply the Agency letter counts. Restart or deploy the matching Typing Boss backend.');
  }
  if (Boolean(response.session.balanced) !== (!agency && balanced)) {
    throw new Error("The backend did not apply Balanced mode. Deploy the matching Typing Boss backend and create a fresh room.");
  }
  if ((response.session.networkMode || 'lan') !== networkMode) {
    throw new Error('The backend did not apply WAN music. Restart or deploy the matching Typing Boss backend.');
  }
  if(response.session.mode==='proportional' && response.session.teamMode!==teamMode) {
    throw new Error('The backend did not apply Team mode. Restart or deploy the matching Typing Boss backend.');
  }
  if (!agency && balanced && Boolean(response.session.balancedRandomColors) !== balancedRandomColors) {
    throw new Error("The backend did not apply Random colors. Restart or deploy the matching Typing Boss backend and create a fresh room.");
  }
  return response;
}

export function rematchTypingBossSession(sessionId: string, hostToken: string) {
  return apiFetch<TypingBossSessionResponse>(`/api/typing-boss/sessions/${sessionId}/rematch`, {
    method: "POST", json: { hostToken },
  });
}

export function closeTypingBossSession(sessionId: string, hostToken: string) {
  return apiFetch<TypingBossSessionResponse>(
    `/api/typing-boss/sessions/${sessionId}/close`,
    {
      method: "POST",
      json: { hostToken },
    }
  );
}

export function createTypingBossChallenge(
  sessionId: string,
  code: string,
  moveId: string,
  targetCode?: string
) {
  return apiFetch<TypingBossChallengeResponse>(
    `/api/typing-boss/sessions/${sessionId}/challenge`,
    {
      method: "POST",
      json: { playerToken: code, moveId, targetCode },
    }
  );
}

export function submitTypingBossAction(
  sessionId: string,
  code: string,
  payload: {
    challengeId: string;
    answerText: string;
    durationMs: number;
    acceptedCharacters: number;
    mistakes: number;
  }
) {
  return apiFetch<TypingBossActionResponse>(
    `/api/typing-boss/sessions/${sessionId}/actions`,
    {
      method: "POST",
      json: {
        ...credentialsBody({ playerToken: code }),
        ...payload,
      },
    }
  );
}

export async function promoteTypingBossPlayer(sessionId:string,playerToken:string,password:string,promotionLevel:TypingBossPromotionLevel=1) {
  const response=await apiFetch<{promotionToken:string;session:TypingBossSessionResponse['session']}>(`/api/typing-boss/sessions/${sessionId}/promote`,{method:'POST',json:{playerToken,password,promotionLevel},timeoutMs:30000});
  if(getPromotionLevel(response.session.typing)!==promotionLevel)throw new Error('The backend did not apply this promotion tier. Restart or deploy the matching Typing Boss backend.');
  return response;
}
export async function setTypingBossPlayerPromotion(sessionId:string,hostToken:string,playerCode:string,promotion:TypingBossPromotionLevel|boolean,password?:string) {
  const promotionLevel=typeof promotion==='boolean'?(promotion?1:0):promotion;
  const response=await apiFetch<TypingBossSessionResponse>(`/api/typing-boss/sessions/${sessionId}/player-promotion`,{method:'POST',json:{hostToken,playerCode,promotionLevel,password,promoted:promotionLevel===1}});
  if(getPromotionLevel(response.session.players.find(player=>player.code===playerCode))!==promotionLevel)throw new Error('The backend did not apply this promotion tier. Restart or deploy the matching Typing Boss backend.');
  return response;
}
export function renameTypingBossPlayer(sessionId: string, hostToken: string, playerCode: string, name: string) {
  return apiFetch<TypingBossSessionResponse>(`/api/typing-boss/sessions/${sessionId}/player-name`, {
    method: "POST",
    json: { hostToken, playerCode, name },
  });
}
export function changeTypingBoss(sessionId:string,hostToken:string,bossId:TypingBossId) {
  return apiFetch<TypingBossSessionResponse>(`/api/typing-boss/sessions/${sessionId}/boss`,{method:'POST',json:{hostToken,bossId}});
}

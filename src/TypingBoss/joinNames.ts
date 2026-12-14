// Curated short words keep generated classroom aliases friendly and readable.
const ADJECTIVES = ["Bold", "Kind", "Calm", "Cozy", "Glad", "Wise", "Blue", "Mint", "Gold", "Pink", "Jade", "True", "Neat", "Star", "Soft", "Cool"];
const ANIMALS = ["Fox", "Owl", "Panda", "Otter", "Koala", "Bunny", "Robin", "Finch", "Cub", "Fawn", "Gecko", "Lynx", "Tiger", "Seal", "Wren", "Hare"];

export const JOIN_NAME_MAX_LENGTH = 24;
const NICKNAME_KEY = "typingBossNickname:v1";

function readNickname(): { name: string; updatedAt: number } | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(NICKNAME_KEY) || "null");
    if (saved && typeof saved.name === "string" && saved.name.trim() && Number.isFinite(saved.updatedAt)) return saved;
  } catch { /* The player can still join when storage is unavailable. */ }
  return null;
}

export function readDeviceNickname(): string {
  return readNickname()?.name || "";
}

export function saveDeviceNickname(name: string, updatedAt?: number) {
  if (!updatedAt || updatedAt <= (readNickname()?.updatedAt ?? 0)) return;
  try {
    window.localStorage.setItem(NICKNAME_KEY, JSON.stringify({ name, updatedAt }));
  } catch { /* The live player name still comes from the room. */ }
}

export function generateJoinName(previous = ""): string {
  const count = ADJECTIVES.length * ANIMALS.length;
  const names = ADJECTIVES.flatMap(adjective => ANIMALS.map(animal => `${adjective}${animal}`));
  const previousIndex = names.indexOf(previous);
  // Sampling the remaining names guarantees that Shuffle visibly changes it.
  let index = Math.floor(Math.random() * (previousIndex < 0 ? count : count - 1));
  if (previousIndex >= 0 && index >= previousIndex) index += 1;
  return names[index];
}

export function shortJoinCode(sessionId: string): string {
  return sessionId.replace(/^boss/i, "").slice(-3).toUpperCase();
}

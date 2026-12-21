import { Activity, activityContent, grade } from "./activity";

// Count back from a perfect score so the top tick always matches the bucket count.
export function scoreTicks(total: number) {
  const step = Math.ceil(total / 4);
  return Array.from({ length: Math.ceil(total / step) }, (_, i) => total - i * step);
}

export const levels = [
  { name: "Practice", rule: "Select a bucket to highlight its words. Red X marks show past mistakes in that bucket. Keep correct matches on retry." },
  { name: "Guided", rule: "See each match. Keep correct items on retry. Select a bucket to highlight words and see past mistakes." },
  { name: "Independent", rule: "See which buckets are right. Keep only completed buckets. Select a bucket to highlight words and see past mistakes." },
  { name: "Challenge", rule: "See which buckets are right. Select a bucket to highlight its words. Retry with empty buckets." },
  { name: "Expert", rule: "See only your score. No target counts. Retry with empty buckets." },
  { name: "Master", rule: "No item counts or hints. See only your score and retry with empty buckets." },
];

export type WeekResult = {
  week: number;
  award: "yellow" | "purple" | "orange" | "none";
  level: number;
  history: number[];
};

export type Progress = {
  progressionVersion?: 2 | 3 | 4;
  title: string;
  total: number;
  level: number;
  stars: number;
  completedMaster?: boolean;
  history: number[];
  historyWeek?: number;
  lastSubmissionWeek?: number;
  weeks?: WeekResult[];
  week: number | null;
  streak: number;
};

export function newProgress(activity: Activity): Progress {
  return { progressionVersion: 4, title: activity.title, total: activity.buckets.length, level: 1, stars: 0, history: [], week: null, streak: 0 };
}

export function activityId(activity: Activity) {
  if (activity.uuid) return "mm-" + activity.uuid;
  return legacyActivityId(activity);
}

export function legacyActivityId(activity: Activity) {
  const content = activityContent(activity);
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
  return "mm-" + (hash >>> 0).toString(16);
}

export function reconnectRecord(records: Record<string, Progress>, activity: Activity) {
  const id = activityId(activity);
  const oldKey = legacyActivityId(activity);
  // Only claim a content-based record for a pre-UUID file. Two independently
  // authored new activities may have identical titles and answers.
  const source = !records[id] && activity.uuid?.[14] === "8" ? oldKey : id;
  const record = records[source];
  const total = activity.buckets.length;
  if (!record || (source === id && record.title === activity.title && record.total === total)) return records;
  const next = { ...records };
  delete next[source];
  // Keep graph bars proportional if the teacher changed the bucket count.
  const history = record.history.map(n => n === record.total ? total : Math.floor(n * total / record.total));
  next[id] = { ...record, title: activity.title, total, history };
  return next;
}

export type RoundSnapshot = {
  mistakes?: string[][];
  week: number;
  level: number;
  bank: string[];
  order: number[];
  placements: string[][];
  reviewing: boolean;
  locked: boolean[];
};

// Round state stays on this device. Never put student progress in a shared file.
export function saveRound(activity: Activity, round: RoundSnapshot | null) {
  const key = "mutimatch.round." + activity.uuid;
  try {
    if (!round) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({
      ...round,
      progressionVersion: 3,
      layout: legacyActivityId({ ...activity, title: JSON.stringify(activity.buckets.map(b => b.name)) }),
    }));
  } catch { /* The open board still works with storage disabled. */ }
}

export function restoreRound(activity: Activity, level: number) {
  if (!activity?.uuid) return null;
  try {
    const round: RoundSnapshot & { layout: string; progressionVersion?: number } = JSON.parse(localStorage.getItem("mutimatch.round." + activity.uuid) || "null");
    if (round && !round.progressionVersion && round.level > 1) round.level++;
    const count = activity.buckets.length;
    if (!round || round.week !== weekOf() || round.level !== level ||
      round.layout !== legacyActivityId({ ...activity, title: JSON.stringify(activity.buckets.map(b => b.name)) }) ||
      round.order.length !== count || new Set(round.order).size !== count ||
      !round.order.every(i => Number.isInteger(i) && i >= 0 && i < count) ||
      round.bank.length !== activity.bank.length || new Set(round.bank).size !== round.bank.length ||
      !round.bank.every(item => activity.bank.includes(item)) || round.placements.length !== count ||
      !round.placements.every(list => new Set(list).size === list.length && list.every(item => activity.bank.includes(item)))) return null;
    const results = grade(activity, round.placements).map((result, i) => ({
      ...result, solved: result.solved && (round.reviewing || round.locked[i]),
    }));
    return { ...round, results };
  } catch {
    return null;
  }
}

export const storageKey = "mutimatch.records.v1";
export function loadRecords(): Record<string, Progress> {
  try {
    const entries: Record<string, Progress> = JSON.parse(localStorage.getItem(storageKey) || "{}");
    const valid = Object.entries(entries).filter(([key, value]) =>
      key.startsWith("mm-") && value && typeof value.title === "string" &&
      !!levels[value.level - 1] && Array.isArray(value.history) && value.history.every(Number.isInteger));
    for (const [, record] of valid) {
      if ((record.progressionVersion ?? 0) < 3) {
        const legacy = record as Progress & { completedLevel5?: boolean };
        record.completedMaster = legacy.completedLevel5 ?? (record.level === 5 && record.stars === 5);
        delete legacy.completedLevel5;
        if (!record.progressionVersion && record.stars > 0) record.level = Math.min(record.level + 1, 5);
        // Keep unlocked difficulties and archived weeks intact when inserting Practice.
        if (record.level > 1) {
          record.level = Math.min(record.level + 1, levels.length);
          record.stars = record.completedMaster ? levels.length : record.level - 1;
        }
      }
      if (record.progressionVersion !== 4) {
        // Older archives used orange for Mythic and purple for Master.
        for (const entry of record.weeks ?? []) {
          if (entry.award === "orange") entry.award = "purple";
          else if (entry.award === "purple") entry.award = "orange";
        }
        record.progressionVersion = 4;
      }
    }
    return refreshWeeks(Object.fromEntries(valid));
  } catch {
    return {};
  }
}

// Local Monday boundaries, unaffected by daylight saving changes.
export function weekOf(date = new Date()) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return Math.floor((day + 3) / 7);
}

export function currentStreak(record: Progress, week = weekOf()) {
  return record.week != null && week - record.week <= 1 ? record.streak : 0;
}

export function weeklyAward(record: Progress): WeekResult["award"] {
  if (isMythic(record)) return "purple";
  if (record.completedMaster) return "orange";
  return record.stars > 0 || record.level > 1 ? "yellow" : "none";
}

// Archive before clearing the live scores. The streak uses its own completion week.
function refreshHistory(record: Progress, week: number): Progress {
  const previous = record.historyWeek ?? record.week ?? week;
  if (previous >= week) return record.historyWeek != null ? record : { ...record, historyWeek: week };
  const weeks = [...(record.weeks ?? [])];
  for (let w = Math.max(previous, week - 52); w < week; w++) {
    weeks.push(w === previous
      ? { week: w, award: weeklyAward(record), level: record.level, history: record.history }
      : { week: w, award: "none", level: 1, history: [] });
  }
  return {
    ...record,
    weeks: weeks.slice(-52),
    historyWeek: week,
    level: 1,
    stars: 0,
    completedMaster: false,
    history: [0],
  };
}

export function refreshWeeks(records: Record<string, Progress>, week = weekOf()) {
  let next = records;
  for (const [id, record] of Object.entries(records)) {
    const updated = refreshHistory(record, week);
    if (updated === record) continue;
    if (next === records) next = { ...records };
    next[id] = updated;
  }
  return next;
}

export function isMythic({ history, total }: Progress) {
  return history.length === 5 && history.every(score => score === total);
}

export function recordScore(record: Progress, score: number, week = weekOf()): Progress {
  const current = refreshHistory(record, week);
  const next = { ...current, lastSubmissionWeek: week, history: [...current.history, score].slice(-5) };
  if (score === record.total) {
    if (current.level === levels.length) next.completedMaster = true;
    next.level = Math.min(levels.length, current.level + 1);
    next.stars = Math.min(levels.length, current.stars + 1);
    if (record.week !== week) {
      next.streak = record.week === week - 1 ? record.streak + 1 : 1;
      next.week = week;
    }
  }
  return next;
}

export function shuffled<T>(items: T[]) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  if (next.length > 1 && next.every((v, i) => v === items[i])) next.push(next.shift()!);
  return next;
}

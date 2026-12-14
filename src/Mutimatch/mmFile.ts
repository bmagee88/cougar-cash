import { Activity, activityContent, activityError } from "./activity";

// .mm v1 = format marker + version | 96-bit IV | encrypted UTF-8 JSON | GCM tag.
const header = new Uint8Array([0x89, 0x4d, 0x4d, 1]);
const ivLength = 12;
const maxBytes = 1024 * 1024;
const tooLarge = "Multimatch files must be 1 MB or smaller.";
const invalid = "This file is damaged or isn’t a Multimatch .mm file.";

// .mma is an editable JSON draft. The editor creates the encrypted .mm after review.
export const aiTemplate = `Create one Multimatch classroom activity using my instructions below. If I haven't supplied a topic yet, ask me what to teach and wait for my reply.

All text students see must be at a Lexile level of 300L. This includes the title, bucket names, questions, word bank items and tooltips. Use short, simple words and sentences. Keep this reading level even if I give a different grade level.

Each question is a word bank item to sort. Use only a vocabulary term or a short phrase that names one property of the topic, such as "has four sides" for shapes. Do not write full questions, word problems, stories or long definitions.

Return the finished activity as a downloadable file. Choose a short, descriptive filename that represents the activity's content, such as shape-properties.mma for a math activity. Write a single UTF-8 JSON object directly into the file. Use the .mma extension only. Leave out Markdown, comments, extra text outside the JSON and code fences.

Follow this example structure, replacing all example content with my topic. The example shows the format only. Use the sizing rules below for the final activity.
{
  "title": "Shape properties",
  "buckets": ["Square", "Triangle", "Circle"],
  "rows": [
    { "item": "Has four sides", "matches": ["Square"], "tooltips": ["A square has four sides of the same length."] },
    { "item": "Has three sides", "matches": ["Triangle"], "tooltips": ["Three lines join to make a triangle."] },
    { "item": "Has corners", "matches": ["Square", "Triangle"], "tooltips": ["A square has a corner where two sides meet.", "A triangle has three points called corners."] },
    { "item": "Has straight sides", "matches": ["Square", "Triangle"], "tooltips": ["Each side of a square is a straight line.", "All three sides of a triangle are straight."] },
    { "item": "Has no corners", "matches": ["Circle"], "tooltips": ["A circle is round with no sharp turns."] }
  ]
}

Give the activity a short title and 2 to 10 distinctly named buckets (categories). By default, create 20 possible combinations. Count every word paired with every bucket, including incorrect pairs. This means the number of buckets times the number of unique words, not the number of correct matches.

Use 4 buckets and 5 words if I give no counts. If I specify only the bucket count, divide 20 by that count and round to the nearest whole word, rounding halves up. Use these sizes:
2 buckets = 10 words, 3 buckets = 7 words, 4 buckets = 5 words, 5 buckets = 4 words, 6 buckets = 3 words, 7 buckets = 3 words, 8 buckets = 3 words, 9 buckets = 2 words, 10 buckets = 2 words.
If I specify only the word count, divide 20 by that count and round to the nearest whole bucket, keeping within 2 to 10 buckets. If I specify both counts, use both as given. Count each phrase as one word, even when it fits multiple buckets.

Fill the preview directly with one row per unique word or phrase. Use single-line strings, including for numbers. Do not include a separate word bank.
In each row, list every correct bucket name in matches, spelled exactly as in buckets. Use at least one match per row, avoid duplicate matches and use every bucket. Include some overlap where appropriate. 
After students submit, they can hover over a correctly placed chip in a bucket for two seconds. They will see only the explanation for that match. For each match, write one short sentence at a Lexile level of 300L. Name the bucket and give a simple fact that shows why the item fits there. For example, for "Has corners" in "Triangle", write "A triangle has three points called corners." Do not just repeat the item or list other buckets. Put one sentence per match in the tooltips array, in exactly the same order as matches. Check the facts and the JSON before attaching the file.

My instructions (topic and optional grade level, bucket count or word count)
`;

function fromPreview({ title, buckets, rows }: {
  title: string; buckets: string[]; rows: { item: string; matches: string[]; tooltips?: string[] }[];
}): Activity {
  if (!Array.isArray(rows) || !Array.isArray(buckets) || buckets.length > 10 ||
      !buckets.every(name => typeof name === "string")) {
    throw new Error("Use the bucket names and item rows from the AI template.");
  }
  const columns = buckets.map(name => ({ name, answers: [] as string[], tooltips: Object.create(null) as Record<string, string> }));
  const bank: string[] = [];
  for (const row of rows) {
    if (!Array.isArray(row?.matches) || new Set(row.matches).size !== row.matches.length) {
      throw new Error("Each item needs a list of distinct bucket names.");
    }
    bank.push(row.item);
    if (row.tooltips !== undefined && (!Array.isArray(row.tooltips) || row.tooltips.length !== row.matches.length ||
      row.tooltips.some(tip => typeof tip !== "string" || !tip.trim()))) {
      throw new Error("Provide one tooltip for each match, in the same order.");
    }
    for (const [i, name] of row.matches.entries()) {
      const column = columns.find(bucket => bucket.name === name);
      if (!column) throw new Error("Each match must use an existing bucket name.");
      column.answers.push(row.item);
      if (row.tooltips) column.tooltips[row.item] = row.tooltips[i].trim();
    }
  }
  return { title, bank, buckets: columns };
}

function parseActivityJson(data: ArrayBuffer, encrypted = false): Activity {
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
  } catch {
    throw new Error("The .mma file must contain valid UTF-8 JSON. Ask the AI to regenerate it using the template.");
  }
  if (!parsed || typeof parsed !== "object") throw new Error("The file must contain a Multimatch activity.");
  const activity: Activity = "rows" in parsed ? fromPreview(parsed) : parsed;
  const problem = activityError(activity);
  if (problem) throw new Error(problem);
  const { title, bank, buckets } = activity;
  const uuid = encrypted ? activity.uuid : undefined;
  if (uuid !== undefined && (typeof uuid !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[48][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid))) {
    throw new Error(invalid);
  }
  // Only accept editor fields, never play state or built-in program styling.
  return { uuid: uuid?.toLowerCase(), title, bank, buckets: buckets.map(({ name, answers, tooltips }) => ({ name, answers, tooltips })) };
}

// Files made before UUIDs were embedded get a deterministic UUIDv8. A copy
// with a different filename or encryption IV still identifies the same lesson.
async function legacyUuid(activity: Activity) {
  const bytes = new TextEncoder().encode(activityContent(activity));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const id = new Uint8Array(digest, 0, 16);
  id[6] = (id[6] & 15) | 128;
  id[8] = (id[8] & 63) | 128;
  const hex = Array.from(id, byte => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export async function readDraft(file: File): Promise<Activity> {
  if (!/\.mma$/i.test(file.name)) throw new Error("Choose the .mma file from your AI. Open encrypted .mm files on the play board.");
  if (file.size > maxBytes) throw new Error(tooLarge);
  return parseActivityJson(await file.arrayBuffer());
}

// A public format key lets any copy of the app play a file offline without
// credentials. This hides text on casual inspection, not from app users.
function formatKey() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Open Multimatch over HTTPS or on localhost to use .mm files.");
  }
  const key = new Uint8Array([
    211, 67, 5, 132, 126, 91, 156, 239, 158, 110, 139, 1, 191, 159, 108, 121,
    160, 161, 192, 228, 185, 128, 79, 225, 194, 190, 108, 200, 171, 94, 34, 248,
  ]);
  return crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encodeActivity(activity: Activity): Promise<Uint8Array> {
  const problem = activityError(activity);
  if (problem) throw new Error(problem);
  const key = await formatKey();
  const iv = crypto.getRandomValues(new Uint8Array(ivLength));
  const data = new TextEncoder().encode(JSON.stringify({ ...activity, uuid: activity.uuid ?? crypto.randomUUID() }));
  if (header.length + iv.length + data.length + 16 > maxBytes) throw new Error(tooLarge);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: header }, key, data);
  const bytes = new Uint8Array(header.length + iv.length + encrypted.byteLength);
  bytes.set(header);
  bytes.set(iv, header.length);
  bytes.set(new Uint8Array(encrypted), header.length + iv.length);
  return bytes;
}

export async function readActivity(file: File): Promise<Activity> {
  if (!/\.mm$/i.test(file.name)) throw new Error("Choose a Multimatch file ending in .mm.");
  if (file.size > maxBytes) throw new Error(tooLarge);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return decodeActivity(bytes);
}

async function decodeActivity(bytes: Uint8Array): Promise<Activity> {
  if (bytes.length <= header.length + ivLength + 16 || header.slice(0, 3).some((b, i) => b !== bytes[i])) {
    throw new Error(invalid);
  }
  if (bytes[3] !== header[3]) throw new Error("This version of Multimatch can’t open that file version.");
  const key = await formatKey();
  const offset = header.length + ivLength;
  const iv = bytes.subarray(header.length, offset);
  try {
    const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: header }, key, bytes.subarray(offset));
    const activity = parseActivityJson(data, true);
    activity.uuid ??= await legacyUuid(activity);
    return activity;
  } catch {
    throw new Error(invalid);
  }
}

// Keep the answer key encrypted in the tab's reload snapshot, just as in a .mm file.
export async function packActivity(activity: Activity) {
  const bytes = await encodeActivity(activity);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

export function unpackActivity(snapshot: string) {
  return decodeActivity(Uint8Array.from(atob(snapshot), c => c.charCodeAt(0)));
}

export async function downloadActivity(activity: Activity) {
  const bytes = await encodeActivity(activity);
  const stem = activity.title.replace(/\.mm$/i, "").replace(/[<>:"/\\|?*]/g, "-").slice(0, 90).trim();
  const link = document.createElement("a");
  link.download = `${stem || "Multimatch"}.mm`;
  link.href = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  document.body.appendChild(link);
  try {
    link.click();
    return link.download;
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}

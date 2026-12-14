export type Bucket = {
  name: string;
  program?: "word" | "excel" | "chrome";
  answers: string[];
  tooltips?: Record<string, string>;
};

export type Activity = {
  uuid?: string;
  title: string;
  bank: string[];
  buckets: Bucket[];
};

export function activityContent(activity: Activity) {
  return JSON.stringify([activity.title, activity.buckets.map(b =>
    JSON.stringify([b.name, [...b.answers].sort()])).sort()]);
}

export const minBuckets = 2;
export const maxBuckets = 10;

export function activityError({ title, bank, buckets }: Activity): string {
  const label = (text: unknown) => typeof text === "string" && !!text.trim() &&
    text === text.trim() && !/[\r\n]/.test(text);
  if (!label(title) || !Array.isArray(bank) || !Array.isArray(buckets) || buckets.length < minBuckets || buckets.length > maxBuckets) {
    return "This activity needs a title, a word bank and 2 to 10 buckets.";
  }
  if (!bank.length) return "Enter a word or phrase first.";
  const items = new Set(bank);
  if (items.size !== bank.length || !bank.every(label)) return "Use a different word or phrase in each item row.";
  if (buckets.some(bucket => !label(bucket?.name)) || new Set(buckets.map(b => b.name)).size !== buckets.length) {
    return "Give each bucket a different name.";
  }
  const matched = new Set<string>();
  for (const { answers, tooltips } of buckets) {
    if (!Array.isArray(answers) || new Set(answers).size !== answers.length || answers.some(item => !items.has(item))) {
      return "The answer key doesn’t match the word bank.";
    }
    if (tooltips !== undefined && (!tooltips || typeof tooltips !== "object" || Array.isArray(tooltips) ||
      Object.entries(tooltips).some(([item, tip]) => !answers.includes(item) || !label(tip)))) {
      return "Each tooltip needs a matching item and a short explanation.";
    }
    answers.forEach(item => matched.add(item));
  }
  if (items.size !== matched.size) return "Choose at least one bucket for every item.";
  if (buckets.some(b => !b.answers.length)) return "Choose at least one item for every bucket.";
  return "";
}

// Count standard desktop Open formats, including Word's PDF conversion.
// Inserting a picture or importing data into an existing file doesn't count.
export const fileTypes: Activity = {
  title: "Match the file types",
  bank: [".docx", ".pdf", ".xlsx", ".jpg", ".txt", ".csv", ".png", ".rtf"],
  buckets: [
    { name: "Microsoft Word", program: "word", answers: [".docx", ".pdf", ".txt", ".rtf"],
      tooltips: { ".docx": "Word saves your writing in this file.", ".pdf": "Word can turn a PDF into text you can change.", ".txt": "Word can read the plain text in this file.", ".rtf": "Word can show the bold words and colors in this file." } },
    { name: "Microsoft Excel", program: "excel", answers: [".xlsx", ".csv", ".txt"],
      tooltips: { ".xlsx": "Excel saves its rows and columns in this file.", ".csv": "Excel uses commas to split the data into cells.", ".txt": "Excel can put each line of text in a new row." } },
    { name: "Google Chrome", program: "chrome", answers: [".pdf", ".jpg", ".txt", ".png"],
      tooltips: { ".pdf": "Chrome has a tool that shows each page of a PDF.", ".jpg": "Chrome can show photos saved as JPG files.", ".txt": "Chrome can show plain text in a tab.", ".png": "Chrome can show a PNG picture on a web page." } },
  ],
};

export type BucketResult = {
  correct: string[];
  incorrect: string[];
  missing: string[];
  solved: boolean;
};

export function grade(activity: Activity, placements: string[][]): BucketResult[] {
  return activity.buckets.map(({ answers }, index) => {
    const placed = placements[index];
    const correct = placed.filter(item => answers.includes(item));
    const missing = answers.filter(item => !placed.includes(item));
    const incorrect = placed.filter(item => !answers.includes(item));
    return { correct, missing, incorrect, solved: !missing.length && !incorrect.length };
  });
}

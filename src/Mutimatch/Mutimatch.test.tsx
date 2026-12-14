import React from "react";
import { webcrypto } from "crypto";
import { TextDecoder, TextEncoder } from "util";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Multimatch from "./Mutimatch";
import * as teacherKey from "./teacherKey";
import { aiTemplate, encodeActivity, readActivity, readDraft } from "./mmFile";
import { isMythic, refreshWeeks, loadRecords, scoreTicks, recordScore, weekOf, currentStreak, newProgress, shuffled, activityId, storageKey } from "./progress";
import { activityError, fileTypes } from "./activity";

declare const test: any, expect: any, beforeAll: any, afterEach: any, jest: any;

const originalMode = process.env.NODE_ENV;
afterEach(() => { localStorage.clear(); Object.assign(process.env, { NODE_ENV: originalMode }); });

beforeAll(() => {
  // jsdom lacks SubtleCrypto and Blob.arrayBuffer. Use real Web Crypto for file tests.
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
  Object.assign(globalThis, { TextEncoder, TextDecoder });
  Blob.prototype.arrayBuffer = function () {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

const lesson = {
  title: "Météo ☀️",
  bank: ["heavy rain", "wet snow"],
  buckets: [
    { name: "Precipitation", answers: ["heavy rain", "wet snow"] },
    { name: "Rain", answers: ["heavy rain"] },
    { name: "Snow", answers: ["wet snow"] },
  ],
};

test("each save encrypts the entire activity with fresh randomness and round-trips Unicode", async () => {
  const first = await encodeActivity(lesson);
  const second = await encodeActivity(lesson);
  expect(first).not.toEqual(second);
  const contents = new TextDecoder().decode(first);
  for (const value of [lesson.title, "heavy rain", "Precipitation", "answers"]) {
    expect(contents).not.toContain(value);
  }
  const opened = await readActivity(new File([first], "example.MM"));
  expect(opened).toMatchObject(lesson);
  expect(opened.uuid).toMatch(/^[0-9a-f-]{36}$/);
  expect((await readActivity(new File([second], "example.MM"))).uuid).not.toBe(opened.uuid);
  const resaved = await encodeActivity({ ...opened, title: "New title" });
  expect((await readActivity(new File([resaved], "renamed.mm"))).uuid).toBe(opened.uuid);
});

test("rejects corrupt, truncated, unrelated, and unsupported files and invalid answer keys", async () => {
  const bytes = await encodeActivity(lesson);
  await expect(readActivity(new File([bytes], "example.txt"))).rejects.toThrow(/ending in .mm/);
  await expect(readActivity(new File([JSON.stringify(lesson)], "example.mm"))).rejects.toThrow(/damaged/);
  await expect(readActivity(new File([bytes.slice(0, -1)], "short.mm"))).rejects.toThrow(/damaged/);
  bytes[18] ^= 1;
  await expect(readActivity(new File([bytes], "changed.mm"))).rejects.toThrow(/damaged/);
  bytes[3] = 255;
  await expect(readActivity(new File([bytes], "future.mm"))).rejects.toThrow(/version/);
  expect(activityError({ ...lesson, buckets: [] })).toBeTruthy();
  expect(activityError({ ...lesson, bank: ["heavy rain"] })).toBeTruthy();
});

const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const feedback = () => screen.getByRole("status", { name: "Activity feedback" });
const bucket = (name: string) => within(screen.getByRole("region", { name }));
const word = "Microsoft Word";
const excel = "Microsoft Excel";
const chrome = "Google Chrome";

function chooseKey() {
  fireEvent.change(screen.getByLabelText("Teacher key file"), {
    target: { files: [new File([new Uint8Array(32)], "Teacher.mmkey")] },
  });
}

async function openCreator() {
  click("Teacher edit");
  const verify = jest.spyOn(teacherKey, "verifyTeacherKey").mockResolvedValue(true);
  try {
    chooseKey();
    await screen.findByRole("dialog", { name: "Create activity" });
  } finally {
    verify.mockRestore();
  }
}

function place(name: string, ...items: string[]) {
  for (const item of items) {
    click(item);
    click(`Add ${item} to ${name}`);
  }
}

function checkStats(score?: number) {
  const header = screen.getByRole("banner");
  expect(header).not.toHaveTextContent("Attempt");
  expect(header).not.toHaveTextContent("Score ");
  expect(feedback().textContent.match(/Score \d+ \/ \d+/)?.[0]).toBe(score === undefined ? undefined : `Score ${score} / 3`);
}

test("a reload reshuffles the sample and encrypted activity while keeping their graphs", async () => {
  const bank = () => bucket("Word bank").getAllByRole("button").map(b => b.textContent);
  const names = () => screen.getAllByRole("heading").slice(2).map(h => h.textContent);
  const original = Object.getOwnPropertyDescriptor(performance, "getEntriesByType");
  Object.defineProperty(performance, "getEntriesByType", { configurable: true, value: () => [{ type: "reload" }] });
  sessionStorage.clear();
  try {
    const first = render(<Multimatch />);
    click("Try sample MM");
    const sampleBank = bank(), sampleBuckets = names();
    expect(sampleBank).not.toEqual(fileTypes.bank);
    expect(sampleBuckets).not.toEqual(fileTypes.buckets.map(b => b.name));
    place(excel, ".csv", ".txt", ".xlsx");
    click("Submit");
    first.unmount();
    const second = render(<Multimatch />);
    expect(bank()).not.toEqual(sampleBank);
    expect(names()).not.toEqual(sampleBuckets);
    expect(screen.getByRole("img", { name: /Last five scores.*1 of 3$/ })).toBeVisible();
    const file = new File([await encodeActivity(lesson)], "weather.mm");
    fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [file] } });
    await screen.findByRole("heading", { name: lesson.title });
    const lessonBank = bank(), lessonBuckets = names();
    expect(lessonBank).not.toEqual(lesson.bank);
    expect(lessonBuckets).not.toEqual(lesson.buckets.map(b => b.name));
    place("Rain", "heavy rain");
    place("Snow", "wet snow");
    click("Submit");
    await waitFor(() => expect(sessionStorage.getItem("mutimatch.active")?.length).toBeGreaterThan(10));
    second.unmount();
    render(<Multimatch />);
    await screen.findByRole("heading", { name: lesson.title });
    expect(bank()).not.toEqual(lessonBank);
    expect(names()).not.toEqual(lessonBuckets);
    expect(bucket("Rain").getByText("heavy rain")).toBeVisible();
    expect(bucket("Snow").getByText("wet snow")).toBeVisible();
    expect(screen.getByRole("img", { name: /Last five scores.*2 of 3$/ })).toBeVisible();
    click("Multimatch home");
    expect(sessionStorage.getItem("mutimatch.active")).toBeNull();
  } finally {
    sessionStorage.clear();
    if (original) Object.defineProperty(performance, "getEntriesByType", original);
    else Reflect.deleteProperty(performance, "getEntriesByType");
  }
});

test("theme follows the player through an activity and persists across reloads", () => {
  const view = render(<Multimatch />);
  click("Switch to dark mode");
  click("Try sample MM");
  place(word, ".txt");
  expect(screen.getByRole("banner").closest(".mm-app")).toHaveAttribute("data-dark", "true");
  click("Switch to light mode");
  expect(bucket(word).getByText(".txt")).toBeVisible();
  click("Switch to dark mode");
  view.unmount();
  render(<Multimatch />);
  expect(button("Switch to light mode")).toBeVisible();
  click("Switch to light mode");
  expect(screen.getByRole("banner").closest(".mm-app")).toHaveAttribute("data-dark", "false");
});

test("bucket highlights follow placements and clear on click away", () => {
  render(<Multimatch />);
  click("Try sample MM");
  place(word, ".txt", ".docx");
  place(chrome, ".txt");
  fireEvent.click(screen.getByRole("region", { name: word }));
  expect(button(".txt")).toHaveAttribute("data-highlighted", "true");
  expect(button(".docx")).toHaveAttribute("data-highlighted", "true");
  click("Highlight words in Google Chrome");
  expect(button(".docx")).toHaveAttribute("data-highlighted", "false");
  expect(button(".txt")).toHaveAttribute("data-highlighted", "true");
  fireEvent.click(screen.getByRole("banner"));
  expect(button(".txt")).toHaveAttribute("data-highlighted", "false");
});

test("reuses bank items across programs, prevents duplicates and removes one copy at a time", () => {
  render(<Multimatch />);
  expect(screen.queryByText("Microsoft Word")).not.toBeInTheDocument();
  click("Try sample MM");
  checkStats();
  click("Submit");
  expect(feedback()).toHaveTextContent("Place at least one file");
  place(word, ".txt");
  place(chrome, ".txt", ".txt");
  expect(bucket(chrome).getAllByText(".txt")).toHaveLength(1);
  expect(feedback()).toHaveTextContent("already in Google Chrome");
  click("Remove .txt from Google Chrome");
  expect(bucket(chrome).queryByText(".txt")).not.toBeInTheDocument();
  expect(bucket(word).getByText(".txt")).toBeVisible();
  expect(button(".txt")).toBeEnabled();
  click("Clear all");
  expect(bucket(word).queryByText(".txt")).not.toBeInTheDocument();
  checkStats();
});

test("marks individual matches, scores only complete buckets and carries points through retries", () => {
  render(<Multimatch />);
  click("Try sample MM");
  place(excel, ".csv", ".txt", ".xlsx");
  place(word, ".pdf", ".txt", ".docx", ".rtf", ".xlsx");
  place(chrome, ".jpg", ".pdf", ".txt");
  checkStats();
  click("Submit");
  checkStats(1);
  expect(button(".xlsx in Microsoft Word, incorrect")).toBeVisible();
  expect(button(".docx in Microsoft Word, correct")).toBeVisible();
  expect(button(".txt in Microsoft Excel, correct")).toBeDisabled();
  expect(bucket(chrome).getByText("1 missing")).toBeVisible();
  click("Try again");
  checkStats();
  click("Highlight words in Microsoft Word");
  expect(button(".xlsx")).toHaveAccessibleDescription("Previously incorrect in Microsoft Word");
  click("Highlight words in Microsoft Excel");
  expect(button(".xlsx")).not.toHaveAccessibleDescription();
  expect(bucket(word).queryByText(".xlsx")).not.toBeInTheDocument();
  expect(bucket(word).getByText(".docx")).toBeVisible();
  place(chrome, ".png");
  click("Submit");
  checkStats(3);
  expect(feedback()).toHaveTextContent("Perfect score");
  expect(button(".txt")).toBeDisabled();
  click("Next level 2");
  checkStats();
  expect(button(".txt")).toBeEnabled();
  expect(bucket(word).queryByText(".docx")).not.toBeInTheDocument();
});

test("unlimited retries shuffle both lists and only mark answers on submit", () => {
  render(<Multimatch />);
  click("Try sample MM");
  const bank = () => bucket("Word bank").getAllByRole("button").map(b => b.textContent);
  const names = () => screen.getAllByRole("heading").slice(2).map(h => h.textContent);
  for (let i = 0; i < 6; i++) {
    const before = bank(), original = names();
    place(word, ".xlsx");
    expect(button("Remove .xlsx from Microsoft Word")).toBeEnabled();
    click("Submit");
    expect(button(".xlsx in Microsoft Word, incorrect")).toBeDisabled();
    click("Try again");
    expect(bank()).not.toEqual(before);
    expect(names()).not.toEqual(original);
  }
  expect(screen.getByRole("img", { name: /Last five scores/ })).toHaveAccessibleName(
    "Last five scores, oldest first. 0 of 3, 0 of 3, 0 of 3, 0 of 3, 0 of 3");
});

test("home and sample require a teacher key before showing any creation tools", async () => {
  render(<Multimatch />);
  for (const sample of [false, true]) {
    if (sample) click("Try sample MM");
    expect(screen.queryByRole("button", { name: "Create activity" })).toBeNull();
    click("Teacher edit");
    chooseKey();
    expect(await screen.findByRole("alert")).toHaveTextContent("did not match");
    expect(screen.queryByLabelText("Activity title")).toBeNull();
    expect(screen.queryByLabelText("AI activity file")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save .mm" })).toBeNull();
    click("Cancel");
    await openCreator();
    click("Close");
    click("Teacher edit");
    expect(screen.getByLabelText("Teacher key file")).toBeInTheDocument();
    click("Cancel");
  }
  place(word, ".txt");
  expect(bucket(word).getByText(".txt")).toBeVisible();
});

test("creates an activity from phrases and validates its answer key", async () => {
  Object.assign(process.env, { NODE_ENV: "production" });
  render(<Multimatch />);
  await openCreator();
  const fill = (name: string, value: string) => fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
  fill("Item 1", "red apple");
  fill("Item 2", "pear");
  fill("Bucket 1", "Fruit");
  fill("Bucket 2", "Red");
  fill("Bucket 3", "Green");
  click("Start activity");
  expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one bucket");
  for (const name of ["red apple in Fruit", "red apple in Red", "pear in Fruit", "pear in Green"]) {
    fireEvent.click(screen.getByRole("checkbox", { name }));
  }
  click("Start activity");
  place("Red", "red apple");
  place("Fruit", "pear", "red apple");
  place("Green", "pear");
  click("Submit");
  checkStats(3);
  expect(screen.queryByRole("button", { name: "Edit activity" })).not.toBeInTheDocument();
  expect(button("Load .mm")).toBeEnabled();
});

test("copies a prompt requesting a downloadable .mma with a working three-bucket example", async () => {
  const writeText = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Blocked"));
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<Multimatch />);
  await openCreator();
  click("Copy AI template");
  expect(await screen.findByText(/Copied!/)).toBeVisible();
  expect(writeText).toHaveBeenCalledWith(aiTemplate);
  expect(aiTemplate).toContain("descriptive filename");
  expect(aiTemplate).toContain("20 possible combinations");
  for (let count = 2; count <= 10; count++) {
    expect(aiTemplate).toContain(`${count} buckets = ${Math.round(20 / count)} words`);
  }
  expect(aiTemplate).toContain("shape-properties.mma");
  expect(aiTemplate).toContain("All text students see must be at a Lexile level of 300L");
  expect(aiTemplate).toContain("Use only a vocabulary term or a short phrase that names one property");
  const example = aiTemplate.slice(aiTemplate.indexOf("{"), aiTemplate.lastIndexOf("}") + 1);
  const draft = await readDraft(new File([example], "activity.mma"));
  expect(draft.buckets).toHaveLength(3);
  expect(draft.buckets.filter(b => b.answers.includes("Has straight sides"))).toHaveLength(2);
  const saved = await readActivity(new File([await encodeActivity(draft)], "numbers.mm"));
  expect(saved.buckets[1].tooltips["Has straight sides"]).toBe("All three sides of a triangle are straight.");
  click("Copy AI template");
  expect(await screen.findByRole("textbox", { name: "AI template" })).toHaveValue(aiTemplate);
});

test("shows only correctly placed explanations after two seconds of review hover", async () => {
  render(<Multimatch />);
  await openCreator();
  const example = aiTemplate.slice(aiTemplate.indexOf("{"), aiTemplate.lastIndexOf("}") + 1);
  fireEvent.change(screen.getByLabelText("AI activity file"), { target: { files: [new File([example], "numbers.mma")] } });
  await screen.findByText(/Activity loaded/);
  click("Start activity");
  place("Square", "Has four sides", "Has straight sides");
  place("Triangle", "Has four sides", "Has straight sides");
  expect(button("Remove Has straight sides from Triangle").closest(".mm-explained")).toBeNull();
  click("Submit");
  jest.useFakeTimers();
  try {
    fireEvent.mouseOver(button("Has straight sides"));
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(button("Has four sides in Triangle, incorrect").closest(".mm-explained")).toBeNull();
    const triangle = button("Has straight sides in Triangle, correct");
    fireEvent.mouseOver(triangle);
    act(() => { jest.advanceTimersByTime(1999); });
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => { jest.advanceTimersByTime(1); });
    expect(screen.getByRole("tooltip")).toHaveTextContent("All three sides of a triangle are straight.");
    expect(screen.getByRole("tooltip")).not.toHaveTextContent(/square/i);
    fireEvent.mouseLeave(triangle);
    act(() => { jest.advanceTimersByTime(500); });
    fireEvent.mouseOver(button("Has straight sides in Square, correct"));
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.getByRole("tooltip")).toHaveTextContent("Each side of a square is a straight line.");
    expect(screen.getByRole("tooltip")).not.toHaveTextContent(/triangle/i);
    click("Try again");
    expect(screen.queryByRole("tooltip")).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test("loads an AI draft into the editor for review and plays the edited activity", async () => {
  render(<Multimatch />);
  await openCreator();
  const picker = screen.getByLabelText("AI activity file");
  expect(picker).toHaveAttribute("accept", ".mma");
  const file = new File([JSON.stringify(lesson)], "activity.MMA");
  fireEvent.change(picker, { target: { files: [file] } });
  expect(await screen.findByText(/Activity loaded/)).toBeVisible();
  const title = screen.getByRole("textbox", { name: "Activity title" });
  expect(title).toHaveValue(lesson.title);
  expect(screen.queryByRole("textbox", { name: "Word bank" })).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Item 1" })).toHaveValue("heavy rain");
  expect(screen.getByRole("textbox", { name: "Item 2" })).toHaveValue("wet snow");
  expect(screen.getByRole("checkbox", { name: "wet snow in Precipitation" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "wet snow in Rain" })).not.toBeChecked();
  fireEvent.change(title, { target: { value: "Weather report" } });
  click("Start activity");
  expect(screen.getByRole("heading", { name: "Weather report" })).toBeVisible();
  place("Rain", "heavy rain");
  place("Precipitation", "heavy rain", "wet snow");
  place("Snow", "wet snow");
  click("Submit");
  checkStats(3);
});

test("rejects invalid .mma drafts without replacing the teacher's work", async () => {
  render(<Multimatch />);
  await openCreator();
  const title = screen.getByRole("textbox", { name: "Activity title" });
  fireEvent.change(title, { target: { value: "Keep this draft" } });
  const picker = screen.getByLabelText("AI activity file");
  fireEvent.change(picker, { target: { files: [new File(["not JSON"], "bad.mma")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("valid UTF-8 JSON");
  const badKey = new File([JSON.stringify({ ...lesson, bank: ["wet snow"] })], "bad-key.mma");
  fireEvent.change(picker, { target: { files: [badKey] } });
  expect(await screen.findByText(/answer key doesn’t match/)).toBeVisible();
  expect(title).toHaveValue("Keep this draft");
  await expect(readDraft(new File([""], "test.mm"))).rejects.toThrow(/encrypted .mm files/);
});

test("keeps progress on a failed import, opens a dropped file, then saves and reloads edits", async () => {
  Object.assign(process.env, { NODE_ENV: "development" });
  render(<Multimatch />);
  click("Try sample MM");
  place(word, ".docx");
  const picker = screen.getByLabelText("Multimatch file");
  fireEvent.change(picker, { target: { files: [new File(["bad"], "bad.mm")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("damaged");
  expect(bucket(word).getByText(".docx")).toBeVisible();
  const file = new File([await encodeActivity(lesson)], "weather.mm");
  fireEvent.drop(screen.getByRole("main"), { dataTransfer: { files: [file] } });
  expect(await screen.findByRole("heading", { name: lesson.title })).toBeVisible();
  checkStats();
  click("Teacher edit");
  chooseKey();
  expect(await screen.findByRole("alert")).toHaveTextContent("did not match");
  expect(screen.queryByRole("table", { name: "Answer key" })).toBeNull();
  const verify = jest.spyOn(teacherKey, "verifyTeacherKey").mockResolvedValue(true);
  chooseKey();
  await screen.findByRole("dialog", { name: "Edit activity" });
  const editor = screen.getByRole("dialog");
  jest.spyOn(editor, "getBoundingClientRect").mockReturnValue({ left: 50, top: 50, right: 550, bottom: 550 });
  fireEvent.click(editor, { clientX: 60, clientY: 60 });
  expect(editor).toBeVisible();
  fireEvent.click(editor, { clientX: 10, clientY: 10 });
  expect(editor).not.toBeInTheDocument();
  click("Teacher edit");
  expect(screen.queryByRole("table", { name: "Answer key" })).toBeNull();
  chooseKey();
  await screen.findByRole("dialog", { name: "Edit activity" });
  verify.mockRestore();
  expect(screen.getByRole("checkbox", { name: "wet snow in Precipitation" })).toBeChecked();
  fireEvent.change(screen.getByRole("textbox", { name: "Activity title" }), { target: { value: "Weather" } });
  let blob: Blob;
  URL.createObjectURL = (data: Blob) => { blob = data; return "blob:download"; };
  URL.revokeObjectURL = jest.fn();
  const download = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  try {
    click("Save .mm");
    expect(await screen.findByText("Download started for Weather.mm")).toBeVisible();
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.instances[0].download).toBe("Weather.mm");
    expect((await readActivity(new File([blob], "Weather.mm"))).uuid).toBe((await readActivity(file)).uuid);
    click("Close");
    fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [new File([blob], "Weather.mm")] } });
    expect(await screen.findByRole("heading", { name: "Weather" })).toBeVisible();
    place("Rain", "heavy rain");
    place("Precipitation", "heavy rain", "wet snow");
    place("Snow", "wet snow");
    click("Submit");
    checkStats(3);
  } finally {
    download.mockRestore();
  }
});

test("supports two to ten buckets in the editor and files", async () => {
  render(<Multimatch />);
  await openCreator();
  click("Delete bucket 2");
  expect(button("Delete bucket 2")).toBeDisabled();
  for (let i = 2; i < 10; i++) click("Add bucket");
  expect(button("Add bucket")).toBeDisabled();
  const withBuckets = (count: number) => ({
    ...lesson, buckets: Array.from({ length: count }, (_, i) => ({ name: "Bucket " + i, answers: lesson.bank })),
  });
  expect(activityError(withBuckets(1))).toBeTruthy();
  expect(activityError(withBuckets(11))).toBeTruthy();
  for (const count of [2, 10]) {
    const data = withBuckets(count);
    expect(await readActivity(new File([await encodeActivity(data)], "x.mm"))).toMatchObject(data);
  }
});

test("a single perfect submission saves the next level before the player clicks continue", async () => {
  const tiny = { title: "Tiny", bank: ["both"], buckets: ["A","B"].map(name => ({ name, answers: ["both"] })) };
  const file = new File([await encodeActivity(tiny)], "tiny.mm");
  async function open() {
    fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [file] } });
    await screen.findByRole("heading", { name: "Tiny" });
  }
  const view = render(<Multimatch />);
  await open();
  place("A", "both");
  place("B", "both");
  click("Submit");
  expect(button("Next level 2")).toBeEnabled();
  view.unmount();
  render(<Multimatch />);
  await open();
  expect(screen.getByText(/Level 2/)).toBeVisible();
  place("A", "both");
  click("Submit");
  click("Try again");
  expect(bucket("A").getByText("both")).toBeDisabled();
  place("B", "both");
  click("Submit");
  click("Next level 3");
  expect(screen.getByText(/Level 3/)).toHaveTextContent("1 wk");
  for (let win = 3; win <= 6; win++) {
    place("A", "both");
    place("B", "both");
    click("Submit");
    click(win < 6 ? "Next level " + (win + 1) : "Play again");
  }
  expect(screen.getByText("6/6")).toHaveAttribute("data-full", "true");
  expect(screen.getByText(/Level 6/)).toHaveTextContent("1 wk");
});

test("an existing perfect score earns the next level once without extending the streak", () => {
  const legacy = { ...newProgress(lesson), progressionVersion: undefined, stars: 1, history: [3], streak: 1, week: weekOf() };
  localStorage.setItem(storageKey, JSON.stringify({ [activityId(lesson)]: legacy }));
  const upgraded = loadRecords();
  expect(upgraded[activityId(lesson)]).toMatchObject({ level: 3, streak: 1, stars: 2 });
  localStorage.setItem(storageKey, JSON.stringify(upgraded));
  expect(loadRecords()).toEqual(upgraded);
});

test("counts consecutive local weeks once each and resets after a missed week", () => {
  const monday = weekOf(new Date(2026, 11, 7));
  expect(weekOf(new Date(2026, 11, 13, 23))).toBe(monday);
  expect(weekOf(new Date(2026, 11, 14))).toBe(monday + 1);
  const first = recordScore(newProgress(lesson), 3, monday);
  expect(recordScore(first, 3, monday).streak).toBe(1);
  const second = recordScore(first, 3, monday + 1);
  expect(second.streak).toBe(2);
  expect(currentStreak(second, monday + 3)).toBe(0);
  expect(recordScore(second, 3, monday + 3).streak).toBe(1);
  expect(shuffled([1, 2])).toEqual([2, 1]);
});

test("word bank hints and retry behavior follow the level", async () => {
  const file = new File([await encodeActivity(lesson)], "weather.mm");
  const id = activityId(await readActivity(file));
  for (const level of [2, 3, 4, 5, 6]) {
    localStorage.setItem(storageKey, JSON.stringify({ [id]: { ...newProgress(lesson), level } }));
    const view = render(<Multimatch />);
    fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [file] } });
    await screen.findByRole("heading", { name: lesson.title });
    place("Rain", "heavy rain");
    place("Snow", "heavy rain");
    click("Submit");
    fireEvent.click(screen.getByRole("region", { name: "Snow" }));
    expect(button("heavy rain")).toHaveAttribute("data-highlighted", String(level <= 4));
    expect(button("heavy rain").hasAttribute("aria-describedby")).toBe(level <= 3);
    expect(button(level === 2 ? "heavy rain in Snow, incorrect" : "heavy rain in Snow")).toBeDisabled();
    expect(bucket("Snow").queryAllByTitle("Incorrect")).toHaveLength(level === 2 ? 2 : level <= 4 ? 1 : 0);
    click("Try again");
    fireEvent.click(screen.getByRole("region", { name: "Snow" }));
    expect(button("heavy rain").hasAttribute("aria-describedby")).toBe(level <= 3);
    expect(!!bucket("Rain").queryByText("heavy rain")).toBe(level <= 3);
    expect(bucket("Snow").queryByText("heavy rain")).not.toBeInTheDocument();
    view.unmount();
  }
});

test("re-upload preserves placements, graded results and retry locks without recording extra attempts", async () => {
  const bytes = await encodeActivity(lesson);
  function upload(name: string) {
    fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [new File([bytes], name)] } });
  }
  const view = render(<Multimatch />);
  upload("first.mm");
  await screen.findByRole("heading", { name: lesson.title });
  place("Rain", "heavy rain");
  upload("copy.mm");
  await screen.findByText(/already open/);
  expect(bucket("Rain").getByText("heavy rain")).toBeVisible();
  click("Submit");
  view.unmount();
  render(<Multimatch />);
  upload("renamed.mm");
  await screen.findByRole("button", { name: "Try again" });
  checkStats(1);
  click("Try again");
  place("Snow", "wet snow");
  click("Multimatch home");
  upload("again.mm");
  await screen.findByRole("heading", { name: lesson.title });
  expect(bucket("Rain").getByText("heavy rain")).toBeDisabled();
  expect(bucket("Snow").getByText("wet snow")).toBeEnabled();
  expect(Object.values(loadRecords()).map(record => record.history)).toEqual([[1]]);
});

test("an older encrypted file gets a stable UUID and keeps its pre-UUID record", async () => {
  const bytes = Uint8Array.from(atob("iU1NAcbjNVYSme+NJPYI/Qa/JGMFdRbrcTAVCByBcCh0JqkzpQSiPdR73iCq0HjnwggzTx4m/lkC5sH+XvN2oLhEEfxaPjrmPgHt7NsBn0rEqCIKaPQw5GDoDZsO3b8uA0/AG5jYJb6EQO12U8mewvShRPuLHDcef1QPJudB0WecSs9ryp28PxCeylWwAeKnvaA="), c => c.charCodeAt(0));
  const file = new File([bytes], "legacy.mm");
  const activity = await readActivity(file);
  expect(activity.uuid).toBe((await readActivity(new File([bytes], "copy.mm"))).uuid);
  const oldKey = activityId({ ...activity, uuid: undefined });
  const saved = recordScore(newProgress(activity), 2);
  localStorage.setItem(storageKey, JSON.stringify({ [oldKey]: saved }));
  render(<Multimatch />);
  fireEvent.change(screen.getByLabelText("Multimatch file"), { target: { files: [file] } });
  await screen.findByRole("heading", { name: "Old lesson" });
  expect(screen.getByText(/Level 2/)).toBeVisible();
  expect(Object.keys(loadRecords())).toEqual([activityId(activity)]);
});

test("records show saved progress and return to the same board", async () => {
  render(<Multimatch />);
  click("Try sample MM");
  place(excel, ".csv", ".xlsx", ".txt");
  click("Submit");
  fireEvent.click(screen.getByRole("link", { name: "Records" }));
  await screen.findByRole("heading", { name: "Records" });
  expect(screen.getByText("Match the file types")).toBeVisible();
  expect(screen.queryByText(/^Score\s/)).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Last five scores/ })).toHaveAccessibleName(/1 of 3/);
  click("← Back");
  expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
  checkStats(1);
});

test("editing, inserting and removing rows and deleting a middle bucket preserve remaining matches", async () => {
  render(<Multimatch />);
  await openCreator();
  const fill = (name: string, value: string) => fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
  fill("Bucket 1", "Fruit");
  fill("Bucket 2", "Unused");
  fill("Bucket 3", "Red");
  fill("Item 1", "apple");
  for (const name of ["apple in Fruit", "apple in Red"]) fireEvent.click(screen.getByRole("checkbox", { name }));
  fill("Item 1", "red apple");
  click("Add row after 1");
  fill("Item 2", "pear");
  click("Remove row 2");
  click("Delete bucket 2");
  expect(screen.getByRole("textbox", { name: "Bucket 2" })).toHaveValue("Red");
  expect(screen.getByRole("checkbox", { name: "red apple in Red" })).toBeChecked();
  click("Start activity");
  place("Fruit", "red apple");
  place("Red", "red apple");
  click("Submit");
  expect(feedback()).toHaveTextContent("Perfect score");
});

test("charts use two to four evenly spaced ticks ending at the bucket count", () => {
  const scales = [[2, 1], [3, 2, 1], [4, 3, 2, 1], [5, 3, 1], [6, 4, 2],
    [7, 5, 3, 1], [8, 6, 4, 2], [9, 6, 3], [10, 7, 4, 1]];
  scales.forEach((ticks, i) => expect(scoreTicks(i + 2)).toEqual(ticks));
});

test("Monday archives each week before resetting, including missed weeks", () => {
  const first = recordScore(newProgress(lesson), 3, 100);
  const second = recordScore(newProgress(lesson), 1, 101);
  const records = refreshWeeks({ first, second }, 103);
  expect(records.first.weeks).toEqual([
    { week: 100, award: "yellow", level: 2, history: [3] },
    { week: 101, award: "none", level: 1, history: [] },
    { week: 102, award: "none", level: 1, history: [] },
  ]);
  expect(records.second.weeks[0].award).toBe("none");
  expect(refreshWeeks(records, 103)).toBe(records);
  expect(records.first).toMatchObject({ level: 1, stars: 0, week: 100, history: [0] });
  expect(recordScore(first, 3, 101)).toMatchObject({ history: [0, 3], level: 2, stars: 1, streak: 2 });
  const afterYear = refreshWeeks(records, 152).first;
  expect(afterYear.weeks).toHaveLength(52);
  expect(afterYear.weeks[0].week).toBe(100);
  const later = refreshWeeks({ afterYear }, 153).afterYear;
  expect(later.weeks).toHaveLength(52);
  expect(later.weeks[0].week).toBe(101);
  expect(later.weeks[51].week).toBe(152);
});

test("orange requires completing Level 6 and purple takes priority for five perfect scores in a row", () => {
  let record = newProgress(lesson);
  for (let i = 0; i < 4; i++) record = recordScore(record, 3, 100);
  record = recordScore(record, 2, 100);
  record = recordScore(record, 3, 100);
  expect(record.level).toBe(6);
  expect(refreshWeeks({ record }, 101).record.weeks[0].award).toBe("yellow");
  const partial = recordScore(record, 2, 100);
  expect(refreshWeeks({ partial }, 101).partial.weeks[0].award).toBe("yellow");
  const completed = recordScore(partial, 3, 100);
  const reset = refreshWeeks({ completed }, 101).completed;
  expect(reset.weeks[0].award).toBe("orange");
  expect(reset.completedMaster).toBe(false);
  for (let i = 0; i < 4; i++) record = recordScore(record, 3, 100);
  expect(refreshWeeks({ record }, 101).record.weeks[0].award).toBe("purple");
  record = recordScore(record, 2, 100);
  expect(refreshWeeks({ record }, 101).record.weeks[0].award).toBe("orange");
});

test("older weekly badges switch colors exactly once without changing the level", () => {
  const weeks = ["orange", "purple", "yellow"].map((award, i) => ({
    award, week: weekOf() - 3 + i, level: 6, history: [3],
  }));
  const old = { ...newProgress(lesson), progressionVersion: 3, level: 4, weeks };
  localStorage.setItem(storageKey, JSON.stringify({ "mm-old": old }));
  const migrated = loadRecords();
  expect(migrated["mm-old"].weeks.map(w => w.award)).toEqual(["purple", "orange", "yellow"]);
  expect(migrated["mm-old"].level).toBe(4);
  localStorage.setItem(storageKey, JSON.stringify(migrated));
  expect(loadRecords()).toEqual(migrated);
});

test("Mythic Rare requires all five recent scores to be perfect for that activity", () => {
  const week = weekOf();
  let record = { ...newProgress(lesson), total: 10 };
  for (let i = 0; i < 4; i++) record = recordScore(record, 10, week);
  expect(isMythic(record)).toBe(false);
  record = recordScore(record, 10, week);
  expect(isMythic(record)).toBe(true);
  expect(isMythic(recordScore(record, 9, week))).toBe(false);
  const rolled = refreshWeeks({ record }, week + 1).record;
  expect(rolled.history).toEqual([0]);
  expect(rolled.stars).toBe(0);
  expect(rolled.weeks[0].history).toEqual([10, 10, 10, 10, 10]);
  expect(isMythic(rolled)).toBe(false);
});

test("history starts with each activity's latest submission and dates the gaps between wins", async () => {
  const now = weekOf();
  const older = recordScore(newProgress(lesson), 3, now - 2);
  const first = recordScore(newProgress(fileTypes), 3, now - 2);
  const latest = recordScore(recordScore(first, 3, now), 3, now);
  localStorage.setItem(storageKey, JSON.stringify({ "mm-old": older, "mm-new": latest }));
  render(<Multimatch />);
  fireEvent.click(screen.getByRole("link", { name: "Records" }));
  await screen.findByRole("heading", { name: "Records" });
  const slots = (title: string) => within(screen.getByText(title).closest("section")).getAllByRole("button", { name: /Week of/ });
  const recent = slots(fileTypes.title);
  const past = slots(lesson.title);
  expect(recent.slice(0, 4).map(b => b.textContent)).toEqual(["★", "–", "★", "·"]);
  expect(past.slice(0, 2).map(b => b.textContent)).toEqual(["★", "·"]);
  expect(past[0].title).toEqual(recent[2].title);
  for (const slot of recent.slice(0, 4)) {
    expect(slot.title).toMatch(/^Week of [A-Za-z]+ \d+, \d{4}$/);
  }
  fireEvent.mouseEnter(recent[1]);
  expect(screen.queryByText(recent[1].title)).toBeNull();
  click("← Back");
  await screen.findByRole("button", { name: "Try sample MM" });
});

test("a saved Mythic Rare score moves from the board to Records on Monday", async () => {
  const sample = { ...newProgress(fileTypes), level: 6, history: [3, 3, 3, 3, 3], stars: 6, historyWeek: weekOf() };
  const key = activityId(fileTypes);
  localStorage.setItem(storageKey, JSON.stringify({ [key]: sample }));
  const view = render(<Multimatch />);
  click("Try sample MM");
  expect(screen.getByText("6/6")).toHaveAttribute("data-mythic", "true");
  view.unmount();
  localStorage.setItem(storageKey, JSON.stringify({ [key]: { ...sample, historyWeek: weekOf() - 1 } }));
  render(<Multimatch />);
  click("Try sample MM");
  expect(screen.getByText("0/6")).toHaveAttribute("data-mythic", "false");
  expect(loadRecords()[key].history).toEqual([0]);
  fireEvent.click(screen.getByRole("link", { name: "Records" }));
  await screen.findByRole("heading", { name: "Records" });
  expect(screen.getAllByRole("button", { name: /Week of/ })).toHaveLength(52);
  expect(screen.getAllByRole("button", { name: /Week of/ })[0]).toHaveTextContent("★");
  expect(screen.getAllByRole("button", { name: /Week of/ })[0]).toHaveAttribute("data-award", "purple");
  expect(loadRecords()[key].weeks[0].award).toBe("purple");
  click("← Back");
  await screen.findByRole("button", { name: "Submit" });
});

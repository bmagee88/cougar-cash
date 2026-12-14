import React, { useEffect, useRef, useState } from "react";
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin,
  useDraggable, useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import { Progress, activityId, currentStreak, weeklyAward, weekOf, levels, loadRecords, newProgress, recordScore, reconnectRecord, refreshWeeks, restoreRound, saveRound, scoreTicks, shuffled, storageKey } from "./progress";
import Tooltip from "@mui/material/Tooltip";
import DarkModeRounded from "@mui/icons-material/DarkModeRounded";
import LightModeRounded from "@mui/icons-material/LightModeRounded";
import BarChartRounded from "@mui/icons-material/BarChartRounded";
import AddRounded from "@mui/icons-material/AddRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import CancelRounded from "@mui/icons-material/CancelRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import DragIndicatorRounded from "@mui/icons-material/DragIndicatorRounded";
import FolderOpenRounded from "@mui/icons-material/FolderOpenRounded";
import LockOutlined from "@mui/icons-material/LockOutlined";
import HelpOutlineRounded from "@mui/icons-material/HelpOutlineRounded";
import LayersRounded from "@mui/icons-material/LayersRounded";
import RepeatRounded from "@mui/icons-material/RepeatRounded";
import RestartAltRounded from "@mui/icons-material/RestartAltRounded";
import TouchAppRounded from "@mui/icons-material/TouchAppRounded";
import { Activity, Bucket, BucketResult, fileTypes, grade } from "./activity";
import { BrandMark, EmptyFolder, FileMark, MultiMatchIllustration, ProgramMark } from "./Artwork";
import { ActivityEditor, HowToPlay, TeacherAccess } from "./Dialogs";
import { packActivity, readActivity, unpackActivity } from "./mmFile";
import "@fontsource-variable/nunito";
import "./Mutimatch.css";

function BankItem({ item, files, selected, highlighted, mistake, disabled, onSelect }: {
  highlighted: boolean; mistake: string | null;
  item: string; files: boolean; selected: boolean; disabled: boolean; onSelect: () => void;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: item, disabled });
  const mistakeId = React.useId();
  return (
    <button ref={setNodeRef} className="mm-item" disabled={disabled} aria-pressed={selected}
      aria-describedby={mistake ? mistakeId : undefined}
      data-highlighted={highlighted} data-dragging={isDragging} onClick={onSelect} {...listeners}>
      <DragIndicatorRounded className="mm-grip" />
      {mistake && <CancelRounded className="mm-mistake" aria-hidden="true" />}
      {mistake && <span hidden id={mistakeId}>Previously incorrect in {mistake}</span>}
      {files && <FileMark item={item} />}
      {item}
    </button>
  );
}

function Mark({ correct }: { correct: boolean }) {
  return correct
    ? <CheckCircleRounded className="mm-good" titleAccess="Correct" />
    : <CancelRounded className="mm-bad" titleAccess="Incorrect" />;
}

function ProgramBucket({ bucket, index, items, result, reviewing, level, target, finished, inspecting, onInspect, onPlace, onRemove }: {
  inspecting: boolean; onInspect?: () => void;
  bucket: Bucket; index: number; items: string[]; result?: BucketResult; level: number; reviewing: boolean; target: string | null;
  finished: boolean; onPlace: () => void; onRemove: (item: string) => void;
}) {
  const { name, answers, program } = bucket;
  const locked = reviewing || result?.solved;
  const { setNodeRef, isOver } = useDroppable({ id: index, disabled: locked });
  const noun = program ? "files" : "items";
  const duplicate = target && items.includes(target);
  const missing = reviewing && level <= 2 ? result.missing : [];
  return (
    <section ref={setNodeRef} className={`mm-bucket mm-color-${index % 5}`} aria-label={name}
      data-inspecting={onInspect && inspecting} onClick={onInspect}
      data-hover={isOver} data-ready={!!target && !locked && !duplicate}>
      <div className="mm-bucket-head">
        <ProgramMark program={program} index={index} />
        <h2 title={name}>
          {onInspect ? <button type="button" aria-pressed={inspecting} aria-label={`Highlight words in ${name}`}>{name}</button> : name}
        </h2>
        {(finished || (locked && level < 5)) && <Mark correct={result.solved} />}
        {level < 6 && <span className="mm-count">{items.length}{level < 5 && " / " + answers.length}</span>}
      </div>
      {!locked && target && (
        <button className="mm-zone-button" onClick={onPlace} aria-label={`Add ${target} to ${name}`} />
      )}
      <div className="mm-zone">
        {items.length === 0 && !finished && (
          <div className="mm-empty">
            <EmptyFolder />
            {isOver ? "Release to add" : `Drop ${noun} here`}
          </div>
        )}
        {items.map(item => {
          const correct = reviewing && result?.correct.includes(item);
          const good = correct && (level <= 2 || finished);
          const tip = correct ? bucket.tooltips?.[item] : undefined;
          const mark = good ? "correct" : reviewing && level <= 2 && result?.incorrect.includes(item) ? "incorrect" : undefined;
          const label = locked ? `${item} in ${name}` : `Remove ${item} from ${name}`;
          const chip = (
            <button key={item} className="mm-placed" disabled={locked || !!target}
              data-result={mark} aria-label={mark ? `${label}, ${mark}` : label}
              onClick={() => onRemove(item)}>
              {mark ? <Mark correct={good} /> : program && <FileMark item={item} />}
              {item}
              {!locked && <CloseRounded className="mm-remove" />}
            </button>
          );
          if (typeof tip !== "string") return chip;
          return (
            <Tooltip key={item} arrow describeChild enterDelay={2000} enterNextDelay={2000} enterTouchDelay={2000}
              title={<div className="mm-explanations">{tip}</div>}>
              <span className="mm-explained" tabIndex={0}>{chip}</span>
            </Tooltip>
          );
        })}
        {missing.length > 0 && (
          <p className="mm-missing">
            {missing.length} missing
          </p>
        )}
      </div>
    </section>
  );
}

function ProgressChart({ progress }: { progress: Progress }) {
  const { history, total, stars } = progress;
  const award = weeklyAward(progress);
  const label = history.length ? history.map(n => n + " of " + total).join(", ") : "No scores yet";
  return (
    <div className="mm-stats">
      <div className="mm-chart" role="img" aria-label={"Last five scores, oldest first. " + label} title={label}>
        <div className="mm-axis" aria-hidden="true">
          {scoreTicks(total).map(tick => (
            <span key={tick} style={{ bottom: (tick / total) * 100 + "%" }}>{tick}</span>
          ))}
        </div>
        <div className="mm-bars">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} title={history[i] == null ? "No score yet" : history[i] + " / " + total}>
              {history[i] != null && <i style={{ height: (history[i] / total) * 100 + "%" }} />}
            </div>
          ))}
        </div>
      </div>
      <span className="mm-stars" data-full={award === "orange" || award === "purple"} data-mythic={award === "purple"}
        title={award === "purple" ? "Mythic Rare · Five perfect scores in a row" : award === "orange" ? "Level " + levels.length + " completed" : "Earn one star for every perfect score"}>
        <span className="mm-score-star" aria-hidden="true">★</span>{stars}/{levels.length}
      </span>
    </div>
  );
}

function weekDate(week: number) {
  return new Date((week * 7 - 3) * 86400000).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}

function WeeklyHistory({ record }: { record: Progress }) {
  const current = record.historyWeek ?? weekOf();
  const weeks = record.weeks ?? [];
  const archive = new Map(weeks.map(entry => [entry.week, entry]));
  // Older saves have no submission date. A lone zero after rollover is a reset.
  const latest = record.lastSubmissionWeek ?? [...weeks].reverse().find(entry =>
    entry.award !== "none" || entry.history.length > 1 || entry.history[0] > 0)?.week;
  const submitted = latest === current || record.history.length > 1 || record.history[0] > 0 || record.stars > 0;
  if (submitted) {
    archive.set(current, { week: current, award: weeklyAward(record), level: record.level, history: record.history });
  }
  const newest = submitted ? current : latest != null && archive.has(latest) ? latest : weeks[weeks.length - 1]?.week ?? current;
  return (
    <div className="mm-archive">
      <strong className="mm-archive-title">History</strong>
      <div className="mm-week-grid">
        {Array.from({ length: 52 }, (_, i) => {
          const week = newest - i;
          const entry = archive.get(week);
          const award = entry?.award ?? "none";
          const date = "Week of " + weekDate(week);
          return (
            <button key={week} type="button" title={date} aria-label={date} data-award={award}>
              {award !== "none" ? "★" : entry && week < current ? "–" : "·"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const themeKey = "mutimatch.theme";

function useThemePreference() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem(themeKey);
      if (saved) return saved === "dark";
    } catch { /* Fall back to the device preference. */ }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });
  function toggle() {
    setDark(!dark);
    try { localStorage.setItem(themeKey, dark ? "light" : "dark"); }
    catch { /* The switch still works when storage is blocked. */ }
  }
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  const button = (
    <button type="button" className="mm-theme" aria-label={label} title={label} onClick={toggle}>
      {dark ? <LightModeRounded /> : <DarkModeRounded />}
    </button>
  );
  return { dark, button };
}

function Records({ data, back, theme }: {
  data: Record<string, Progress>; back: () => void; theme: ReturnType<typeof useThemePreference>;
}) {
  return (
    <div className="mm-app mm-records" data-dark={theme.dark}>
      <header className="mm-header"><div className="mm-wrap mm-toolbar">
        <div className="mm-brand"><BrandMark />Mutimatch</div>
        {theme.button}
        <button className="mm-create" onClick={back}>← Back</button>
      </div></header>
      <main className="mm-wrap">
        <h1>Records</h1>
        <p>Each activity shows up to 52 weeks, newest first. Hover over a slot to see its date.</p>
        <div className="mm-legend">
          <span>★</span> Completed week
          <span>–</span> Missed week
          <span>·</span> No record yet
        </div>
        {!Object.keys(data).length && <p>Open an activity to see it here.</p>}
        {Object.entries(data).reverse().map(([id, record]) => (
          <section key={id}>
            <div><h2>{record.title}</h2></div>
            <span>🔥 {currentStreak(record)} {currentStreak(record) === 1 ? "week" : "weeks"}</span>
            <ProgressChart progress={record} />
            <WeeklyHistory record={record} />
          </section>
        ))}
      </main>
    </div>
  );
}

const orderKey = "mutimatch.lastOrder";

function startingOrder(activity: Activity | null, id: string, resume: ReturnType<typeof restoreRound>) {
  if (!activity) return { bank: [], order: [] };
  let bank = resume?.bank ?? activity.bank;
  let order = resume?.order ?? activity.buckets.map((_, i) => i);
  // The sample and completed rounds have no saved board. Avoid repeating their last layout too.
  if (!resume) {
    try {
      const last = JSON.parse(sessionStorage.getItem(orderKey) || "null");
      if (last?.id === id) {
        const valid = (indices: number[], size: number) => Array.isArray(indices) &&
          indices.length === size && new Set(indices).size === size &&
          indices.every(i => Number.isInteger(i) && i >= 0 && i < size);
        if (valid(last.bank, bank.length)) bank = last.bank.map((i: number) => activity.bank[i]);
        if (valid(last.order, order.length)) order = last.order;
      }
    } catch { /* Shuffle the original lists when storage is unavailable. */ }
  }
  return { bank: shuffled(bank), order: shuffled(order) };
}

function Board({ activity, onChange, records, save, showRecords, theme }: {
  theme: ReturnType<typeof useThemePreference>;
  activity: Activity | null; onChange: (next: Activity | null) => void;
  records: Record<string, Progress>; save: (id: string, progress: Progress) => void;
  showRecords: boolean;
}) {
  const buckets = React.useMemo(() => activity?.buckets ?? [], [activity]);
  const id = React.useMemo(() => activity ? activityId(activity) : "", [activity]);
  const progress = activity && (records[id] || newProgress(activity));
  const level = progress?.level ?? 1;
  const [resume] = useState(() => restoreRound(activity, level));
  const [{ bank, order }, setLayout] = useState(() => startingOrder(activity, id, resume));
  useEffect(() => {
    if (!activity) return;
    try {
      const indices = new Map(activity.bank.map((item, i) => [item, i]));
      sessionStorage.setItem(orderKey, JSON.stringify({ id, bank: bank.map(item => indices.get(item)), order }));
    } catch { /* Shuffling still works without session storage. */ }
  }, [activity, id, bank, order]);
  const [roundLevel, setRoundLevel] = useState(level);
  const files = buckets.every(bucket => bucket.program);
  const [placements, setPlacements] = useState<string[][]>(() => resume?.placements ?? buckets.map(() => []));
  const [results, setResults] = useState<BucketResult[] | null>(resume?.results ?? null);
  const [reviewing, setReviewing] = useState(resume?.reviewing ?? false);

  const [selected, setSelected] = useState<string | null>(null);
  const showMistakes = roundLevel <= 3;
  const canHighlight = roundLevel <= 4;
  const [mistakes, setMistakes] = useState<string[][]>(resume?.mistakes ?? []);
  const [inspectedBucket, setInspectedBucket] = useState<number | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"help" | "teacher" | "editor" | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState("");
  const [opening, setOpening] = useState(false);
  const [dropReady, setDropReady] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  // Reset the open board as well as the stored record when Monday arrives.
  const boardWeek = progress?.historyWeek ?? weekOf();
  const previousWeek = useRef(boardWeek);
  useEffect(() => {
    if (!activity?.uuid || previousWeek.current !== boardWeek) return;
    // A win already saved the unlocked level. Don't replay the winning answers.
    const won = reviewing && results?.every(result => result.solved);
    saveRound(activity, won ? null : {
      week: boardWeek, level, bank, order, placements, reviewing, mistakes,
      locked: buckets.map((_, i) => !!results?.[i].solved),
    });
  }, [activity, boardWeek, level, bank, order, placements, reviewing, mistakes, results, buckets]);
  useEffect(() => {
    if (previousWeek.current === boardWeek) return;
    previousWeek.current = boardWeek;
    setRoundLevel(1);
    setMistakes([]);
    setInspectedBucket(null);
    setPlacements(buckets.map(() => []));
    setResults(null);
    setReviewing(false);
    setSelected(null);
    setDragging(null);
    setNotice("");
  }, [boardWeek, buckets]);
  const score = results?.filter(result => result.solved).length || 0;
  const finished = reviewing && score === buckets.length;
  const nextLevel = finished && level > roundLevel;
  const target = dragging || selected;
  const itemType = files ? "file" : "word";
  const groupType = files ? "program" : "bucket";

  async function openFile(file?: File) {
    if (!file || opening) return;
    setOpening(true);
    setFileError("");
    try {
      const next = await readActivity(file);
      if (next.uuid === activity?.uuid && next.title === activity.title &&
        JSON.stringify(next.buckets) === JSON.stringify(buckets) &&
        JSON.stringify(next.bank) === JSON.stringify(activity.bank)) {
        setNotice("This activity is already open. Your progress is unchanged.");
        return;
      }
      onChange(next);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "Couldn’t open this .mm file.");
    } finally {
      setOpening(false);
    }
  }

  function edit(next: string[][]) {
    setReviewing(false);
    setPlacements(next);
    setNotice("");
  }

  function place(index: number, item: string) {
    if (reviewing || results?.[index].solved) return;
    if (placements[index].includes(item)) {
      setNotice(`${item} is already in ${buckets[index].name}.`);
      setSelected(null);
      return;
    }
    edit(placements.map((list, i) => i === index ? [...list, item] : list));
    setSelected(null);
  }

  function submit() {
    setSelected(null);
    if (reviewing) {
      const reset = finished || level >= 4;
      setRoundLevel(level);
      if (finished) setMistakes([]);
      setLayout({ order: shuffled(order), bank: shuffled(bank) });
      const keep = reset ? null : results.map(r => level <= 2 || r.solved ? r.correct : []);
      edit(keep ?? buckets.map(() => []));
      if (reset) setResults(null);
    } else if (!placements.some(list => list.length)) {
      setNotice(`Place at least one ${itemType} before submitting.`);
      return;
    } else {
      const next = grade(activity, placements);
      if (showMistakes) {
        setMistakes(previous => next.map((result, i) =>
          Array.from(new Set([...(previous[i] ?? []), ...result.incorrect]))));
      }
      setResults(next);
      setReviewing(true);
      save(id, recordScore(progress, next.filter(result => result.solved).length));
    }
    setNotice("");
  }

  let message = showMistakes ? "Click a bucket to see its words and past mistakes."
    : canHighlight ? "Click a bucket to highlight its words."
    : `You can also click a ${itemType}, then click a ${groupType}.`;
  if (reviewing) message = levels[level - 1].rule;
  if (target) message = `Choose a ${groupType} for ${target}.`;
  if (finished) message = "Perfect score! You found every match.";
  if (nextLevel) message = "Perfect score! Level " + level + " unlocked.";
  if (showRecords) return <Records theme={theme} data={records} back={() => { window.location.hash = ""; }} />;

  return (
    <div className="mm-app" data-dark={theme.dark} data-size={buckets.length} data-dense={buckets.length > 4 || bank.length > 10}
      onClickCapture={event => {
        if (!(event.target as Element).closest(".mm-bucket")) setInspectedBucket(null);
      }}
      onDragOver={event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      if (!dialog) setDropReady(true);
    }} onDragLeave={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropReady(false);
    }} onDrop={event => {
      event.preventDefault();
      setDropReady(false);
      if (dialog) return;
      if (event.dataTransfer.files.length !== 1) setFileError("Drop one .mm file at a time.");
      else openFile(event.dataTransfer.files[0]);
    }} onKeyDown={event => {
      if (event.key === "Escape") { setSelected(null); setNotice(""); }
    }}>
      <header className="mm-header">
        <div className="mm-wrap mm-toolbar">
          <button className="mm-brand" disabled={!activity} aria-label="Mutimatch home" onClick={() => onChange(null)}><BrandMark />Mutimatch</button>
          <a href="#records" className="mm-create mm-record-link"><BarChartRounded />Records</a>
          {activity && <ProgressChart progress={progress} />}
          <input hidden type="file" accept=".mm" ref={picker} aria-label="Mutimatch file"
            onChange={event => {
              openFile(event.target.files?.[0]);
              event.target.value = "";
            }} />
          {activity && <button className="mm-create mm-load" disabled={opening} onClick={() => picker.current?.click()}>
            <FolderOpenRounded />{opening ? "Opening…" : "Load .mm"}
          </button>}
          <button className="mm-create" aria-label={files ? "Create activity" : "Teacher edit"}
            onClick={() => setDialog(files ? "editor" : "teacher")}>
            {files ? <><AddRounded />Create<span>activity</span></> : <><LockOutlined />Teacher<span>edit</span></>}
          </button>
          {theme.button}
          <button className="mm-help" aria-label="How to play" title="How to play" onClick={() => setDialog("help")}>
            <HelpOutlineRounded />
          </button>
        </div>
      </header>
      {dropReady && <div className="mm-drop"><span><FolderOpenRounded />Drop a .mm file to play</span></div>}
      <main className={activity ? "mm-wrap mm-board" : "mm-wrap mm-start"}>
        {fileError && (
          <div className="mm-file-error" role="alert">
            <CancelRounded />{fileError}
            <button aria-label="Dismiss file error" onClick={() => setFileError("")}><CloseRounded /></button>
          </div>
        )}
        {!activity ? (
          <section className="mm-welcome">
            <MultiMatchIllustration />
            <h1>Ready to match?</h1>
            <p>Drop a .mm file here or choose an activity below.</p>
            <div>
              <button className="mm-primary" disabled={opening} onClick={() => picker.current?.click()}>
                <FolderOpenRounded />{opening ? "Opening…" : "Load .mm file"}
              </button>
              <button className="mm-secondary" onClick={() => onChange(fileTypes)}>Try sample MM <ArrowForwardRounded /></button>
            </div>
          </section>
        ) : <>
        <div className="mm-intro">
          <div>
            <div className="mm-level" title={levels[level - 1].rule}>Level {level} · {levels[level - 1].name} <span>🔥 {currentStreak(progress)} wk</span></div>
            <h1 title={activity.title}>{activity.title}</h1>
            <p>{files ? "Drag each file type to every program that can open it." :
              "Drag each word or phrase to every bucket it belongs in."}</p>
          </div>
          <MultiMatchIllustration />
        </div>
        <DndContext sensors={sensors} collisionDetection={pointerWithin}
          onDragStart={({ active }) => { setDragging(String(active.id)); setSelected(null); setNotice(""); }}
          onDragCancel={() => setDragging(null)}
          onDragEnd={({ active, over }) => {
            setDragging(null);
            if (over) place(Number(over.id), String(active.id));
          }}>
          <section className="mm-bank" aria-label="Word bank">
            <div className="mm-bank-head">
              <h2><LayersRounded />Word bank</h2>
              <span><RepeatRounded />{files ? "Files" : "Items"} can be used more than once</span>
            </div>
            <div className={`mm-items${files ? " mm-files" : ""}`}>
              {bank.map(item => (
                <BankItem key={item} item={item} files={files} disabled={reviewing}
                  selected={selected === item}
                  mistake={showMistakes && inspectedBucket !== null && mistakes[inspectedBucket]?.includes(item) ? buckets[inspectedBucket].name : null}
                  highlighted={canHighlight && inspectedBucket !== null && placements[inspectedBucket].includes(item)}
                  onSelect={() => { setNotice(""); setSelected(selected === item ? null : item); }} />
              ))}
            </div>
          </section>
          <div className="mm-buckets" style={{ "--columns": buckets.length <= 4 ? buckets.length : Math.ceil(buckets.length / 2) } as React.CSSProperties}>
            {order.map(index => (
              <ProgramBucket level={roundLevel} key={buckets[index].name} bucket={buckets[index]} index={index} items={placements[index]}
                inspecting={inspectedBucket === index} onInspect={canHighlight ? () => setInspectedBucket(index) : undefined}
                result={results?.[index]} reviewing={reviewing} target={target} finished={finished}
                onPlace={() => selected && place(index, selected)}
                onRemove={item => {
                  setSelected(null);
                  edit(placements.map((list, i) => i === index ? list.filter(value => value !== item) : list));
                }} />
            ))}
          </div>
          <DragOverlay dropAnimation={null}>
            {dragging && <div className="mm-item mm-floating">{files && <FileMark item={dragging} />}{dragging}</div>}
          </DragOverlay>
        </DndContext>
        <div className="mm-actions">
          <p data-active={!!notice || reviewing} role="status" aria-label="Activity feedback">
            {finished ? <Mark correct /> : <TouchAppRounded />}
            {reviewing && <strong className="mm-result-score">Score {score} / {buckets.length}</strong>}
            <span>{notice || message}</span>
          </p>
          {!reviewing && (
            <button className="mm-secondary" onClick={() => {
              setSelected(null);
              edit(placements.map((list, i) => results?.[i].solved ? list : []));
            }} disabled={!placements.some((list, i) => list.length && !results?.[i].solved)}>
              <RestartAltRounded />{score ? "Clear unsolved" : "Clear all"}
            </button>
          )}
          <button className="mm-primary" onClick={submit}>
            {nextLevel ? "Next level " + level : finished ? "Play again" : reviewing ? "Try again" : "Submit"}
            {reviewing ? <RestartAltRounded /> : <ArrowForwardRounded />}
          </button>
        </div>
        </>}
      </main>
      {dialog === "help" && <HowToPlay files={!!activity && files} close={() => setDialog(null)} />}
      {dialog === "teacher" && <TeacherAccess close={() => setDialog(null)} unlock={() => setDialog("editor")} />}
      {dialog === "editor" && (
        <ActivityEditor initial={files ? undefined : activity} close={() => setDialog(null)} start={onChange} />
      )}
    </div>
  );
}

const tabKey = "mutimatch.active";

export default function Mutimatch() {
  const theme = useThemePreference();
  const [records, setRecords] = useState(loadRecords);
  useEffect(() => {
    if (!Object.keys(records).length) return;
    try { localStorage.setItem(storageKey, JSON.stringify(records)); } catch { /* Keep session progress when storage is blocked. */ }
  }, [records]);
  useEffect(() => {
    let timer: number;
    function refresh() {
      setRecords(previous => refreshWeeks(previous));
      const now = new Date();
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 - (now.getDay() + 6) % 7);
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, monday.getTime() - now.getTime());
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [showRecords, setShowRecords] = useState(window.location.hash === "#records");
  useEffect(() => {
    const update = () => setShowRecords(window.location.hash === "#records");
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  function save(id: string, progress: Progress) {
    setRecords(previous => ({ ...previous, [id]: progress }));
  }
  const [{ activity, round }, setRound] = useState<{ activity: Activity | null; round: number }>({ activity: null, round: 0 });
  useEffect(() => {
    // A fresh visit still starts on the file picker, even in a duplicated tab.
    let cancelled = false;
    async function restore() {
      try {
        const navigation = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming;
        if (navigation?.type !== "reload") {
          sessionStorage.removeItem(tabKey);
          return;
        }
        const snapshot = sessionStorage.getItem(tabKey);
        if (!snapshot) return;
        const restored = snapshot === "sample" ? fileTypes : await unpackActivity(snapshot);
        if (!cancelled) setRound({ activity: restored, round: 1 });
      } catch { /* An unavailable snapshot leaves the file picker accessible. */ }
    }
    if (round === 0) restore();
    return () => { cancelled = true; };
  }, [round]);
  useEffect(() => {
    if (!round) return;
    let cancelled = false;
    async function remember() {
      try {
        if (!activity) {
          sessionStorage.removeItem(tabKey);
          return;
        }
        const snapshot = activity === fileTypes ? "sample" : await packActivity(activity);
        if (!cancelled) sessionStorage.setItem(tabKey, snapshot);
      } catch { /* Scores are saved separately without the activity file. */ }
    }
    remember();
    return () => { cancelled = true; };
  }, [activity, round]);
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Mutimatch";
    return () => { document.title = previousTitle; };
  }, []);
  function changeActivity(next: Activity | null) {
    if (next) setRecords(previous => {
      const linked = next.uuid ? reconnectRecord(previous, next) : previous;
      const id = activityId(next);
      return linked[id] ? linked : { ...linked, [id]: { ...newProgress(next), historyWeek: weekOf() } };
    });
    setRound({ activity: next, round: round + 1 });
  }
  return <Board theme={theme} records={records} save={save} showRecords={showRecords} key={round} activity={activity} onChange={changeActivity} />;
}

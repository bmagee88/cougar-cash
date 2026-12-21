import React, { useEffect, useRef, useState } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import FileDownloadRounded from "@mui/icons-material/FileDownloadRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import LockOutlined from "@mui/icons-material/LockOutlined";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import FileUploadRounded from "@mui/icons-material/FileUploadRounded";
import { Activity, activityError, fileTypes, maxBuckets, minBuckets } from "./activity";
import { levels } from "./progress";
import { aiTemplate, downloadActivity, readDraft } from "./mmFile";
import { verifyTeacherKey } from "./teacherKey";

function Dialog({ title, close, children, dismissOutside }: {
  title: string; close: () => void; children: React.ReactNode; dismissOutside?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className={dismissOutside ? "mm-dialog mm-editor" : "mm-dialog"} aria-labelledby="mm-title" ref={ref} onCancel={close}
      onClick={event => {
        if (!dismissOutside || event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      <div className="mm-dialog-head">
        <h2 id="mm-title">{title}</h2>
        <button aria-label="Close" onClick={close}><CloseRounded /></button>
      </div>
      {children}
    </dialog>
  );
}

export function HowToPlay({ close, files }: { close: () => void; files: boolean }) {
  return (
    <Dialog title="How to play" close={close}>
      <ol>
        <li>Drag an item to a bucket, or select the item and then the bucket. Use the same item in every bucket where it belongs.</li>
        <li>The numbers show how many items you placed and how many belong there. Select a placed item to remove it.</li>
        <li>After you submit, hover over a correct chip in a bucket for two seconds to see why it belongs there, if an explanation is available.</li>
        <li>Each complete bucket with no mistakes earns one point. Each perfect score unlocks the next level until you reach Level {levels.length}.</li>
        <li>Keep trying as often as you like. The five green bars show your latest scores, with the newest on the right. A full bar means every bucket is correct. Retrying shuffles the items and buckets.</li>
      </ol>
      <h3>Levels</h3>
      {levels.map(({ name, rule }, i) => <p key={name}><b>{i + 1}. {name}</b> {rule}</p>)}
      <p>Each Monday, Records saves one star for the week. Complete a level for yellow, complete Level {levels.length} for orange, or finish with five perfect scores in a row for Mythic Rare purple.</p>
      <p>Start each week at Level 1 with a score of zero. Complete the same activity perfectly each week to grow your 🔥 streak.</p>
      {files && <p>Use the standard desktop Open command. Word can convert a PDF when opening it. Inserting a picture or importing data into an existing document doesn’t count.</p>}
      <p>Use <b>Load .mm</b> or drop the file onto the board to resume this week’s progress in this browser. Teachers can choose <b>Teacher edit</b> and select their private key file to create or edit an activity.</p>
      <button className="mm-primary" onClick={close}>Got it</button>
    </Dialog>
  );
}

type EditorProps = {
  initial?: Activity; close: () => void; start: (activity: Activity) => void;
};

export function TeacherAccess({ close, unlock }: { close: () => void; unlock: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function check(file: File) {
    setChecking(true);
    setError("");
    try {
      const allowed = await verifyTeacherKey(file);
      if (!active.current) return;
      if (allowed) unlock();
      else setError("That key did not match. Choose your teacher .mmkey file.");
    } catch {
      setError("Could not verify the key. Use HTTPS or localhost and try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <Dialog title="Teacher edit" close={close} dismissOutside>
      <p>Select your private <b>.mmkey</b> file to create or edit an activity. The key stays on this device. Closing the editor locks it again.</p>
      <input hidden type="file" accept=".mmkey" ref={picker} aria-label="Teacher key file"
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) check(file);
        }} />
      {error && <p role="alert" className="mm-bad">{error}</p>}
      <div className="mm-dialog-actions">
        <button className="mm-secondary" onClick={close}>Cancel</button>
        <button className="mm-primary" disabled={checking} onClick={() => picker.current?.click()}>
          <LockOutlined />{checking ? "Checking…" : "Choose teacher key"}
        </button>
      </div>
    </Dialog>
  );
}

export function ActivityEditor({ initial, close, start }: EditorProps) {
  const [fresh, setFresh] = useState(!initial);
  return (
    <Dialog title={fresh ? "Create activity" : "Edit activity"} close={close} dismissOutside>
      {initial && (
        <div className="mm-editor-links">
          <button onClick={() => setFresh(!fresh)}>{fresh ? "Back to current activity" : "New activity"}</button>
          <button onClick={() => start(fileTypes)}>File example</button>
        </div>
      )}
      <EditorForm key={fresh ? "new" : "current"} initial={fresh ? undefined : initial} start={start} />
    </Dialog>
  );
}

function AiTools({ onLoad }: { onLoad: (activity: Activity) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const templateField = useRef<HTMLTextAreaElement>(null);
  const [manual, setManual] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("Paste the template into your AI, describe the activity, then load its .mma file here.");

  useEffect(() => {
    if (manual) templateField.current?.select();
  }, [manual]);

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(aiTemplate);
      setManual(false);
      setMessage("Copied! Paste into your AI and add your topic, grade level and any other instructions.");
    } catch {
      templateField.current?.select();
      setManual(true);
      setMessage("Copy the selected template, then paste it into your AI and add your instructions.");
    }
  }

  async function load(file: File) {
    setLoading(true);
    setError("");
    setManual(false);
    try {
      const draft = await readDraft(file);
      onLoad(draft);
      setMessage("Activity loaded. Review the answer key before playing or saving as .mm.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t open this .mma file.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mm-ai" aria-label="Create with AI">
      <div className="mm-ai-tools">
        <button type="button" onClick={copy}><ContentCopyRounded />Copy AI template</button>
        <button type="button" disabled={loading} onClick={() => picker.current?.click()}>
          <FileUploadRounded />{loading ? "Loading…" : "Load .mma"}
        </button>
        <input hidden ref={picker} type="file" accept=".mma" aria-label="AI activity file"
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) load(file);
          }} />
      </div>
      {error ? <p role="alert" className="mm-bad">{error}</p> : <p role="status">{message}</p>}
      {manual && <textarea ref={templateField} readOnly aria-label="AI template" rows={4} value={aiTemplate} />}
    </section>
  );
}

function previewRows(activity?: Activity) {
  return (activity?.bank ?? ["", "", ""]).map((item, id) => ({
    tips: activity?.buckets.map(b => typeof b.tooltips?.[item] === "string" ? b.tooltips[item] : "") ?? [],
    id, item, checked: activity?.buckets.map(bucket => bucket.answers.includes(item)) ?? [] as boolean[],
  }));
}

function EditorForm({ initial, start }: Pick<EditorProps, "initial" | "start">) {
  const uuid = useRef(initial?.uuid);
  const [title, setTitle] = useState(initial?.title || "");
  const [rows, setRows] = useState(() => previewRows(initial));
  const [columns, setColumns] = useState(() => initial?.buckets.map(b => b.name) ?? ["", "", ""]);
  const nextId = useRef(rows.length);
  const preview = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");
  const names = columns.map(name => name.trim());
  const filled = rows.filter(row => row.item.trim());
  const matched = filled.filter(row => row.checked.some(Boolean)).length;

  function resetMessages() {
    setError("");
    setSaved("");
  }

  function addRow(at: number) {
    const entry = { id: nextId.current++, item: "", checked: [], tips: [] };
    setRows([...rows.slice(0, at), entry, ...rows.slice(at)]);
    resetMessages();
    requestAnimationFrame(() => preview.current?.querySelectorAll<HTMLTextAreaElement>("tbody textarea")[at]?.focus());
  }

  function deleteBucket(index: number) {
    setColumns(columns.filter((_, i) => i !== index));
    setRows(rows.map(row => ({ ...row, tips: row.tips.filter((_, i) => i !== index), checked: columns.flatMap((_, i) => i === index ? [] : [!!row.checked[i]]) })));
    resetMessages();
  }

  async function finish(action: "save" | "play") {
    if (rows.some(row => !row.item.trim() && row.checked.some(Boolean))) {
      return setError("Enter an item for every row with a checkmark.");
    }
    const bank = filled.map(row => row.item.trim());
    uuid.current ??= globalThis.crypto?.randomUUID?.();
    const activity = {
      uuid: uuid.current,
      title: title.trim() || "Match the words",
      bank,
      buckets: names.map((name, i) => ({
        tooltips: Object.fromEntries(filled.filter(row => row.checked[i] && row.tips[i]).map(row => [row.item.trim(), row.tips[i]])),
        name, answers: bank.filter((_, r) => filled[r].checked[i]),
      })),
    };
    const problem = activityError(activity);
    if (problem) return setError(problem);
    if (action === "play") return start(activity);
    setError("");
    setSaved("");
    setSaving(true);
    try {
      setSaved(await downloadActivity(activity));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Couldn’t save the activity. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); finish("save"); }}
      onChange={resetMessages}>
      <AiTools onLoad={draft => {
        uuid.current = undefined;
        setTitle(draft.title);
        setRows(previewRows(draft));
        nextId.current = draft.bank.length;
        setColumns(draft.buckets.map(bucket => bucket.name));
        resetMessages();
        requestAnimationFrame(() => preview.current?.scrollIntoView?.({ block: "center" }));
      }} />
      <label>Activity title
        <input value={title} onChange={event => setTitle(event.target.value)} placeholder="Match the words" />
      </label>
      <div className="mm-key-head">
        <strong>Activity preview</strong>
        <span>{matched} / {filled.length} assigned</span>
        <button type="button" className="mm-add" aria-label="Add bucket" disabled={columns.length >= maxBuckets}
          onClick={() => {
            setColumns([...columns, ""]);
            resetMessages();
            requestAnimationFrame(() => preview.current?.querySelectorAll<HTMLTextAreaElement>("thead textarea")[columns.length]?.focus());
          }}>＋ Bucket</button>
      </div>
      <p>Type an item in each row and check every bucket it belongs in.</p>
      <div className="mm-key-grid" ref={preview}>
        <table aria-label="Answer key" style={{ minWidth: columns.length <= 3 ? 0 : 182 + columns.length * 75 }}>
          <thead>
            <tr>
              <th scope="col">Item</th>
              {columns.map((name, i) => (
                <th scope="col" key={i}>
                  <button type="button" className="mm-delete" disabled={columns.length <= minBuckets}
                    aria-label={`Delete bucket ${i + 1}`} title={`Delete ${names[i] || "bucket " + (i + 1)}`}
                    onClick={() => deleteBucket(i)}><CloseRounded /></button>
                  <textarea rows={2} aria-label={`Bucket ${i + 1}`} placeholder={`Bucket ${i + 1}`} value={name}
                    onChange={event => setColumns(columns.map((b, j) => i === j ? event.target.value.replace(/[\r\n]+/g, " ") : b))} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={row.id}>
                <th scope="row">
                  <div className="mm-row">
                    <button type="button" aria-label={`Remove row ${r + 1}`} disabled={rows.length === 1}
                      onClick={() => { setRows(rows.filter(item => item !== row)); resetMessages(); }}>−</button>
                    <textarea aria-label={`Item ${r + 1}`} placeholder={`Item ${r + 1}`} rows={1} value={row.item}
                      onKeyDown={event => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          addRow(r + 1);
                        }
                      }}
                      onChange={event => setRows(rows.map(item => item === row
                        ? { ...item, item: event.target.value.replace(/[\r\n]+/g, " ") } : item))} />
                    <button type="button" aria-label={`Add row after ${r + 1}`} onClick={() => addRow(r + 1)}>+</button>
                  </div>
                </th>
                {columns.map((_, i) => (
                  <td key={i}>
                    <input type="checkbox" checked={!!row.checked[i]}
                      aria-label={`${row.item.trim() || "Item " + (r + 1)} in ${names[i] || "Bucket " + (i + 1)}`}
                      onChange={() => setRows(rows.map(item => item === row
                        ? { ...item, checked: columns.map((_, j) => i === j ? !item.checked[j] : !!item.checked[j]) }
                        : item))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="mm-add" onClick={() => addRow(rows.length)}>＋ Add row</button>
      <footer className="mm-editor-footer">
        {error ? <p className="mm-bad" role="alert">{error}</p> : saved ?
          <p className="mm-good" role="status">Download started for {saved}</p> :
          <p><LockOutlined />Share the .mm file with students. Keep your teacher key private.</p>}
        <div className="mm-dialog-actions">
          <button type="button" className="mm-secondary" onClick={() => finish("play")} disabled={saving}>
            <PlayArrowRounded />Start activity
          </button>
          <button className="mm-primary" type="submit" disabled={saving}>
            <FileDownloadRounded />{saving ? "Saving…" : "Save .mm"}
          </button>
        </div>
      </footer>
    </form>
  );
}

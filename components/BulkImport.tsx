"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "./Modal";
import { IconAlert, IconDownload, IconUpload } from "./Icons";
import { CSV_TEMPLATE, parseQuestions } from "@/lib/importParser";
import { DEPARTMENTS, DEPARTMENT_KEYS, OPTION_LETTERS, PAPERS, PAPER_KEYS, type DepartmentKey, type PaperKey } from "@/lib/papers";

const TEXT_EXAMPLE = `1. What is the first step before servicing electrical equipment?
A) Inform the supervisor
B) Isolate and lock out the power supply
C) Wear gloves
D) Check the manual
E) Clean the area
Answer: B

2. Next question ...`;

export default function BulkImport({
  open,
  defaultPaper,
  defaultDepartment = null,
  onClose,
  onImport,
}: {
  open: boolean;
  defaultPaper: PaperKey;
  defaultDepartment?: DepartmentKey | null;
  onClose: () => void;
  onImport: (
    paper: PaperKey,
    department: DepartmentKey | null,
    questions: { text: string; options: string[]; correctIndex: number }[],
  ) => Promise<boolean>;
}) {
  const [paper, setPaper] = useState<PaperKey>(defaultPaper);
  const [department, setDepartment] = useState<DepartmentKey | null>(defaultDepartment);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPaper(defaultPaper);
      setDepartment(defaultDepartment);
      setText("");
    }
  }, [open, defaultPaper, defaultDepartment]);

  const parsed = useMemo(() => parseQuestions(text), [text]);
  const valid = parsed.filter((p) => !p.error);
  const invalid = parsed.length - valid.length;
  const needsDepartment = paper === "technical" && !department;

  async function readFile(file: File) {
    setText(await file.text());
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob(["﻿" + CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "exam_portal_questions_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function run() {
    if (needsDepartment) return;
    setBusy(true);
    const ok = await onImport(paper, paper === "technical" ? department : null, valid.map(({ text, options, correctIndex }) => ({ text, options, correctIndex })));
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Bulk add questions"
      subtitle="Add 50 or more questions at once by pasting text or uploading a CSV file."
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={run} disabled={busy || valid.length === 0 || invalid > 0 || needsDepartment}>
            {busy ? <span className="spinner" /> : <IconUpload size={18} />}
            Import {valid.length} question{valid.length === 1 ? "" : "s"}
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 22 }}>
        <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
          <div className="field">
            <label>Add to paper</label>
            <div className="seg" style={{ alignSelf: "flex-start" }}>
              {PAPER_KEYS.map((k) => (
                <button key={k} type="button" className={paper === k ? "on" : ""} onClick={() => setPaper(k)}>
                  {PAPERS[k].label}: {PAPERS[k].title}
                </button>
              ))}
            </div>
          </div>
          {paper === "technical" && (
            <div className="field">
              <label>Department</label>
              <div className="seg" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
                {DEPARTMENT_KEYS.map((d) => (
                  <button key={d} type="button" className={department === d ? "on" : ""} onClick={() => setDepartment(d)}>
                    {DEPARTMENTS[d].title}
                  </button>
                ))}
              </div>
              {needsDepartment && <span className="cell-sub">Select the department these technical questions belong to.</span>}
            </div>
          )}
          <div className="field">
            <label htmlFor="bulk">Questions</label>
            <textarea
              id="bulk"
              className="textarea"
              style={{ minHeight: 260, fontSize: 13.5 }}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={TEXT_EXAMPLE}
            />
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
              <IconUpload size={16} /> Upload CSV or TXT
              <input
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFile(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button type="button" className="btn btn-ghost btn-sm" onClick={downloadTemplate}>
              <IconDownload size={16} /> CSV template
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <div className="label">Supported formats</div>
          <div className="code-hint">
            <strong>Text blocks</strong> (separate questions with a blank line){"\n"}
            1. Question text{"\n"}A) option{"\n"}B) option{"\n"}C) option{"\n"}D) option{"\n"}E) option{"\n"}Answer: C
          </div>
          <div className="code-hint">
            <strong>CSV columns</strong>{"\n"}Question, Option A, Option B, Option C, Option D, Option E, Correct (A-E)
          </div>

          {parsed.length > 0 && (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                <span className="badge badge-pass">{valid.length} ready</span>
                {invalid > 0 && <span className="badge badge-fail">{invalid} with problems</span>}
              </div>
              {invalid > 0 && (
                <div className="notice notice-error" style={{ fontSize: 13 }}>
                  <IconAlert size={16} /> Fix the highlighted questions before importing.
                </div>
              )}
              <div className="preview-list">
                {parsed.map((p, i) => (
                  <div key={i} className={`preview-item ${p.error ? "bad" : ""}`}>
                    <strong>{i + 1}. {p.text || <em className="soft">No question text</em>}</strong>
                    {p.error ? (
                      <div style={{ color: "var(--danger)", fontWeight: 600, marginTop: 4 }}>{p.error}</div>
                    ) : (
                      <div className="muted" style={{ marginTop: 4 }}>
                        Correct: {OPTION_LETTERS[p.correctIndex]}. {p.options[p.correctIndex]}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

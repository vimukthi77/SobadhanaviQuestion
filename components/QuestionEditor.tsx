"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import { IconAlert, IconCheck } from "./Icons";
import { OPTION_LETTERS, PAPERS, PAPER_KEYS, type PaperKey } from "@/lib/papers";

export interface QuestionInput {
  id?: string;
  paper: PaperKey;
  text: string;
  options: string[];
  correctIndex: number;
}

const blank = (paper: PaperKey): QuestionInput => ({ paper, text: "", options: ["", "", "", "", ""], correctIndex: -1 });

export default function QuestionEditor({
  open,
  initial,
  defaultPaper,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: QuestionInput | null;
  defaultPaper: PaperKey;
  onClose: () => void;
  onSave: (q: QuestionInput, addAnother: boolean) => Promise<boolean>;
}) {
  const [q, setQ] = useState<QuestionInput>(blank(defaultPaper));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setQ(initial ? { ...initial, options: [...initial.options] } : blank(defaultPaper));
      setError("");
    }
  }, [open, initial, defaultPaper]);

  function validate() {
    if (!q.text.trim()) return "Enter the question text.";
    if (q.options.some((o) => !o.trim())) return "Fill in all five answer options.";
    if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== 5) return "Answer options must be different from each other.";
    if (q.correctIndex < 0) return "Select the correct answer.";
    return "";
  }

  async function save(addAnother: boolean) {
    const v = validate();
    if (v) return setError(v);
    setBusy(true);
    const ok = await onSave(q, addAnother);
    setBusy(false);
    if (ok && addAnother) setQ(blank(q.paper));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={initial?.id ? "Edit question" : "Add question"}
      subtitle="Multiple choice with five options. Mark exactly one option as correct."
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          {!initial?.id && (
            <button className="btn btn-ghost" onClick={() => save(true)} disabled={busy}>Save and add another</button>
          )}
          <button className="btn btn-primary" onClick={() => save(false)} disabled={busy}>
            {busy ? <span className="spinner" /> : <IconCheck size={18} />} Save question
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gap: 18 }}>
        <div className="field">
          <label>Examination paper</label>
          <div className="seg" style={{ alignSelf: "flex-start" }}>
            {PAPER_KEYS.map((k) => (
              <button key={k} type="button" className={q.paper === k ? "on" : ""} onClick={() => setQ({ ...q, paper: k })}>
                {PAPERS[k].label}: {PAPERS[k].title}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="qtext">Question</label>
          <textarea
            id="qtext"
            className="textarea"
            value={q.text}
            onChange={(e) => setQ({ ...q, text: e.target.value })}
            placeholder="Type the question here"
            maxLength={2000}
          />
        </div>
        <div className="field">
          <label>Answer options</label>
          <div style={{ display: "grid", gap: 10 }}>
            {q.options.map((opt, i) => (
              <div key={i} className="option-edit">
                <span className="letter">{OPTION_LETTERS[i]}</span>
                <input
                  className="input sm"
                  value={opt}
                  onChange={(e) => {
                    const options = [...q.options];
                    options[i] = e.target.value;
                    setQ({ ...q, options });
                  }}
                  placeholder={`Option ${OPTION_LETTERS[i]}`}
                  maxLength={500}
                />
                <label className={`correct-pick ${q.correctIndex === i ? "on" : ""}`}>
                  <input type="radio" name="correct" checked={q.correctIndex === i} onChange={() => setQ({ ...q, correctIndex: i })} />
                  <IconCheck size={14} /> {q.correctIndex === i ? "Correct" : "Mark correct"}
                </label>
              </div>
            ))}
          </div>
        </div>
        {error && <div className="form-error"><IconAlert size={16} /> {error}</div>}
      </div>
    </Modal>
  );
}

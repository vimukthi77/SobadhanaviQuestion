"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import QuestionEditor, { type QuestionInput } from "@/components/QuestionEditor";
import BulkImport from "@/components/BulkImport";
import { useToast } from "@/components/Toast";
import { IconAlert, IconEdit, IconList, IconPlus, IconRefresh, IconSearch, IconTrash, IconUpload, IconX } from "@/components/Icons";
import { api } from "@/lib/client";
import { DEPARTMENTS, DEPARTMENT_KEYS, OPTION_LETTERS, PAPERS, PAPER_KEYS, type DepartmentKey, type PaperKey } from "@/lib/papers";

interface Question extends QuestionInput {
  id: string;
  createdAt: string;
}

type Filter = "all" | PaperKey;
type DeptFilter = "all" | DepartmentKey | "none";
const PAGE = 50;

export default function QuestionsPage() {
  const toast = useToast();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [dept, setDept] = useState<DeptFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [editor, setEditor] = useState<{ open: boolean; question: QuestionInput | null }>({ open: false, question: null });
  const [importOpen, setImportOpen] = useState(false);
  const [toDelete, setToDelete] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const d = await api<{ questions: Question[] }>("/api/admin/questions");
      setQuestions(d.questions);
      setSelected((s) => new Set([...s].filter((id) => d.questions.some((q) => q.id === id))));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setLimit(PAGE), [filter, dept, search]);
  useEffect(() => {
    if (filter !== "technical") setDept("all");
  }, [filter]);

  const filtered = useMemo(() => {
    if (!questions) return [];
    const s = search.trim().toLowerCase();
    return questions.filter(
      (q) =>
        (filter === "all" || q.paper === filter) &&
        (filter !== "technical" || dept === "all" || (dept === "none" ? !q.department : q.department === dept)) &&
        (!s || q.text.toLowerCase().includes(s) || q.options.some((o) => o.toLowerCase().includes(s))),
    );
  }, [questions, filter, dept, search]);

  const counts = useMemo(() => {
    const c = { all: 0, technical: 0, safety: 0, operation: 0, mechanical: 0, electrical: 0, none: 0 };
    questions?.forEach((q) => {
      c.all++;
      c[q.paper]++;
      if (q.paper === "technical") c[q.department ?? "none"]++;
    });
    return c;
  }, [questions]);

  const visible = filtered.slice(0, limit);
  const allVisibleSelected = filtered.length > 0 && filtered.every((q) => selected.has(q.id));
  const defaultPaper: PaperKey = filter === "all" ? "technical" : filter;
  const defaultDepartment: DepartmentKey | null = dept === "all" || dept === "none" ? null : dept;

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function toggleAll() {
    setSelected((s) => {
      const n = new Set(s);
      if (allVisibleSelected) filtered.forEach((q) => n.delete(q.id));
      else filtered.forEach((q) => n.add(q.id));
      return n;
    });
  }

  async function save(q: QuestionInput, addAnother: boolean) {
    try {
      const body = { paper: q.paper, department: q.department, text: q.text, options: q.options, correctIndex: q.correctIndex };
      if (q.id) await api(`/api/admin/questions/${q.id}`, { method: "PUT", json: body });
      else await api("/api/admin/questions", { method: "POST", json: body });
      toast(q.id ? "Question updated" : "Question added", "success");
      if (!addAnother) setEditor({ open: false, question: null });
      load();
      return true;
    } catch (e) {
      toast((e as Error).message, "error");
      return false;
    }
  }

  async function importMany(
    paper: PaperKey,
    department: DepartmentKey | null,
    list: { text: string; options: string[]; correctIndex: number }[],
  ) {
    try {
      const res = await api<{ created: number }>("/api/admin/questions", {
        method: "POST",
        json: { questions: list.map((q) => ({ ...q, paper, department })) },
      });
      const where = paper === "technical" && department ? `${PAPERS[paper].title} (${DEPARTMENTS[department].title})` : PAPERS[paper].title;
      toast(`${res.created} questions added to ${where}`, "success");
      load();
      return true;
    } catch (e) {
      toast((e as Error).message, "error");
      return false;
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    try {
      const res = await api<{ affected: number }>("/api/admin/questions/bulk", {
        method: "POST",
        json: { action: "delete", ids: toDelete },
      });
      toast(`${res.affected} question${res.affected === 1 ? "" : "s"} deleted`, "success");
      setSelected((s) => new Set([...s].filter((id) => !toDelete.includes(id))));
      setToDelete(null);
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function moveSelected(paper: PaperKey) {
    try {
      const res = await api<{ affected: number }>("/api/admin/questions/bulk", {
        method: "POST",
        json: { action: "move", paper, ids: [...selected] },
      });
      toast(`${res.affected} question${res.affected === 1 ? "" : "s"} moved to ${PAPERS[paper].title}`, "success");
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function assignDepartment(department: DepartmentKey) {
    try {
      const res = await api<{ affected: number }>("/api/admin/questions/bulk", {
        method: "POST",
        json: { action: "department", department, ids: [...selected] },
      });
      toast(`${res.affected} question${res.affected === 1 ? "" : "s"} set to ${DEPARTMENTS[department].title} (Technical)`, "success");
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  return (
    <>
      <div className="admin-head">
        <div className="rise">
          <span className="eyebrow">Question bank</span>
          <h1>Questions</h1>
          <p className="muted">Add, edit, select and remove questions for both examination papers.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} className="rise d1">
          <button className="btn btn-ghost" onClick={() => setImportOpen(true)}>
            <IconUpload size={18} /> Bulk add
          </button>
          <button className="btn btn-primary" onClick={() => setEditor({ open: true, question: null })}>
            <IconPlus size={18} /> Add question
          </button>
        </div>
      </div>

      <div className="toolbar glass rise d2">
        <div className="seg">
          {(["all", ...PAPER_KEYS] as Filter[]).map((k) => (
            <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>
              {k === "all" ? "All" : PAPERS[k].title.replace(" Examination", "")} ({counts[k]})
            </button>
          ))}
        </div>
        <div className="input-wrap grow">
          <IconSearch size={17} />
          <input className="input sm" placeholder="Search questions or options" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label style={{ display: "inline-flex", gap: 8, alignItems: "center", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          <input type="checkbox" className="checkbox" checked={allVisibleSelected} onChange={toggleAll} disabled={!filtered.length} />
          Select all
        </label>
        <button className="icon-btn" onClick={load} title="Refresh" aria-label="Refresh"><IconRefresh size={17} /></button>
        {filter === "technical" && (
          <div className="seg" style={{ flexWrap: "wrap" }}>
            {(["all", ...DEPARTMENT_KEYS, ...(counts.none ? ["none"] : [])] as DeptFilter[]).map((k) => (
              <button key={k} className={dept === k ? "on" : ""} onClick={() => setDept(k)}>
                {k === "all" ? "All departments" : k === "none" ? "No department" : DEPARTMENTS[k].title} ({k === "all" ? counts.technical : counts[k]})
              </button>
            ))}
          </div>
        )}
      </div>

      {counts.none > 0 && (
        <div className="notice notice-warn" style={{ marginBottom: 16 }}>
          <IconAlert size={18} />
          <span>
            {counts.none} technical question{counts.none === 1 ? " has" : "s have"} no department and will not be used in examinations.
            Select them (Technical → No department) and use <strong>Set department</strong>.
          </span>
        </div>
      )}

      {selected.size > 0 && (
        <div className="selection-bar">
          <strong>{selected.size} selected</strong>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {DEPARTMENT_KEYS.map((d) => (
              <button key={d} className="btn btn-ghost btn-sm" onClick={() => assignDepartment(d)} title={`Set department to ${DEPARTMENTS[d].title} (moves to Technical paper)`}>
                Set department: {DEPARTMENTS[d].short}
              </button>
            ))}
            <button className="btn btn-ghost btn-sm" onClick={() => moveSelected("safety")}>
              Move to {PAPERS.safety.label}
            </button>
            <button className="btn btn-danger btn-sm" onClick={() => setToDelete([...selected])}>
              <IconTrash size={16} /> Delete selected
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
              <IconX size={16} /> Clear
            </button>
          </div>
        </div>
      )}

      {error && <div className="notice notice-error" style={{ marginBottom: 16 }}><IconAlert size={18} /> {error}</div>}

      {!questions ? (
        <div className="q-list">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 110 }} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="glass empty">
          <span className="empty-icon"><IconList size={28} /></span>
          <strong style={{ color: "var(--navy)", fontSize: 17 }}>{questions.length ? "No matching questions" : "No questions yet"}</strong>
          <p>{questions.length ? "Try a different search or filter." : "Add questions one at a time or import many at once."}</p>
          {!questions.length && (
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-ghost" onClick={() => setImportOpen(true)}><IconUpload size={18} /> Bulk add</button>
              <button className="btn btn-primary" onClick={() => setEditor({ open: true, question: null })}><IconPlus size={18} /> Add question</button>
            </div>
          )}
        </div>
      ) : (
        <div className="q-list">
          {visible.map((q, i) => (
            <div key={q.id} className={`q-row glass ${selected.has(q.id) ? "selected" : ""}`}>
              <input type="checkbox" className="checkbox" checked={selected.has(q.id)} onChange={() => toggle(q.id)} aria-label="Select question" style={{ marginTop: 3 }} />
              <span className="q-num">{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                  <span className={`badge ${q.paper === "technical" ? "badge-primary" : "badge-navy"}`}>{PAPERS[q.paper].label} · {PAPERS[q.paper].title.replace(" Examination", "")}</span>
                  {q.paper === "technical" && (
                    q.department
                      ? <span className="badge badge-muted">{DEPARTMENTS[q.department].title}</span>
                      : <span className="badge badge-progress">No department</span>
                  )}
                </div>
                <div className="q-title">{q.text}</div>
                <div className="q-opts">
                  {q.options.map((o, j) => (
                    <span key={j} className={j === q.correctIndex ? "correct" : ""}>
                      <b>{OPTION_LETTERS[j]}.</b>{o}
                    </span>
                  ))}
                </div>
              </div>
              <div className="actions" style={{ display: "flex", gap: 6 }}>
                <button className="icon-btn" title="Edit" aria-label="Edit question" onClick={() => setEditor({ open: true, question: q })}>
                  <IconEdit size={17} />
                </button>
                <button className="icon-btn danger" title="Delete" aria-label="Delete question" onClick={() => setToDelete([q.id])}>
                  <IconTrash size={17} />
                </button>
              </div>
            </div>
          ))}
          {filtered.length > limit && (
            <button className="btn btn-ghost" style={{ alignSelf: "center" }} onClick={() => setLimit((l) => l + PAGE)}>
              Show more ({filtered.length - limit} remaining)
            </button>
          )}
        </div>
      )}

      <QuestionEditor
        open={editor.open}
        initial={editor.question}
        defaultPaper={defaultPaper}
        defaultDepartment={defaultDepartment}
        onClose={() => setEditor({ open: false, question: null })}
        onSave={save}
      />
      <BulkImport open={importOpen} defaultPaper={defaultPaper} defaultDepartment={defaultDepartment} onClose={() => setImportOpen(false)} onImport={importMany} />

      <Modal
        open={toDelete !== null}
        onClose={() => !busy && setToDelete(null)}
        size="sm"
        title={toDelete && toDelete.length > 1 ? `Delete ${toDelete.length} questions?` : "Delete this question?"}
        subtitle="This cannot be undone. Results that were already recorded are not affected."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setToDelete(null)} disabled={busy}>Cancel</button>
            <button className="btn btn-danger" onClick={confirmDelete} disabled={busy}>
              {busy ? <span className="spinner" /> : <IconTrash size={17} />} Delete
            </button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          The selected question{toDelete && toDelete.length > 1 ? "s" : ""} will be removed from the question bank and will no longer appear in new examinations.
        </p>
      </Modal>
    </>
  );
}

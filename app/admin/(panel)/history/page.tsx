"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { IconAlert, IconDownload, IconEye, IconFile, IconHistory, IconRefresh, IconSearch, IconTrash } from "@/components/Icons";
import { api, formatDate, formatPercent } from "@/lib/client";
import { DEPARTMENTS, DEPARTMENT_KEYS, OPTION_LETTERS, PAPERS, PAPER_KEYS, SUBMIT_REASON_LABEL, departmentTitle, type DepartmentKey, type PaperKey, type SubmitReason } from "@/lib/papers";
import { downloadAttemptReport, type AttemptDetail } from "@/lib/pdf";

interface Row {
  id: string;
  name: string;
  employeeId: string;
  department: DepartmentKey | null;
  paper: PaperKey;
  status: "in_progress" | "submitted";
  startedAt: string;
  submittedAt: string | null;
  submitReason: SubmitReason | null;
  score: number | null;
  total: number;
  percentage: number | null;
  passMark: number;
  passed: boolean | null;
  answered: number;
}

type PaperFilter = "all" | PaperKey;
type DeptFilter = "all" | DepartmentKey;
type ResultFilter = "all" | "pass" | "fail" | "in_progress";

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function HistoryPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [paper, setPaper] = useState<PaperFilter>("all");
  const [dept, setDept] = useState<DeptFilter>("all");
  const [result, setResult] = useState<ResultFilter>("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<AttemptDetail | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Row | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      const d = await api<{ attempts: Row[] }>("/api/admin/attempts");
      setRows(d.attempts);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const s = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (paper !== "all" && r.paper !== paper) return false;
      if (dept !== "all" && r.department !== dept) return false;
      if (result === "pass" && r.passed !== true) return false;
      if (result === "fail" && r.passed !== false) return false;
      if (result === "in_progress" && r.status !== "in_progress") return false;
      return !s || r.name.toLowerCase().includes(s) || r.employeeId.toLowerCase().includes(s);
    });
  }, [rows, paper, dept, result, search]);

  async function fetchDetail(id: string) {
    setLoadingId(id);
    try {
      return await api<AttemptDetail>(`/api/admin/attempts/${id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      return null;
    } finally {
      setLoadingId(null);
    }
  }

  async function view(id: string) {
    const d = await fetchDetail(id);
    if (d) setDetail(d);
  }

  async function download(id: string) {
    const d = await fetchDetail(id);
    if (d) await downloadAttemptReport(d);
  }

  async function remove() {
    if (!toDelete) return;
    try {
      await api(`/api/admin/attempts/${toDelete.id}`, { method: "DELETE" });
      toast("Record deleted. The candidate can now sit this paper again.", "success");
      setToDelete(null);
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  function exportCsv() {
    const head = ["Name", "Employee ID", "Department", "Paper", "Status", "Score", "Total", "Percentage", "Pass mark", "Result", "Submission", "Started", "Submitted"];
    const lines = filtered.map((r) =>
      [
        r.name, r.employeeId, departmentTitle(r.department), `${PAPERS[r.paper].label} ${PAPERS[r.paper].title}`,
        r.status === "submitted" ? "Submitted" : "In progress",
        r.score, r.total, r.percentage, r.passMark,
        r.passed === null ? "" : r.passed ? "PASS" : "FAIL",
        r.submitReason ? SUBMIT_REASON_LABEL[r.submitReason] : "",
        formatDate(r.startedAt), formatDate(r.submittedAt),
      ].map(csvCell).join(","),
    );
    const blob = new Blob(["﻿" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `exam_portal_results_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="admin-head">
        <div className="rise">
          <span className="eyebrow">Participation</span>
          <h1>Results history</h1>
          <p className="muted">Every examination attempt with scores, submission details and downloadable reports.</p>
        </div>
        <button className="btn btn-ghost rise d1" onClick={exportCsv} disabled={!filtered.length}>
          <IconFile size={18} /> Export CSV
        </button>
      </div>

      <div className="toolbar glass rise d2">
        <div className="seg">
          {(["all", ...PAPER_KEYS] as PaperFilter[]).map((k) => (
            <button key={k} className={paper === k ? "on" : ""} onClick={() => setPaper(k)}>
              {k === "all" ? "All papers" : PAPERS[k].label}
            </button>
          ))}
        </div>
        <div className="seg">
          {(["all", ...DEPARTMENT_KEYS] as DeptFilter[]).map((k) => (
            <button key={k} className={dept === k ? "on" : ""} onClick={() => setDept(k)}>
              {k === "all" ? "All departments" : DEPARTMENTS[k].short}
            </button>
          ))}
        </div>
        <div className="seg">
          {([["all", "Any result"], ["pass", "Passed"], ["fail", "Failed"], ["in_progress", "In progress"]] as [ResultFilter, string][]).map(([k, l]) => (
            <button key={k} className={result === k ? "on" : ""} onClick={() => setResult(k)}>{l}</button>
          ))}
        </div>
        <div className="input-wrap grow">
          <IconSearch size={17} />
          <input className="input sm" placeholder="Search by name or employee ID" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button className="icon-btn" onClick={load} title="Refresh" aria-label="Refresh"><IconRefresh size={17} /></button>
      </div>

      {error && <div className="notice notice-error" style={{ marginBottom: 16 }}><IconAlert size={18} /> {error}</div>}

      <div className="glass rise d3" style={{ padding: 6 }}>
        {!rows ? (
          <div style={{ padding: 16, display: "grid", gap: 10 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <span className="empty-icon"><IconHistory size={28} /></span>
            <strong style={{ color: "var(--navy)", fontSize: 17 }}>No records found</strong>
            <p>Examination attempts will appear here once candidates begin their papers.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Candidate</th><th>Paper</th><th>Score</th><th>Result</th><th>Submission</th><th>Date</th><th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td><div className="cell-strong">{r.name}</div><div className="cell-sub">{r.employeeId} · {departmentTitle(r.department)}</div></td>
                    <td className="nowrap">{PAPERS[r.paper].label}<div className="cell-sub">{PAPERS[r.paper].title}</div></td>
                    <td className="nowrap">
                      {r.status === "submitted" ? <><strong>{r.score}/{r.total}</strong> <span className="muted">· {formatPercent(r.percentage)}</span></> : <span className="muted">{r.answered}/{r.total} answered</span>}
                      <div className="cell-sub">Pass mark {r.passMark}%</div>
                    </td>
                    <td>
                      {r.status === "in_progress" ? <span className="badge badge-progress">In progress</span> : <span className={`badge ${r.passed ? "badge-pass" : "badge-fail"}`}>{r.passed ? "Pass" : "Fail"}</span>}
                    </td>
                    <td className="cell-sub" style={{ maxWidth: 200 }}>{r.submitReason ? SUBMIT_REASON_LABEL[r.submitReason] : "-"}</td>
                    <td className="nowrap cell-sub">{formatDate(r.submittedAt || r.startedAt)}</td>
                    <td>
                      <div className="actions">
                        <button className="icon-btn" title="View answers" aria-label="View answers" onClick={() => view(r.id)} disabled={loadingId === r.id}><IconEye size={17} /></button>
                        <button className="icon-btn" title="Download report" aria-label="Download report" onClick={() => download(r.id)} disabled={loadingId === r.id}><IconDownload size={17} /></button>
                        <button className="icon-btn danger" title="Delete record (allows retake)" aria-label="Delete record" onClick={() => setToDelete(r)}><IconTrash size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        size="xl"
        title={detail ? `${detail.name} · ${detail.employeeId}` : ""}
        subtitle={detail ? `${PAPERS[detail.paper].label}: ${PAPERS[detail.paper].title} · ${departmentTitle(detail.department)}` : ""}
        footer={
          detail && (
            <>
              <button className="btn btn-ghost" onClick={() => setDetail(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => downloadAttemptReport(detail)}><IconDownload size={18} /> Download report</button>
            </>
          )
        }
      >
        {detail && (
          <div style={{ display: "grid", gap: 16 }}>
            <div className="result-stats" style={{ margin: 0, gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
              <div className="meta"><small>Marks</small><strong>{detail.score ?? "-"} / {detail.total}</strong></div>
              <div className="meta"><small>Percentage</small><strong>{formatPercent(detail.percentage)}</strong></div>
              <div className="meta"><small>Pass mark</small><strong>{detail.passMark}%</strong></div>
              <div className="meta"><small>Result</small><strong style={{ color: detail.passed ? "var(--success)" : detail.passed === false ? "var(--danger)" : undefined }}>{detail.passed === null ? "Pending" : detail.passed ? "Pass" : "Fail"}</strong></div>
            </div>
            {detail.submitReason && detail.submitReason !== "manual" && (
              <div className="notice notice-warn"><IconAlert size={18} /> {SUBMIT_REASON_LABEL[detail.submitReason]}</div>
            )}
            {detail.items.map((it, i) => {
              const ok = it.selected === it.correctIndex;
              return (
                <div key={i} className="preview-item" style={{ padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
                    <strong>{i + 1}. {it.text}</strong>
                    <span className={`badge ${ok ? "badge-pass" : it.selected === null ? "badge-progress" : "badge-fail"}`}>{ok ? "Correct" : it.selected === null ? "Not answered" : "Wrong"}</span>
                  </div>
                  <div className="q-opts" style={{ marginTop: 0 }}>
                    {it.options.map((o, j) => (
                      <span key={j} className={j === it.correctIndex ? "correct" : ""} style={j === it.selected && !ok ? { color: "var(--danger)", fontWeight: 700 } : undefined}>
                        <b>{OPTION_LETTERS[j]}.</b>{o}{j === it.selected ? " (selected)" : ""}
                      </span>
                    ))}
                  </div>
                  <div className="cell-sub" style={{ marginTop: 6 }}>Selections used: {it.selections}</div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <Modal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        size="sm"
        title="Delete this record?"
        subtitle={toDelete ? `${toDelete.name} · ${PAPERS[toDelete.paper].label}` : ""}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setToDelete(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={remove}><IconTrash size={17} /> Delete record</button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          The result will be permanently removed and the candidate will be able to sit this paper again. Download the report first if you need to keep it.
        </p>
      </Modal>
    </>
  );
}

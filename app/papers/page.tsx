"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Brand from "@/components/Brand";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import {
  IconAlert, IconArrowRight, IconCheck, IconClock, IconCpu, IconDownload, IconEye, IconFile, IconLock, IconLogout, IconShield, IconVideo,
} from "@/components/Icons";
import { api, candidateStore, formatDate, formatPercent, tokenStore, type Candidate } from "@/lib/client";
import { PAPERS, PAPER_KEYS, departmentTitle, isDepartmentKey, type PaperKey } from "@/lib/papers";
import { downloadMarksSheet } from "@/lib/pdf";
import { CAMERA_CONSTRAINTS, cameraErrorMessage, cameraUnsupportedReason } from "@/lib/webrtc";

interface PaperInfo {
  key: PaperKey;
  passMark: number;
  durationMinutes: number;
  questionCount: number;
  available: number;
}
interface PapersResponse {
  papers: PaperInfo[];
  maxAnswerSelections: number;
  autoSubmitOnTabSwitch: boolean;
  cameraMonitoring: boolean;
}
interface AttemptSummary {
  id: string;
  status: "in_progress" | "submitted";
  score: number | null;
  total: number;
  percentage: number | null;
  passMark: number;
  passed: boolean | null;
  submittedAt: string | null;
}

export default function PapersPage() {
  const router = useRouter();
  const toast = useToast();
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [info, setInfo] = useState<PapersResponse | null>(null);
  const [attempts, setAttempts] = useState<Record<PaperKey, AttemptSummary | null> | null>(null);
  const [confirm, setConfirm] = useState<PaperKey | null>(null);
  const [starting, setStarting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async (c: Candidate) => {
    try {
      setLoadError("");
      const [p, s] = await Promise.all([
        api<PapersResponse>(`/api/papers?department=${encodeURIComponent(c.department ?? "")}`),
        api<{ attempts: Record<PaperKey, AttemptSummary | null> }>(
          `/api/candidate/status?employeeId=${encodeURIComponent(c.employeeId)}`,
        ),
      ]);
      setInfo(p);
      setAttempts(s.attempts);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const c = candidateStore.get();
    // Candidates saved before departments were introduced must sign in again to choose one.
    if (!c || !isDepartmentKey(c.department)) {
      router.replace("/");
      return;
    }
    setCandidate(c);
    load(c);
  }, [router, load]);

  async function start(paper: PaperKey) {
    if (!candidate) return;
    setStarting(true);
    // Ask for camera permission before the timer starts.
    if (info?.cameraMonitoring) {
      const unsupported = cameraUnsupportedReason();
      if (unsupported) {
        toast(unsupported, "error");
        setStarting(false);
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
        s.getTracks().forEach((t) => t.stop());
      } catch (e) {
        toast(cameraErrorMessage(e), "error");
        setStarting(false);
        return;
      }
    }
    try {
      const res = await api<{ id: string; token: string }>("/api/candidate/start", {
        method: "POST",
        json: { ...candidate, paper },
      });
      tokenStore.set(res.id, res.token);
      router.push(`/exam/${res.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setStarting(false);
      setConfirm(null);
      load(candidate);
    }
  }

  function signOut() {
    candidateStore.clear();
    router.push("/");
  }

  const bothDone = attempts && PAPER_KEYS.every((k) => attempts[k]?.status === "submitted");

  async function downloadAll() {
    if (!candidate || !attempts) return;
    await downloadMarksSheet(
      candidate,
      PAPER_KEYS.map((k) => {
        const a = attempts[k]!;
        return { paper: k, score: a.score, total: a.total, percentage: a.percentage, passMark: a.passMark, passed: a.passed, submittedAt: a.submittedAt };
      }),
    );
  }

  const paperInfo = (k: PaperKey) => info?.papers.find((p) => p.key === k);
  const initials = candidate?.name.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="page">
      <header className="topbar">
        <Brand />
        {candidate && (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div className="chip glass">
              <span className="chip-avatar">{initials}</span>
              <span style={{ lineHeight: 1.2 }}>
                <strong style={{ display: "block", fontSize: 14 }}>{candidate.name}</strong>
                <span className="muted" style={{ fontSize: 12 }}>{candidate.employeeId} · {departmentTitle(candidate.department)}</span>
              </span>
            </div>
            <button className="icon-btn" onClick={signOut} title="Change candidate" aria-label="Change candidate">
              <IconLogout size={18} />
            </button>
          </div>
        )}
      </header>

      <main className="container" style={{ paddingBottom: 60 }}>
        <div className="papers-head">
          <div className="rise">
            <span className="eyebrow">Examinations</span>
            <h1>Select your examination paper</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
              Each paper is generated individually for you. Read the instructions carefully before you begin.
            </p>
          </div>
        </div>

        {loadError && (
          <div className="notice notice-error" style={{ marginBottom: 20 }}>
            <IconAlert size={18} /> {loadError}
          </div>
        )}

        <div className="papers-grid">
          {PAPER_KEYS.map((key, idx) => {
            const meta = PAPERS[key];
            const p = paperInfo(key);
            const a = attempts?.[key];
            return (
              <article key={key} className={`paper-card glass rise d${idx + 1} ${key}`}>
                <div className="paper-top">
                  <div className="paper-icon">{key === "technical" ? <IconCpu size={26} /> : <IconShield size={26} />}</div>
                  {a?.status === "submitted" ? (
                    <span className={`badge ${a.passed ? "badge-pass" : "badge-fail"}`}>{a.passed ? "Passed" : "Not passed"}</span>
                  ) : a?.status === "in_progress" ? (
                    <span className="badge badge-progress">In progress</span>
                  ) : (
                    <span className="badge badge-primary">{meta.label}</span>
                  )}
                </div>
                <div style={{ position: "relative" }}>
                  <h2>{meta.title}</h2>
                  <p className="desc">{meta.description}</p>
                </div>

                {!info ? (
                  <div className="skeleton" style={{ height: 70 }} />
                ) : (
                  <div className="meta-row">
                    <div className="meta"><small>Questions</small><strong>{p?.questionCount ?? 0}</strong></div>
                    <div className="meta"><small>Duration</small><strong>{p?.durationMinutes} min</strong></div>
                    <div className="meta"><small>Pass mark</small><strong>{p?.passMark}%</strong></div>
                  </div>
                )}

                {a?.status === "submitted" ? (
                  <>
                    <div className="paper-result">
                      <div>
                        <div className="muted" style={{ fontSize: 12.5 }}>Your marks</div>
                        <strong style={{ fontSize: 22 }}>{a.score} / {a.total}</strong>
                        <span className="muted" style={{ marginLeft: 10 }}>{formatPercent(a.percentage)}</span>
                      </div>
                      <div className="muted" style={{ fontSize: 12.5, textAlign: "right" }}>
                        Completed<br />{formatDate(a.submittedAt)}
                      </div>
                    </div>
                    <div className="paper-actions">
                      <button className="btn btn-ghost" onClick={() => router.push(`/result/${a.id}`)} disabled={!tokenStore.get(a.id)}>
                        <IconEye size={18} /> View result and answers
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="paper-actions">
                    {a?.status === "in_progress" ? (
                      <button className="btn btn-primary" onClick={() => start(key)} disabled={starting}>
                        Resume examination <IconArrowRight size={18} />
                      </button>
                    ) : (
                      <button className="btn btn-primary" onClick={() => setConfirm(key)} disabled={!p || p.available === 0}>
                        {p && p.available === 0 ? "Not yet available" : "Start examination"} <IconArrowRight size={18} />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="download-bar glass rise d3">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div className="stat-icon paper-icon" style={{ width: 48, height: 48, borderRadius: 16 }}>
              <IconFile size={22} />
            </div>
            <div>
              <strong style={{ fontSize: 16 }}>Result sheet</strong>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {bothDone
                  ? "Both papers are complete. Download your official marks sheet."
                  : "Available after you complete Paper 1 and Paper 2. The sheet lists marks only."}
              </p>
            </div>
          </div>
          <button className="btn btn-navy" disabled={!bothDone} onClick={downloadAll}>
            <IconDownload size={18} /> Download marks
          </button>
        </div>
      </main>

      <Modal
        open={confirm !== null}
        onClose={() => !starting && setConfirm(null)}
        title={confirm ? `${PAPERS[confirm].label}: ${PAPERS[confirm].title}` : ""}
        subtitle="Please read these instructions before you begin."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)} disabled={starting}>Cancel</button>
            <button className="btn btn-primary" onClick={() => confirm && start(confirm)} disabled={starting}>
              {starting ? <span className="spinner" /> : <IconCheck size={18} />} I understand, begin
            </button>
          </>
        }
      >
        {confirm && info && (
          <ul className="rules">
            <li><IconFile size={18} /> {paperInfo(confirm)?.questionCount} multiple-choice questions, each with five options (A to E).</li>
            <li><IconClock size={18} /> You have {paperInfo(confirm)?.durationMinutes} minutes. The paper is submitted automatically when time runs out.</li>
            <li><IconCheck size={18} /> The minimum passing mark is {paperInfo(confirm)?.passMark}%.</li>
            <li><IconLock size={18} /> You may select an answer up to {info.maxAnswerSelections} time{info.maxAnswerSelections > 1 ? "s" : ""} per question. After that the answer is locked and cannot be changed.</li>
            {info.cameraMonitoring && (
              <li><IconVideo size={18} /> Your camera must stay on during the examination. The administrator can watch it live. Video is not recorded. Your browser will ask for camera permission when you begin.</li>
            )}
            {info.autoSubmitOnTabSwitch && (
              <li><IconAlert size={18} /> Do not switch browser tabs, minimise the window or reload the page. Doing so will submit your paper immediately.</li>
            )}
            <li><IconEye size={18} /> After submission you can review your answers alongside the correct answers.</li>
          </ul>
        )}
      </Modal>
    </div>
  );
}

"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Brand from "@/components/Brand";
import { IconAlert, IconArrowLeft, IconCheck, IconDownload, IconEye, IconX } from "@/components/Icons";
import { api, formatDate, formatPercent, tokenStore } from "@/lib/client";
import { OPTION_LETTERS, PAPERS, SUBMIT_REASON_LABEL, departmentTitle, type DepartmentKey, type PaperKey, type SubmitReason } from "@/lib/papers";
import { downloadMarksSheet } from "@/lib/pdf";

interface ResultData {
  id: string;
  name: string;
  employeeId: string;
  department: DepartmentKey | null;
  paper: PaperKey;
  status: "in_progress" | "submitted";
  submittedAt: string;
  submitReason: SubmitReason;
  score: number;
  total: number;
  percentage: number;
  passMark: number;
  passed: boolean;
  items: { text: string; options: string[]; selected: number | null; correctIndex: number }[];
}

function ScoreRing({ value, passed }: { value: number; passed: boolean }) {
  const r = 96;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 150);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div className="ring">
      <svg width="220" height="220" viewBox="0 0 220 220">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={passed ? "#6061B6" : "#c0392b"} />
            <stop offset="100%" stopColor={passed ? "#00105B" : "#7d2419"} />
          </linearGradient>
        </defs>
        <circle className="track" cx="110" cy="110" r={r} />
        <circle className="value" cx="110" cy="110" r={r} strokeDasharray={c} strokeDashoffset={c - (c * shown) / 100} />
      </svg>
      <div className="ring-label">
        <div>
          <strong>{formatPercent(value)}</strong>
          <span>Score</span>
        </div>
      </div>
    </div>
  );
}

export default function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<ResultData | null>(null);
  const [error, setError] = useState("");
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    const token = tokenStore.get(id);
    if (!token) {
      setError("This result is not available on this device.");
      return;
    }
    api<ResultData>(`/api/attempts/${id}?token=${encodeURIComponent(token)}`)
      .then((d) => {
        if (d.status !== "submitted") router.replace(`/exam/${id}`);
        else setData(d);
      })
      .catch((e) => setError((e as Error).message));
  }, [id, router]);

  if (error) {
    return (
      <div className="page">
        <header className="topbar"><Brand /></header>
        <div className="login-wrap">
          <div className="glass card" style={{ maxWidth: 460, display: "grid", gap: 16 }}>
            <div className="notice notice-error"><IconAlert size={18} /> {error}</div>
            <button className="btn btn-primary" onClick={() => router.push("/papers")}>Back to examinations</button>
          </div>
        </div>
      </div>
    );
  }
  if (!data) return <div className="loading-screen"><span className="spinner" style={{ width: 32, height: 32 }} /></div>;

  const meta = PAPERS[data.paper];
  const unanswered = data.items.filter((i) => i.selected === null).length;

  return (
    <div className="page">
      <header className="topbar">
        <Brand />
        <button className="btn btn-ghost" onClick={() => router.push("/papers")}>
          <IconArrowLeft size={18} /> Examinations
        </button>
      </header>

      <main className="container" style={{ paddingBottom: 60 }}>
        <section className="result-hero glass rise">
          <ScoreRing value={data.percentage} passed={data.passed} />
          <div>
            <span className="eyebrow">{meta.label} result</span>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", marginTop: 10 }}>{meta.title}</h1>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, flexWrap: "wrap", justifyContent: "inherit" }}>
              <span className={`badge ${data.passed ? "badge-pass" : "badge-fail"}`} style={{ height: 32, fontSize: 13, padding: "0 16px" }}>
                {data.passed ? <IconCheck size={15} /> : <IconX size={15} />} {data.passed ? "Passed" : "Not passed"}
              </span>
              <span className="muted">{data.name} · {data.employeeId}{data.department ? ` · ${departmentTitle(data.department)}` : ""}</span>
            </div>

            <div className="result-stats">
              <div className="meta"><small>Marks</small><strong>{data.score} / {data.total}</strong></div>
              <div className="meta"><small>Pass mark</small><strong>{data.passMark}%</strong></div>
              <div className="meta"><small>Unanswered</small><strong>{unanswered}</strong></div>
            </div>

            {data.submitReason !== "manual" && (
              <div className="notice notice-warn" style={{ marginBottom: 16 }}>
                <IconAlert size={18} /> {SUBMIT_REASON_LABEL[data.submitReason]}.
              </div>
            )}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn btn-primary" onClick={() => setShowReview((v) => !v)}>
                <IconEye size={18} /> {showReview ? "Hide answer review" : "Review answers"}
              </button>
              <button
                className="btn btn-ghost"
                onClick={() =>
                  downloadMarksSheet(data, [
                    { paper: data.paper, score: data.score, total: data.total, percentage: data.percentage, passMark: data.passMark, passed: data.passed, submittedAt: data.submittedAt },
                  ])
                }
              >
                <IconDownload size={18} /> Download marks
              </button>
            </div>
            <p className="soft" style={{ fontSize: 12.5, marginTop: 12 }}>Submitted {formatDate(data.submittedAt)}</p>
          </div>
        </section>

        {showReview && (
          <section className="review-list">
            {data.items.map((it, i) => {
              const correct = it.selected === it.correctIndex;
              return (
                <article key={i} className="review-item glass rise" style={{ animationDelay: `${Math.min(i, 10) * 0.04}s` }}>
                  <div className="q-head">
                    <span className="badge badge-muted">Question {i + 1}</span>
                    <span className={`badge ${correct ? "badge-pass" : it.selected === null ? "badge-progress" : "badge-fail"}`}>
                      {correct ? "Correct" : it.selected === null ? "Not answered" : "Incorrect"}
                    </span>
                  </div>
                  <p className="q-text" style={{ fontSize: 17 }}>{it.text}</p>
                  <div className="options">
                    {it.options.map((opt, j) => {
                      const isCorrect = j === it.correctIndex;
                      const isWrongPick = j === it.selected && !isCorrect;
                      return (
                        <div key={j} className={`option ${isCorrect ? "correct" : ""} ${isWrongPick ? "wrong" : ""}`}>
                          <span className="letter">{OPTION_LETTERS[j]}</span>
                          <span>{opt}</span>
                          {isCorrect && <span className="tag" style={{ color: "var(--success)" }}>{j === it.selected ? "Your answer · Correct" : "Correct answer"}</span>}
                          {isWrongPick && <span className="tag" style={{ color: "var(--danger)" }}>Your answer</span>}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}

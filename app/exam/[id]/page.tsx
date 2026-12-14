"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Brand from "@/components/Brand";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { CameraPreview, useCandidateCamera } from "@/components/CandidateCamera";
import { IconAlert, IconArrowLeft, IconArrowRight, IconCheck, IconClock, IconFlag, IconLock, IconVideo } from "@/components/Icons";
import { api, ApiError, tokenStore } from "@/lib/client";
import { OPTION_LETTERS, PAPERS, departmentTitle, type DepartmentKey, type PaperKey, type SubmitReason } from "@/lib/papers";

interface ExamItem {
  text: string;
  options: string[];
  selected: number | null;
  selections: number;
}
interface ExamData {
  id: string;
  name: string;
  employeeId: string;
  department: DepartmentKey | null;
  paper: PaperKey;
  status: "in_progress" | "submitted";
  expiresAt: string;
  serverNow: string;
  total: number;
  maxSelections: number;
  autoSubmitOnTabSwitch: boolean;
  cameraRequired: boolean;
  items: ExamItem[];
}

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function ExamPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const [data, setData] = useState<ExamData | null>(null);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState<SubmitReason | null>(null);
  const [leftTab, setLeftTab] = useState(false);
  const [pending, setPending] = useState<number | null>(null);

  const tokenRef = useRef<string | null>(null);
  const offsetRef = useRef(0);
  const submittedRef = useRef(false);
  const leftTabRef = useRef(false);

  const submitUrl = `/api/attempts/${id}/submit`;

  const cameraRequired = !!data?.cameraRequired;
  const camera = useCandidateCamera(id, tokenRef, cameraRequired && !submitting && !leftTab);
  const startCamera = camera.start;
  const cameraBlocked = cameraRequired && camera.status !== "live";

  useEffect(() => {
    if (cameraRequired) startCamera();
  }, [cameraRequired, startCamera]);

  // ---------- Load ----------
  useEffect(() => {
    const token = tokenStore.get(id);
    tokenRef.current = token;
    if (!token) {
      setError("This examination session could not be found on this device.");
      return;
    }
    api<ExamData>(`/api/attempts/${id}?token=${encodeURIComponent(token)}`)
      .then((d) => {
        if (d.status === "submitted") {
          router.replace(`/result/${id}`);
          return;
        }
        offsetRef.current = new Date(d.serverNow).getTime() - Date.now();
        setData(d);
        const firstOpen = d.items.findIndex((i) => i.selected === null);
        setCurrent(firstOpen === -1 ? 0 : firstOpen);
      })
      .catch((e) => setError((e as Error).message));
  }, [id, router]);

  // ---------- Submit ----------
  const submit = useCallback(
    async (reason: SubmitReason) => {
      if (submittedRef.current && reason !== "tab_switch") return;
      submittedRef.current = true;
      setSubmitting(reason);
      try {
        await api(submitUrl, { method: "POST", json: { token: tokenRef.current, reason } });
        router.replace(`/result/${id}`);
      } catch (e) {
        if (e instanceof ApiError && e.status < 500) {
          router.replace(`/result/${id}`);
          return;
        }
        submittedRef.current = false;
        setSubmitting(null);
        toast("Could not submit. Check your connection and try again.", "error");
      }
    },
    [id, router, submitUrl, toast],
  );

  // ---------- Timer ----------
  useEffect(() => {
    if (!data) return;
    const end = new Date(data.expiresAt).getTime();
    const tick = () => {
      const left = end - (Date.now() + offsetRef.current);
      setRemaining(left);
      if (left <= 0 && !submittedRef.current) submit("timeout");
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [data, submit]);

  // ---------- Tab change detection ----------
  useEffect(() => {
    if (!data?.autoSubmitOnTabSwitch) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && !submittedRef.current) {
        submittedRef.current = true;
        const body = JSON.stringify({ token: tokenRef.current, reason: "tab_switch" });
        const sent = navigator.sendBeacon?.(submitUrl, new Blob([body], { type: "text/plain" }));
        if (!sent) fetch(submitUrl, { method: "POST", body, keepalive: true }).catch(() => {});
        setLeftTab(true);
      } else if (document.visibilityState === "visible" && leftTabRef.current) {
        // Confirm the submission (idempotent) before showing the result.
        submit("tab_switch");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [data, submit, submitUrl]);

  useEffect(() => {
    leftTabRef.current = leftTab;
  }, [leftTab]);

  // ---------- Leave warning, copy protection ----------
  useEffect(() => {
    if (!data) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const block = (e: Event) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("contextmenu", block);
    document.addEventListener("copy", block);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("copy", block);
    };
  }, [data]);

  // ---------- Answering ----------
  const choose = useCallback(
    async (option: number) => {
      if (!data || submittedRef.current || pending !== null) return;
      const index = current;
      const item = data.items[index];
      if (item.selected === option) return;
      if (item.selections >= data.maxSelections) {
        toast("This answer is locked and can no longer be changed.", "error");
        return;
      }
      const prev = item;
      const update = (patch: Partial<ExamItem>) =>
        setData((d) => (d ? { ...d, items: d.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) } : d));

      update({ selected: option, selections: item.selections + 1 });
      setPending(index);
      try {
        const res = await api<{ selected: number; selections: number }>(`/api/attempts/${id}/answer`, {
          method: "POST",
          json: { token: tokenRef.current, index, selected: option },
        });
        update({ selected: res.selected, selections: res.selections });
      } catch (e) {
        update({ selected: prev.selected, selections: prev.selections });
        toast((e as Error).message, "error");
        if (e instanceof ApiError && e.status === 409 && /submitted/i.test(e.message)) router.replace(`/result/${id}`);
      } finally {
        setPending(null);
      }
    },
    [data, current, pending, id, toast, router],
  );

  // Keyboard: A-E to answer, arrow keys to move.
  useEffect(() => {
    if (!data) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmOpen || cameraBlocked || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      const idx = OPTION_LETTERS.indexOf(k);
      if (idx >= 0) choose(idx);
      else if (e.key === "ArrowRight") setCurrent((c) => Math.min(data.items.length - 1, c + 1));
      else if (e.key === "ArrowLeft") setCurrent((c) => Math.max(0, c - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, choose, confirmOpen, cameraBlocked]);

  // ---------- Render ----------
  if (error) {
    return (
      <div className="page">
        <header className="topbar"><Brand /></header>
        <div className="login-wrap">
          <div className="glass card" style={{ maxWidth: 460, textAlign: "center", display: "grid", gap: 16 }}>
            <div className="notice notice-error"><IconAlert size={18} /> {error}</div>
            <button className="btn btn-primary" onClick={() => router.push("/papers")}>Back to examinations</button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="loading-screen"><span className="spinner" style={{ width: 32, height: 32 }} /></div>;
  }

  const item = data.items[current];
  const answered = data.items.filter((i) => i.selected !== null).length;
  const lockedCount = data.items.filter((i) => i.selections >= data.maxSelections).length;
  const locked = item.selections >= data.maxSelections;
  const changesLeft = data.maxSelections - item.selections;
  const meta = PAPERS[data.paper];

  return (
    <div className="page exam-page">
      <div className="exam-bar">
        <Brand compact />
        <div className="exam-bar-mid">
          <strong>{meta.label}: {meta.title}</strong>
          <span>{data.name} · {data.employeeId}{data.department ? ` · ${departmentTitle(data.department)}` : ""}</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div className={`timer ${remaining !== null && remaining < 60_000 ? "warn" : ""}`} aria-live="off">
            <IconClock size={18} /> {remaining === null ? "--:--" : fmt(remaining)}
          </div>
          <button className="btn btn-navy" onClick={() => setConfirmOpen(true)} disabled={!!submitting}>
            Submit
          </button>
        </div>
      </div>
      <div className="progress"><span style={{ width: `${(answered / data.total) * 100}%` }} /></div>

      <main className="exam-layout">
        <section className="question-card glass fade" key={current}>
          <div className="q-head">
            <span className="badge badge-primary">Question {current + 1} of {data.total}</span>
            <span className={`lock-note ${locked ? "locked" : ""}`}>
              <IconLock size={15} />
              {locked
                ? "Answer locked"
                : item.selected === null
                  ? `${data.maxSelections} selection${data.maxSelections > 1 ? "s" : ""} allowed`
                  : `${changesLeft} change${changesLeft === 1 ? "" : "s"} remaining`}
            </span>
          </div>

          <p className="q-text">{item.text}</p>

          <div className="options" role="radiogroup" aria-label="Answer options">
            {item.options.map((opt, i) => {
              const sel = item.selected === i;
              return (
                <button
                  key={i}
                  role="radio"
                  aria-checked={sel}
                  className={`option ${sel ? "selected" : ""} ${locked && !sel ? "locked-dim" : ""}`}
                  onClick={() => choose(i)}
                  disabled={(locked && !sel) || pending !== null || !!submitting}
                >
                  <span className="letter">{OPTION_LETTERS[i]}</span>
                  <span>{opt}</span>
                  {sel && locked && <span className="tag"><IconLock size={15} /></span>}
                </button>
              );
            })}
          </div>

          <div className="q-nav">
            <button className="btn btn-ghost" onClick={() => setCurrent((c) => c - 1)} disabled={current === 0}>
              <IconArrowLeft size={18} /> Previous
            </button>
            {current < data.total - 1 ? (
              <button className="btn btn-primary" onClick={() => setCurrent((c) => c + 1)}>
                Next <IconArrowRight size={18} />
              </button>
            ) : (
              <button className="btn btn-navy" onClick={() => setConfirmOpen(true)}>
                <IconFlag size={18} /> Finish and submit
              </button>
            )}
          </div>
        </section>

        <aside className="side">
          {data.cameraRequired && <CameraPreview stream={camera.stream} status={camera.status} />}
          <div className="glass card">
            <div className="section-title" style={{ marginBottom: 4 }}>
              <h3 style={{ fontSize: 16 }}>Questions</h3>
              <span className="muted" style={{ fontSize: 13 }}>{answered}/{data.total} answered</span>
            </div>
            <div className="palette">
              {data.items.map((it, i) => (
                <button
                  key={i}
                  className={`${it.selections >= data.maxSelections ? "locked" : it.selected !== null ? "answered" : ""} ${i === current ? "current" : ""}`}
                  onClick={() => setCurrent(i)}
                  aria-label={`Question ${i + 1}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="legend">
              <span><i style={{ background: "var(--primary-100)" }} />Answered</span>
              <span><i style={{ background: "var(--navy)" }} />Locked</span>
              <span><i style={{ background: "#fff", border: "1px solid var(--line-strong)" }} />Open</span>
            </div>
          </div>
          <div className="glass card">
            <div className="stat-line"><span className="muted">Answered</span><strong>{answered}</strong></div>
            <div className="stat-line"><span className="muted">Unanswered</span><strong>{data.total - answered}</strong></div>
            <div className="stat-line"><span className="muted">Locked</span><strong>{lockedCount}</strong></div>
          </div>
          {data.autoSubmitOnTabSwitch && (
            <div className="notice notice-warn">
              <IconAlert size={18} /> Switching tabs or leaving this page will submit your paper.
            </div>
          )}
        </aside>
      </main>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Submit your examination?"
        subtitle="You will not be able to change your answers after submitting."
        size="sm"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirmOpen(false)}>Keep working</button>
            <button className="btn btn-primary" onClick={() => submit("manual")} disabled={!!submitting}>
              {submitting ? <span className="spinner" /> : <IconCheck size={18} />} Submit now
            </button>
          </>
        }
      >
        <div className="stat-line"><span className="muted">Answered</span><strong>{answered} of {data.total}</strong></div>
        {data.total - answered > 0 && (
          <div className="notice notice-warn" style={{ marginTop: 12 }}>
            <IconAlert size={18} /> {data.total - answered} question{data.total - answered > 1 ? "s are" : " is"} still unanswered and will be marked incorrect.
          </div>
        )}
      </Modal>

      {cameraBlocked && !submitting && !leftTab && (
        <div className="overlay-center">
          <div className="glass-strong card" style={{ textAlign: "center", display: "grid", gap: 14, justifyItems: "center", maxWidth: 440 }}>
            <div className="empty-icon" style={{ width: 56, height: 56, borderRadius: 18, display: "grid", placeItems: "center", background: "var(--primary-100)", color: "var(--primary)" }}>
              <IconVideo size={26} />
            </div>
            <h3>Camera required</h3>
            <p className="muted">
              This examination is monitored live by the administrator. Your camera must stay on while you answer.
              Video is not recorded.
            </p>
            {camera.error && <div className="notice notice-error" style={{ textAlign: "left" }}><IconAlert size={18} /> {camera.error}</div>}
            <button className="btn btn-primary" onClick={camera.start} disabled={camera.status === "starting"}>
              {camera.status === "starting" ? <span className="spinner" /> : <IconVideo size={18} />} Turn on camera
            </button>
            <p className="soft" style={{ fontSize: 12.5 }}>The timer keeps running while the camera is off.</p>
          </div>
        </div>
      )}

      {(submitting || leftTab) && (
        <div className="overlay-center">
          <div className="glass-strong card" style={{ textAlign: "center", display: "grid", gap: 14, justifyItems: "center", maxWidth: 420 }}>
            <span className="spinner" style={{ width: 30, height: 30, color: "var(--primary)" }} />
            <h3>{leftTab || submitting === "tab_switch" ? "Paper submitted" : submitting === "timeout" ? "Time is up" : "Submitting your paper"}</h3>
            <p className="muted">
              {leftTab || submitting === "tab_switch"
                ? "You left the examination tab, so your paper was submitted automatically."
                : "Please wait while your answers are being graded."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

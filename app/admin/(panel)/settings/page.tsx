"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { IconAlert, IconCheck, IconCpu, IconLock, IconShield, IconUsers } from "@/components/Icons";
import { api } from "@/lib/client";
import { DEPARTMENTS, DEPARTMENT_KEYS, PAPERS, PAPER_KEYS, mixTotal, type DepartmentKey, type PaperKey, type PaperSettings, type Settings } from "@/lib/papers";

function NumberField({
  value, onChange, min, max, suffix,
}: { value: number; onChange: (v: number) => void; min: number; max: number; suffix?: string }) {
  return (
    <div className="suffix-wrap">
      <input
        type="number"
        className="input sm num-input"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      />
      {suffix && <em>{suffix}</em>}
    </div>
  );
}

export default function SettingsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ settings: Settings }>("/api/admin/settings")
      .then((d) => setSettings(d.settings))
      .catch((e) => setError((e as Error).message));
  }, []);

  function setPaper(key: PaperKey, patch: Partial<PaperSettings>) {
    setSettings((s) => (s ? { ...s, papers: { ...s.papers, [key]: { ...s.papers[key], ...patch } } } : s));
  }

  function setMix(cand: DepartmentKey, qd: DepartmentKey, v: number) {
    setSettings((s) =>
      s ? { ...s, technicalMix: { ...s.technicalMix, [cand]: { ...s.technicalMix[cand], [qd]: v } } } : s,
    );
  }

  function problems(s: Settings) {
    for (const k of PAPER_KEYS) {
      const p = s.papers[k];
      if (!(p.passMark >= 0 && p.passMark <= 100)) return `${PAPERS[k].title}: pass mark must be between 0 and 100.`;
      if (k !== "technical" && !(p.questionCount >= 1 && p.questionCount <= 500)) return `${PAPERS[k].title}: questions per paper must be between 1 and 500.`;
      if (!(p.durationMinutes >= 1 && p.durationMinutes <= 600)) return `${PAPERS[k].title}: duration must be between 1 and 600 minutes.`;
    }
    for (const cand of DEPARTMENT_KEYS) {
      const m = s.technicalMix[cand];
      for (const qd of DEPARTMENT_KEYS) {
        if (!(m[qd] >= 0 && m[qd] <= 500)) return `${DEPARTMENTS[cand].title}: question counts must be between 0 and 500.`;
      }
      if (mixTotal(m) < 1) return `${DEPARTMENTS[cand].title}: the technical paper needs at least one question.`;
    }
    if (!(s.maxAnswerSelections >= 1 && s.maxAnswerSelections <= 10)) return "Answer selection limit must be between 1 and 10.";
    return "";
  }

  async function save() {
    if (!settings) return;
    const p = problems(settings);
    if (p) return toast(p, "error");
    setSaving(true);
    try {
      const d = await api<{ settings: Settings }>("/api/admin/settings", { method: "PUT", json: settings });
      setSettings(d.settings);
      toast("Settings saved. They apply to examinations started from now on.", "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="admin-head">
        <div className="rise">
          <span className="eyebrow">Configuration</span>
          <h1>Examination settings</h1>
          <p className="muted">Passing marks, paper size, time limits and examination rules.</p>
        </div>
        <button className="btn btn-primary rise d1" onClick={save} disabled={!settings || saving}>
          {saving ? <span className="spinner" /> : <IconCheck size={18} />} Save changes
        </button>
      </div>

      {error && <div className="notice notice-error"><IconAlert size={18} /> {error}</div>}

      {!settings ? (
        !error && <div className="settings-grid"><div className="skeleton" style={{ height: 280 }} /><div className="skeleton" style={{ height: 280 }} /></div>
      ) : (
        <>
          <div className="settings-grid">
            {PAPER_KEYS.map((k, i) => {
              const p = settings.papers[k];
              return (
                <section key={k} className={`glass card paper-card rise d${i + 2} ${k}`} style={{ gap: 6 }}>
                  <div className="paper-top">
                    <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                      <div className="paper-icon">{k === "technical" ? <IconCpu size={24} /> : <IconShield size={24} />}</div>
                      <div>
                        <span className="badge badge-muted">{PAPERS[k].label}</span>
                        <h3 style={{ marginTop: 4 }}>{PAPERS[k].title}</h3>
                      </div>
                    </div>
                  </div>
                  <div style={{ position: "relative" }}>
                    <div className="setting-row">
                      <div className="text"><strong>Minimum passing mark</strong><span>Percentage required to pass</span></div>
                      <NumberField value={p.passMark} min={0} max={100} suffix="%" onChange={(v) => setPaper(k, { passMark: v })} />
                    </div>
                    {k === "technical" ? (
                      <div className="setting-row">
                        <div className="text"><strong>Questions per candidate</strong><span>Set by department in the question mix below</span></div>
                        <span className="badge badge-muted">By department</span>
                      </div>
                    ) : (
                      <div className="setting-row">
                        <div className="text"><strong>Questions per candidate</strong><span>Drawn at random from the question bank</span></div>
                        <NumberField value={p.questionCount} min={1} max={500} onChange={(v) => setPaper(k, { questionCount: v })} />
                      </div>
                    )}
                    <div className="setting-row">
                      <div className="text"><strong>Time limit</strong><span>Paper is auto-submitted when time ends</span></div>
                      <NumberField value={p.durationMinutes} min={1} max={600} suffix="min" onChange={(v) => setPaper(k, { durationMinutes: v })} />
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          <section className="glass card rise d3" style={{ marginTop: 20 }}>
            <div className="section-title" style={{ marginBottom: 4, flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
              <h3 style={{ display: "flex", gap: 10, alignItems: "center" }}><IconUsers size={20} /> Technical paper: questions by department</h3>
              <p className="muted" style={{ fontSize: 13.5 }}>
                For each candidate department, choose how many questions are drawn from each department&apos;s question bank.
                Each candidate selects their department when they sign in. The safety paper is not affected.
              </p>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Candidate department</th>
                    {DEPARTMENT_KEYS.map((qd) => <th key={qd} title={`${DEPARTMENTS[qd].title} questions`}>{DEPARTMENTS[qd].short} Qs</th>)}
                    <th style={{ textAlign: "right" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {DEPARTMENT_KEYS.map((cand) => {
                    const m = settings.technicalMix[cand];
                    const total = mixTotal(m);
                    return (
                      <tr key={cand}>
                        <td className="cell-strong nowrap">{DEPARTMENTS[cand].title}</td>
                        {DEPARTMENT_KEYS.map((qd) => (
                          <td key={qd}>
                            <NumberField value={m[qd]} min={0} max={500} onChange={(v) => setMix(cand, qd, v)} />
                          </td>
                        ))}
                        <td className="nowrap" style={{ textAlign: "right" }}>
                          <strong>{Number.isFinite(total) ? total : "-"}</strong> <span className="muted">questions</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass card rise d4" style={{ marginTop: 20 }}>
            <div className="section-title" style={{ marginBottom: 4 }}>
              <h3 style={{ display: "flex", gap: 10, alignItems: "center" }}><IconLock size={20} /> Examination rules</h3>
            </div>
            <div className="setting-row">
              <div className="text">
                <strong>Answer selection limit</strong>
                <span>How many times a candidate may select an answer for one question. When the limit is reached the answer is locked. With 3, the third selection is final.</span>
              </div>
              <NumberField value={settings.maxAnswerSelections} min={1} max={10} onChange={(v) => setSettings({ ...settings, maxAnswerSelections: v })} />
            </div>
            <div className="setting-row">
              <div className="text">
                <strong>Auto-submit on tab change</strong>
                <span>Submit the paper immediately if the candidate switches browser tab, minimises or leaves the page.</span>
              </div>
              <label className="switch">
                <input type="checkbox" checked={settings.autoSubmitOnTabSwitch} onChange={(e) => setSettings({ ...settings, autoSubmitOnTabSwitch: e.target.checked })} />
                <span />
              </label>
            </div>
            <div className="setting-row">
              <div className="text">
                <strong>Live camera monitoring</strong>
                <span>Candidates must allow camera access before they begin and keep it on. You can watch them live under Live monitoring. Video is never recorded or stored.</span>
              </div>
              <label className="switch">
                <input type="checkbox" checked={settings.cameraMonitoring} onChange={(e) => setSettings({ ...settings, cameraMonitoring: e.target.checked })} />
                <span />
              </label>
            </div>
          </section>
        </>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Brand from "@/components/Brand";
import Logo from "@/components/Logo";
import { IconAlert, IconArrowRight, IconClock, IconId, IconLock, IconPlus, IconShield, IconUser, IconUsers } from "@/components/Icons";
import { api, candidateStore } from "@/lib/client";
import { DEFAULT_SETTINGS, DEPARTMENTS, DEPARTMENT_KEYS, isDepartmentKey, type DepartmentKey } from "@/lib/papers";

const INTRO_KEY = "exam_intro_seen";

export default function WelcomePage() {
  const router = useRouter();
  const [intro, setIntro] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [department, setDepartment] = useState<DepartmentKey | "">("");
  const [error, setError] = useState("");
  const [passMarks, setPassMarks] = useState({
    technical: DEFAULT_SETTINGS.papers.technical.passMark,
    safety: DEFAULT_SETTINGS.papers.safety.passMark,
  });

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(INTRO_KEY) === "1";
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* ignore */
    }
    setIntro(!seen);

    const c = candidateStore.get();
    if (c) {
      setName(c.name);
      setEmployeeId(c.employeeId);
      if (isDepartmentKey(c.department)) setDepartment(c.department);
    }
    api<{ papers: { key: "technical" | "safety"; passMark: number }[] }>("/api/papers")
      .then((d) => {
        const m = { ...passMarks };
        d.papers.forEach((p) => (m[p.key] = p.passMark));
        setPassMarks(m);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Content animations wait for the intro splash to finish.
  const base = intro ? 2.3 : 0.05;
  const delay = (step: number) => ({ animationDelay: `${base + step * 0.09}s` });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, " ");
    const id = employeeId.trim().toUpperCase();
    if (n.length < 2) return setError("Please enter your full name.");
    if (!/^[A-Z0-9\-/_.]{2,40}$/.test(id)) return setError("Please enter a valid employee ID (letters, numbers, - / _ .).");
    if (!department) return setError("Please select your department.");
    setError("");
    candidateStore.set({ name: n, employeeId: id, department });
    router.push("/papers");
  }

  if (intro === null) return <div className="page" />;

  return (
    <div className="page">
      {intro && (
        <div className="splash" aria-hidden="true">
          <div className="splash-inner">
            <div className="splash-logo">
              <svg className="splash-ring" viewBox="0 0 148 148">
                <circle cx="74" cy="74" r="70" />
              </svg>
              <Logo size={96} />
            </div>
            <div className="splash-title">Exam Portal</div>
            <div className="splash-tag">online examination</div>
            <div className="splash-bar"><span /></div>
          </div>
        </div>
      )}

      <header className="topbar">
        <div className="rise" style={delay(0)}>
          <Brand />
        </div>
        <Link href="/admin/login" className="admin-pill glass rise" style={delay(1)} aria-label="Administrator sign in">
          <span className="pill-text">Administrator</span>
          <span className="avatar">
            <IconUser size={18} />
          </span>
        </Link>
      </header>

      <main className="hero">
        <section className="hero-copy">
          <span className="eyebrow rise" style={delay(2)}>Online Examinations</span>
          <h1 className="rise" style={delay(3)}>
            Welcome to the <em>Exam</em> Portal
          </h1>
          <p className="hero-lead rise" style={delay(4)}>
            The official examination portal for technical and safety certification. Enter your details to begin.
          </p>

          <form className="entry-card glass rise" style={delay(5)} onSubmit={submit} noValidate>
            <h2>Candidate details</h2>
            <div className="entry-grid">
              <div className="field">
                <label htmlFor="name">Full name</label>
                <div className="input-wrap">
                  <IconUser size={18} />
                  <input
                    id="name"
                    className="input"
                    placeholder="e.g. Nimal Perera"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    maxLength={120}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="emp">Employee ID</label>
                <div className="input-wrap">
                  <IconId size={18} />
                  <input
                    id="emp"
                    className="input"
                    placeholder="e.g. SBL-1024"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    autoComplete="off"
                    maxLength={40}
                  />
                </div>
              </div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label htmlFor="dept">Department</label>
                <div className="input-wrap">
                  <IconUsers size={18} />
                  <select
                    id="dept"
                    className="select"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as DepartmentKey | "")}
                  >
                    <option value="" disabled>Select your department</option>
                    {DEPARTMENT_KEYS.map((k) => (
                      <option key={k} value={k}>{DEPARTMENTS[k].title}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            {error && (
              <div className="form-error">
                <IconAlert size={16} /> {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block">
              Continue to examinations <IconArrowRight size={18} />
            </button>
          </form>

          <div className="hero-foot rise" style={delay(6)}>
            <span><IconShield size={16} /> Secure, individually generated papers</span>
            <span><IconClock size={16} /> Timed examinations</span>
            <span><IconLock size={16} /> Tab changes submit automatically</span>
          </div>
        </section>

        <section className="scene" aria-hidden="true">
          <div className="scene-plane" style={{ animationDelay: `${base + 0.1}s` }}>
            <div className="tile tile-plus glass">
              <span><IconPlus size={22} /></span>
            </div>

            <div className="tile tile-1 glass">
              <div className="glow glow-a" />
              <div className="paper-sheet">
                <small>Paper 1</small>
                <strong>{passMarks.technical}% to pass</strong>
                <div className="bars"><i style={{ height: "45%" }} /><i style={{ height: "80%" }} /><i style={{ height: "60%" }} /><i style={{ height: "95%" }} /><i style={{ height: "70%" }} /></div>
              </div>
              <h4>Technical Examination</h4>
              <p>Paper 1 · Multiple choice</p>
              <span className="tile-dots">···</span>
            </div>

            <div className="tile tile-2 glass">
              <div className="glow glow-b" />
              <div className="paper-sheet">
                <small>Paper 2</small>
                <strong>{passMarks.safety}% to pass</strong>
                <div className="bars navy"><i style={{ height: "60%" }} /><i style={{ height: "90%" }} /><i style={{ height: "50%" }} /><i style={{ height: "100%" }} /><i style={{ height: "75%" }} /><i style={{ height: "85%" }} /></div>
              </div>
              <h4>Safety Examination</h4>
              <p>Paper 2 · Multiple choice</p>
              <span className="tile-dots">···</span>
            </div>

            <div className="tile tile-stat glass">
              <p>Answer options per question</p>
              <span className="big">5 choices</span>
            </div>

            <div className="tile tile-chips">
              <span>Technical</span>
              <span>Safety</span>
              <span>Certification</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

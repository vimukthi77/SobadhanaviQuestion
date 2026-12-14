import Link from "next/link";
import { getDb } from "@/lib/mongodb";
import { getSettings } from "@/lib/settings";
import { attemptsCol, questionsCol } from "@/lib/attempts";
import { PAPERS, PAPER_KEYS, departmentTitle } from "@/lib/papers";
import { IconAlert, IconArrowRight, IconChart, IconCpu, IconShield, IconUsers } from "@/components/Icons";

export const dynamic = "force-dynamic";

function fmtDate(d?: Date) {
  return d ? d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
}

export default async function Dashboard() {
  let content;
  try {
    const db = await getDb();
    const [settings, qCounts, attempts, recent, candidates, active] = await Promise.all([
      getSettings(db),
      Promise.all(PAPER_KEYS.map((k) => questionsCol(db).countDocuments({ paper: k }))),
      Promise.all(
        PAPER_KEYS.map(async (k) => {
          const done = await attemptsCol(db).countDocuments({ paper: k, status: "submitted" });
          const passed = await attemptsCol(db).countDocuments({ paper: k, status: "submitted", passed: true });
          return { done, passed };
        }),
      ),
      attemptsCol(db)
        .find({ status: "submitted" }, { projection: { items: 0, token: 0 } })
        .sort({ submittedAt: -1 })
        .limit(8)
        .toArray(),
      attemptsCol(db).distinct("employeeId"),
      attemptsCol(db).countDocuments({ status: "in_progress", expiresAt: { $gt: new Date() } }),
    ]);

    const totalDone = attempts[0].done + attempts[1].done;
    const totalPassed = attempts[0].passed + attempts[1].passed;

    content = (
      <>
        <div className="stats-grid">
          <div className="stat-card glass rise d1">
            <span className="stat-icon"><IconCpu size={22} /></span>
            <span className="value">{qCounts[0]}</span>
            <span className="label">Technical questions</span>
          </div>
          <div className="stat-card glass rise d2">
            <span className="stat-icon navy"><IconShield size={22} /></span>
            <span className="value">{qCounts[1]}</span>
            <span className="label">Safety questions</span>
          </div>
          <div className="stat-card glass rise d3">
            <span className="stat-icon"><IconUsers size={22} /></span>
            <span className="value">{candidates.length}</span>
            <span className="label">Candidates · {active} sitting now</span>
          </div>
          <div className="stat-card glass rise d4">
            <span className="stat-icon navy"><IconChart size={22} /></span>
            <span className="value">{totalDone ? Math.round((totalPassed / totalDone) * 100) : 0}%</span>
            <span className="label">Overall pass rate · {totalDone} papers</span>
          </div>
        </div>

        <div className="dash-grid">
          <section className="glass card rise d3">
            <div className="section-title">
              <h3>Recent submissions</h3>
              <Link href="/admin/history" className="btn btn-ghost btn-sm">View all <IconArrowRight size={16} /></Link>
            </div>
            {recent.length === 0 ? (
              <div className="empty"><p>No examinations have been submitted yet.</p></div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th>Candidate</th><th>Paper</th><th>Score</th><th>Result</th><th>Submitted</th></tr>
                  </thead>
                  <tbody>
                    {recent.map((a) => (
                      <tr key={String(a._id)}>
                        <td><div className="cell-strong">{a.name}</div><div className="cell-sub">{a.employeeId} · {departmentTitle(a.department)}</div></td>
                        <td>{PAPERS[a.paper].label}</td>
                        <td className="nowrap">{a.score}/{a.total} · {a.percentage}%</td>
                        <td><span className={`badge ${a.passed ? "badge-pass" : "badge-fail"}`}>{a.passed ? "Pass" : "Fail"}</span></td>
                        <td className="nowrap muted">{fmtDate(a.submittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="glass card rise d4" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <h3>Paper performance</h3>
              <Link href="/admin/settings" className="btn btn-ghost btn-sm">Settings</Link>
            </div>
            {PAPER_KEYS.map((k, i) => {
              const s = settings.papers[k];
              const rate = attempts[i].done ? Math.round((attempts[i].passed / attempts[i].done) * 100) : 0;
              const short = qCounts[i] < s.questionCount;
              return (
                <div key={k} style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <div>
                      <strong>{PAPERS[k].label}: {PAPERS[k].title}</strong>
                      <div className="cell-sub">Pass mark {s.passMark}% · {s.questionCount} questions · {s.durationMinutes} min</div>
                    </div>
                    <strong style={{ fontSize: 20 }}>{rate}%</strong>
                  </div>
                  <div className="meter"><span style={{ width: `${rate}%` }} /></div>
                  <div className="cell-sub">{attempts[i].passed} passed of {attempts[i].done} submitted</div>
                  {short && (
                    <div className="notice notice-warn" style={{ fontSize: 13 }}>
                      <IconAlert size={16} /> Only {qCounts[i]} questions in the bank. Add at least {s.questionCount - qCounts[i]} more, ideally several times the paper size so concurrent candidates receive different questions.
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      </>
    );
  } catch (err) {
    console.error(err);
    content = (
      <div className="notice notice-error"><IconAlert size={18} /> Could not connect to the database. Check the MongoDB connection settings and network access.</div>
    );
  }

  return (
    <>
      <div className="admin-head">
        <div className="rise">
          <span className="eyebrow">Overview</span>
          <h1>Examination insights</h1>
        </div>
        <Link href="/admin/questions" className="btn btn-primary rise d1">Manage questions <IconArrowRight size={18} /></Link>
      </div>
      {content}
    </>
  );
}

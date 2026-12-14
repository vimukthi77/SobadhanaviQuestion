import crypto from "crypto";
import { ObjectId, type Db } from "mongodb";
import { DEPARTMENT_KEYS, isDepartmentKey, type DepartmentKey, type PaperKey, type SubmitReason } from "./papers";
import { getSettings } from "./settings";

export interface QuestionDoc {
  _id: ObjectId;
  paper: PaperKey;
  /** Technical questions only: the department the question belongs to. */
  department?: DepartmentKey;
  text: string;
  options: string[];
  correctIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttemptItem {
  questionId: ObjectId;
  /** Department of the question (technical paper only). */
  department?: DepartmentKey;
  text: string;
  /** Options in the order shown to this candidate. */
  options: string[];
  /** Index of the correct option within `options`. */
  correctIndex: number;
  selected: number | null;
  selections: number;
}

export interface AttemptDoc {
  _id: ObjectId;
  token: string;
  name: string;
  employeeId: string;
  /** Candidate's department. Missing on attempts created before departments existed. */
  department?: DepartmentKey;
  paper: PaperKey;
  items: AttemptItem[];
  status: "in_progress" | "submitted";
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
  submitReason?: SubmitReason;
  score?: number;
  total: number;
  percentage?: number;
  passMark: number;
  passed?: boolean;
  maxSelections: number;
  autoSubmitOnTabSwitch: boolean;
  cameraRequired?: boolean;
  /** Last camera heartbeat from the candidate's browser. */
  cameraSeenAt?: Date;
  cameraActive?: boolean;
}

/** Grace period for network latency after the timer reaches zero. */
const GRACE_MS = 10_000;

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function normalizeEmployeeId(id: string) {
  return id.trim().toUpperCase();
}

export const attemptsCol = (db: Db) => db.collection<AttemptDoc>("attempts");
export const questionsCol = (db: Db) => db.collection<QuestionDoc>("questions");

/**
 * Creates a new attempt with a per-candidate random question set.
 * Questions currently held by other in-progress attempts of the same paper are used last,
 * so candidates sitting the paper at the same time receive different questions whenever
 * the question bank is large enough. Option order is shuffled per candidate as well.
 */
export function createAttempt(db: Db, name: string, employeeId: string, department: DepartmentKey, paper: PaperKey) {
  // Serialize so candidates starting at the same instant still see each other's question sets.
  const run = startQueue.then(() => buildAttempt(db, name, employeeId, department, paper));
  startQueue = run.catch(() => undefined);
  return run;
}

let startQueue: Promise<unknown> = Promise.resolve();

type PoolQuestion = Pick<QuestionDoc, "_id" | "department" | "text" | "options" | "correctIndex">;

/** Picks `count` questions, preferring ones not currently in use by other candidates. */
function pick(pool: PoolQuestion[], inUse: Set<string>, count: number) {
  const fresh = shuffle(pool.filter((q) => !inUse.has(String(q._id))));
  const shared = shuffle(pool.filter((q) => inUse.has(String(q._id))));
  return [...fresh, ...shared].slice(0, Math.min(count, pool.length));
}

async function buildAttempt(db: Db, name: string, employeeId: string, department: DepartmentKey, paper: PaperKey) {
  const settings = await getSettings(db);
  const paperSettings = settings.papers[paper];

  const pool = await questionsCol(db)
    .find({ paper }, { projection: { department: 1, text: 1, options: 1, correctIndex: 1 } })
    .toArray();

  const active = await attemptsCol(db)
    .find(
      { paper, status: "in_progress", expiresAt: { $gt: new Date() } },
      { projection: { "items.questionId": 1 } },
    )
    .toArray();
  const inUse = new Set(active.flatMap((a) => a.items.map((i) => String(i.questionId))));

  let chosen: PoolQuestion[];
  if (paper === "technical") {
    // The technical paper mixes questions from each department in the numbers set for the candidate's department.
    const mix = settings.technicalMix[department];
    chosen = DEPARTMENT_KEYS.flatMap((d) =>
      pick(pool.filter((q) => q.department === d), inUse, mix[d]),
    );
  } else {
    chosen = pick(pool, inUse, paperSettings.questionCount);
  }
  if (chosen.length === 0) return null;
  chosen = shuffle(chosen);

  const items: AttemptItem[] = chosen.map((q) => {
    const order = shuffle(q.options.map((_, i) => i));
    return {
      questionId: q._id,
      ...(q.department ? { department: q.department } : {}),
      text: q.text,
      options: order.map((i) => q.options[i]),
      correctIndex: order.indexOf(q.correctIndex),
      selected: null,
      selections: 0,
    };
  });

  const now = new Date();
  const doc: AttemptDoc = {
    _id: new ObjectId(),
    token: crypto.randomBytes(24).toString("base64url"),
    name: name.trim(),
    employeeId: normalizeEmployeeId(employeeId),
    department,
    paper,
    items,
    status: "in_progress",
    startedAt: now,
    expiresAt: new Date(now.getTime() + paperSettings.durationMinutes * 60_000),
    total: items.length,
    passMark: paperSettings.passMark,
    maxSelections: settings.maxAnswerSelections,
    autoSubmitOnTabSwitch: settings.autoSubmitOnTabSwitch,
    cameraRequired: settings.cameraMonitoring,
  };
  await attemptsCol(db).insertOne(doc);
  return doc;
}

export function gradeItems(items: AttemptItem[], passMark: number) {
  const score = items.filter((i) => i.selected !== null && i.selected === i.correctIndex).length;
  const total = items.length;
  const percentage = total ? Math.round((score / total) * 10000) / 100 : 0;
  return { score, total, percentage, passed: percentage >= passMark };
}

/** Grades and closes an attempt. Safe to call more than once. */
export async function finalizeAttempt(db: Db, attempt: AttemptDoc, reason: SubmitReason) {
  if (attempt.status === "submitted") return attempt;
  const result = gradeItems(attempt.items, attempt.passMark);
  const updated = await attemptsCol(db).findOneAndUpdate(
    { _id: attempt._id, status: "in_progress" },
    { $set: { status: "submitted", submittedAt: new Date(), submitReason: reason, ...result } },
    { returnDocument: "after" },
  );
  return updated ?? (await attemptsCol(db).findOne({ _id: attempt._id }))!;
}

export function isExpired(attempt: AttemptDoc) {
  return attempt.status === "in_progress" && Date.now() > attempt.expiresAt.getTime() + GRACE_MS;
}

/** Loads an attempt and closes it automatically if its time has run out. */
export async function loadAttempt(db: Db, id: ObjectId) {
  const attempt = await attemptsCol(db).findOne({ _id: id });
  if (attempt && isExpired(attempt)) return finalizeAttempt(db, attempt, "timeout");
  return attempt;
}

export function tokenMatches(attempt: AttemptDoc, token: unknown) {
  if (typeof token !== "string" || token.length !== attempt.token.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(attempt.token));
}

/** The view sent to the candidate. Correct answers are only included after submission. */
export function candidateView(a: AttemptDoc) {
  const base = {
    id: String(a._id),
    name: a.name,
    employeeId: a.employeeId,
    department: a.department ?? null,
    paper: a.paper,
    status: a.status,
    startedAt: a.startedAt,
    expiresAt: a.expiresAt,
    serverNow: new Date(),
    total: a.total,
    maxSelections: a.maxSelections,
    autoSubmitOnTabSwitch: a.autoSubmitOnTabSwitch,
    cameraRequired: !!a.cameraRequired,
  };
  if (a.status === "in_progress") {
    return {
      ...base,
      items: a.items.map((i) => ({ text: i.text, options: i.options, selected: i.selected, selections: i.selections })),
    };
  }
  return {
    ...base,
    submittedAt: a.submittedAt,
    submitReason: a.submitReason,
    score: a.score,
    percentage: a.percentage,
    passMark: a.passMark,
    passed: a.passed,
    items: a.items.map((i) => ({
      text: i.text,
      options: i.options,
      selected: i.selected,
      selections: i.selections,
      correctIndex: i.correctIndex,
    })),
  };
}

export function summaryView(a: AttemptDoc) {
  return {
    id: String(a._id),
    name: a.name,
    employeeId: a.employeeId,
    department: a.department ?? null,
    paper: a.paper,
    status: a.status,
    startedAt: a.startedAt,
    submittedAt: a.submittedAt ?? null,
    submitReason: a.submitReason ?? null,
    score: a.score ?? null,
    total: a.total,
    percentage: a.percentage ?? null,
    passMark: a.passMark,
    passed: a.passed ?? null,
    answered: a.items.filter((i) => i.selected !== null).length,
  };
}

export function validateQuestion(input: unknown): { ok: true; value: Omit<QuestionDoc, "_id" | "createdAt" | "updatedAt"> } | { ok: false; error: string } {
  const q = (input || {}) as Record<string, unknown>;
  const paper = q.paper;
  if (paper !== "technical" && paper !== "safety") return { ok: false, error: "Select a valid paper" };
  const text = typeof q.text === "string" ? q.text.trim() : "";
  if (!text) return { ok: false, error: "Question text is required" };
  if (!Array.isArray(q.options) || q.options.length !== 5) return { ok: false, error: "Exactly five options are required" };
  const options = q.options.map((o) => (typeof o === "string" ? o.trim() : ""));
  if (options.some((o) => !o)) return { ok: false, error: "All five options must be filled in" };
  if (new Set(options.map((o) => o.toLowerCase())).size !== 5) return { ok: false, error: "Options must be different from each other" };
  const correctIndex = Number(q.correctIndex);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 4) return { ok: false, error: "Select the correct answer" };
  if (paper === "technical") {
    if (!isDepartmentKey(q.department)) return { ok: false, error: "Select the department for this technical question" };
    return { ok: true, value: { paper, department: q.department, text, options, correctIndex } };
  }
  return { ok: true, value: { paper, text, options, correctIndex } };
}

// Shared between client and server. Do not import server-only modules here.

export type PaperKey = "technical" | "safety";

export const PAPER_KEYS: PaperKey[] = ["technical", "safety"];

export const PAPERS: Record<
  PaperKey,
  { key: PaperKey; number: number; title: string; label: string; description: string }
> = {
  technical: {
    key: "technical",
    number: 1,
    title: "Technical Examination",
    label: "Paper 1",
    description: "Assesses technical knowledge, procedures and operational standards.",
  },
  safety: {
    key: "safety",
    number: 2,
    title: "Safety Examination",
    label: "Paper 2",
    description: "Assesses workplace safety rules, hazard awareness and emergency response.",
  },
};

export const OPTION_LETTERS = ["A", "B", "C", "D", "E"];

export type DepartmentKey = "operation" | "mechanical" | "electrical";

export const DEPARTMENT_KEYS: DepartmentKey[] = ["operation", "mechanical", "electrical"];

export const DEPARTMENTS: Record<DepartmentKey, { key: DepartmentKey; title: string; short: string }> = {
  operation: { key: "operation", title: "Operation", short: "Operation" },
  mechanical: { key: "mechanical", title: "Maintenance Mechanical", short: "Mechanical" },
  electrical: { key: "electrical", title: "Maintenance Electrical", short: "Electrical" },
};

export function isDepartmentKey(v: unknown): v is DepartmentKey {
  return v === "operation" || v === "mechanical" || v === "electrical";
}

export function departmentTitle(v: unknown) {
  return isDepartmentKey(v) ? DEPARTMENTS[v].title : "-";
}

/** Number of technical questions drawn from each question department. */
export type DepartmentMix = Record<DepartmentKey, number>;

export function mixTotal(mix: DepartmentMix) {
  return DEPARTMENT_KEYS.reduce((n, k) => n + (mix[k] || 0), 0);
}

export interface PaperSettings {
  passMark: number;
  /** Used by the safety paper. The technical paper size comes from `technicalMix`. */
  questionCount: number;
  durationMinutes: number;
}

export interface Settings {
  papers: Record<PaperKey, PaperSettings>;
  /** Technical paper: for each candidate department, how many questions to draw from each question department. */
  technicalMix: Record<DepartmentKey, DepartmentMix>;
  maxAnswerSelections: number;
  autoSubmitOnTabSwitch: boolean;
  /** Candidates must turn on their camera; administrators can watch it live (never recorded). */
  cameraMonitoring: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  papers: {
    technical: { passMark: 80, questionCount: 20, durationMinutes: 30 },
    safety: { passMark: 100, questionCount: 10, durationMinutes: 20 },
  },
  technicalMix: {
    operation: { operation: 15, mechanical: 5, electrical: 5 },
    mechanical: { operation: 5, mechanical: 15, electrical: 5 },
    electrical: { operation: 5, mechanical: 5, electrical: 15 },
  },
  maxAnswerSelections: 3,
  autoSubmitOnTabSwitch: true,
  cameraMonitoring: false,
};

export function isPaperKey(v: unknown): v is PaperKey {
  return v === "technical" || v === "safety";
}

export type SubmitReason = "manual" | "timeout" | "tab_switch";

export const SUBMIT_REASON_LABEL: Record<SubmitReason, string> = {
  manual: "Submitted by candidate",
  timeout: "Auto-submitted: time expired",
  tab_switch: "Auto-submitted: browser tab changed",
};

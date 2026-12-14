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

export interface PaperSettings {
  passMark: number;
  questionCount: number;
  durationMinutes: number;
}

export interface Settings {
  papers: Record<PaperKey, PaperSettings>;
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

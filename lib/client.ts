"use client";

import type { DepartmentKey } from "./papers";

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers || {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error || "Request failed", res.status);
  return data as T;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export interface Candidate {
  name: string;
  employeeId: string;
  /** Missing for candidates saved before departments were introduced; they must sign in again. */
  department?: DepartmentKey;
}

const CANDIDATE_KEY = "exam_candidate";
const TOKENS_KEY = "exam_tokens";

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export const candidateStore = {
  get: () => readStore<Candidate | null>(CANDIDATE_KEY, null),
  set: (c: Candidate) => writeStore(CANDIDATE_KEY, c),
  clear: () => {
    try {
      localStorage.removeItem(CANDIDATE_KEY);
    } catch {
      /* ignore */
    }
  },
};

export const tokenStore = {
  get: (attemptId: string) => readStore<Record<string, string>>(TOKENS_KEY, {})[attemptId] || null,
  set: (attemptId: string, token: string) =>
    writeStore(TOKENS_KEY, { ...readStore<Record<string, string>>(TOKENS_KEY, {}), [attemptId]: token }),
};

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "-";
  const d = new Date(value);
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function formatPercent(v: number | null | undefined) {
  if (v === null || v === undefined) return "-";
  return `${Number.isInteger(v) ? v : v.toFixed(2)}%`;
}

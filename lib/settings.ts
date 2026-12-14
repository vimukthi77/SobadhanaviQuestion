import type { Db } from "mongodb";
import { DEFAULT_SETTINGS, DEPARTMENT_KEYS, PAPER_KEYS, mixTotal, type Settings } from "./papers";

const SETTINGS_ID = "global";

function clamp(n: unknown, min: number, max: number, fallback: number) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
}

export function normalizeSettings(input: Partial<Settings> | null | undefined): Settings {
  const src = input || {};
  const papers = {} as Settings["papers"];
  for (const key of PAPER_KEYS) {
    const d = DEFAULT_SETTINGS.papers[key];
    const p = (src.papers?.[key] || {}) as Partial<Settings["papers"][typeof key]>;
    papers[key] = {
      passMark: clamp(p.passMark, 0, 100, d.passMark),
      questionCount: clamp(p.questionCount, 1, 500, d.questionCount),
      durationMinutes: clamp(p.durationMinutes, 1, 600, d.durationMinutes),
    };
  }
  const technicalMix = {} as Settings["technicalMix"];
  for (const cand of DEPARTMENT_KEYS) {
    const d = DEFAULT_SETTINGS.technicalMix[cand];
    const m = (src.technicalMix?.[cand] || {}) as Partial<Settings["technicalMix"][typeof cand]>;
    technicalMix[cand] = {} as Settings["technicalMix"][typeof cand];
    for (const qd of DEPARTMENT_KEYS) technicalMix[cand][qd] = clamp(m[qd], 0, 500, d[qd]);
    // A technical paper needs at least one question.
    if (mixTotal(technicalMix[cand]) === 0) technicalMix[cand] = { ...d };
  }
  return {
    papers,
    technicalMix,
    maxAnswerSelections: clamp(src.maxAnswerSelections, 1, 10, DEFAULT_SETTINGS.maxAnswerSelections),
    autoSubmitOnTabSwitch:
      typeof src.autoSubmitOnTabSwitch === "boolean"
        ? src.autoSubmitOnTabSwitch
        : DEFAULT_SETTINGS.autoSubmitOnTabSwitch,
    cameraMonitoring:
      typeof src.cameraMonitoring === "boolean" ? src.cameraMonitoring : DEFAULT_SETTINGS.cameraMonitoring,
  };
}

export async function getSettings(db: Db): Promise<Settings> {
  const doc = await db.collection<{ _id: string } & Settings>("settings").findOne({ _id: SETTINGS_ID });
  return normalizeSettings(doc);
}

export async function saveSettings(db: Db, input: Partial<Settings>) {
  const settings = normalizeSettings(input);
  await db
    .collection<{ _id: string } & Settings>("settings")
    .updateOne({ _id: SETTINGS_ID }, { $set: { ...settings, updatedAt: new Date() } }, { upsert: true });
  return settings;
}

// Parses bulk question input. Two formats are supported:
//
// 1. CSV (with or without header row):
//    Question,Option A,Option B,Option C,Option D,Option E,Correct
//    "What is ...?",First,Second,Third,Fourth,Fifth,C
//
// 2. Text blocks separated by a blank line:
//    1. What is ...?
//    A) First
//    B) Second
//    C) Third
//    D) Fourth
//    E) Fifth
//    Answer: C

export interface ParsedQuestion {
  text: string;
  options: string[];
  correctIndex: number;
  error?: string;
}

const LETTERS = ["A", "B", "C", "D", "E"];

function letterToIndex(v: string) {
  const s = v.trim().replace(/^option\s*/i, "").replace(/[).:\s]/g, "").toUpperCase();
  if (LETTERS.includes(s)) return LETTERS.indexOf(s);
  const n = Number(s);
  if (Number.isInteger(n) && n >= 1 && n <= 5) return n - 1;
  return -1;
}

function check(q: ParsedQuestion): ParsedQuestion {
  if (!q.text) return { ...q, error: "Question text is missing" };
  if (q.options.length !== 5 || q.options.some((o) => !o)) return { ...q, error: "Five options are required" };
  if (new Set(q.options.map((o) => o.toLowerCase())).size !== 5) return { ...q, error: "Options must be different" };
  if (q.correctIndex < 0) return { ...q, error: "Correct answer must be A, B, C, D or E" };
  return q;
}

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const text = input.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function fromCsv(input: string): ParsedQuestion[] {
  const rows = parseCsv(input);
  if (rows.length && /question/i.test(rows[0][0] || "") && letterToIndex(rows[0][6] || "") < 0) rows.shift();
  return rows.map((r) =>
    check({
      text: (r[0] || "").trim(),
      options: r.slice(1, 6).map((o) => (o || "").trim()),
      correctIndex: letterToIndex(r[6] || ""),
    }),
  );
}

function fromBlocks(input: string): ParsedQuestion[] {
  const blocks = input
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.map((block) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const options: string[] = [];
    const textLines: string[] = [];
    let correctIndex = -1;
    for (const line of lines) {
      const opt = line.match(/^\(?([A-Ea-e])[).:\-]\s*(.+)$/);
      const ans = line.match(/^(?:answer|correct(?:\s*answer)?|ans)\s*[:\-]\s*(.+)$/i);
      if (ans) correctIndex = letterToIndex(ans[1]);
      else if (opt && options.length < 5 && LETTERS[options.length] === opt[1].toUpperCase()) options.push(opt[2].trim());
      else if (options.length === 0) textLines.push(line);
    }
    const text = textLines.join(" ").replace(/^(?:q(?:uestion)?\s*)?\d+\s*[).:\-]\s*/i, "").trim();
    return check({ text, options, correctIndex });
  });
}

export function parseQuestions(input: string): ParsedQuestion[] {
  const trimmed = input.trim();
  if (!trimmed) return [];
  const firstLine = trimmed.split(/\r?\n/)[0];
  const looksCsv = (firstLine.match(/,/g) || []).length >= 6;
  return looksCsv ? fromCsv(trimmed) : fromBlocks(trimmed);
}

export const CSV_TEMPLATE =
  "Question,Option A,Option B,Option C,Option D,Option E,Correct\n" +
  '"What is the first step before servicing electrical equipment?",Inform the supervisor,Isolate and lock out the power supply,Wear gloves,Check the manual,Clean the area,B\n';

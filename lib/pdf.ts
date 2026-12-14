"use client";

import { OPTION_LETTERS, PAPERS, SUBMIT_REASON_LABEL, departmentTitle, type DepartmentKey, type PaperKey, type SubmitReason } from "./papers";
import { formatDate, formatPercent } from "./client";
import { LOGO_SRC } from "@/components/Logo";

const NAVY: [number, number, number] = [0, 16, 91];
const PRIMARY: [number, number, number] = [96, 97, 182];
const MUTED: [number, number, number] = [93, 101, 133];
const GREEN: [number, number, number] = [31, 138, 91];
const RED: [number, number, number] = [192, 57, 43];

// Rasterises the logo image (any browser-supported format) to a PNG data URL for jsPDF.
async function loadLogo(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = LOGO_SRC;
    await img.decode();
    const canvas = document.createElement("canvas");
    const scale = 256 / Math.max(img.naturalWidth || 256, img.naturalHeight || 256);
    canvas.width = Math.round((img.naturalWidth || 256) * scale);
    canvas.height = Math.round((img.naturalHeight || 256) * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

async function createDoc(title: string, subtitle: string) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  const logo = await loadLogo();
  if (logo) {
    const props = doc.getImageProperties(logo);
    const ratio = props.width / props.height;
    const h = Math.min(22, 60 / ratio);
    doc.addImage(logo, "PNG", 14, 9 + (22 - h) / 2, h * ratio, h);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text("EXAM PORTAL", w - 14, 18, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("Online Examination Portal", w - 14, 24, { align: "right" });

  doc.setDrawColor(...PRIMARY);
  doc.setLineWidth(0.6);
  doc.line(14, 34, w - 14, 34);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text(title, 14, 44);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(subtitle, 14, 50);

  return { doc, autoTable, w };
}

function footer(doc: import("jspdf").jsPDF) {
  const pages = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`Generated ${formatDate(new Date())}`, 14, h - 8);
    doc.text(`Page ${i} of ${pages}`, w - 14, h - 8, { align: "right" });
  }
}

function safeName(s: string) {
  return s.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
}

export interface MarkRow {
  paper: PaperKey;
  score: number | null;
  total: number;
  percentage: number | null;
  passMark: number;
  passed: boolean | null;
  submittedAt: string | null;
}

/** Candidate-facing result sheet. Contains marks only, never questions or answers. */
export async function downloadMarksSheet(candidate: { name: string; employeeId: string; department?: DepartmentKey | null }, rows: MarkRow[]) {
  const { doc, autoTable } = await createDoc(
    "Examination Result Sheet",
    "This document lists examination marks only.",
  );

  autoTable(doc, {
    startY: 56,
    theme: "plain",
    styles: { fontSize: 10, textColor: NAVY, cellPadding: 1.8 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 40, textColor: MUTED } },
    body: [
      ["Candidate name", candidate.name],
      ["Employee ID", candidate.employeeId],
      ["Department", departmentTitle(candidate.department)],
    ],
  });

  const startY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  autoTable(doc, {
    startY,
    head: [["Paper", "Marks", "Percentage", "Pass mark", "Result", "Completed"]],
    body: rows.map((r) => [
      `${PAPERS[r.paper].label} - ${PAPERS[r.paper].title}`,
      r.score === null ? "-" : `${r.score} / ${r.total}`,
      formatPercent(r.percentage),
      `${r.passMark}%`,
      r.passed === null ? "-" : r.passed ? "PASS" : "FAIL",
      formatDate(r.submittedAt),
    ]),
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9.5, cellPadding: 3, textColor: NAVY },
    alternateRowStyles: { fillColor: [244, 245, 251] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = data.cell.raw === "PASS" ? GREEN : data.cell.raw === "FAIL" ? RED : NAVY;
      }
    },
  });

  if (rows.length > 1 && rows.every((r) => r.passed !== null)) {
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    const all = rows.every((r) => r.passed);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...(all ? GREEN : RED));
    doc.text(`Overall status: ${all ? "Passed all examinations" : "Not all examinations passed"}`, 14, y);
  }

  footer(doc);
  doc.save(`Result_${safeName(candidate.employeeId)}_${safeName(candidate.name)}.pdf`);
}

export interface AttemptDetail {
  id: string;
  name: string;
  employeeId: string;
  department: DepartmentKey | null;
  paper: PaperKey;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  submitReason: SubmitReason | null;
  score: number | null;
  total: number;
  percentage: number | null;
  passMark: number;
  passed: boolean | null;
  answered: number;
  items: { text: string; options: string[]; correctIndex: number; selected: number | null; selections: number }[];
}

/** Administrator report with the full answer breakdown. */
export async function downloadAttemptReport(a: AttemptDetail) {
  const { doc, autoTable } = await createDoc(
    `Candidate Report - ${PAPERS[a.paper].label}: ${PAPERS[a.paper].title}`,
    "Confidential - for administrative use only.",
  );

  autoTable(doc, {
    startY: 56,
    theme: "plain",
    styles: { fontSize: 9.5, textColor: NAVY, cellPadding: 1.5 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 38, textColor: MUTED }, 2: { fontStyle: "bold", cellWidth: 32, textColor: MUTED } },
    body: [
      ["Candidate name", a.name, "Employee ID", a.employeeId],
      ["Department", departmentTitle(a.department), "Paper", PAPERS[a.paper].title],
      ["Marks", a.score === null ? "-" : `${a.score} / ${a.total}`, "Percentage", formatPercent(a.percentage)],
      ["Pass mark", `${a.passMark}%`, "Result", a.passed === null ? "In progress" : a.passed ? "PASS" : "FAIL"],
      ["Started", formatDate(a.startedAt), "Submitted", formatDate(a.submittedAt)],
      ["Submission", a.submitReason ? SUBMIT_REASON_LABEL[a.submitReason] : "-", "Answered", `${a.answered} of ${a.total}`],
    ],
  });

  const startY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  autoTable(doc, {
    startY,
    head: [["#", "Question", "Candidate answer", "Correct answer", "Result"]],
    body: a.items.map((it, i) => {
      const sel = it.selected === null ? "Not answered" : `${OPTION_LETTERS[it.selected]}. ${it.options[it.selected]}`;
      const cor = `${OPTION_LETTERS[it.correctIndex]}. ${it.options[it.correctIndex]}`;
      return [String(i + 1), it.text, sel, cor, it.selected === it.correctIndex ? "Correct" : "Wrong"];
    }),
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 2.4, textColor: NAVY, valign: "top" },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 70 }, 4: { cellWidth: 18, fontStyle: "bold" } },
    alternateRowStyles: { fillColor: [244, 245, 251] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        data.cell.styles.textColor = data.cell.raw === "Correct" ? GREEN : RED;
      }
    },
  });

  footer(doc);
  doc.save(`Report_${safeName(a.employeeId)}_${a.paper}_${safeName(a.name)}.pdf`);
}

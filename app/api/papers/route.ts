import { getDb } from "@/lib/mongodb";
import { getSettings } from "@/lib/settings";
import { DEPARTMENT_KEYS, PAPER_KEYS, isDepartmentKey } from "@/lib/papers";
import { questionsCol } from "@/lib/attempts";
import { ok, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Paper information for candidates. Pass ?department= to get the technical paper size for that
 * department (it is made up of a set number of questions from each department).
 */
export async function GET(req: Request) {
  const department = new URL(req.url).searchParams.get("department");
  try {
    const db = await getDb();
    const settings = await getSettings(db);
    const papers = await Promise.all(
      PAPER_KEYS.map(async (key) => {
        const s = settings.papers[key];
        let questionCount: number;
        let available: number;
        if (key === "technical") {
          const perDept = await Promise.all(
            DEPARTMENT_KEYS.map((d) => questionsCol(db).countDocuments({ paper: key, department: d })),
          );
          available = perDept.reduce((a, b) => a + b, 0);
          const mix = isDepartmentKey(department) ? settings.technicalMix[department] : null;
          questionCount = mix
            ? DEPARTMENT_KEYS.reduce((n, d, i) => n + Math.min(mix[d], perDept[i]), 0)
            : 0;
          if (mix) available = questionCount;
        } else {
          available = await questionsCol(db).countDocuments({ paper: key });
          questionCount = Math.min(s.questionCount, available);
        }
        return {
          key,
          passMark: s.passMark,
          durationMinutes: s.durationMinutes,
          questionCount,
          available,
        };
      }),
    );
    return ok({
      papers,
      maxAnswerSelections: settings.maxAnswerSelections,
      autoSubmitOnTabSwitch: settings.autoSubmitOnTabSwitch,
      cameraMonitoring: settings.cameraMonitoring,
    });
  } catch (err) {
    return serverError(err);
  }
}

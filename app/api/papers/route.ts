import { getDb } from "@/lib/mongodb";
import { getSettings } from "@/lib/settings";
import { PAPER_KEYS } from "@/lib/papers";
import { questionsCol } from "@/lib/attempts";
import { ok, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const settings = await getSettings(db);
    const papers = await Promise.all(
      PAPER_KEYS.map(async (key) => {
        const available = await questionsCol(db).countDocuments({ paper: key });
        const s = settings.papers[key];
        return {
          key,
          passMark: s.passMark,
          durationMinutes: s.durationMinutes,
          questionCount: Math.min(s.questionCount, available),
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

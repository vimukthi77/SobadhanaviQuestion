import { getDb } from "@/lib/mongodb";
import { attemptsCol } from "@/lib/attempts";
import { getSettings } from "@/lib/settings";
import { liveView } from "@/lib/live";
import { ok, requireAdmin, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Candidates currently sitting a paper with camera monitoring. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const db = await getDb();
    const [settings, attempts] = await Promise.all([
      getSettings(db),
      attemptsCol(db)
        .find(
          { status: "in_progress", cameraRequired: true, expiresAt: { $gt: new Date() } },
          { sort: { startedAt: 1 }, projection: { token: 0, "items.text": 0, "items.options": 0 } },
        )
        .toArray(),
    ]);
    return ok({ enabled: settings.cameraMonitoring, candidates: attempts.map(liveView) });
  } catch (err) {
    return serverError(err);
  }
}

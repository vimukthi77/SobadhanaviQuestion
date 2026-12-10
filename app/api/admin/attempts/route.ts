import { getDb } from "@/lib/mongodb";
import { attemptsCol, finalizeAttempt, isExpired, summaryView } from "@/lib/attempts";
import { ok, requireAdmin, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const db = await getDb();
    const list = await attemptsCol(db).find({}).sort({ startedAt: -1 }).limit(5000).toArray();
    const out = [];
    for (const a of list) out.push(summaryView(isExpired(a) ? await finalizeAttempt(db, a, "timeout") : a));
    return ok({ attempts: out });
  } catch (err) {
    return serverError(err);
  }
}

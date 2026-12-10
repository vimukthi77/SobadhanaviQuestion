import { getDb } from "@/lib/mongodb";
import { attemptsCol, isExpired, finalizeAttempt, normalizeEmployeeId, summaryView } from "@/lib/attempts";
import { PAPER_KEYS } from "@/lib/papers";
import { fail, ok, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const employeeId = new URL(req.url).searchParams.get("employeeId");
  if (!employeeId?.trim()) return fail("Employee ID is required");
  try {
    const db = await getDb();
    const list = await attemptsCol(db)
      .find({ employeeId: normalizeEmployeeId(employeeId) })
      .sort({ startedAt: -1 })
      .toArray();

    const result: Record<string, ReturnType<typeof summaryView> | null> = {};
    for (const key of PAPER_KEYS) {
      let latest = list.find((a) => a.paper === key) ?? null;
      if (latest && isExpired(latest)) latest = await finalizeAttempt(db, latest, "timeout");
      result[key] = latest ? summaryView(latest) : null;
    }
    return ok({ attempts: result });
  } catch (err) {
    return serverError(err);
  }
}

import { getDb } from "@/lib/mongodb";
import { candidateView, finalizeAttempt, loadAttempt, tokenMatches } from "@/lib/attempts";
import type { SubmitReason } from "@/lib/papers";
import { fail, ok, readJson, serverError, toObjectId } from "@/lib/http";

const REASONS: SubmitReason[] = ["manual", "timeout", "tab_switch"];

// Accepts both fetch() JSON and navigator.sendBeacon() text bodies.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const body = await readJson(req);
  const reason = REASONS.includes(body.reason as SubmitReason) ? (body.reason as SubmitReason) : "manual";

  try {
    const db = await getDb();
    const attempt = await loadAttempt(db, id);
    if (!attempt || !tokenMatches(attempt, body.token)) return fail("Examination not found", 404);
    const done = await finalizeAttempt(db, attempt, reason);
    return ok(candidateView(done));
  } catch (err) {
    return serverError(err);
  }
}

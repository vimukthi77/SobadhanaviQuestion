import { getDb } from "@/lib/mongodb";
import { candidateView, loadAttempt, tokenMatches } from "@/lib/attempts";
import { fail, ok, serverError, toObjectId } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const token = new URL(req.url).searchParams.get("token");
  try {
    const db = await getDb();
    const attempt = await loadAttempt(db, id);
    if (!attempt || !tokenMatches(attempt, token)) return fail("Examination not found", 404);
    return ok(candidateView(attempt));
  } catch (err) {
    return serverError(err);
  }
}

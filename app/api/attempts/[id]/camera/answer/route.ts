import { getDb } from "@/lib/mongodb";
import { attemptsCol, tokenMatches } from "@/lib/attempts";
import { isSdp, liveCol } from "@/lib/live";
import { fail, ok, readJson, serverError, toObjectId } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Candidate's answer to an administrator's live view offer. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const body = await readJson(req);
  const sessionId = typeof body.sessionId === "string" ? toObjectId(body.sessionId) : null;
  if (!sessionId || !isSdp(body.sdp)) return fail("Invalid connection data");

  try {
    const db = await getDb();
    const attempt = await attemptsCol(db).findOne({ _id: id }, { projection: { token: 1, status: 1 } });
    if (!attempt || !tokenMatches(attempt, body.token)) return fail("Examination not found", 404);
    if (attempt.status !== "in_progress") return fail("This examination has already been submitted", 409);

    await liveCol(db).updateOne({ _id: sessionId, attemptId: id, answer: null }, { $set: { answer: body.sdp } });
    return ok({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}

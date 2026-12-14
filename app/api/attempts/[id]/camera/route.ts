import { getDb } from "@/lib/mongodb";
import { attemptsCol, loadAttempt, tokenMatches } from "@/lib/attempts";
import { liveCol, OFFER_MS } from "@/lib/live";
import { fail, ok, readJson, serverError, toObjectId } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Candidate camera heartbeat. Records whether the camera is on and returns any pending
 * connection offers from administrators who want to watch this candidate live.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const body = await readJson(req);

  try {
    const db = await getDb();
    const attempt = await loadAttempt(db, id);
    if (!attempt || !tokenMatches(attempt, body.token)) return fail("Examination not found", 404);
    if (attempt.status !== "in_progress" || !attempt.cameraRequired) return ok({ closed: true, offers: [] });

    await attemptsCol(db).updateOne(
      { _id: id },
      { $set: { cameraSeenAt: new Date(), cameraActive: body.active === true } },
    );
    const offers = await liveCol(db)
      .find({ attemptId: id, answer: null, createdAt: { $gt: new Date(Date.now() - OFFER_MS) } })
      .project<{ _id: unknown; offer: string }>({ offer: 1 })
      .toArray();
    return ok({ closed: false, offers: offers.map((o) => ({ sessionId: String(o._id), sdp: o.offer })) });
  } catch (err) {
    return serverError(err);
  }
}

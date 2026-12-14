import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { attemptsCol } from "@/lib/attempts";
import { isSdp, liveCol } from "@/lib/live";
import { fail, ok, readJson, requireAdmin, serverError, toObjectId } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Starts a live view: stores the administrator's offer for the candidate to pick up. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const body = await readJson(req);
  if (!isSdp(body.sdp)) return fail("Invalid connection data");

  try {
    const db = await getDb();
    const attempt = await attemptsCol(db).findOne({ _id: id }, { projection: { status: 1, cameraRequired: 1 } });
    if (!attempt) return fail("Examination not found", 404);
    if (attempt.status !== "in_progress" || !attempt.cameraRequired) return fail("This candidate is not live", 409);

    const sessionId = new ObjectId();
    await liveCol(db).insertOne({ _id: sessionId, attemptId: id, offer: body.sdp, answer: null, createdAt: new Date() });
    return ok({ sessionId: String(sessionId) }, 201);
  } catch (err) {
    return serverError(err);
  }
}

/** Polled by the administrator until the candidate's answer arrives. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  const sessionId = toObjectId(new URL(req.url).searchParams.get("session") || "");
  if (!id || !sessionId) return fail("Session not found", 404);

  try {
    const session = await liveCol(await getDb()).findOne({ _id: sessionId, attemptId: id }, { projection: { answer: 1 } });
    if (!session) return fail("Session expired", 404);
    return ok({ answer: session.answer });
  } catch (err) {
    return serverError(err);
  }
}

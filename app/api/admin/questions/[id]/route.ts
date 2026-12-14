import { getDb } from "@/lib/mongodb";
import { questionsCol, validateQuestion } from "@/lib/attempts";
import { fail, ok, readJson, requireAdmin, serverError, toObjectId } from "@/lib/http";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  if (!id) return fail("Question not found", 404);
  const v = validateQuestion(await readJson(req));
  if (!v.ok) return fail(v.error);
  try {
    const db = await getDb();
    const update = v.value.department
      ? { $set: { ...v.value, updatedAt: new Date() } }
      : { $set: { ...v.value, updatedAt: new Date() }, $unset: { department: "" as const } };
    const res = await questionsCol(db).updateOne({ _id: id }, update);
    if (res.matchedCount === 0) return fail("Question not found", 404);
    return ok({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  if (!id) return fail("Question not found", 404);
  try {
    const db = await getDb();
    await questionsCol(db).deleteOne({ _id: id });
    return ok({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}

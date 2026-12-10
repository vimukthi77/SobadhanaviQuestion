import { getDb } from "@/lib/mongodb";
import { attemptsCol, loadAttempt, summaryView } from "@/lib/attempts";
import { fail, ok, requireAdmin, serverError, toObjectId } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  if (!id) return fail("Record not found", 404);
  try {
    const a = await loadAttempt(await getDb(), id);
    if (!a) return fail("Record not found", 404);
    return ok({
      ...summaryView(a),
      expiresAt: a.expiresAt,
      maxSelections: a.maxSelections,
      items: a.items.map((i) => ({
        text: i.text,
        options: i.options,
        correctIndex: i.correctIndex,
        selected: i.selected,
        selections: i.selections,
      })),
    });
  } catch (err) {
    return serverError(err);
  }
}

/** Removing a record allows the candidate to sit that paper again. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = toObjectId((await params).id);
  if (!id) return fail("Record not found", 404);
  try {
    await attemptsCol(await getDb()).deleteOne({ _id: id });
    return ok({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}

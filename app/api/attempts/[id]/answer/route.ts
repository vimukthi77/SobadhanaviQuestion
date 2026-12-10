import { getDb } from "@/lib/mongodb";
import { attemptsCol, loadAttempt, tokenMatches } from "@/lib/attempts";
import { fail, ok, readJson, serverError, toObjectId } from "@/lib/http";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toObjectId((await params).id);
  if (!id) return fail("Examination not found", 404);
  const body = await readJson(req);
  const index = Number(body.index);
  const selected = Number(body.selected);

  try {
    const db = await getDb();
    const attempt = await loadAttempt(db, id);
    if (!attempt || !tokenMatches(attempt, body.token)) return fail("Examination not found", 404);
    if (attempt.status !== "in_progress") return fail("This examination has already been submitted", 409);
    if (!Number.isInteger(index) || index < 0 || index >= attempt.items.length) return fail("Invalid question");
    if (!Number.isInteger(selected) || selected < 0 || selected > 4) return fail("Invalid option");

    const item = attempt.items[index];
    if (item.selected === selected) return ok({ index, selected: item.selected, selections: item.selections });
    if (item.selections >= attempt.maxSelections) {
      return fail("The answer for this question is locked and can no longer be changed", 409);
    }

    // Conditional update so two rapid clicks cannot exceed the selection limit.
    const res = await attemptsCol(db).updateOne(
      {
        _id: id,
        status: "in_progress",
        [`items.${index}.selections`]: { $lt: attempt.maxSelections },
      },
      { $set: { [`items.${index}.selected`]: selected }, $inc: { [`items.${index}.selections`]: 1 } },
    );
    if (res.modifiedCount === 0) return fail("The answer for this question is locked and can no longer be changed", 409);
    return ok({ index, selected, selections: item.selections + 1 });
  } catch (err) {
    return serverError(err);
  }
}

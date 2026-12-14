import { getDb } from "@/lib/mongodb";
import { attemptsCol, createAttempt, finalizeAttempt, isExpired, normalizeEmployeeId } from "@/lib/attempts";
import { isDepartmentKey, isPaperKey } from "@/lib/papers";
import { fail, ok, readJson, serverError } from "@/lib/http";

export async function POST(req: Request) {
  const body = await readJson(req);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const employeeId = typeof body.employeeId === "string" ? normalizeEmployeeId(body.employeeId) : "";
  if (!name || name.length > 120) return fail("Please enter your full name");
  if (!employeeId || employeeId.length > 40) return fail("Please enter a valid employee ID");
  if (!isDepartmentKey(body.department)) return fail("Please select your department");
  if (!isPaperKey(body.paper)) return fail("Unknown examination paper");

  try {
    const db = await getDb();
    const existing = await attemptsCol(db).findOne(
      { employeeId, paper: body.paper },
      { sort: { startedAt: -1 } },
    );
    if (existing) {
      const current = isExpired(existing) ? await finalizeAttempt(db, existing, "timeout") : existing;
      if (current.status === "in_progress") return ok({ id: String(current._id), token: current.token, resumed: true });
      return fail("You have already completed this paper. Please contact the administrator to arrange a retake.", 409);
    }

    const attempt = await createAttempt(db, name, employeeId, body.department, body.paper);
    if (!attempt) return fail("This paper has no questions yet. Please contact the administrator.", 409);
    return ok({ id: String(attempt._id), token: attempt.token, resumed: false }, 201);
  } catch (err) {
    return serverError(err);
  }
}

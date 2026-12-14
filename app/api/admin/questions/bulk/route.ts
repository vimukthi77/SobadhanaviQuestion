import type { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { questionsCol } from "@/lib/attempts";
import { isDepartmentKey, isPaperKey } from "@/lib/papers";
import { fail, ok, readJson, requireAdmin, serverError, toObjectId } from "@/lib/http";

/**
 * Bulk actions on selected questions:
 * { action: "delete" | "move" | "department", ids: string[], paper?, department? }
 * "department" assigns a department and places the questions in the technical paper.
 */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await readJson(req);
  const ids = (Array.isArray(body.ids) ? body.ids : [])
    .map((v) => (typeof v === "string" ? toObjectId(v) : null))
    .filter((v): v is ObjectId => v !== null);
  if (ids.length === 0) return fail("No questions selected");

  try {
    const db = await getDb();
    if (body.action === "delete") {
      const res = await questionsCol(db).deleteMany({ _id: { $in: ids } });
      return ok({ affected: res.deletedCount });
    }
    if (body.action === "move" && isPaperKey(body.paper)) {
      // Only technical questions carry a department.
      const res = await questionsCol(db).updateMany(
        { _id: { $in: ids } },
        body.paper === "safety"
          ? { $set: { paper: body.paper, updatedAt: new Date() }, $unset: { department: "" } }
          : { $set: { paper: body.paper, updatedAt: new Date() } },
      );
      return ok({ affected: res.modifiedCount });
    }
    if (body.action === "department" && isDepartmentKey(body.department)) {
      const res = await questionsCol(db).updateMany(
        { _id: { $in: ids } },
        { $set: { paper: "technical", department: body.department, updatedAt: new Date() } },
      );
      return ok({ affected: res.modifiedCount });
    }
    return fail("Unknown action");
  } catch (err) {
    return serverError(err);
  }
}

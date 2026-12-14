import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { questionsCol, validateQuestion, type QuestionDoc } from "@/lib/attempts";
import { isPaperKey } from "@/lib/papers";
import { fail, ok, readJson, requireAdmin, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

function view(q: QuestionDoc) {
  return {
    id: String(q._id),
    paper: q.paper,
    department: q.department ?? null,
    text: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
}

export async function GET(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const paper = new URL(req.url).searchParams.get("paper");
  try {
    const db = await getDb();
    const list = await questionsCol(db)
      .find(isPaperKey(paper) ? { paper } : {})
      .sort({ createdAt: -1, _id: -1 })
      .toArray();
    return ok({ questions: list.map(view) });
  } catch (err) {
    return serverError(err);
  }
}

/** Creates one question ({...question}) or many at once ({ questions: [...] }). */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await readJson(req);
  const raw = Array.isArray(body.questions) ? body.questions : [body];
  if (raw.length === 0) return fail("No questions provided");
  if (raw.length > 2000) return fail("A maximum of 2000 questions can be imported at once");

  const docs: QuestionDoc[] = [];
  for (let i = 0; i < raw.length; i++) {
    const v = validateQuestion(raw[i]);
    if (!v.ok) return fail(raw.length > 1 ? `Question ${i + 1}: ${v.error}` : v.error);
    // Stagger timestamps so bulk imports keep their original order when sorted.
    const at = new Date(Date.now() + i);
    docs.push({ _id: new ObjectId(), ...v.value, createdAt: at, updatedAt: at });
  }

  try {
    const db = await getDb();
    await questionsCol(db).insertMany(docs);
    return ok({ created: docs.length, questions: docs.map(view) }, 201);
  } catch (err) {
    return serverError(err);
  }
}

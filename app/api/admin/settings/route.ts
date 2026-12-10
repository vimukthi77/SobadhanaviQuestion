import { getDb } from "@/lib/mongodb";
import { getSettings, saveSettings } from "@/lib/settings";
import { ok, readJson, requireAdmin, serverError } from "@/lib/http";
import type { Settings } from "@/lib/papers";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return ok({ settings: await getSettings(await getDb()) });
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await readJson(req)) as Partial<Settings>;
  try {
    return ok({ settings: await saveSettings(await getDb(), body) });
  } catch (err) {
    return serverError(err);
  }
}

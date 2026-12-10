import { checkAdminCredentials, setAdminSession } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/http";

export async function POST(req: Request) {
  const body = await readJson(req);
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) return fail("Enter your username and password");
  if (!checkAdminCredentials(username, password)) {
    await new Promise((r) => setTimeout(r, 600));
    return fail("Incorrect username or password", 401);
  }
  await setAdminSession(username);
  return ok({ ok: true });
}

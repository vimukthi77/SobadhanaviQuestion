import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { isAdmin } from "./auth";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Returns an error response when the caller is not an authenticated administrator. */
export async function requireAdmin() {
  if (!(await isAdmin())) return fail("Administrator sign-in required", 401);
  return null;
}

export function toObjectId(id: string) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? new ObjectId(id) : null;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const text = await req.text();
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

export function serverError(err: unknown) {
  console.error(err);
  return fail("Server error. Please check the database connection and try again.", 500);
}

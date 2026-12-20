// DEV ONLY: serves uploads from local disk with no authentication. Do not copy into production.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { CONTENT_TYPES, UPLOAD_DIR, UPLOAD_NAME } from "@/lib/uploads";

export const runtime = "nodejs";

type Context = { params: Promise<{ name: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { name } = await params;
  if (!UPLOAD_NAME.test(name)) return new Response("Not found", { status: 404 });
  const bytes = await readFile(join(UPLOAD_DIR, name)).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });
  const type = CONTENT_TYPES[name.slice(name.lastIndexOf(".") + 1)]!;
  return new Response(bytes, {
    headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff" },
  });
}

// DEV ONLY: stores uploads on local disk with no authentication. Do not copy into production.

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EXTENSIONS, MAX_UPLOAD_BYTES, MULTIPART_OVERHEAD_BYTES, UPLOAD_DIR } from "@/lib/uploads";

export const runtime = "nodejs";

const fail = (error: string, status: number) => Response.json({ error }, { status });

const declaredLength = (request: Request) => Number(request.headers.get("content-length"));

export async function POST(request: Request) {
  if (declaredLength(request) > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return fail("Image is larger than 5 MiB", 413);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Expected a file field", 400);
  const extension = EXTENSIONS[file.type];
  if (!extension) return fail("Unsupported image type", 415);
  if (file.size > MAX_UPLOAD_BYTES) return fail("Image is larger than 5 MiB", 413);

  const name = `${randomUUID()}${extension}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return Response.json({ url: new URL(`/uploads/${name}`, request.url).href });
}

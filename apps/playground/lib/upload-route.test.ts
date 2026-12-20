import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/upload/route";
import { MAX_UPLOAD_BYTES, MULTIPART_OVERHEAD_BYTES } from "@/lib/uploads";

const requestWith = (contentLength: number) => {
  const formData = vi.fn().mockResolvedValue(new FormData());
  const request = {
    url: "http://localhost:3100/api/upload",
    headers: new Headers({ "content-length": String(contentLength) }),
    formData,
  } as unknown as Request;
  return { request, formData };
};

describe("POST /api/upload size limit", () => {
  it("rejects a declared body over the limit with 413 before reading it", async () => {
    const { request, formData } = requestWith(MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES + 1);
    const response = await POST(request);
    expect(response.status).toBe(413);
    expect(formData).not.toHaveBeenCalled();
  });

  it("reads the body when the declared size is within the limit", async () => {
    const { request, formData } = requestWith(MAX_UPLOAD_BYTES);
    const response = await POST(request);
    expect(formData).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(400);
  });
});

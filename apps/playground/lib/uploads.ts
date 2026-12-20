import { join } from "node:path";

export const UPLOAD_DIR = join(process.cwd(), ".data", "uploads");
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
export const UPLOAD_NAME = /^[A-Za-z0-9_-]+\.(png|jpe?g|gif|webp)$/;

export const EXTENSIONS: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

export const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

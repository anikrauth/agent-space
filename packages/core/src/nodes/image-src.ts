const SAFE_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

export function isSafeImageSrc(src: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(src).protocol);
  } catch {
    return false;
  }
}

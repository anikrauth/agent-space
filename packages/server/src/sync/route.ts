const SYNC_PATH = /^\/sync\/([A-Za-z0-9_-]{1,64})$/;

export type SyncRequest = { docId: string; token: string };

export function parseSyncUrl(rawUrl: string | undefined): SyncRequest | null {
  if (!rawUrl) return null;
  let url: URL;
  try {
    url = new URL(rawUrl, "http://localhost");
  } catch {
    return null;
  }
  const match = SYNC_PATH.exec(url.pathname);
  if (!match || match[1] === undefined) return null;
  return { docId: match[1], token: url.searchParams.get("token") ?? "" };
}

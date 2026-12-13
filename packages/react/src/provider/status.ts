export type ConnectionStatus = {
  state: "connecting" | "connected" | "disconnected" | "rejected";
  code?: number;
};

const AUTH_TIMEOUT = 4408;

export function statusFromClose(code: number): ConnectionStatus {
  if (code >= 4400 && code <= 4499 && code !== AUTH_TIMEOUT) return { state: "rejected", code };
  return { state: "disconnected" };
}

export type ConnectionStatus = {
  state: "connecting" | "connected" | "disconnected" | "rejected";
  code?: number;
};

export function statusFromClose(code: number): ConnectionStatus {
  if (code >= 4400 && code <= 4499) return { state: "rejected", code };
  return { state: "disconnected" };
}

import { vi } from "vitest";

export function trackSockets(): WebSocket[] {
  const sockets: WebSocket[] = [];
  const Base = globalThis.WebSocket;
  vi.stubGlobal(
    "WebSocket",
    class extends Base {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        sockets.push(this);
      }
    },
  );
  return sockets;
}

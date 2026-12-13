import type { WebsocketProvider } from "y-websocket";
import type { PresenceUser } from "../store/types";

type AwarenessState = { name?: unknown; color?: unknown };

export function readPresence(awareness: WebsocketProvider["awareness"]): PresenceUser[] {
  const users: PresenceUser[] = [];
  awareness.getStates().forEach((state: AwarenessState, clientId) => {
    if (clientId === awareness.clientID || typeof state.name !== "string") return;
    const color = typeof state.color === "string" ? state.color : "";
    users.push({ clientId, name: state.name, color, isLocal: false });
  });
  return users;
}

export function watchPresence(
  provider: WebsocketProvider,
  setPresence: (presence: PresenceUser[]) => void,
): void {
  provider.awareness.on("change", () => setPresence(readPresence(provider.awareness)));
}

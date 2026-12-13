import { useEditorStore } from "../store/context";
import type { PresenceUser } from "../store/types";

export const usePresence = (): PresenceUser[] => useEditorStore((s) => s.presence);

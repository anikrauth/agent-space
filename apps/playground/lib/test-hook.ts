import type { EditorHandle } from "@agentspace/react";

declare global {
  interface Window {
    __agentspace?: { getBlockIds: () => string[]; getText: () => string };
  }
}

const enabled =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_AGENTSPACE_TEST === "1";

export function exposeTestHook(handle: EditorHandle) {
  if (!enabled) return;
  window.__agentspace = {
    getBlockIds: () => handle.getBlockIds(),
    getText: () => document.querySelector<HTMLElement>(".as-content")?.innerText ?? "",
  };
}

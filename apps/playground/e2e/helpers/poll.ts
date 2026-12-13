import type { Locator } from "@playwright/test";

export const consecutive = (check: () => Promise<boolean>) => {
  let run = 0;
  return async () => {
    run = (await check()) ? run + 1 : 0;
    return run;
  };
};

export const observedFor = (read: () => Promise<string | null>, ms: number) => {
  const seen = new Set<string | null>();
  const startedAt = Date.now();
  return async () => {
    seen.add(await read());
    return Date.now() - startedAt >= ms ? [...seen] : null;
  };
};

export const stateOf = (locator: Locator) => () => locator.getAttribute("data-state");

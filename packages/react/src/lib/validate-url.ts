import { isSafeImageSrc } from "@agentspace/core";

const hasProtocol = (url: string, allowed: ReadonlySet<string>): boolean => {
  try {
    return allowed.has(new URL(url).protocol);
  } catch {
    return false;
  }
};

const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export const validateUrl = (url: string): boolean => hasProtocol(url, LINK_PROTOCOLS);

export const validateImageUrl = (url: string): boolean => isSafeImageSrc(url);

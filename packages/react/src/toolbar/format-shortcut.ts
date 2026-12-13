import { isApple } from "./platform";

const MAC: Record<string, string> = { mod: "⌘", shift: "⇧", alt: "⌥" };
const OTHER: Record<string, string> = { mod: "Ctrl", shift: "Shift", alt: "Alt" };

export function formatShortcut(keys: string, apple = isApple()): string {
  const names = apple ? MAC : OTHER;
  const parts = keys.split("+").map((part) => names[part] ?? part.toUpperCase());
  return parts.join(apple ? "" : "+");
}

export const withShortcut = (label: string, keys: string): string =>
  keys === "" ? label : `${label} (${formatShortcut(keys)})`;

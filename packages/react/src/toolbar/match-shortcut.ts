const isDigit = (key: string) => /^\d$/.test(key);

export function matchShortcut(keys: string, event: KeyboardEvent, apple: boolean): boolean {
  if (event.getModifierState?.("AltGraph")) return false;
  const parts = keys.split("+");
  const key = parts[parts.length - 1]!;
  const mod = apple ? event.metaKey : event.ctrlKey;
  const keyMatches = isDigit(key) ? event.code === `Digit${key}` : event.key?.toLowerCase() === key;
  return (
    keyMatches &&
    mod === parts.includes("mod") &&
    event.altKey === parts.includes("alt") &&
    event.shiftKey === parts.includes("shift")
  );
}

const isApple = () => /Mac|iPhone|iPad|iPod/.test(globalThis.navigator?.platform ?? "");

const codeOf = (key: string) => (/^\d$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`);

export function matchShortcut(keys: string, event: KeyboardEvent): boolean {
  const parts = keys.split("+");
  const key = parts[parts.length - 1]!;
  const mod = isApple() ? event.metaKey : event.ctrlKey;
  return (
    event.code === codeOf(key) &&
    mod === parts.includes("mod") &&
    event.altKey === parts.includes("alt") &&
    event.shiftKey === parts.includes("shift")
  );
}

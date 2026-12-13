export const isApple = (): boolean =>
  /Mac|iPhone|iPad|iPod/.test(globalThis.navigator?.platform ?? "");

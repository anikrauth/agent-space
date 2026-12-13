import { defineConfig, type Options } from "tsup";

const shared: Options = { entry: ["src/index.ts"], dts: true, target: "es2022", clean: false };

export default defineConfig([
  { ...shared, format: ["esm"] },
  { ...shared, format: ["cjs"], noExternal: [/^lexical$/, /^@lexical\//] },
]);

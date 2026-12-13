// Verifies ESM-only packaging: ESM import, require(esm) from CommonJS (Node >= 20.19), no lexical in server dist, react dist has a "use client" banner and bundles no peers.
// Expected to fail under `node --no-experimental-require-module` (require(esm) disabled); not run in CI.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entries = [
  "packages/core/dist/index.js",
  "packages/server/dist/index.js",
  "packages/server/dist/persistence/sqlite.js",
  "packages/react/dist/index.js",
];
const failures = [];

for (const entry of entries) {
  const mod = await import(pathToFileURL(join(root, entry)).href);
  if (Object.keys(mod).length === 0) failures.push(`${entry}: ESM import has no exports`);
}

try {
  execFileSync(process.execPath, [...process.execArgv, join(root, "scripts/check-require.cjs"), ...entries.map((e) => join(root, e))], {
    stdio: "pipe",
  });
} catch (error) {
  failures.push(`require(esm) failed:\n${error.stderr?.toString() ?? error}`);
}

for (const pkg of ["core", "server", "react"]) {
  const json = JSON.parse(readFileSync(join(root, `packages/${pkg}/package.json`), "utf8"));
  if (json.type !== "module") failures.push(`${pkg}: "type" must be "module"`);
  if (/"require"/.test(JSON.stringify(json.exports))) failures.push(`${pkg}: exports has a require condition`);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const forbidden = /(?:from\s*|import\s*\(?\s*|require\(\s*)["'](?:lexical|@lexical\/[^"']+|@agentspace\/core)["']/;
for (const file of walk(join(root, "packages/server/dist")).filter((f) => /\.(c|m)?js$/.test(f))) {
  if (forbidden.test(readFileSync(file, "utf8"))) failures.push(`${file}: imports lexical or @agentspace/core`);
}

const reactDist = readFileSync(join(root, "packages/react/dist/index.js"), "utf8");
if (!reactDist.startsWith('"use client";')) failures.push('react: dist/index.js must start with "use client";');
const bundled = [/Symbol\.for\(["']react\./, /function createEditor\(/, /class Doc extends/];
if (bundled.some((marker) => marker.test(reactDist))) failures.push("react: dist/index.js bundles lexical, react or yjs code");

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("check:packaging ok");

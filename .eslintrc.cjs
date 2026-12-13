module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  env: { node: true, es2022: true },
  ignorePatterns: [
    "dist",
    "node_modules",
    "docs",
    ".turbo",
    ".next",
    "playwright-report",
    "test-results",
  ],
  overrides: [
    {
      files: ["packages/react/**/*.{ts,tsx}", "apps/playground/**/*.{ts,tsx}"],
      excludedFiles: ["apps/playground/e2e/**"],
      extends: ["plugin:react-hooks/recommended"],
    },
  ],
};

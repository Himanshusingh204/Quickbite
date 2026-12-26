import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ['flutter_app/build/**', 'flutter_app/.dart_tool/**', "dist/**", "node_modules/**", "public/**", "mobile/**", "android/**", "ios/**", "flutter/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-unused-vars": ["warn", { varsIgnorePattern: "^[A-Z_]" }],
    },
  },
  {
    files: ["server.js", "eslint.config.js", "vite.config.js", "scripts/**/*.mjs", "lib/**/*.mjs", "tests/**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
    rules: { "no-unused-vars": ["warn", { argsIgnorePattern: "^(req|res|next|err)$" }] },
  },
];

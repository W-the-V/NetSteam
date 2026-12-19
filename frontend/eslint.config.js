import js from "@eslint/js";
import globals from "globals";
import eslintReact from "@eslint-react/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";

// Roughly equivalent to the "react-app" ESLint config that Create React App
// used to run during `npm start` / `npm run build`.
// eslint-plugin-react is not used: it does not support ESLint 10.
// @eslint-react/eslint-plugin covers its rules (e.g. missing list keys).
export default [
  { ignores: ["dist/**", "node_modules/**", "coverage/**"] },
  js.configs.recommended,
  eslintReact.configs.recommended,
  // Hooks rules come from the official react-hooks plugin below; turn off
  // @eslint-react's duplicates so each problem is reported once.
  {
    rules: {
      "@eslint-react/exhaustive-deps": "off",
      "@eslint-react/rules-of-hooks": "off",
      "@eslint-react/set-state-in-effect": "off",
      "@eslint-react/use-state": "off",
    },
  },
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Same as CRA's react-app config: unused function args are not reported.
      "no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true }],
      eqeqeq: ["warn", "smart"],
    },
  },
  {
    files: ["vite.config.js", "eslint.config.js"],
    languageOptions: { globals: { ...globals.node } },
  },
];

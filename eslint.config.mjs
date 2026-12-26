import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["e2e/*.spec.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: ":not(CallExpression[callee.name='steady'] > AwaitExpression) > CallExpression[callee.property.name='newPage']", message: "Wrap it: await steady(await context.newPage()), so the test waits for a page that is ready (e2e/fixtures.ts)." },
      ],
    },
  },
  {
    ignores: [
      "node_modules/**",
      "mobile/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      ".bunshin/**",
    ],
  },
];

export default eslintConfig;

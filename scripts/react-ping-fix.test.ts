import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import config from "../next.config";

// The bug itself needs a production build and luck (1 save in 5), so this guards the two things that would bring it back:
// the build no longer running the loader, and the loader no longer fitting the React that Next bundles.
const require = createRequire(import.meta.url);
const file = require.resolve("next/dist/compiled/react-dom/cjs/react-dom-client.production.js");

describe("the React ping fix", () => {
  it("runs on the React that Next bundles, and keeps the wake-up", () => {
    const built = { context: process.cwd(), module: { rules: [] as { test: RegExp; loader: string }[] }, resolve: { alias: {} } };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    config.webpack!(built, { dev: false, isServer: false } as any);
    const rule = built.module.rules.find((r) => r.test?.test(file));
    expect(rule).toBeDefined();
    const source = readFileSync(file, "utf8");
    const patched = require(rule!.loader)(source) as string;
    const keeps = /\? 0 === \(executionContext & 2\)\s*\? prepareFreshStack\(root, 0\)\s*: \(workInProgressRootPingedLanes \|= pingedLanes\)/;
    expect(source).not.toMatch(keeps);
    expect(patched).toMatch(keeps);
    expect(() => require(rule!.loader)(patched)).toThrow("React changed");
  });
});

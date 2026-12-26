import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import robots from "./robots";

const [rule] = [robots().rules].flat();
const [allow, disallow] = [[rule.allow ?? []].flat(), [rule.disallow ?? []].flat()];

/** Google's reading: a rule matches from the start, * is anything, $ is the end, and the longest matching rule wins. */
const longest = (rules: string[], path: string) =>
  Math.max(-1, ...rules.filter((r) => new RegExp("^" + r.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")).test(path)).map((r) => r.length));
const open = (path: string) => longest(allow, path) >= longest(disallow, path);

// Every page folder is named here, so a new one has to be put on one side or the other.
const CLOSED = ["account", "admin", "checkout", "dashboard", "forgot", "invite", "live", "me", "notifications", "offline", "orders", "parent", "reset", "review", "signin", "signup", "teacher", "verify"];
const OPEN = ["accessibility", "complete-profile", "contact", "courses", "delete-account", "faq", "guardian", "premiere", "privacy", "r", "refund", "suggest", "teach", "teachers", "terms"];

describe("robots.txt", () => {
  it("knows every page folder", () => {
    const folders = readdirSync("src/app/[locale]", { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("@")).map((d) => d.name);
    expect(folders.sort()).toEqual([...CLOSED, ...OPEN].sort());
  });
  it("closes the private areas and no public page", () => {
    for (const l of ["ar", "en"]) {
      for (const area of CLOSED) expect([area, open(`/${l}/${area}`), open(`/${l}/${area}/x`), open(`/${l}/${area}?a=1`)]).toEqual([area, false, false, false]);
      for (const area of OPEN) expect([area, open(`/${l}/${area}/x`)]).toEqual([area, true]);
      for (const slug of ["medicine", "live-physics", "accounting", "teacher-training", "review"]) expect([slug, open(`/${l}/courses/${slug}`)]).toEqual([slug, true]);
    }
    expect(open("/api/x")).toBe(false);
  });
});

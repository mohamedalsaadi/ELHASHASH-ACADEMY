import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { INTEGRATIONS, PLATFORM_VARS, gaps, integrationStatus, isSet, registeredVars } from "./integrations";

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

describe("integration registry", () => {
  it("has a when-it-is-off text in both languages for every service", () => {
    for (const lang of ["en", "ar"]) {
      const items = JSON.parse(readFileSync(join(process.cwd(), "messages", lang + ".json"), "utf8")).office.integrations.items;
      const missing = INTEGRATIONS.filter((i) => !items[i.id]?.off).map((i) => i.id);
      expect(missing, lang + ": add office.integrations.items.<id>.off").toEqual([]);
    }
  });

  it("lists every environment variable the code reads", () => {
    const known = registeredVars();
    const unregistered = new Set<string>();
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      for (const m of readFileSync(file, "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) if (!known.has(m[1])) unregistered.add(m[1]);
    }
    expect([...unregistered], "add each to src/lib/integrations.ts").toEqual([]);
  });

  it("has unique ids and never lists a variable twice", () => {
    expect(new Set(INTEGRATIONS.map((i) => i.id)).size).toBe(INTEGRATIONS.length);
    const all = INTEGRATIONS.flatMap((i) => [...i.required, ...(i.extra ?? [])]);
    expect(all.filter((v, n) => all.indexOf(v) !== n)).toEqual([]);
    expect(all.filter((v) => PLATFORM_VARS.includes(v))).toEqual([]);
  });

  it("treats empty values and .env.example placeholders as not set, and reports names only", () => {
    expect(isSet("A", { A: "" })).toBe(false);
    expect(isSet("A", { A: "appl_placeholder" })).toBe(false);
    expect(isSet("A", { A: "real-value" })).toBe(true);
    const s = integrationStatus({ DATABASE_URL: "postgres://secret", AUTH_SECRET: "x" });
    expect(JSON.stringify(s)).not.toContain("postgres://secret");
    expect(s.find((x) => x.integration.id === "database")?.on).toBe(true);
    expect(s.find((x) => x.integration.id === "iap")?.missing).toContain("REVENUECAT_WEBHOOK_AUTH");
  });

  it("flags blocking and degrading gaps but not optional ones", () => {
    const ids = gaps(integrationStatus({})).map((g) => g.integration.id);
    expect(ids).toContain("database");
    expect(ids).toContain("iap");
    expect(ids).not.toContain("push");
    expect(ids).not.toContain("stripe");
  });
});

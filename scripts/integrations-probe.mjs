// Black-box check of which outside services a running site has connected, with no secret and no login. Webhook routes
// answer a fixed status when their key is not set (src/lib/integrations.ts lists each one); a different status means set.
// Usage: node scripts/integrations-probe.mjs [baseUrl]   (default http://localhost:3000). Exit 1 if /api/health fails or
// a blocking or degrading service answers "not configured". Optional services are only reported.
// Each probe is one unauthenticated request that the route refuses or ignores; none changes anything.
import { readFileSync } from "node:fs";

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");

// The registry is TypeScript; read the probe table out of the source so there is one list, not two.
const src = readFileSync(new URL("../src/lib/integrations.ts", import.meta.url), "utf8");
const probes = [...src.matchAll(/id: "([^"]+)", name: "([^"]+)"[^\n]*?severity: "(\w+)"[^\n]*?probe: \{ method: "(GET|POST)", path: "([^"]+)", unset: (\d+) \}/g)].map((m) => ({
  id: m[1],
  name: m[2],
  severity: m[3],
  method: m[4],
  path: m[5],
  unset: Number(m[6]),
}));

let failed = 0;
const health = await fetch(`${base}/api/health`).catch(() => null);
const healthy = health?.status === 200;
console.log(`${healthy ? "ok  " : "FAIL"} health (${health?.status ?? "no answer"})`);
if (!healthy) failed++;

for (const p of probes) {
  const r = await fetch(base + p.path, { method: p.method, body: p.method === "POST" ? "{}" : undefined, headers: { "content-type": "application/json" } }).catch(() => null);
  const on = r !== null && r.status !== p.unset;
  const bad = !on && p.severity !== "optional";
  if (bad) failed++;
  console.log(`${on ? "on  " : bad ? "FAIL" : "off "} ${p.name} (${p.method} ${p.path} -> ${r?.status ?? "no answer"}, "not set" answers ${p.unset})`);
}

console.log("\nThe probe covers webhook-backed services only. The full set/not-set list is /admin/integrations (owner login).");
console.log(failed ? `${failed} problem(s)` : "No blocking gap found");
process.exit(failed ? 1 : 0);

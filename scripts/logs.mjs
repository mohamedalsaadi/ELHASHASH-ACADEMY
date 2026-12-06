// Prints the latest site log rows, newest first. Read-only. Uses whichever DATABASE_URL the env file holds.
//   node --env-file=.env.local scripts/logs.mjs [level=ERROR] [source=client.app] [platform=ios|android|web] [version=1.0.2] [n=50]
// platform and version come from the row's meta (see /api/log and src/instrumentation.ts): this is how an error from
// one store app build is told apart from the website.
import pg from "pg";

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(
  `SELECT "createdAt", level, source, message, path, meta->>'platform' AS platform, meta->>'appVersion' AS version FROM "SiteLog"
   WHERE ($1::text IS NULL OR level = $1) AND ($2::text IS NULL OR source LIKE $2 || '%')
     AND ($3::text IS NULL OR meta->>'platform' = $3) AND ($4::text IS NULL OR meta->>'appVersion' LIKE $4 || '%')
   ORDER BY "createdAt" DESC LIMIT $5`,
  [arg.level ?? null, arg.source ?? null, arg.platform ?? null, arg.version ?? null, Number(arg.n) || 50],
);
for (const r of rows) {
  const where = r.platform && r.platform !== "web" ? ` {${r.platform}${r.version ? ` ${r.version}` : ""}}` : "";
  console.log(`${r.createdAt.toISOString()} ${r.level.padEnd(5)} ${r.source}${where} ${r.message}${r.path ? ` [${r.path}]` : ""}`);
}
await client.end();

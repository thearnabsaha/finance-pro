// Applies db/migrations/*.sql in order (once each). Usage: npm run db:migrate
// Reads DATABASE_URL from the environment or .env.local.
import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const m = fs.readFileSync(".env.local", "utf8").match(/^DATABASE_URL=["']?([^"'\n]+)["']?/m);
    if (m) return m[1];
  } catch { /* no file */ }
  throw new Error("DATABASE_URL is not set (env or .env.local)");
}

const sql = neon(databaseUrl());
const dir = path.join(process.cwd(), "db", "migrations");
await sql`CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
const done = new Set((await sql`SELECT version FROM schema_migrations`).map((r) => r.version));
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) { console.log(`skip  ${file}`); continue; }
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  // Strip comments, split on ; at end of line. Keep migrations free of semicolons inside bodies.
  const stmts = text.replace(/--.*$/gm, "").split(/;\s*$/m).map((s) => s.trim()).filter(Boolean);
  await sql.transaction([...stmts.map((s) => sql.query(s)), sql`INSERT INTO schema_migrations (version) VALUES (${file})`]);
  console.log(`apply ${file} (${stmts.length} statements)`);
}
console.log("migrations up to date");

import "server-only";
import type { FinanceRepository } from "./types";
import { DemoRepository } from "./demo";
import { PostgresRepository } from "./postgres";

let repo: FinanceRepository | null = null;

/** Postgres (Neon) when DATABASE_URL is set; otherwise the FAKE-data in-memory demo. */
export function getRepo(): FinanceRepository {
  if (repo) return repo;
  const url = process.env.DATABASE_URL;
  repo = url ? new PostgresRepository(url) : new DemoRepository();
  return repo;
}
export type { FinanceRepository };

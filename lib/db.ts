import { neon } from "@neondatabase/serverless";
import type { Entry, LedgerEvent } from "./ledger";
import { DEFAULT_RULES, type RuleSet } from "./config";

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

let migrated = false;

/** Append-only by design: the app role never issues UPDATE or DELETE on `ledger`. */
export async function migrate() {
  if (migrated) return;
  const q = sql();
  await q`CREATE TABLE IF NOT EXISTS ledger (
    id BIGSERIAL PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT now(),
    type TEXT NOT NULL,
    event JSONB NOT NULL
  )`;
  await q`CREATE TABLE IF NOT EXISTS run_lock (
    name TEXT PRIMARY KEY,
    holder TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
  )`;
  await q`CREATE TABLE IF NOT EXISTS seen_execution (
    execution_id TEXT PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await q`CREATE TABLE IF NOT EXISTS seen_news (
    news_id TEXT PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await q`CREATE TABLE IF NOT EXISTS kv_cache (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  // Block edits and deletes on the ledger at the database level, too.
  await q`CREATE OR REPLACE FUNCTION ledger_append_only() RETURNS trigger AS $$
    BEGIN RAISE EXCEPTION 'ledger is append-only'; END; $$ LANGUAGE plpgsql`;
  await q`DROP TRIGGER IF EXISTS ledger_no_change ON ledger`;
  await q`CREATE TRIGGER ledger_no_change BEFORE UPDATE OR DELETE ON ledger
    FOR EACH ROW EXECUTE FUNCTION ledger_append_only()`;
  migrated = true;
}

export async function append(event: LedgerEvent): Promise<number> {
  await migrate();
  const rows = await sql()`INSERT INTO ledger (type, event) VALUES (${event.type}, ${JSON.stringify(event)}::jsonb) RETURNING id`;
  return Number(rows[0].id);
}

export async function allEntries(): Promise<Entry[]> {
  await migrate();
  const rows = await sql()`SELECT id, at, event FROM ledger ORDER BY id`;
  return rows.map((r) => ({ id: Number(r.id), at: new Date(r.at as string).toISOString(), event: r.event as LedgerEvent }));
}

/** Current rules = defaults with every applied change replayed in order (D11-E). */
export async function currentRules(): Promise<RuleSet> {
  await migrate();
  const rows = await sql()`SELECT event FROM ledger WHERE type = 'rules_changed' ORDER BY id`;
  let r: RuleSet = { ...DEFAULT_RULES };
  for (const row of rows) r = { ...r, ...((row.event as { after: Partial<RuleSet> }).after) };
  return r;
}

/** D12: run lock. Returns false if another live run holds it. */
export async function takeLock(name: string, holder: string, ttlSeconds: number): Promise<boolean> {
  await migrate();
  const rows = await sql()`
    INSERT INTO run_lock (name, holder, expires_at) VALUES (${name}, ${holder}, now() + make_interval(secs => ${ttlSeconds}))
    ON CONFLICT (name) DO UPDATE SET holder = EXCLUDED.holder, expires_at = EXCLUDED.expires_at
      WHERE run_lock.expires_at < now()
    RETURNING holder`;
  return rows.length > 0 && rows[0].holder === holder;
}

export async function releaseLock(name: string, holder: string) {
  await sql()`DELETE FROM run_lock WHERE name = ${name} AND holder = ${holder}`;
}

/** D14: skip a scheduled execution already handled. */
export async function firstTimeExecution(executionId: string): Promise<boolean> {
  await migrate();
  const rows = await sql()`INSERT INTO seen_execution (execution_id) VALUES (${executionId}) ON CONFLICT DO NOTHING RETURNING execution_id`;
  return rows.length > 0;
}

export async function newsSeen(id: string): Promise<boolean> {
  await migrate();
  const rows = await sql()`INSERT INTO seen_news (news_id) VALUES (${id}) ON CONFLICT DO NOTHING RETURNING news_id`;
  return rows.length === 0;
}

/** Small cache (SEC lookups), so serverless instances don't repeat requests. Not part of the ledger. */
export async function getCache<T>(key: string, maxAgeMin: number): Promise<T | null> {
  if (!dbConfigured()) return null;
  await migrate();
  const rows = await sql()`SELECT value FROM kv_cache WHERE key = ${key} AND at > now() - make_interval(mins => ${maxAgeMin})`;
  return rows.length ? (rows[0].value as T) : null;
}
export async function putCache(key: string, value: unknown) {
  if (!dbConfigured()) return;
  await migrate();
  await sql()`INSERT INTO kv_cache (key, value, at) VALUES (${key}, ${JSON.stringify(value)}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
}

/** For the owner's board: is a run holding the lock right now? */
export async function lockHeld(): Promise<boolean> {
  await migrate();
  const rows = await sql()`SELECT 1 FROM run_lock WHERE name = 'run' AND expires_at > now()`;
  return rows.length > 0;
}

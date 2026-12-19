import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

/**
 * Database access. `DATABASE_URL` defaults to a local SQLite file at ./data/mrkt.db;
 * set it to a libSQL/Turso URL (plus DATABASE_AUTH_TOKEN) to use a hosted database.
 *
 * Always `await getDb()` before querying: the first call applies migrations and seeds
 * demo content once (see ./seed.ts, disabled with MRKT_DEMO_DATA=false).
 */

export type DB = LibSQLDatabase<typeof schema>;

type State = { client: Client; db: DB; ready: Promise<void> | null };

const g = globalThis as unknown as { __mrktDb?: State };

function create(): State {
  const url = process.env.DATABASE_URL ?? `file:${path.join(process.cwd(), "data", "mrkt.db")}`;
  if (url.startsWith("file:")) {
    mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
  const db = drizzle(client, { schema });
  return { client, db, ready: null };
}

async function prepare(state: State): Promise<void> {
  if (state.client.protocol === "file") {
    await state.client.execute("PRAGMA journal_mode = WAL");
    await state.client.execute("PRAGMA foreign_keys = ON");
    await state.client.execute("PRAGMA busy_timeout = 5000");
  }
  await migrate(state.db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  const { seedIfEmpty } = await import("./seed");
  await seedIfEmpty(state.db);
}

/** Returns the ready database (migrated and seeded). Safe to call many times. */
export async function getDb(): Promise<DB> {
  if (!g.__mrktDb) g.__mrktDb = create();
  const state = g.__mrktDb;
  if (!state.ready) {
    state.ready = prepare(state).catch((err) => {
      state.ready = null;
      throw err;
    });
  }
  await state.ready;
  return state.db;
}

export { schema };

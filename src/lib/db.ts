import "server-only";
import { createClient, type Client } from "@libsql/client";

let client: Client | null = null;
let ready: Promise<void> | null = null;

function getClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS stories (
     id TEXT PRIMARY KEY,
     title TEXT NOT NULL DEFAULT 'Untitled',
     content TEXT NOT NULL DEFAULT '',
     excerpt TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL DEFAULT 'draft',
     cover_url TEXT,
     word_count INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS stories_updated ON stories(updated_at DESC)`,
];

export async function db(): Promise<Client> {
  const c = getClient();
  if (!ready) {
    ready = c.batch(SCHEMA, "write").then(() => undefined).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return c;
}

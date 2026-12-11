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
  `CREATE TABLE IF NOT EXISTS story_versions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     content TEXT NOT NULL,
     word_count INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS story_versions_story ON story_versions(story_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS story_images (
     id TEXT PRIMARY KEY,
     story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
     url TEXT NOT NULL,
     prompt TEXT NOT NULL,
     source TEXT NOT NULL DEFAULT 'prompt',
     aspect TEXT NOT NULL DEFAULT '16:9',
     created_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS story_images_story ON story_images(story_id, created_at DESC)`,
];

// Columns added after the first release; ALTER fails harmlessly if they already exist.
const ADDED_COLUMNS = [
  `ALTER TABLE stories ADD COLUMN slug TEXT`,
  `ALTER TABLE stories ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE stories ADD COLUMN collection TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE stories ADD COLUMN published_at INTEGER`,
];

async function migrate(c: Client) {
  await c.batch(SCHEMA, "write");
  for (const sql of ADDED_COLUMNS) {
    try {
      await c.execute(sql);
    } catch (e) {
      if (!/duplicate column/i.test(String((e as Error).message))) throw e;
    }
  }
  await c.execute(`CREATE UNIQUE INDEX IF NOT EXISTS stories_slug ON stories(slug)`);
}

export async function db(): Promise<Client> {
  const c = getClient();
  if (!ready) {
    ready = migrate(c).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return c;
}

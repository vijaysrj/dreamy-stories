import "server-only";
import { generateHTML } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/core";
import { db } from "./db";
import { baseExtensions } from "./editor-extensions";

export type StoryStatus = "draft" | "published";

export type StorySummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  status: StoryStatus;
  coverUrl: string | null;
  wordCount: number;
  tags: string[];
  collection: string;
  createdAt: number;
  updatedAt: number;
  publishedAt: number | null;
};

export type Story = StorySummary & { content: JSONContent | null };

type Row = Record<string, unknown>;

function parseTags(v: unknown): string[] {
  try {
    const t = JSON.parse(String(v ?? "[]"));
    return Array.isArray(t) ? t.map(String) : [];
  } catch {
    return [];
  }
}

function toSummary(r: Row): StorySummary {
  return {
    id: String(r.id),
    slug: String(r.slug ?? r.id),
    title: String(r.title),
    excerpt: String(r.excerpt ?? ""),
    status: r.status === "published" ? "published" : "draft",
    coverUrl: r.cover_url ? String(r.cover_url) : null,
    wordCount: Number(r.word_count ?? 0),
    tags: parseTags(r.tags),
    collection: String(r.collection ?? ""),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    publishedAt: r.published_at == null ? null : Number(r.published_at),
  };
}

function parseContent(v: unknown): JSONContent | null {
  if (!v) return null;
  try {
    return JSON.parse(String(v)) as JSONContent;
  } catch {
    return null;
  }
}

const SUMMARY_COLS =
  "id, slug, title, excerpt, status, cover_url, word_count, tags, collection, created_at, updated_at, published_at";

export async function listStories(opts: {
  publishedOnly: boolean;
  q?: string;
  tag?: string;
  collection?: string;
}): Promise<StorySummary[]> {
  const c = await db();
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.publishedOnly) where.push("status = 'published'");
  if (opts.q) {
    where.push("(title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
    const like = `%${opts.q}%`;
    args.push(like, like, like);
  }
  if (opts.tag) {
    where.push("EXISTS (SELECT 1 FROM json_each(stories.tags) WHERE json_each.value = ?)");
    args.push(opts.tag);
  }
  if (opts.collection) {
    where.push("collection = ?");
    args.push(opts.collection);
  }
  const order = opts.publishedOnly ? "COALESCE(published_at, updated_at) DESC" : "updated_at DESC";
  const sql = `SELECT ${SUMMARY_COLS} FROM stories ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order}`;
  const r = await c.execute({ sql, args });
  return r.rows.map((row) => toSummary(row as Row));
}

export async function getStoryById(id: string): Promise<Story | null> {
  const c = await db();
  const r = await c.execute({ sql: `SELECT ${SUMMARY_COLS}, content FROM stories WHERE id = ?`, args: [id] });
  if (!r.rows[0]) return null;
  const row = r.rows[0] as Row;
  return { ...toSummary(row), content: parseContent(row.content) };
}

export async function getStoryBySlug(slug: string): Promise<Story | null> {
  const c = await db();
  const r = await c.execute({ sql: `SELECT ${SUMMARY_COLS}, content FROM stories WHERE slug = ?`, args: [slug] });
  if (!r.rows[0]) return null;
  const row = r.rows[0] as Row;
  return { ...toSummary(row), content: parseContent(row.content) };
}

export async function listFacets(publishedOnly: boolean) {
  const c = await db();
  const filter = publishedOnly ? "WHERE status = 'published'" : "";
  const [tags, cols] = await Promise.all([
    c.execute(
      `SELECT json_each.value AS tag, COUNT(*) AS n FROM stories, json_each(stories.tags) ${filter} GROUP BY tag ORDER BY n DESC, tag`,
    ),
    c.execute(
      `SELECT collection, COUNT(*) AS n FROM stories ${filter ? filter + " AND" : "WHERE"} collection != '' GROUP BY collection ORDER BY collection`,
    ),
  ]);
  return {
    tags: tags.rows.map((r) => String(r.tag)),
    collections: cols.rows.map((r) => String(r.collection)),
  };
}

export function renderStoryHTML(content: JSONContent | null): string {
  if (!content) return "";
  try {
    return generateHTML(content, baseExtensions);
  } catch {
    return "";
  }
}

export function readingMinutes(words: number) {
  return Math.max(1, Math.round(words / 220));
}

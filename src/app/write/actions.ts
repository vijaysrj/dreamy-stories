"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireWriter } from "@/lib/auth";

const VERSION_EVERY_MS = 10 * 60 * 1000;

function shortId(n = 6) {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => a[b % a.length]).join("");
}

function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "story"
  );
}

export async function createStory() {
  await requireWriter();
  const c = await db();
  const id = crypto.randomUUID();
  const now = Date.now();
  await c.execute({
    sql: `INSERT INTO stories (id, slug, title, content, created_at, updated_at) VALUES (?, ?, 'Untitled', '', ?, ?)`,
    args: [id, `untitled-${shortId()}`, now, now],
  });
  redirect(`/write/${id}`);
}

export type SaveInput = {
  id: string;
  title: string;
  content: string; // Tiptap JSON
  excerpt: string;
  wordCount: number;
};

export async function saveStory(input: SaveInput): Promise<{ savedAt: number; slug: string }> {
  await requireWriter();
  const c = await db();
  const now = Date.now();
  const title = input.title.trim().slice(0, 200) || "Untitled";
  const cur = await c.execute({ sql: "SELECT status, slug, title FROM stories WHERE id = ?", args: [input.id] });
  const row = cur.rows[0];
  if (!row) throw new Error("Story not found");

  // Drafts follow their title; published stories keep their link stable.
  let slug = String(row.slug);
  if (row.status !== "published" && title !== String(row.title)) {
    slug = `${slugify(title)}-${shortId(4)}`;
  }

  await c.execute({
    sql: `UPDATE stories SET title = ?, content = ?, excerpt = ?, word_count = ?, slug = ?, updated_at = ? WHERE id = ?`,
    args: [title, input.content, input.excerpt.slice(0, 400), Math.max(0, input.wordCount | 0), slug, now, input.id],
  });

  const last = await c.execute({
    sql: "SELECT created_at FROM story_versions WHERE story_id = ? ORDER BY created_at DESC LIMIT 1",
    args: [input.id],
  });
  const lastAt = last.rows[0] ? Number(last.rows[0].created_at) : 0;
  if (now - lastAt > VERSION_EVERY_MS && input.content) {
    await c.execute({
      sql: "INSERT INTO story_versions (story_id, title, content, word_count, created_at) VALUES (?, ?, ?, ?, ?)",
      args: [input.id, title, input.content, input.wordCount | 0, now],
    });
  }
  revalidatePath("/");
  return { savedAt: now, slug };
}

export async function updateStoryMeta(id: string, meta: { tags?: string[]; collection?: string; coverUrl?: string | null }) {
  await requireWriter();
  const c = await db();
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  if (meta.tags) {
    const clean = Array.from(new Set(meta.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))).slice(0, 20);
    sets.push("tags = ?");
    args.push(JSON.stringify(clean));
  }
  if (meta.collection !== undefined) {
    sets.push("collection = ?");
    args.push(meta.collection.trim().slice(0, 80));
  }
  if (meta.coverUrl !== undefined) {
    sets.push("cover_url = ?");
    args.push(meta.coverUrl);
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  args.push(Date.now(), id);
  await c.execute({ sql: `UPDATE stories SET ${sets.join(", ")} WHERE id = ?`, args });
  revalidatePath("/");
}

export async function setStoryStatus(id: string, status: "draft" | "published") {
  await requireWriter();
  const c = await db();
  await c.execute({
    sql: `UPDATE stories SET status = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?`,
    args: [status, status, Date.now(), Date.now(), id],
  });
  revalidatePath("/");
}

export async function deleteStory(id: string) {
  await requireWriter();
  const c = await db();
  await c.batch(
    [
      { sql: "DELETE FROM story_versions WHERE story_id = ?", args: [id] },
      { sql: "DELETE FROM story_images WHERE story_id = ?", args: [id] },
      { sql: "DELETE FROM stories WHERE id = ?", args: [id] },
    ],
    "write",
  );
  revalidatePath("/");
  redirect("/write");
}

export type VersionInfo = { id: number; title: string; wordCount: number; createdAt: number };

export async function listVersions(storyId: string): Promise<VersionInfo[]> {
  await requireWriter();
  const c = await db();
  const r = await c.execute({
    sql: "SELECT id, title, word_count, created_at FROM story_versions WHERE story_id = ? ORDER BY created_at DESC LIMIT 50",
    args: [storyId],
  });
  return r.rows.map((x) => ({
    id: Number(x.id),
    title: String(x.title),
    wordCount: Number(x.word_count),
    createdAt: Number(x.created_at),
  }));
}

export async function getVersion(storyId: string, versionId: number): Promise<{ title: string; content: string } | null> {
  await requireWriter();
  const c = await db();
  const r = await c.execute({
    sql: "SELECT title, content FROM story_versions WHERE story_id = ? AND id = ?",
    args: [storyId, versionId],
  });
  const row = r.rows[0];
  return row ? { title: String(row.title), content: String(row.content) } : null;
}

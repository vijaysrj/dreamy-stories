"use server";

import { generateImage, generateText, gateway } from "ai";
import { put } from "@vercel/blob";
import { db } from "@/lib/db";
import { requireWriter } from "@/lib/auth";
import { docToText } from "@/lib/text";

const IMAGE_MODEL = "bfl/flux-3.1-image";
const PROMPT_MODEL = "anthropic/claude-haiku-5.5";

export type Aspect = "16:9" | "1:1" | "2:3" | "3:2";
export type StoryImage = { id: string; url: string; prompt: string; source: string; aspect: string; createdAt: number };

const STYLES: Record<string, string> = {
  dreamy: "dreamy, ethereal, painterly digital art, soft glowing light, deep indigo and violet night palette with touches of rose and teal, gentle mist, cinematic composition",
  watercolor: "delicate watercolor illustration, soft bleeding edges, muted luminous palette, textured paper",
  cinematic: "cinematic film still, moody volumetric lighting, shallow depth of field, rich color grading",
  ink: "fine ink and wash illustration, expressive linework, limited palette, storybook feel",
  none: "",
};

export async function suggestPromptFromStory(storyId: string): Promise<string> {
  await requireWriter();
  const c = await db();
  const r = await c.execute({ sql: "SELECT title, content FROM stories WHERE id = ?", args: [storyId] });
  const row = r.rows[0];
  if (!row) throw new Error("Story not found");
  let text = "";
  try {
    text = docToText(JSON.parse(String(row.content || "null")));
  } catch {}
  if (text.trim().length < 40) {
    throw new Error("Write a few sentences first, so there is something to picture.");
  }
  const { text: prompt } = await generateText({
    model: PROMPT_MODEL,
    system:
      "You turn short stories into a single prompt for an image generator. Pick the most evocative moment or the story's central image. " +
      "Describe concrete visual details: subject, setting, light, mood, composition. 40 to 70 words, one paragraph. " +
      "No character names, no quotes, no text or lettering in the image, no style words (style is added separately). Reply with the prompt only.",
    prompt: `Title: ${String(row.title)}\n\n${text.slice(0, 12000)}`,
    maxOutputTokens: 300,
  });
  return prompt.trim().replace(/^["']|["']$/g, "");
}

export async function generateStoryImage(input: {
  storyId: string;
  prompt: string;
  style: keyof typeof STYLES | string;
  aspect: Aspect;
  source: "story" | "prompt";
}): Promise<StoryImage> {
  await requireWriter();
  const base = input.prompt.trim().slice(0, 1500);
  if (!base) throw new Error("Describe the image first.");
  const style = STYLES[input.style] ?? "";
  const full = [base, style, "no text, no watermark"].filter(Boolean).join(". ");
  const aspect: Aspect = ["16:9", "1:1", "2:3", "3:2"].includes(input.aspect) ? input.aspect : "16:9";

  const { image } = await generateImage({
    model: gateway.imageModel(IMAGE_MODEL),
    prompt: full,
    aspectRatio: aspect,
  });

  const id = crypto.randomUUID();
  const ext = image.mediaType === "image/jpeg" ? "jpg" : image.mediaType === "image/webp" ? "webp" : "png";
  const blob = await put(`stories/${input.storyId}/${id}.${ext}`, Buffer.from(image.uint8Array), {
    access: "public",
    contentType: image.mediaType || "image/png",
    addRandomSuffix: false,
  });

  const createdAt = Date.now();
  const c = await db();
  await c.execute({
    sql: "INSERT INTO story_images (id, story_id, url, prompt, source, aspect, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [id, input.storyId, blob.url, base, input.source, aspect, createdAt],
  });
  return { id, url: blob.url, prompt: base, source: input.source, aspect, createdAt };
}

export async function listStoryImages(storyId: string): Promise<StoryImage[]> {
  await requireWriter();
  const c = await db();
  const r = await c.execute({
    sql: "SELECT id, url, prompt, source, aspect, created_at FROM story_images WHERE story_id = ? ORDER BY created_at DESC",
    args: [storyId],
  });
  return r.rows.map((x) => ({
    id: String(x.id),
    url: String(x.url),
    prompt: String(x.prompt),
    source: String(x.source),
    aspect: String(x.aspect),
    createdAt: Number(x.created_at),
  }));
}

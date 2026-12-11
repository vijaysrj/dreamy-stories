import type { JSONContent } from "@tiptap/core";

/** Plain text of a Tiptap document, paragraphs separated by blank lines. */
export function docToText(doc: JSONContent | null | undefined): string {
  if (!doc) return "";
  const blocks: string[] = [];
  const inline = (n: JSONContent): string =>
    n.type === "text" ? (n.text ?? "") : n.type === "hardBreak" ? "\n" : (n.content ?? []).map(inline).join("");
  const walk = (n: JSONContent) => {
    if (["paragraph", "heading"].includes(n.type ?? "")) blocks.push(inline(n));
    else (n.content ?? []).forEach(walk);
  };
  walk(doc);
  return blocks.filter(Boolean).join("\n\n");
}

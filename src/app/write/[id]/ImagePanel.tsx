"use client";

import { useEffect, useState } from "react";
import { generateStoryImage, listStoryImages, suggestPromptFromStory, type Aspect, type StoryImage } from "../image-actions";

const STYLE_OPTIONS = [
  { id: "dreamy", label: "Dreamy" },
  { id: "watercolor", label: "Watercolor" },
  { id: "cinematic", label: "Cinematic" },
  { id: "ink", label: "Ink" },
  { id: "none", label: "No style" },
];

const ASPECTS: { id: Aspect; label: string }[] = [
  { id: "16:9", label: "Wide cover" },
  { id: "3:2", label: "Landscape" },
  { id: "1:1", label: "Square" },
  { id: "2:3", label: "Portrait" },
];

export default function ImagePanel(props: {
  storyId: string;
  coverUrl: string | null;
  onClose: () => void;
  beforeStoryPrompt: () => Promise<void>;
  onSetCover: (url: string | null) => void;
  onInsert: (img: StoryImage) => void;
}) {
  const [mode, setMode] = useState<"story" | "prompt">("story");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("dreamy");
  const [aspect, setAspect] = useState<Aspect>("16:9");
  const [busy, setBusy] = useState<null | "thinking" | "painting">(null);
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<StoryImage[] | null>(null);

  useEffect(() => {
    listStoryImages(props.storyId).then(setImages).catch(() => setImages([]));
  }, [props.storyId]);

  const run = async () => {
    setError(null);
    try {
      let p = prompt.trim();
      if (mode === "story" && !p) {
        setBusy("thinking");
        await props.beforeStoryPrompt(); // make sure the latest text is saved
        p = await suggestPromptFromStory(props.storyId);
        setPrompt(p);
      }
      if (!p) throw new Error("Describe the image you want first.");
      setBusy("painting");
      const img = await generateStoryImage({ storyId: props.storyId, prompt: p, style, aspect, source: mode });
      setImages((list) => [img, ...(list ?? [])]);
      if (!props.coverUrl && aspect === "16:9") props.onSetCover(img.url);
    } catch (e) {
      setError((e as Error).message || "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const reimagine = async () => {
    setError(null);
    setBusy("thinking");
    try {
      await props.beforeStoryPrompt();
      setPrompt(await suggestPromptFromStory(props.storyId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm transition ${active ? "border-lilac/60 bg-lilac/15 text-moon" : "border-white/10 text-moon/60 hover:text-moon"}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Story images">
      <button className="absolute inset-0 bg-night/60 backdrop-blur-sm" onClick={props.onClose} aria-label="Close images" />
      <aside className="relative flex h-full w-full max-w-lg flex-col gap-6 overflow-y-auto border-l border-white/10 bg-dusk/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl text-moon">Images</h2>
          <button onClick={props.onClose} className="rounded-full px-3 py-1 text-sm text-moon/60 hover:text-moon">Close</button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-night/50 p-1">
          {(["story", "prompt"] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setPrompt("");
                setError(null);
              }}
              className={`rounded-xl py-2 text-sm transition ${mode === m ? "bg-white/10 text-moon" : "text-moon/50 hover:text-moon"}`}
            >
              {m === "story" ? "✦ From my story" : "✎ My own prompt"}
            </button>
          ))}
        </div>

        <section className="space-y-2">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            placeholder={
              mode === "story"
                ? "Leave empty and I’ll read your story and imagine a scene. You can edit the idea before painting again."
                : "Describe the picture: a lantern-lit boat drifting through fog on the backwaters at night…"
            }
            className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-relaxed text-moon placeholder:text-moon/30 outline-none focus:border-lilac/60"
          />
          {mode === "story" && prompt && (
            <button onClick={reimagine} disabled={!!busy} className="text-xs text-lilac/80 hover:text-lilac disabled:opacity-50">
              ↻ Imagine a different scene
            </button>
          )}
        </section>

        <section className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Style</p>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((s) => (
              <button key={s.id} onClick={() => setStyle(s.id)} className={chip(style === s.id)}>{s.label}</button>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Shape</p>
          <div className="flex flex-wrap gap-2">
            {ASPECTS.map((a) => (
              <button key={a.id} onClick={() => setAspect(a.id)} className={chip(aspect === a.id)}>{a.label}</button>
            ))}
          </div>
        </section>

        <button
          onClick={run}
          disabled={!!busy || (mode === "prompt" && !prompt.trim())}
          className="btn-glow rounded-2xl px-5 py-3 font-medium text-night disabled:opacity-60"
        >
          {busy === "thinking" ? "Reading your story…" : busy === "painting" ? "Painting… (about 10–20 s)" : "Generate image"}
        </button>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}

        {busy === "painting" && (
          <div className="shimmer aspect-video w-full rounded-2xl" aria-hidden />
        )}

        <section className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">This story’s images</p>
          {images === null ? (
            <p className="text-sm text-moon/40">Loading…</p>
          ) : images.length === 0 ? (
            <p className="text-sm text-moon/40">None yet. Your first wide image becomes the cover automatically.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {images.map((img) => {
                const isCover = props.coverUrl === img.url;
                return (
                  <figure key={img.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-night/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.prompt} className="aspect-square w-full object-cover" loading="lazy" />
                    <figcaption className="space-y-2 p-2">
                      <p className="line-clamp-2 text-[11px] leading-snug text-moon/45" title={img.prompt}>{img.prompt}</p>
                      <div className="flex flex-wrap gap-1">
                        <button
                          onClick={() => props.onSetCover(isCover ? null : img.url)}
                          className={`rounded-full px-2 py-0.5 text-xs ${isCover ? "bg-aurora/20 text-aurora" : "bg-white/5 text-moon/70 hover:text-moon"}`}
                        >
                          {isCover ? "Cover ✓" : "Set cover"}
                        </button>
                        <button onClick={() => props.onInsert(img)} className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-moon/70 hover:text-moon">
                          Insert
                        </button>
                      </div>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}

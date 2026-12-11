"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { EditorContent, useEditor, useEditorState, type Editor as TiptapEditor } from "@tiptap/react";
import { CharacterCount, Focus, Placeholder } from "@tiptap/extensions";
import { baseExtensions } from "@/lib/editor-extensions";
import type { Story } from "@/lib/stories";
import {
  deleteStory,
  getVersion,
  listVersions,
  saveStory,
  setStoryStatus,
  updateStoryMeta,
  type VersionInfo,
} from "../actions";
import ImagePanel from "./ImagePanel";

type SaveState = "saved" | "dirty" | "saving" | "error";

const AUTOSAVE_MS = 1200;

function timeLabel(ts: number) {
  return new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function dateTimeLabel(ts: number) {
  return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function Editor({
  story,
  knownTags,
  knownCollections,
}: {
  story: Story;
  knownTags: string[];
  knownCollections: string[];
}) {
  const [title, setTitle] = useState(story.title === "Untitled" ? "" : story.title);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState(story.updatedAt);
  const [slug, setSlug] = useState(story.slug);
  const [status, setStatus] = useState(story.status);
  const [tags, setTags] = useState(story.tags);
  const [collection, setCollection] = useState(story.collection);
  const [focusMode, setFocusMode] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [imagesOpen, setImagesOpen] = useState(false);
  const [coverUrl, setCoverUrl] = useState(story.coverUrl);
  const [, startTransition] = useTransition();

  const titleRef = useRef(title);
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<TiptapEditor | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const doSave = useCallback(async () => {
    const ed = editorRef.current;
    if (!ed || !dirty.current) return;
    if (saving.current) {
      // A save is in flight; try again shortly so the latest text lands.
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => saveRef.current(), 400);
      return;
    }
    saving.current = true;
    dirty.current = false;
    setSaveState("saving");
    try {
      const text = ed.getText({ blockSeparator: " " }).replace(/\s+/g, " ").trim();
      const res = await saveStory({
        id: story.id,
        title: titleRef.current,
        content: JSON.stringify(ed.getJSON()),
        excerpt: text.slice(0, 260),
        wordCount: ed.storage.characterCount.words(),
      });
      setSavedAt(res.savedAt);
      setSlug(res.slug);
      setSaveState(dirty.current ? "dirty" : "saved");
    } catch {
      dirty.current = true;
      setSaveState("error");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => saveRef.current(), 5000);
    } finally {
      saving.current = false;
    }
  }, [story.id]);
  useEffect(() => {
    saveRef.current = doSave;
  }, [doSave]);

  const markDirty = useCallback(() => {
    dirty.current = true;
    setSaveState("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(doSave, AUTOSAVE_MS);
  }, [doSave]);

  const editor = useEditor({
    extensions: [
      ...baseExtensions,
      Placeholder.configure({ placeholder: "Once upon a midnight…" }),
      CharacterCount,
      Focus.configure({ className: "has-focus", mode: "shallowest" }),
    ],
    content: story.content ?? "",
    immediatelyRender: false,
    editorProps: { attributes: { class: "story-prose story-editor", spellcheck: "true" } },
    onUpdate: () => markDirty(),
  });
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const counts = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e?.storage.characterCount.words() ?? 0,
      chars: e?.storage.characterCount.characters() ?? 0,
    }),
  });

  // Save on tab hide, warn on close with unsaved text, Ctrl/Cmd+S, Esc leaves focus mode.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") doSave();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current || saving.current) {
        doSave();
        e.preventDefault();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        doSave();
      }
      if (e.key === "Escape") {
        setFocusMode(false);
        setPanelOpen(false);
        setImagesOpen(false);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("keydown", onKey);
    };
  }, [doSave]);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onTitle = (v: string) => {
    const clean = v.replace(/\n/g, " ");
    setTitle(clean);
    titleRef.current = clean;
    markDirty();
  };

  const togglePublish = () => {
    const next = status === "published" ? "draft" : "published";
    setStatus(next);
    startTransition(async () => {
      await doSave();
      await setStoryStatus(story.id, next);
    });
  };

  const saveMeta = (meta: { tags?: string[]; collection?: string; coverUrl?: string | null }) => {
    startTransition(() => updateStoryMeta(story.id, meta));
  };

  const restore = async (v: { title: string; content: string }) => {
    if (!editor) return;
    editor.commands.setContent(JSON.parse(v.content));
    onTitle(v.title === "Untitled" ? "" : v.title);
    await doSave();
    setPanelOpen(false);
  };

  const statusText =
    saveState === "saving"
      ? "Saving…"
      : saveState === "dirty"
        ? "Unsaved"
        : saveState === "error"
          ? "Offline, retrying…"
          : `Saved ${timeLabel(savedAt)}`;

  const minutes = Math.max(1, Math.round((counts?.words ?? 0) / 220));

  return (
    <main className={`relative z-10 min-h-dvh ${focusMode ? "focus-mode" : ""}`}>
      {/* Top bar */}
      <div className="chrome sticky top-0 z-30 border-b border-white/5 bg-night/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/write"
            onClick={() => doSave()}
            className="shrink-0 rounded-full px-2 py-1 text-sm text-moon/60 transition hover:text-moon"
            aria-label="Back to writing desk"
          >
            ← Desk
          </Link>
          <span
            className={`truncate text-xs ${saveState === "error" ? "text-rose-300" : "text-moon/45"}`}
            aria-live="polite"
          >
            {statusText}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              onClick={() => setFocusMode((f) => !f)}
              className="hidden rounded-full border border-white/10 px-3 py-1 text-sm text-moon/70 transition hover:border-lilac/50 hover:text-moon sm:block"
              title="Focus mode (Esc to leave)"
            >
              Focus
            </button>
            <button
              onClick={() => setImagesOpen(true)}
              className="rounded-full border border-white/10 px-3 py-1 text-sm text-moon/70 transition hover:border-lilac/50 hover:text-moon"
            >
              Images
            </button>
            <button
              onClick={() => setPanelOpen(true)}
              className="rounded-full border border-white/10 px-3 py-1 text-sm text-moon/70 transition hover:border-lilac/50 hover:text-moon"
            >
              Details
            </button>
            <button
              onClick={togglePublish}
              className={
                status === "published"
                  ? "rounded-full bg-aurora/15 px-3 py-1 text-sm text-aurora transition hover:bg-aurora/25"
                  : "btn-glow rounded-full px-3 py-1 text-sm font-medium text-night"
              }
            >
              {status === "published" ? "Published ✓" : "Publish"}
            </button>
          </div>
        </div>
        <Toolbar editor={editor} />
      </div>

      {focusMode && (
        <button
          onClick={() => setFocusMode(false)}
          className="fixed right-4 top-4 z-40 rounded-full bg-white/5 px-3 py-1 text-xs text-moon/40 backdrop-blur transition hover:text-moon"
        >
          Leave focus · Esc
        </button>
      )}

      {/* Writing surface */}
      <div className="mx-auto max-w-3xl px-5 pb-40 pt-10 sm:px-8 sm:pt-16">
        <textarea
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              editor?.commands.focus("start");
            }
          }}
          rows={1}
          placeholder="Title"
          aria-label="Story title"
          className="title-input w-full resize-none bg-transparent font-display text-4xl leading-tight text-moon placeholder:text-moon/25 outline-none sm:text-6xl"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <div className="mt-8">
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* Footer stats */}
      <div className="chrome pointer-events-none fixed bottom-4 left-0 right-0 z-20 flex justify-center">
        <div className="pointer-events-auto rounded-full border border-white/10 bg-night/70 px-4 py-1.5 text-xs text-moon/55 backdrop-blur">
          {(counts?.words ?? 0).toLocaleString("en-IN")} words · {minutes} min read
        </div>
      </div>

      {imagesOpen && (
        <ImagePanel
          storyId={story.id}
          coverUrl={coverUrl}
          onClose={() => setImagesOpen(false)}
          beforeStoryPrompt={doSave}
          onSetCover={(url) => {
            setCoverUrl(url);
            saveMeta({ coverUrl: url });
          }}
          onInsert={(img) => {
            editor?.chain().focus().setImage({ src: img.url, alt: img.prompt }).run();
            setImagesOpen(false);
          }}
        />
      )}

      {panelOpen && (
        <DetailsPanel
          storyId={story.id}
          slug={slug}
          status={status}
          tags={tags}
          collection={collection}
          knownTags={knownTags}
          knownCollections={knownCollections}
          chars={counts?.chars ?? 0}
          onClose={() => setPanelOpen(false)}
          onTags={(t) => {
            setTags(t);
            saveMeta({ tags: t });
          }}
          onCollection={(c) => {
            setCollection(c);
            saveMeta({ collection: c });
          }}
          onRestore={restore}
        />
      )}
    </main>
  );
}

/* ---------------- Toolbar ---------------- */

function B({ on, label, title, run, disabled }: { on?: boolean; label: React.ReactNode; title: string; run: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={on}
      className={`grid h-9 min-w-9 shrink-0 place-items-center rounded-lg px-2 text-sm transition disabled:opacity-30 ${
        on ? "bg-lilac/20 text-moon" : "text-moon/60 hover:bg-white/5 hover:text-moon"
      }`}
    >
      {label}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-white/10" />;
}

function Toolbar({ editor }: { editor: TiptapEditor | null }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            quote: e.isActive("blockquote"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            link: e.isActive("link"),
            center: e.isActive({ textAlign: "center" }),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });
  if (!editor || !s) return <div className="h-11" />;
  const c = () => editor.chain().focus();

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address", prev ?? "https://");
    if (url === null) return;
    if (url === "" || url === "https://") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };


  return (
    <div className="mx-auto flex max-w-4xl items-center gap-0.5 overflow-x-auto px-3 pb-2 sm:px-5">
      <B on={s.bold} label={<b>B</b>} title="Bold" run={() => c().toggleBold().run()} />
      <B on={s.italic} label={<i className="font-display text-base">I</i>} title="Italic" run={() => c().toggleItalic().run()} />
      <B on={s.underline} label={<u>U</u>} title="Underline" run={() => c().toggleUnderline().run()} />
      <B on={s.strike} label={<s>S</s>} title="Strikethrough" run={() => c().toggleStrike().run()} />
      <Sep />
      <B on={s.h2} label="H2" title="Heading" run={() => c().toggleHeading({ level: 2 }).run()} />
      <B on={s.h3} label="H3" title="Subheading" run={() => c().toggleHeading({ level: 3 }).run()} />
      <B on={s.quote} label="❝" title="Quote" run={() => c().toggleBlockquote().run()} />
      <B on={s.bullet} label="•" title="Bulleted list" run={() => c().toggleBulletList().run()} />
      <B on={s.ordered} label="1." title="Numbered list" run={() => c().toggleOrderedList().run()} />
      <B label="✦" title="Scene break" run={() => c().setHorizontalRule().run()} />
      <B on={s.center} label="≡" title="Center text" run={() => (s.center ? c().unsetTextAlign().run() : c().setTextAlign("center").run())} />
      <B on={s.link} label="🔗" title="Link" run={setLink} />
      <Sep />
      <B label="↶" title="Undo" run={() => c().undo().run()} disabled={!s.canUndo} />
      <B label="↷" title="Redo" run={() => c().redo().run()} disabled={!s.canRedo} />
    </div>
  );
}

/* ---------------- Details panel ---------------- */

function DetailsPanel(props: {
  storyId: string;
  slug: string;
  status: "draft" | "published";
  tags: string[];
  collection: string;
  knownTags: string[];
  knownCollections: string[];
  chars: number;
  onClose: () => void;
  onTags: (t: string[]) => void;
  onCollection: (c: string) => void;
  onRestore: (v: { title: string; content: string }) => Promise<void>;
}) {
  const [tagInput, setTagInput] = useState("");
  const [coll, setColl] = useState(props.collection);
  const [versions, setVersions] = useState<VersionInfo[] | null>(null);
  const [preview, setPreview] = useState<{ id: number; title: string; content: string; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    listVersions(props.storyId).then(setVersions).catch(() => setVersions([]));
  }, [props.storyId]);

  const addTag = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/^#/, "");
    if (!t || props.tags.includes(t)) return;
    props.onTags([...props.tags, t]);
    setTagInput("");
  };

  const openVersion = async (id: number) => {
    const v = await getVersion(props.storyId, id);
    if (!v) return;
    let text = "";
    try {
      const walk = (n: { text?: string; content?: unknown[] }): string =>
        (n.text ?? "") + (n.content ?? []).map((x) => walk(x as typeof n)).join(" ");
      text = walk(JSON.parse(v.content)).replace(/\s+/g, " ").trim();
    } catch {}
    setPreview({ id, ...v, text });
  };

  const field = "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-moon placeholder:text-moon/30 outline-none focus:border-lilac/60";

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Story details">
      <button className="absolute inset-0 bg-night/60 backdrop-blur-sm" onClick={props.onClose} aria-label="Close details" />
      <aside className="relative flex h-full w-full max-w-md flex-col gap-8 overflow-y-auto border-l border-white/10 bg-dusk/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl text-moon">Details</h2>
          <button onClick={props.onClose} className="rounded-full px-3 py-1 text-sm text-moon/60 hover:text-moon">Close</button>
        </div>

        <section className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Link</p>
          <Link href={`/s/${props.slug}`} target="_blank" className="block break-all text-sm text-aurora/90 underline-offset-4 hover:underline">
            /s/{props.slug}
          </Link>
          <p className="text-xs text-moon/45">
            {props.status === "published" ? "Anyone can read this story." : "Draft: only you can open this link."}
          </p>
        </section>

        <section className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Tags</p>
          <div className="flex flex-wrap gap-2">
            {props.tags.map((t) => (
              <button
                key={t}
                onClick={() => props.onTags(props.tags.filter((x) => x !== t))}
                className="group rounded-full border border-white/10 px-3 py-1 text-sm text-moon/70 hover:border-rose-300/50"
                title="Remove tag"
              >
                #{t} <span className="text-moon/30 group-hover:text-rose-300">×</span>
              </button>
            ))}
          </div>
          <input
            value={tagInput}
            list="known-tags"
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addTag(tagInput);
              }
            }}
            onBlur={() => addTag(tagInput)}
            placeholder="Add a tag and press Enter"
            className={field}
          />
          <datalist id="known-tags">
            {props.knownTags.filter((t) => !props.tags.includes(t)).map((t) => <option key={t} value={t} />)}
          </datalist>
        </section>

        <section className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Collection</p>
          <input
            value={coll}
            list="known-collections"
            onChange={(e) => setColl(e.target.value)}
            onBlur={() => coll !== props.collection && props.onCollection(coll)}
            onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
            placeholder="e.g. Monsoon Tales"
            className={field}
          />
          <datalist id="known-collections">
            {props.knownCollections.map((c) => <option key={c} value={c} />)}
          </datalist>
        </section>

        <section className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-lilac/70">Version history</p>
          <p className="text-xs text-moon/45">A snapshot is kept at most every 10 minutes while you write.</p>
          {versions === null ? (
            <p className="text-sm text-moon/40">Loading…</p>
          ) : versions.length === 0 ? (
            <p className="text-sm text-moon/40">No snapshots yet.</p>
          ) : (
            <ul className="space-y-1">
              {versions.map((v) => (
                <li key={v.id}>
                  <button
                    onClick={() => openVersion(v.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                      preview?.id === v.id ? "bg-lilac/15 text-moon" : "text-moon/70 hover:bg-white/5"
                    }`}
                  >
                    <span>{dateTimeLabel(v.createdAt)}</span>
                    <span className="text-xs text-moon/40">{v.wordCount} words</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {preview && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-night/50 p-4">
              <p className="font-display text-xl text-moon">{preview.title}</p>
              <p className="line-clamp-6 text-sm leading-relaxed text-moon/60">{preview.text || "(empty)"}</p>
              <button
                disabled={pending}
                onClick={() => startTransition(() => props.onRestore(preview))}
                className="btn-glow rounded-full px-4 py-1.5 text-sm font-medium text-night disabled:opacity-60"
              >
                Restore this version
              </button>
            </div>
          )}
        </section>

        <section className="mt-auto space-y-2 border-t border-white/10 pt-6">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-rose-200">Delete forever?</span>
              <button
                disabled={pending}
                onClick={() => startTransition(() => deleteStory(props.storyId))}
                className="rounded-full bg-rose-400/20 px-3 py-1 text-sm text-rose-200 hover:bg-rose-400/30"
              >
                Yes, delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="px-3 py-1 text-sm text-moon/60 hover:text-moon">
                Cancel
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="text-sm text-rose-300/70 hover:text-rose-300">
              Delete story
            </button>
          )}
          <p className="text-xs text-moon/30">{props.chars.toLocaleString("en-IN")} characters</p>
        </section>
      </aside>
    </div>
  );
}

import Link from "next/link";
import StoryCard from "@/components/StoryCard";
import Filters from "@/components/Filters";
import { listFacets, listStories } from "@/lib/stories";
import { logout } from "../login/actions";
import { createStory } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Writing desk · VijaySRJ’s Stories", robots: { index: false } };

export default async function WriteDesk({ searchParams }: PageProps<"/write">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const q = one(sp.q)?.slice(0, 100);
  const tag = one(sp.tag);
  const collection = one(sp.collection);
  const status = one(sp.status);
  const [all, facets] = await Promise.all([
    listStories({ publishedOnly: false, q, tag, collection }),
    listFacets(false),
  ]);
  const stories = status ? all.filter((s) => s.status === status) : all;
  const drafts = all.filter((s) => s.status === "draft").length;
  const words = all.reduce((n, s) => n + s.wordCount, 0);

  const tab = (label: string, value?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (tag) p.set("tag", tag);
    if (collection) p.set("collection", collection);
    if (value) p.set("status", value);
    const active = status === value;
    return (
      <Link
        href={`/write${p.size ? `?${p}` : ""}`}
        className={`rounded-full px-3 py-1 text-sm transition ${active ? "bg-white/10 text-moon" : "text-moon/50 hover:text-moon"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <main className="relative z-10 mx-auto min-h-dvh max-w-6xl px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="font-display text-2xl text-moon sm:text-3xl">VijaySRJ’s Stories</Link>
        <form action={logout}>
          <button className="rounded-full border border-white/10 px-4 py-1.5 text-sm text-moon/70 transition hover:border-lilac/50 hover:text-moon">
            Lock
          </button>
        </form>
      </header>

      <section className="flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-lilac/70">Writing desk</p>
          <h1 className="mt-3 font-display text-5xl italic text-moon">Your stories</h1>
          <p className="mt-2 text-sm text-moon/50">
            {all.length} {all.length === 1 ? "story" : "stories"} · {drafts} {drafts === 1 ? "draft" : "drafts"} · {words.toLocaleString("en-IN")} words
          </p>
        </div>
        <form action={createStory}>
          <button className="btn-glow w-full rounded-2xl px-6 py-3 font-medium text-night sm:w-auto">✦ New story</button>
        </form>
      </section>

      <div className="mb-6 space-y-3">
        <Filters basePath="/write" q={q} tag={tag} collection={collection} tags={facets.tags} collections={facets.collections} />
        <div className="flex gap-1">
          {tab("All")}
          {tab("Drafts", "draft")}
          {tab("Published", "published")}
        </div>
      </div>

      {stories.length === 0 ? (
        <div className="glass mx-auto max-w-md rounded-3xl px-8 py-12 text-center">
          <p className="font-display text-3xl italic text-moon">{all.length ? "Nothing matches." : "Your first story awaits."}</p>
          <p className="mt-3 text-sm text-moon/55">{all.length ? "Try other filters." : "Press “New story” to begin."}</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} href={`/write/${s.id}`} showStatus />
          ))}
        </div>
      )}
    </main>
  );
}

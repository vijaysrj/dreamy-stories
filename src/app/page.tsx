import SiteHeader from "@/components/SiteHeader";
import StoryCard from "@/components/StoryCard";
import Filters from "@/components/Filters";
import { listFacets, listStories } from "@/lib/stories";

export const dynamic = "force-dynamic";

export default async function Library({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const q = one(sp.q)?.slice(0, 100);
  const tag = one(sp.tag);
  const collection = one(sp.collection);
  const [stories, facets] = await Promise.all([
    listStories({ publishedOnly: true, q, tag, collection }),
    listFacets(true),
  ]);
  const filtering = Boolean(q || tag || collection);

  return (
    <main className="relative z-10 mx-auto min-h-dvh max-w-6xl px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
      <SiteHeader />
      <section className="mx-auto max-w-2xl py-14 text-center sm:py-20">
        <p className="text-xs uppercase tracking-[0.35em] text-lilac/70">Short stories</p>
        <h1 className="mt-4 font-display text-5xl italic leading-tight text-moon sm:text-6xl">
          Tales told under a quieter sky
        </h1>
      </section>

      {(stories.length > 0 || filtering) && (
        <div className="mb-8">
          <Filters basePath="/" q={q} tag={tag} collection={collection} tags={facets.tags} collections={facets.collections} />
        </div>
      )}

      {stories.length === 0 ? (
        <div className="glass mx-auto max-w-md rounded-3xl px-8 py-12 text-center">
          <p className="font-display text-3xl italic text-moon">
            {filtering ? "No stories match that." : "A blank sky, waiting."}
          </p>
          <p className="mt-3 text-sm text-moon/55">
            {filtering ? "Try another word or clear the filters." : "Stories will appear here as they are published."}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} href={`/s/${s.slug}`} />
          ))}
        </div>
      )}
    </main>
  );
}

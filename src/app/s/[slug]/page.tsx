import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverArt } from "@/components/StoryCard";
import { isWriter } from "@/lib/auth";
import { getStoryBySlug, readingMinutes, renderStoryHTML } from "@/lib/stories";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const story = await getStoryBySlug(slug);
  if (!story) return null;
  if (story.status !== "published" && !(await isWriter())) return null;
  return story;
}

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const story = await load((await params).slug);
  if (!story) return { title: "Not found" };
  return {
    title: `${story.title} · VijaySRJ’s Stories`,
    description: story.excerpt,
    openGraph: { title: story.title, description: story.excerpt, images: story.coverUrl ? [story.coverUrl] : undefined },
    robots: story.status === "published" ? undefined : { index: false },
  };
}

export default async function ReadStory({ params }: PageProps<"/s/[slug]">) {
  const story = await load((await params).slug);
  if (!story) notFound();
  const html = renderStoryHTML(story.content);
  const date = new Date(story.publishedAt ?? story.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const writer = await isWriter();

  return (
    <main className="relative z-10 min-h-dvh pb-24">
      <div className="relative h-[46vh] min-h-72 w-full overflow-hidden">
        <CoverArt story={story} />
        <div className="absolute inset-0 bg-gradient-to-b from-night/40 via-night/30 to-night" />
        <nav className="absolute left-0 right-0 top-0 mx-auto flex max-w-3xl items-center justify-between px-5 pt-6 sm:px-8">
          <Link href="/" className="rounded-full bg-night/40 px-4 py-1.5 text-sm text-moon/80 backdrop-blur hover:text-moon">
            ← Library
          </Link>
          {writer && (
            <Link href={`/write/${story.id}`} className="rounded-full bg-night/40 px-4 py-1.5 text-sm text-moon/80 backdrop-blur hover:text-moon">
              Edit
            </Link>
          )}
        </nav>
      </div>

      <article className="relative mx-auto -mt-32 max-w-3xl px-5 sm:px-8">
        {story.status !== "published" && (
          <p className="mb-4 inline-block rounded-full bg-white/10 px-3 py-1 text-xs text-moon/70">Draft · only you can see this</p>
        )}
        <h1 className="font-display text-5xl leading-tight text-moon sm:text-6xl">{story.title}</h1>
        <p className="mt-4 text-sm text-moon/50">
          {date} · {readingMinutes(story.wordCount)} min read
          {story.collection && <> · <span className="text-lilac/80">{story.collection}</span></>}
        </p>
        <div className="story-prose mt-10" dangerouslySetInnerHTML={{ __html: html }} />
        {story.tags.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-2">
            {story.tags.map((t) => (
              <Link key={t} href={`/?tag=${encodeURIComponent(t)}`} className="rounded-full border border-white/10 px-3 py-1 text-sm text-moon/60 hover:border-lilac/50 hover:text-moon">
                #{t}
              </Link>
            ))}
          </div>
        )}
        <p className="mt-16 text-center font-display text-2xl text-lilac/60">✦</p>
      </article>
    </main>
  );
}

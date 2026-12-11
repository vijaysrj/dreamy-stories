import Link from "next/link";
import type { StorySummary } from "@/lib/stories";

const GRADIENTS = [
  ["#7c5cff", "#f6a6c1"],
  ["#3b2f8f", "#7de2d1"],
  ["#5b2a86", "#ff9e7d"],
  ["#1f3b73", "#b9a6ff"],
  ["#40206b", "#7de2d1"],
  ["#2a1b5c", "#f6c177"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function CoverArt({ story, className = "" }: { story: Pick<StorySummary, "id" | "coverUrl" | "title">; className?: string }) {
  if (story.coverUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={story.coverUrl} alt="" className={`h-full w-full object-cover ${className}`} />;
  }
  const h = hash(story.id);
  const [a, b] = GRADIENTS[h % GRADIENTS.length];
  const x = 20 + (h % 60);
  const y = 15 + ((h >> 3) % 50);
  return (
    <div
      aria-hidden
      className={`h-full w-full ${className}`}
      style={{
        background: `radial-gradient(circle at ${x}% ${y}%, ${b}cc 0%, transparent 45%), radial-gradient(circle at ${100 - x}% ${100 - y}%, ${a} 0%, transparent 60%), linear-gradient(160deg, #15123a, #0b0a1a)`,
      }}
    />
  );
}

export default function StoryCard({ story, href, showStatus = false }: { story: StorySummary; href: string; showStatus?: boolean }) {
  const minutes = Math.max(1, Math.round(story.wordCount / 220));
  return (
    <Link
      href={href}
      className="group glass flex flex-col overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-1 hover:border-lilac/40"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <CoverArt story={story} className="transition duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-night/90 via-night/10 to-transparent" />
        {showStatus && (
          <span
            className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-medium backdrop-blur ${
              story.status === "published" ? "bg-aurora/20 text-aurora" : "bg-white/10 text-moon/70"
            }`}
          >
            {story.status === "published" ? "Published" : "Draft"}
          </span>
        )}
        <h3 className="absolute bottom-3 left-4 right-4 font-display text-2xl leading-tight text-moon drop-shadow">
          {story.title}
        </h3>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {story.excerpt && <p className="line-clamp-3 text-sm leading-relaxed text-moon/65">{story.excerpt}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-moon/45">
          <span>{minutes} min read</span>
          {story.collection && <span className="text-lilac/70">· {story.collection}</span>}
          {story.tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded-full border border-white/10 px-2 py-0.5">#{t}</span>
          ))}
        </div>
      </div>
    </Link>
  );
}

import Link from "next/link";
import { isWriter } from "@/lib/auth";

export default async function SiteHeader() {
  const writer = await isWriter();
  return (
    <header className="flex items-center justify-between gap-4">
      <Link href="/" className="font-display text-2xl text-moon sm:text-3xl">VijaySRJ’s Stories</Link>
      {writer ? (
        <Link href="/write" className="btn-glow shrink-0 rounded-full px-4 py-1.5 text-sm font-medium text-night">
          Writing desk
        </Link>
      ) : (
        <Link href="/login" className="shrink-0 text-sm text-moon/40 transition hover:text-moon/80">
          Writer’s door
        </Link>
      )}
    </header>
  );
}

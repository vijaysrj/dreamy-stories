import Link from "next/link";
import { db } from "@/lib/db";
import { isWriter } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [c, writer] = await Promise.all([db(), isWriter()]);
  const r = await c.execute("SELECT COUNT(*) AS n FROM stories WHERE status = 'published'");
  const count = Number(r.rows[0].n);

  return (
    <main className="relative z-10 mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-8 sm:px-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl text-moon">VijaySRJ’s Stories</span>
        {writer ? (
          <Link href="/write" className="btn-glow rounded-full px-4 py-1.5 text-sm font-medium text-night">
            Write
          </Link>
        ) : (
          <Link href="/login" className="text-sm text-moon/40 hover:text-moon/80 transition">
            Writer’s door
          </Link>
        )}
      </header>

      <section className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="glass max-w-lg rounded-3xl px-8 py-12">
          <p className="text-sm uppercase tracking-[0.3em] text-lilac/70">The library</p>
          <h1 className="mt-3 font-display text-5xl italic text-moon">
            {count === 0 ? "A blank sky, waiting." : `${count} ${count === 1 ? "story" : "stories"}`}
          </h1>
          <p className="mt-4 text-moon/60">Stories will appear here as they are published.</p>
        </div>
      </section>
    </main>
  );
}

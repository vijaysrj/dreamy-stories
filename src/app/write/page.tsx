import Link from "next/link";
import { db } from "@/lib/db";
import { logout } from "../login/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Writing desk · VijaySRJ’s Stories", robots: { index: false } };

export default async function WriteDesk() {
  const c = await db();
  const r = await c.execute("SELECT COUNT(*) AS n FROM stories");
  const count = Number(r.rows[0].n);

  return (
    <main className="relative z-10 mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-8 sm:px-8">
      <header className="flex items-center justify-between">
        <Link href="/" className="font-display text-2xl text-moon">VijaySRJ’s Stories</Link>
        <form action={logout}>
          <button className="rounded-full border border-white/10 px-4 py-1.5 text-sm text-moon/70 hover:text-moon hover:border-lilac/50 transition">
            Lock
          </button>
        </form>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="glass max-w-lg rounded-3xl px-8 py-12">
          <p className="text-sm uppercase tracking-[0.3em] text-lilac/70">Writing desk</p>
          <h1 className="mt-3 font-display text-5xl italic text-moon">
            {count} {count === 1 ? "story" : "stories"}, drafts included
          </h1>
          <p className="mt-4 text-moon/60">The editor arrives in the next step. You’re signed in and the database is connected.</p>
        </div>
      </section>
    </main>
  );
}

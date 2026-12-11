import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-display text-5xl italic text-moon">Lost among the stars</p>
      <p className="text-moon/55">That page drifted away.</p>
      <Link href="/" className="btn-glow mt-4 rounded-full px-5 py-2 text-sm font-medium text-night">Back to the library</Link>
    </main>
  );
}

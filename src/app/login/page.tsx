import Link from "next/link";
import LoginForm from "./LoginForm";

export const metadata = { title: "Writer’s door · VijaySRJ’s Stories" };

export default function LoginPage() {
  return (
    <main className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-6 px-5">
      <LoginForm />
      <Link href="/" className="text-sm text-moon/50 hover:text-moon transition">← Back to the stories</Link>
    </main>
  );
}

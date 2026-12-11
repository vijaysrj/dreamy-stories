import LoginForm from "./LoginForm";

export const metadata = { title: "Enter · Dreamy Stories" };

export default function LoginPage() {
  return (
    <main className="relative z-10 flex min-h-dvh items-center justify-center px-5">
      <LoginForm />
    </main>
  );
}

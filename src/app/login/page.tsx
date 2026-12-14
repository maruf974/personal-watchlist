import { login } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <h1 className="font-serif text-3xl tracking-tight">Personal Watchlist</h1>
      <p className="mt-2 text-muted">A private library for the two of you.</p>
      <form action={login} className="mt-8 space-y-4">
        <label className="block text-sm">
          Name
          <input name="name" autoComplete="username" required className="field mt-1" />
        </label>
        <label className="block text-sm">
          Password
          <input name="password" type="password" autoComplete="current-password" required className="field mt-1" />
        </label>
        {error && <p className="text-sm text-danger">That name and password do not match.</p>}
        <SubmitButton pending="Checking…">Log in</SubmitButton>
      </form>
    </main>
  );
}

import { login } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Logo } from "@/components/Logo";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Logo size={64} />
        <span className="label-brown text-4xl">Personal</span>
        <span className="label-yellow -mt-1 !text-4xl">watchlist</span>
      </div>
      <div className="sheet tape px-7 pb-8 pt-9">
        <p className="font-display text-xl font-semibold text-accent">Videos worth coming back to</p>
        <p className="mt-1 text-sm text-muted">A private library for the two of you.</p>
        <form action={login} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">
            Name
            <input name="name" autoComplete="username" required className="field mt-1" />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input name="password" type="password" autoComplete="current-password" required className="field mt-1" />
          </label>
          {error && <p className="text-sm text-danger">That name and password do not match.</p>}
          <SubmitButton pending="Checking…">Log in</SubmitButton>
        </form>
      </div>
    </main>
  );
}

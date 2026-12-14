import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fredoka, Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { getUser } from "@/lib/auth";
import { userColor } from "@/lib/users";
import { Logo } from "@/components/Logo";
import { logout } from "./actions";

const display = Fredoka({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"] });
const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui" });
const read = Newsreader({ subsets: ["latin"], variable: "--font-read", style: ["normal", "italic"] });

export const metadata: Metadata = { title: "Personal Watchlist", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export const maxDuration = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="en" className={`${ui.variable} ${read.variable} ${display.variable}`}>
      <body className="min-h-screen">
        {user && (
          <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pb-1 pt-6">
            <Link href="/" className="flex items-center gap-2.5" aria-label="Personal Watchlist, home">
              <Logo size={46} />
              <span className="label-brown text-2xl">Personal</span>
              <span className="label-white -ml-1.5 text-2xl">watchlist</span>
            </Link>
            <div className="flex items-center gap-3 text-sm">
              <span className="flex items-center gap-2 rounded-full bg-paper px-3 py-1 shadow">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: userColor(user) }} />
                {user}
              </span>
              <form action={logout}>
                <button className="rounded-full bg-sun px-3 py-1 font-medium text-accent shadow hover:bg-white">Log out</button>
              </form>
            </div>
          </header>
        )}
        {user ? <div className="sheet mx-3 my-6 sm:mx-auto sm:max-w-5xl">{children}</div> : children}
      </body>
    </html>
  );
}

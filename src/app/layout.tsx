import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { getUser } from "@/lib/auth";
import { userColor } from "@/lib/users";
import { logout } from "./actions";

const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui" });
const read = Newsreader({ subsets: ["latin"], variable: "--font-read", style: ["normal", "italic"] });

export const metadata: Metadata = { title: "Personal Watchlist", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export const maxDuration = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="en" className={`${ui.variable} ${read.variable}`}>
      <body className="min-h-screen">
        {user && (
          <header className="border-b border-line bg-surface">
            <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
              <Link href="/" className="font-serif text-xl tracking-tight">
                Personal Watchlist
              </Link>
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: userColor(user) }} />
                  {user}
                </span>
                <form action={logout}>
                  <button className="text-muted underline-offset-2 hover:underline">Log out</button>
                </form>
              </div>
            </div>
          </header>
        )}
        {children}
      </body>
    </html>
  );
}

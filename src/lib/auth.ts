import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { COOKIE, signToken, verifyToken } from "./session";
import { appUsers } from "./users";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkLogin(name: string, password: string): string | null {
  const user = appUsers().find((u) => u.name.toLowerCase() === name.toLowerCase());
  if (!user) return null;
  return safeEqual(user.password, password) ? user.name : null;
}

export async function startSession(name: string) {
  const token = await signToken(name);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getUser(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? verifyToken(token) : null;
}

export async function requireUser(): Promise<string> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

// Edge-safe (used by middleware): only depends on `jose`.
import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "pw_session";

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters)");
  return new TextEncoder().encode(s);
}

export async function signToken(name: string) {
  return new SignJWT({ name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key());
}

export async function verifyToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key());
    return typeof payload.name === "string" ? payload.name : null;
  } catch {
    return null;
  }
}

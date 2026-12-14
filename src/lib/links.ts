export type Parsed = {
  platform: "youtube" | "facebook";
  canonicalUrl: string;
  externalId: string | null;
};

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export function extractUrls(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
  return [...new Set(found.map((u) => u.replace(/[.,;!?]+$/, "")))];
}

function youtubeId(u: URL): string | null {
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") return u.searchParams.get("v");
    const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{6,})/);
    if (m) return m[2];
  }
  return null;
}

function facebookCanonical(u: URL): string {
  const path = u.pathname.replace(/\/+$/, "");
  if (path === "/watch" && u.searchParams.get("v")) {
    return `https://www.facebook.com/watch/?v=${u.searchParams.get("v")}`;
  }
  return `https://www.facebook.com${path}`;
}

function facebookId(u: URL): string | null {
  const v = u.searchParams.get("v");
  if (v) return v;
  const m = u.pathname.match(/\/(?:videos|reel)\/(\d+)/) ?? u.pathname.match(/(\d{8,})/);
  return m ? m[1] : null;
}

export async function parseLink(raw: string): Promise<Parsed | null> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }

  const yt = youtubeId(u);
  if (yt) {
    return { platform: "youtube", canonicalUrl: `https://www.youtube.com/watch?v=${yt}`, externalId: yt };
  }

  const host = u.hostname.toLowerCase();
  if (!/(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(host)) return null;

  // Short and share links redirect to the real address
  if (host === "fb.watch" || /^\/share\//.test(u.pathname)) {
    try {
      const r = await fetch(u.toString(), { redirect: "follow", headers: { "user-agent": UA } });
      u = new URL(r.url);
      if (u.pathname.startsWith("/login")) {
        const next = u.searchParams.get("next");
        if (next) u = new URL(decodeURIComponent(next));
      }
    } catch {
      /* keep original */
    }
  }

  return { platform: "facebook", canonicalUrl: facebookCanonical(u), externalId: facebookId(u) };
}

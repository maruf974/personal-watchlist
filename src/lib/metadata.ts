import { UA } from "./links";

export type Meta = {
  title: string | null;
  author: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
};

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function og(html: string, prop: string): string | null {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i");
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i");
  const m = html.match(a) ?? html.match(b);
  return m ? decodeEntities(m[1]).trim() || null : null;
}

export async function youtubeMeta(id: string): Promise<Meta> {
  const meta: Meta = {
    title: null,
    author: null,
    description: null,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    durationSeconds: null,
  };

  try {
    const r = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`,
    );
    if (r.ok) {
      const j = await r.json();
      meta.title = j.title ?? null;
      meta.author = j.author_name ?? null;
      meta.thumbnailUrl = j.thumbnail_url ?? meta.thumbnailUrl;
    }
  } catch {
    /* continue */
  }

  try {
    const r = await fetch(`https://www.youtube.com/watch?v=${id}`, {
      headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
    });
    const html = await r.text();
    const d = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
    if (d) meta.description = JSON.parse(`"${d[1]}"`);
    const l = html.match(/"lengthSeconds":"(\d+)"/);
    if (l) meta.durationSeconds = parseInt(l[1], 10);
    if (!meta.title) meta.title = og(html, "og:title");
  } catch {
    /* continue */
  }

  return meta;
}

export async function facebookMeta(url: string): Promise<Meta> {
  const meta: Meta = { title: null, author: null, description: null, thumbnailUrl: null, durationSeconds: null };
  try {
    const r = await fetch(url, {
      redirect: "follow",
      headers: {
        "user-agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "accept-language": "en-US,en;q=0.9",
      },
    });
    const html = await r.text();
    const title = og(html, "og:title");
    const looksLikeLoginWall = !title || /^(log in|facebook)\b/i.test(title);
    if (!looksLikeLoginWall) meta.title = title;
    meta.description = og(html, "og:description");
    meta.thumbnailUrl = og(html, "og:image");
  } catch {
    /* continue */
  }
  return meta;
}

export async function fetchThumb(url: string): Promise<{ b64: string; type: string } | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length === 0 || buf.length > 2_000_000) return null;
    return { b64: buf.toString("base64"), type: r.headers.get("content-type") ?? "image/jpeg" };
  } catch {
    return null;
  }
}

export async function youtubeCaptions(id: string): Promise<string | null> {
  try {
    const { YoutubeTranscript } = await import("youtube-transcript");
    const parts = await YoutubeTranscript.fetchTranscript(id);
    const text = decodeEntities(parts.map((p) => p.text).join(" ")).replace(/\s+/g, " ").trim();
    return text.length > 40 ? text : null;
  } catch {
    return null;
  }
}

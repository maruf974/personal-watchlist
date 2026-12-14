import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { appUsers } from "@/lib/users";
import { IN_PROGRESS, type Status } from "@/lib/types";
import { addLink } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PLATFORM_LABEL, SaverDot, StatusPill, formatDate, formatDuration } from "@/components/bits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type SP = Record<string, string | undefined>;

type Row = {
  id: string;
  title: string | null;
  platform: "youtube" | "facebook";
  author: string | null;
  status: Status;
  saved_by: string;
  tags: string[];
  favorite: boolean;
  created_at: string;
  duration_seconds: number | null;
  summary: string | null;
  has_thumb: boolean;
};

function href(sp: SP, change: Partial<SP>) {
  const next: SP = { ...sp, ...change };
  delete next.notice;
  delete next.open;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `/?${s}` : "/";
}

function Chip({ active, to, children }: { active: boolean; to: string; children: React.ReactNode }) {
  return (
    <Link
      href={to}
      className={`rounded-full border px-3 py-1 text-sm ${
        active ? "border-accent bg-accent text-white" : "border-line bg-surface hover:bg-accent-soft"
      }`}
    >
      {children}
    </Link>
  );
}

function noticeText(n: string | undefined) {
  if (!n) return null;
  const [saved, dup, bad] = n.split("-").map(Number);
  const parts: string[] = [];
  if (saved) parts.push(saved === 1 ? "Saved. The report will appear here in a minute or two." : `Saved ${saved} videos. Reports will appear here shortly.`);
  if (dup) parts.push(dup === 1 ? "That video was already in the library." : `${dup} videos were already in the library.`);
  if (bad) parts.push("Only Facebook and YouTube video links can be saved.");
  return parts.join(" ");
}

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";

  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    params.push(q);
    where.push(`(search @@ websearch_to_tsquery('simple', $${params.length}) or title ilike '%' || $${params.length} || '%')`);
  }
  if (sp.platform === "youtube" || sp.platform === "facebook") {
    params.push(sp.platform);
    where.push(`platform = $${params.length}`);
  }
  if (sp.by) {
    params.push(sp.by);
    where.push(`saved_by = $${params.length}`);
  }
  if (sp.tag) {
    params.push(sp.tag);
    where.push(`$${params.length} = any(tags)`);
  }
  if (sp.fav === "1") where.push(`favorite`);

  const rows = await query<Row>(
    `select id, title, platform, author, status, saved_by, tags, favorite, created_at, duration_seconds,
            report->>'summary' as summary, (thumb_b64 is not null) as has_thumb
       from videos
      ${where.length ? "where " + where.join(" and ") : ""}
      order by ${q ? "ts_rank(search, websearch_to_tsquery('simple', $1)) desc," : ""} created_at desc
      limit 100`,
    params,
  );

  const tagRows = await query<{ tag: string; n: number }>(
    `select tag, count(*)::int as n from videos, unnest(tags) as tag group by tag order by n desc, tag limit 24`,
  );
  const total = (await query<{ n: number }>(`select count(*)::int as n from videos`))[0]?.n ?? 0;
  const notice = noticeText(sp.notice);
  const busy = rows.some((r) => IN_PROGRESS.includes(r.status));
  const filtered = !!(q || sp.platform || sp.by || sp.tag || sp.fav);

  return (
    <main className="px-5 py-8 sm:px-8">
      <AutoRefresh active={busy} />

      <form method="get" className="flex gap-2">
        {sp.platform && <input type="hidden" name="platform" value={sp.platform} />}
        {sp.by && <input type="hidden" name="by" value={sp.by} />}
        {sp.tag && <input type="hidden" name="tag" value={sp.tag} />}
        {sp.fav && <input type="hidden" name="fav" value={sp.fav} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="Search titles, transcripts, reports and notes"
          className="field !py-3 !text-base"
          aria-label="Search the library"
        />
        <button className="btn">Search</button>
      </form>

      <details className="mt-3 group">
        <summary className="inline-block text-sm text-accent underline-offset-2 hover:underline">Save a link</summary>
        <form action={addLink} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <textarea
            name="link"
            required
            rows={2}
            placeholder="Paste one or more Facebook or YouTube video links"
            className="field"
          />
          <div className="shrink-0 sm:self-start">
            <SubmitButton pending="Saving…">Save</SubmitButton>
          </div>
        </form>
      </details>

      {notice && <p className="mt-4 rounded-md bg-accent-soft px-4 py-2.5 text-sm text-accent">{notice}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Chip active={!sp.platform} to={href(sp, { platform: undefined })}>All platforms</Chip>
        <Chip active={sp.platform === "youtube"} to={href(sp, { platform: "youtube" })}>YouTube</Chip>
        <Chip active={sp.platform === "facebook"} to={href(sp, { platform: "facebook" })}>Facebook</Chip>
        <span className="mx-1 h-5 w-px bg-line" />
        {appUsers().map((u) => (
          <Chip key={u.name} active={sp.by === u.name} to={href(sp, { by: sp.by === u.name ? undefined : u.name })}>
            Saved by {u.name}
          </Chip>
        ))}
        <Chip active={sp.fav === "1"} to={href(sp, { fav: sp.fav === "1" ? undefined : "1" })}>Favorites</Chip>
      </div>

      {tagRows.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
          {tagRows.map((t) => (
            <Link
              key={t.tag}
              href={href(sp, { tag: sp.tag === t.tag ? undefined : t.tag })}
              className={sp.tag === t.tag ? "font-semibold text-accent" : "hover:text-accent"}
            >
              #{t.tag} <span className="opacity-60">{t.n}</span>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-8 text-sm text-muted">
        {filtered ? `${rows.length} ${rows.length === 1 ? "video" : "videos"} found` : `${total} ${total === 1 ? "video" : "videos"} in the library`}
        {filtered && (
          <>
            {" "}
            <Link href="/" className="text-accent underline-offset-2 hover:underline">Clear filters</Link>
          </>
        )}
      </p>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-md border border-dashed border-line px-6 py-14 text-center text-muted">
          {filtered
            ? "Nothing matches. Try fewer words or clear the filters."
            : "Your library is empty. Send a video link to the Telegram bot, or use Save a link above."}
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/v/${r.id}`} className="flex gap-4 py-4 hover:bg-accent-soft/50 sm:gap-5">
                <div className="relative h-[72px] w-32 shrink-0 overflow-hidden rounded-[3px] bg-line sm:h-[94px] sm:w-[168px]">
                  {r.has_thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/thumb/${r.id}`} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-sm text-muted">{PLATFORM_LABEL[r.platform]}</span>
                  )}
                  {r.duration_seconds ? (
                    <span className="absolute bottom-1 right-1 rounded-[3px] bg-ink/85 px-1.5 py-0.5 text-[11px] text-white">
                      {formatDuration(r.duration_seconds)}
                    </span>
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-semibold leading-snug text-accent sm:text-xl">
                    {r.favorite && <span className="mr-1.5 text-amber" aria-label="Favorite">★</span>}
                    {r.title ?? "Fetching details…"}
                  </h2>
                  {r.summary ? (
                    <p className="mt-1 line-clamp-2 max-w-[70ch] text-sm text-muted">{r.summary}</p>
                  ) : (
                    <div className="mt-1.5"><StatusPill status={r.status} /></div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>{PLATFORM_LABEL[r.platform]}</span>
                    <SaverDot name={r.saved_by} />
                    <span>{formatDate(r.created_at)}</span>
                    {r.tags.slice(0, 4).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

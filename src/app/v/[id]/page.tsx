import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getVideo } from "@/lib/db";
import { IN_PROGRESS, STATUS_LABEL } from "@/lib/types";
import { removeVideo, retryVideo, saveNotes, saveTags, toggleFavorite } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PLATFORM_LABEL, SaverDot, StatusPill, formatDate, formatDuration } from "@/components/bits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const v = await getVideo(id);
  if (!v) notFound();

  const r = v.report;
  const busy = IN_PROGRESS.includes(v.status);

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <AutoRefresh active={busy} />
      <Link href="/" className="text-sm text-accent underline-offset-2 hover:underline">
        Back to library
      </Link>

      <div className="mt-5 grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <article>
          <h1 className="font-serif text-3xl leading-tight tracking-tight sm:text-4xl">{v.title ?? "Fetching details…"}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>{PLATFORM_LABEL[v.platform]}</span>
            {v.author && <span>{v.author}</span>}
            {v.duration_seconds ? <span>{formatDuration(v.duration_seconds)}</span> : null}
            {r?.category && <span>{r.category}</span>}
          </div>

          {v.thumb_b64 && (
            <a href={v.canonical_url} target="_blank" rel="noopener noreferrer" className="mt-6 block max-w-xl overflow-hidden rounded-[3px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/thumb/${v.id}`} alt={`Thumbnail for ${v.title ?? "the video"}`} className="w-full" />
            </a>
          )}
          <p className="mt-3">
            <a href={v.canonical_url} target="_blank" rel="noopener noreferrer" className="btn btn-quiet">
              Watch the original
            </a>
          </p>

          {!r && (
            <div className="mt-8 rounded-md border border-line bg-surface px-5 py-5">
              <StatusPill status={v.status} />
              <p className="mt-2 text-sm text-muted">
                {busy
                  ? `${STATUS_LABEL[v.status]}. This page updates by itself.`
                  : (v.status_detail ?? "No report has been written yet.")}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {v.status === "awaiting_transcript" && (
                  <form action={retryVideo.bind(null, v.id, true)}>
                    <SubmitButton className="btn btn-quiet">Skip the transcript and write the report now</SubmitButton>
                  </form>
                )}
                {!busy && (
                  <form action={retryVideo.bind(null, v.id, false)}>
                    <SubmitButton pending="Starting…">Try again</SubmitButton>
                  </form>
                )}
              </div>
            </div>
          )}

          {r && (
            <div className="report mt-10">
              {r.basis === "description_only" && (
                <p className="mb-6 rounded-md bg-[#f3e6cd] px-4 py-3 font-sans text-sm text-[#6b4208]">
                  No transcript was available, so this report is based on the title and description only.
                </p>
              )}
              <p className="text-[1.3rem] leading-relaxed">{r.summary}</p>

              {r.key_points.length > 0 && (
                <section className="mt-10">
                  <h2 className="font-sans text-sm font-semibold text-muted">Key points</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-accent">
                    {r.key_points.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </section>
              )}

              {r.detailed_notes.length > 0 && (
                <section className="mt-10 space-y-7">
                  <h2 className="font-sans text-sm font-semibold text-muted">Detailed notes</h2>
                  {r.detailed_notes.map((n, i) => (
                    <div key={i}>
                      {n.heading && <h3 className="text-xl font-semibold leading-snug">{n.heading}</h3>}
                      <p className="mt-1.5 whitespace-pre-line">{n.body}</p>
                    </div>
                  ))}
                </section>
              )}

              {r.takeaways.length > 0 && (
                <section className="mt-10 rounded-md bg-accent-soft px-6 py-5">
                  <h2 className="font-sans text-sm font-semibold text-accent">Worth remembering</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-accent">
                    {r.takeaways.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </section>
              )}

              {r.action_items.length > 0 && (
                <section className="mt-10">
                  <h2 className="font-sans text-sm font-semibold text-muted">Things to try</h2>
                  <ul className="mt-3 space-y-2">
                    {r.action_items.map((p, i) => (
                      <li key={i} className="flex gap-3">
                        <span aria-hidden className="mt-[0.65em] h-3 w-3 shrink-0 rounded-[3px] border-2 border-accent" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {r.quotes.length > 0 && (
                <section className="mt-10 space-y-4">
                  <h2 className="font-sans text-sm font-semibold text-muted">Lines from the video</h2>
                  {r.quotes.map((p, i) => (
                    <blockquote key={i} className="border-l-2 border-amber pl-4 italic">{p}</blockquote>
                  ))}
                </section>
              )}
            </div>
          )}

          {v.transcript && (
            <details className="mt-12 border-t border-line pt-5">
              <summary className="text-sm font-medium text-accent">
                Full transcript ({v.transcript_source === "captions" ? "from the video's captions" : "speech-to-text"})
              </summary>
              <p className="mt-4 max-w-[72ch] whitespace-pre-wrap text-[0.95rem] leading-7 text-muted">{v.transcript}</p>
            </details>
          )}
        </article>

        <aside className="space-y-7 text-sm lg:pt-2">
          <dl className="space-y-1.5">
            <div className="flex justify-between gap-3"><dt className="text-muted">Saved by</dt><dd><SaverDot name={v.saved_by} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Saved on</dt><dd>{formatDate(v.created_at)}</dd></div>
            {v.status !== "ready" && (
              <div className="flex justify-between gap-3"><dt className="text-muted">Status</dt><dd>{STATUS_LABEL[v.status]}</dd></div>
            )}
          </dl>

          <form action={toggleFavorite.bind(null, v.id)}>
            <SubmitButton className="btn btn-quiet" pending="Saving…">
              {v.favorite ? "Remove from favorites" : "Add to favorites"}
            </SubmitButton>
          </form>

          <form action={saveTags.bind(null, v.id)} className="space-y-2">
            <label htmlFor="tags" className="block font-medium">Tags</label>
            <input id="tags" name="tags" defaultValue={v.tags.join(", ")} placeholder="sleep, health, habits" className="field" />
            <p className="text-xs text-muted">Separate tags with commas.</p>
            <SubmitButton className="btn btn-quiet" pending="Saving…">Save tags</SubmitButton>
          </form>

          <form action={saveNotes.bind(null, v.id)} className="space-y-2">
            <label htmlFor="notes" className="block font-medium">Your notes</label>
            <textarea id="notes" name="notes" defaultValue={v.notes} rows={6} placeholder="Why you saved this, what to do with it" className="field" />
            <SubmitButton className="btn btn-quiet" pending="Saving…">Save notes</SubmitButton>
          </form>

          {r && !busy && (
            <form action={retryVideo.bind(null, v.id, false)} className="space-y-2">
              <SubmitButton className="btn btn-quiet" pending="Starting…">Write the report again</SubmitButton>
            </form>
          )}

          <details className="border-t border-line pt-4">
            <summary className="text-danger">Delete this video</summary>
            <form action={removeVideo.bind(null, v.id)} className="mt-3 space-y-2">
              <p className="text-muted">This removes it for both of you and cannot be undone.</p>
              <SubmitButton className="btn btn-danger" pending="Deleting…">Delete permanently</SubmitButton>
            </form>
          </details>
        </aside>
      </div>
    </main>
  );
}

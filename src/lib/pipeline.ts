import { getVideo, patch, setStatus } from "./db";
import { generateReport } from "./ai";
import { facebookMeta, fetchThumb, youtubeCaptions, youtubeMeta } from "./metadata";
import { dispatchTranscription, workerConfigured } from "./github";
import { send, videoLink } from "./telegram";

async function fail(id: string, e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  console.error("[pipeline]", id, message);
  await setStatus(id, "failed", message.slice(0, 500));
  const v = await getVideo(id);
  await send(v?.telegram_chat_id, `Could not finish this video:\n${message.slice(0, 200)}\n${videoLink(id)}`);
}

/** Full pipeline: details -> transcript -> report. Safe to call again for retries. */
export async function processVideo(id: string, opts: { skipTranscript?: boolean } = {}) {
  try {
    let v = await getVideo(id);
    if (!v) return;

    if (!v.title && !v.description) {
      await setStatus(id, "fetching");
      const meta =
        v.platform === "youtube" ? await youtubeMeta(v.external_id!) : await facebookMeta(v.canonical_url);
      const thumb = meta.thumbnailUrl ? await fetchThumb(meta.thumbnailUrl) : null;
      await patch(id, {
        title: meta.title ?? (v.platform === "facebook" ? "Facebook video" : "YouTube video"),
        author: meta.author,
        description: meta.description,
        duration_seconds: meta.durationSeconds,
        ...(thumb ? { thumb_b64: thumb.b64, thumb_type: thumb.type } : {}),
      });
      v = (await getVideo(id))!;
    }

    if (!v.transcript && !opts.skipTranscript) {
      if (v.platform === "youtube") {
        const captions = await youtubeCaptions(v.external_id!);
        if (captions) {
          await patch(id, { transcript: captions, transcript_source: "captions" });
          v = (await getVideo(id))!;
        }
      }
      if (!v.transcript && workerConfigured()) {
        const started = await dispatchTranscription(id, v.canonical_url);
        if (started) {
          await setStatus(id, "awaiting_transcript");
          await send(v.telegram_chat_id, `Saved. Getting the transcript for "${v.title}". This can take a few minutes.`);
          return;
        }
      }
    }

    await analyzeVideo(id);
  } catch (e) {
    await fail(id, e);
  }
}

/** Generates the AI report from whatever has been collected so far. */
export async function analyzeVideo(id: string) {
  try {
    const v = await getVideo(id);
    if (!v) return;

    const hasText = !!v.transcript || (v.description?.trim().length ?? 0) >= 20;
    if (!hasText) {
      await setStatus(
        id,
        "failed",
        "No transcript or description could be collected. The video may be private. Add your own notes, or retry later.",
      );
      await send(v.telegram_chat_id, `Saved "${v.title}", but there was nothing to summarise (it may be private).\n${videoLink(id)}`);
      return;
    }

    await setStatus(id, "analyzing");
    const report = await generateReport({
      title: v.title,
      author: v.author,
      description: v.description,
      transcript: v.transcript,
      platform: v.platform,
      url: v.canonical_url,
    });

    await patch(id, {
      report,
      status: "ready",
      status_detail: null,
      ...(v.tags.length === 0 ? { tags: report.tags } : {}),
    });

    const note = report.basis === "description_only" ? "\n(No transcript was available, so this is based on the description.)" : "";
    await send(v.telegram_chat_id, `Ready: ${v.title}\n\n${report.summary.slice(0, 350)}${note}\n\n${videoLink(id)}`);
  } catch (e) {
    await fail(id, e);
  }
}

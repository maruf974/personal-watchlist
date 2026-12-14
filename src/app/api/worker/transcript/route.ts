import { after, NextRequest } from "next/server";
import { getVideo, patch } from "@/lib/db";
import { analyzeVideo } from "@/lib/pipeline";

export const maxDuration = 60;

/** Called by the GitHub Actions worker when audio transcription finishes (or fails). */
export async function POST(req: NextRequest) {
  const secret = process.env.WORKER_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Forbidden", { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const video = body?.id ? await getVideo(String(body.id)) : null;
  if (!video) return new Response("Not found", { status: 404 });

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  if (transcript) {
    await patch(video.id, { transcript, transcript_source: "whisper" });
  } else {
    console.warn("[worker] no transcript for", video.id, body.error);
  }

  after(() => analyzeVideo(video.id));
  return Response.json({ ok: true });
}

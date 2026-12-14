import { after, NextRequest } from "next/server";
import { query } from "@/lib/db";
import { extractUrls } from "@/lib/links";
import { processVideo } from "@/lib/pipeline";
import { saveLink } from "@/lib/save";
import { appUrl, send, videoLink } from "@/lib/telegram";
import { telegramUsers } from "@/lib/users";

export const maxDuration = 60;

const HELP = `Send me a Facebook or YouTube video link and I will save it, read it and write a knowledge report.

Commands:
/recent  last 5 saved videos
/search words  search your library
/help  show this message`;

export async function POST(req: NextRequest) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }

  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const ok = () => new Response("ok");
  if (!msg?.text) return ok();

  const chatId = String(msg.chat.id);
  const who = telegramUsers().get(String(msg.from?.id));
  if (!who) {
    await send(chatId, "This bot is private.");
    return ok();
  }

  const text: string = msg.text.trim();

  if (/^\/(start|help)\b/.test(text)) {
    await send(chatId, HELP);
    return ok();
  }

  if (/^\/recent\b/.test(text)) {
    const rows = await query<{ id: string; title: string | null; status: string }>(
      `select id, title, status from videos order by created_at desc limit 5`,
    );
    await send(chatId, rows.length ? rows.map((r) => `${r.title ?? "Untitled"} (${r.status})\n${videoLink(r.id)}`).join("\n\n") : "Nothing saved yet.");
    return ok();
  }

  if (/^\/search\b/.test(text)) {
    const q = text.replace(/^\/search\S*/, "").trim();
    if (!q) {
      await send(chatId, "Add some words, for example: /search sleep");
      return ok();
    }
    const rows = await query<{ id: string; title: string | null }>(
      `select id, title from videos
       where search @@ websearch_to_tsquery('simple', $1) or title ilike '%' || $1 || '%'
       order by created_at desc limit 5`,
      [q],
    );
    await send(chatId, rows.length ? rows.map((r) => `${r.title ?? "Untitled"}\n${videoLink(r.id)}`).join("\n\n") : "No matches.");
    return ok();
  }

  const urls = extractUrls(text).slice(0, 5);
  if (urls.length === 0) {
    await send(chatId, "I did not find a link in that message. Send a Facebook or YouTube video link.");
    return ok();
  }

  for (const url of urls) {
    const result = await saveLink(url, who, chatId);
    if (result.kind === "invalid") {
      await send(chatId, `I can only save Facebook and YouTube links:\n${url}`);
    } else if (result.kind === "duplicate") {
      await send(chatId, `Already saved by ${result.savedBy}:\n${videoLink(result.id)}`);
    } else {
      await send(chatId, "Saving. I will message you when the report is ready.");
      after(() => processVideo(result.id));
    }
  }
  return ok();
}

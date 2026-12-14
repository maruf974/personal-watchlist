import { query } from "./db";
import { parseLink } from "./links";

export type SaveResult =
  | { kind: "created"; id: string }
  | { kind: "duplicate"; id: string; title: string | null; savedBy: string }
  | { kind: "invalid" };

export async function saveLink(rawUrl: string, savedBy: string, chatId?: string | null): Promise<SaveResult> {
  const parsed = await parseLink(rawUrl);
  if (!parsed) return { kind: "invalid" };

  const find = async () => {
    const rows = await query<{ id: string; title: string | null; saved_by: string }>(
      `select id, title, saved_by from videos where canonical_url = $1`,
      [parsed.canonicalUrl],
    );
    return rows[0];
  };

  const existing = await find();
  if (existing) return { kind: "duplicate", id: existing.id, title: existing.title, savedBy: existing.saved_by };

  try {
    const rows = await query<{ id: string }>(
      `insert into videos (url, canonical_url, platform, external_id, saved_by, telegram_chat_id)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [rawUrl, parsed.canonicalUrl, parsed.platform, parsed.externalId, savedBy, chatId ?? null],
    );
    return { kind: "created", id: rows[0].id };
  } catch {
    const again = await find();
    if (again) return { kind: "duplicate", id: again.id, title: again.title, savedBy: again.saved_by };
    throw new Error("Could not save the link");
  }
}

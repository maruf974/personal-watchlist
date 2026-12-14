import { neon } from "@neondatabase/serverless";
import type { Video } from "./types";

let _sql: ReturnType<typeof neon> | null = null;

function client() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = neon(url);
  }
  return _sql;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function query<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const rows = await client().query(text, params as any[]);
  return rows as unknown as T[];
}

export const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export async function getVideo(id: string): Promise<Video | null> {
  if (!isUuid(id)) return null;
  const rows = await query<Video>(`select * from videos where id = $1`, [id]);
  return rows[0] ?? null;
}

/** Update columns by name. Keys are always internal constants, never user input. */
export async function patch(id: string, fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const sets = keys.map((k, i) => {
    const n = i + 2;
    if (k === "report") return `report = $${n}::jsonb`;
    if (k === "tags") return `tags = $${n}::text[]`;
    return `${k} = $${n}`;
  });
  const values = keys.map((k) => (k === "report" && fields[k] !== null ? JSON.stringify(fields[k]) : fields[k]));
  await query(`update videos set ${sets.join(", ")}, updated_at = now() where id = $1`, [id, ...values]);
}

export async function setStatus(id: string, status: string, detail: string | null = null) {
  await patch(id, { status, status_detail: detail });
}

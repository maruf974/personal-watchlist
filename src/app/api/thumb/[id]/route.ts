import { isUuid, query } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const rows = await query<{ thumb_b64: string | null; thumb_type: string | null }>(
    `select thumb_b64, thumb_type from videos where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row?.thumb_b64) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.thumb_b64, "base64"), {
    headers: {
      "content-type": row.thumb_type ?? "image/jpeg",
      "cache-control": "private, max-age=604800, immutable",
    },
  });
}

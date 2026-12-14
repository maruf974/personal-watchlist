"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkLogin, endSession, requireUser, startSession } from "@/lib/auth";
import { isUuid, patch, query } from "@/lib/db";
import { extractUrls } from "@/lib/links";
import { processVideo } from "@/lib/pipeline";
import { saveLink } from "@/lib/save";

export async function login(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const user = checkLogin(name, password);
  if (!user) {
    await new Promise((r) => setTimeout(r, 800));
    redirect("/login?error=1");
  }
  await startSession(user);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function addLink(fd: FormData) {
  const user = await requireUser();
  const raw = String(fd.get("link") ?? "");
  const urls = extractUrls(raw).slice(0, 10);
  let saved = 0;
  let duplicate = 0;
  let invalid = urls.length === 0 ? 1 : 0;
  let lastId: string | null = null;

  for (const url of urls) {
    const r = await saveLink(url, user);
    if (r.kind === "created") {
      saved++;
      lastId = r.id;
      after(() => processVideo(r.id));
    } else if (r.kind === "duplicate") {
      duplicate++;
      lastId = r.id;
    } else invalid++;
  }
  revalidatePath("/");
  redirect(`/?notice=${saved}-${duplicate}-${invalid}${lastId && urls.length === 1 ? `&open=${lastId}` : ""}`);
}

async function guard(id: string) {
  await requireUser();
  if (!isUuid(id)) throw new Error("Invalid video");
}

export async function toggleFavorite(id: string) {
  await guard(id);
  await query(`update videos set favorite = not favorite, updated_at = now() where id = $1`, [id]);
  revalidatePath("/");
  revalidatePath(`/v/${id}`);
}

export async function saveNotes(id: string, fd: FormData) {
  await guard(id);
  await patch(id, { notes: String(fd.get("notes") ?? "").slice(0, 20000) });
  revalidatePath(`/v/${id}`);
}

export async function saveTags(id: string, fd: FormData) {
  await guard(id);
  const tags = [
    ...new Set(
      String(fd.get("tags") ?? "")
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 20);
  await patch(id, { tags });
  revalidatePath("/");
  revalidatePath(`/v/${id}`);
}

export async function retryVideo(id: string, skipTranscript: boolean) {
  await guard(id);
  await patch(id, { status: "pending", status_detail: null });
  after(() => processVideo(id, { skipTranscript }));
  revalidatePath(`/v/${id}`);
}

export async function removeVideo(id: string) {
  await guard(id);
  await query(`delete from videos where id = $1`, [id]);
  revalidatePath("/");
  redirect("/");
}

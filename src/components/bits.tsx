import { IN_PROGRESS, STATUS_LABEL, type Status } from "@/lib/types";
import { userColor } from "@/lib/users";

export function SaverDot({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: userColor(name) }} />
      {name}
    </span>
  );
}

export function StatusPill({ status }: { status: Status }) {
  if (status === "ready") return null;
  const busy = IN_PROGRESS.includes(status);
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
        busy ? "bg-accent-soft text-accent" : "bg-[#f0dada] text-danger"
      }`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function formatDuration(s: number | null) {
  if (!s) return null;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const PLATFORM_LABEL = { youtube: "YouTube", facebook: "Facebook" } as const;

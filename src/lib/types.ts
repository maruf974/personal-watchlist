export type Status =
  | "pending"
  | "fetching"
  | "awaiting_transcript"
  | "analyzing"
  | "ready"
  | "failed";

export type Report = {
  summary: string;
  key_points: string[];
  detailed_notes: { heading: string; body: string }[];
  takeaways: string[];
  action_items: string[];
  quotes: string[];
  tags: string[];
  category: string;
  basis: "transcript" | "description_only";
};

export type Video = {
  id: string;
  url: string;
  canonical_url: string;
  platform: "youtube" | "facebook";
  external_id: string | null;
  title: string | null;
  author: string | null;
  description: string | null;
  thumb_b64: string | null;
  thumb_type: string | null;
  duration_seconds: number | null;
  transcript: string | null;
  transcript_source: string | null;
  report: Report | null;
  status: Status;
  status_detail: string | null;
  saved_by: string;
  telegram_chat_id: string | null;
  tags: string[];
  notes: string;
  favorite: boolean;
  created_at: string;
  updated_at: string;
};

export const IN_PROGRESS: Status[] = ["pending", "fetching", "awaiting_transcript", "analyzing"];

export const STATUS_LABEL: Record<Status, string> = {
  pending: "Queued",
  fetching: "Reading the video page",
  awaiting_transcript: "Getting the transcript",
  analyzing: "Writing the report",
  ready: "Ready",
  failed: "Needs attention",
};

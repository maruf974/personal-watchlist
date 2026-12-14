create extension if not exists pgcrypto;

create table if not exists videos (
  id               uuid primary key default gen_random_uuid(),
  url              text not null,
  canonical_url    text not null unique,
  platform         text not null check (platform in ('youtube','facebook')),
  external_id      text,
  title            text,
  author           text,
  description      text,
  thumb_b64        text,
  thumb_type       text,
  duration_seconds integer,
  transcript       text,
  transcript_source text,
  report           jsonb,
  status           text not null default 'pending',
  status_detail    text,
  saved_by         text not null,
  telegram_chat_id text,
  tags             text[] not null default '{}',
  notes            text not null default '',
  favorite         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(title,'') || ' ' || coalesce(author,'') || ' ' || coalesce(description,'') || ' ' ||
      coalesce(notes,'') || ' ' || coalesce(report::text,'') || ' ' || left(coalesce(transcript,''), 200000))
  ) stored
);

create index if not exists videos_search_idx  on videos using gin (search);
create index if not exists videos_created_idx on videos (created_at desc);
create index if not exists videos_tags_idx    on videos using gin (tags);

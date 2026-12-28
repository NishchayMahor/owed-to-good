-- Published matches. Public government data: anyone may read it, no client may write it.
-- The pipeline writes as service_role (a SigV4-signed server request), which bypasses RLS.

create table public.org (
  ein         text primary key,
  name        text not null,
  name_norm   text not null,
  city        text not null,
  total       numeric(14, 2) not null,
  share_count numeric not null,
  match_count integer not null,
  tier1_count integer not null,
  tier2_count integer not null,
  tier3_count integer not null,
  -- The owner name also appears as a property holder; left out of the stat totals.
  holder_like boolean not null default false
);

create index org_name_norm_idx on public.org (name_norm);

create table public.match (
  property_id   text not null,
  ein           text not null references public.org (ein) on delete cascade,
  tier          smallint not null check (tier in (1, 2, 3)),
  rule          text not null,
  owner_name    text not null,
  owner_address text,
  city          text,
  zip5          text,
  amount        numeric(14, 2),
  shares        numeric,
  property_type text not null,
  holder_name   text not null,
  primary key (property_id, ein)
);

create index match_ein_idx on public.match (ein);

-- A single row of site-wide totals.
create table public.stat (
  id                smallint primary key default 1 check (id = 1),
  total_dollars     numeric(16, 2) not null,
  org_count         integer not null,
  holder_like_count integer not null,
  by_city           jsonb not null,
  by_ntee           jsonb not null,
  dollars_by_tier   jsonb not null
);

alter table public.org enable row level security;
alter table public.match enable row level security;
alter table public.stat enable row level security;

create policy "org_select_public" on public.org for select to anon, authenticated using (true);
create policy "match_select_public" on public.match for select to anon, authenticated using (true);
create policy "stat_select_public" on public.stat for select to anon, authenticated using (true);

grant select on public.org, public.match, public.stat to anon, authenticated;

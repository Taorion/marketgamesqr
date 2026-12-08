create table if not exists public.business_email_templates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  subject text not null default '' check (char_length(subject) <= 220),
  email_content jsonb not null check (jsonb_typeof(email_content) = 'object'),
  action_url text not null default '' check (char_length(action_url) <= 2048),
  revision integer not null default 1 check (revision > 0),
  created_by uuid references public.app_users(id) on delete set null,
  updated_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists business_email_templates_business_updated_idx
  on public.business_email_templates (business_id, updated_at desc);
alter table public.business_email_templates enable row level security;
revoke all on public.business_email_templates from public;
-- Portal JWTs are verified by the existing backend. No direct Data API access.
do $$ begin
  if exists (select 1 from pg_roles where rolname='anon') then
    revoke all on public.business_email_templates from anon;
  end if;
  if exists (select 1 from pg_roles where rolname='authenticated') then
    revoke all on public.business_email_templates from authenticated;
  end if;
end $$;

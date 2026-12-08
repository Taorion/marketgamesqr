-- Email proof for existing Customer accounts; no credentials are changed on request.
create table public.customer_password_reset_links (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_accounts(id) on delete cascade,
  email text not null,
  token_hash text not null unique check (length(token_hash)=64),
  credential_fingerprint text not null check (length(credential_fingerprint)=64),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);
create index customer_password_reset_customer on public.customer_password_reset_links(customer_id) where consumed_at is null;
alter table public.customer_password_reset_links enable row level security;
revoke all on public.customer_password_reset_links from public, anon, authenticated;

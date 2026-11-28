-- Casual worldwide play reuses the chase simulation/transport without commercial
-- participants, organization memberships, activation rewards or tenant data.
create table public.qori_chase_online_rooms (
 id uuid primary key default gen_random_uuid(),
 code varchar(6) not null unique,
 host_id uuid not null,
 visibility text not null check(visibility in ('public','private')),
 state jsonb not null,
 status text not null default 'waiting' check(status in ('waiting','countdown','running','finished','closed')),
 expires_at timestamptz not null default now()+interval '30 minutes',
 created_at timestamptz not null default now()
);
create table public.qori_chase_online_members (
 player_id uuid primary key,
 room_id uuid not null references public.qori_chase_online_rooms(id) on delete cascade
);
create index qori_chase_online_members_room on public.qori_chase_online_members(room_id);
create index qori_chase_online_directory on public.qori_chase_online_rooms(created_at desc,id)
 where visibility='public' and status in ('waiting','countdown','running');
create index qori_chase_online_expiry on public.qori_chase_online_rooms(expires_at);
create index qori_chase_online_sweep on public.qori_chase_online_rooms(((state->>'updated')::numeric)) where status<>'closed';
alter table public.qori_chase_online_rooms enable row level security;
alter table public.qori_chase_online_members enable row level security;
revoke all on public.qori_chase_online_rooms,public.qori_chase_online_members from public,anon,authenticated;
grant all on public.qori_chase_online_rooms,public.qori_chase_online_members to service_role;

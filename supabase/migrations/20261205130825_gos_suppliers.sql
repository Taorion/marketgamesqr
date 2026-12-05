-- Private purchasing ledger. Access only through the authenticated, tenant-scoped API.
create table if not exists business_suppliers (
 id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses(id) on delete cascade,
 name text not null,tax_key text not null,profile jsonb not null default '{}',
 status text not null default 'PENDING' check(status in('PENDING','ACTIVE','REJECTED','PAUSED','ARCHIVED')),
 source text not null default 'MANUAL' check(source in('MANUAL','PUBLIC')),consent_at timestamptz,request_id uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(business_id,id),unique(business_id,tax_key),unique(business_id,request_id)
);
create index if not exists business_suppliers_status on business_suppliers(business_id,status,created_at desc);
create table if not exists supplier_intake (
 business_id uuid primary key references businesses(id) on delete cascade,
 token text not null unique default encode(gen_random_bytes(24),'hex'),enabled boolean not null default true,
 introduction text not null default 'Cuéntanos qué ofrece tu empresa. Revisaremos tu información para explorar oportunidades de compra.'
);
create table if not exists supplier_offers (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,supplier_id uuid not null,data jsonb not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(business_id,id),
 foreign key(business_id,supplier_id) references business_suppliers(business_id,id) on delete cascade
);
create index if not exists supplier_offers_supplier on supplier_offers(business_id,supplier_id);
create table if not exists supplier_prices (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,offer_id uuid not null,unit_price numeric(18,2) not null check(unit_price>=0),created_at timestamptz not null default now(),
 foreign key(business_id,offer_id) references supplier_offers(business_id,id) on delete cascade
);
create index if not exists supplier_prices_offer on supplier_prices(business_id,offer_id,created_at desc);
create table if not exists supplier_records (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,supplier_id uuid not null,request_id uuid not null,
 kind text not null check(kind in('PURCHASE','QUOTE','PROPOSAL','CONTRACT')),status text not null,
 title text not null,reference text not null default '',date date not null,due_date date,expected_date date,valid_until date,
 total numeric(18,2) not null check(total>=0),data jsonb not null,received_at timestamptz,rating integer not null default 0 check(rating between 0 and 5),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(business_id,id),unique(business_id,request_id),
 foreign key(business_id,supplier_id) references business_suppliers(business_id,id) on delete cascade,
 check((kind='PURCHASE' and status in('DRAFT','ORDERED','RECEIVED','CANCELLED')) or (kind<>'PURCHASE' and status in('RECEIVED','ACCEPTED','REJECTED','ARCHIVED')))
);
create index if not exists supplier_records_supplier on supplier_records(business_id,supplier_id,date desc);
create index if not exists supplier_records_summary on supplier_records(business_id,kind,status,date);
create index if not exists supplier_records_due on supplier_records(business_id,due_date) where kind='PURCHASE' and status in('ORDERED','RECEIVED');
create table if not exists supplier_payments (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,record_id uuid not null,request_id uuid not null,
 amount numeric(18,2) not null check(amount>0),date date not null,method text not null check(method in('TRANSFER','CASH','CARD','OTHER')),reference text not null default '',
 created_at timestamptz not null default now(),unique(business_id,request_id),
 foreign key(business_id,record_id) references supplier_records(business_id,id) on delete cascade
);
create index if not exists supplier_payments_record on supplier_payments(business_id,record_id);
create table if not exists supplier_documents (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,supplier_id uuid not null,record_id uuid,
 name text not null,mime text not null check(mime in('application/pdf','image/png','image/jpeg')),content bytea not null check(octet_length(content) between 1 and 5242880),
 created_at timestamptz not null default now(),foreign key(business_id,supplier_id) references business_suppliers(business_id,id) on delete cascade,
 foreign key(business_id,record_id) references supplier_records(business_id,id) on delete cascade
);
create index if not exists supplier_documents_supplier on supplier_documents(business_id,supplier_id);
create index if not exists supplier_documents_record on supplier_documents(business_id,record_id) where record_id is not null;
create table if not exists supplier_events (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,supplier_id uuid not null,actor_id uuid,
 action text not null,detail jsonb not null default '{}',created_at timestamptz not null default now(),
 foreign key(business_id,supplier_id) references business_suppliers(business_id,id) on delete cascade
);
create index if not exists supplier_events_supplier on supplier_events(business_id,supplier_id,created_at desc);
do $$ declare t text; r text; begin
 foreach t in array array['business_suppliers','supplier_intake','supplier_offers','supplier_prices','supplier_records','supplier_payments','supplier_documents','supplier_events'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public',t);
 foreach r in array array['anon','authenticated'] loop
 if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on %I from %I',t,r); end if;
 end loop;end loop;
end $$;

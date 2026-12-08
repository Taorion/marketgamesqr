-- Incremental, server-only. No CRM contact or historical sale is assigned to a Customer.
alter table customer_sale_adjustments add column increase boolean not null default false;
create table customer_portal_settings (
 business_id uuid primary key references businesses(id), draft jsonb not null default '{}',
 published_config jsonb, published boolean not null default false, revision integer not null default 0,
 updated_by uuid references app_users(id), updated_at timestamptz not null default now()
);
create table customer_portal_memberships (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references customer_accounts(id) on delete cascade,
 business_id uuid not null references businesses(id), state text not null check(state in ('ACTIVE','LEFT')),
 joined_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(customer_id,business_id)
);
create index customer_portal_memberships_business on customer_portal_memberships(business_id,state);
-- A settlement contains payment terms only. The purchase remains business_sales.
create table business_sale_settlements (
 sale_id uuid primary key references business_sales(id), business_id uuid not null references businesses(id),
 created_by uuid references app_users(id), created_at timestamptz not null default now(), unique(sale_id,business_id)
);
create index business_sale_settlements_business on business_sale_settlements(business_id);
create table business_sale_payments (
 id uuid primary key default gen_random_uuid(), sale_id uuid not null, business_id uuid not null,
 request_id uuid not null, amount numeric(14,2) not null check(amount<>0), currency text not null,
 payment_method text not null, reference text not null default '', reason text not null default '',
 actor_id uuid references app_users(id), occurred_at timestamptz not null default now(),
 foreign key(sale_id,business_id) references business_sale_settlements(sale_id,business_id), unique(business_id,request_id)
);
create index business_sale_payments_sale on business_sale_payments(sale_id,occurred_at);
create table customer_payment_pockets (
 customer_id uuid not null references customer_accounts(id) on delete cascade, payment_id uuid not null references business_sale_payments(id),
 parts jsonb not null default '[]', revision integer not null default 1, updated_at timestamptz not null default now(),
 primary key(customer_id,payment_id)
);
create table customer_order_claims (
 order_id uuid primary key references catalog_orders(id), customer_id uuid not null references customer_accounts(id) on delete cascade,
 created_at timestamptz not null default now()
);
create index customer_order_claims_owner on customer_order_claims(customer_id);
-- Reuse private receipt storage; old attachments remain personal.
alter table customer_receipts alter column entry_id drop not null;
alter table customer_receipts add column sale_id uuid references business_sales(id);
alter table customer_receipts add column business_id uuid references businesses(id);
alter table customer_receipts add column visibility text not null default 'PERSONAL' check(visibility in ('PERSONAL','SHARED'));
alter table customer_receipts add column actor_id uuid references app_users(id);
alter table customer_receipts add column provenance text not null default 'CUSTOMER' check(provenance in ('CUSTOMER','BUSINESS'));
alter table customer_receipts add column content_hash text;
alter table customer_receipts drop constraint customer_receipts_mime_type_check;
alter table customer_receipts add constraint customer_receipts_mime_type_check check(mime_type in ('image/jpeg','image/png','image/webp','application/pdf'));
alter table customer_receipts add constraint customer_receipt_scope check(
 (visibility='PERSONAL' and entry_id is not null and sale_id is null and business_id is null and actor_id is null)
 or (visibility='SHARED' and entry_id is null and sale_id is not null and business_id is not null));
create unique index customer_shared_receipt_dedupe on customer_receipts(sale_id,content_hash,provenance) where visibility='SHARED';
create index customer_shared_receipt_business on customer_receipts(business_id,sale_id) where visibility='SHARED';
create table customer_receipt_requests (
 id uuid primary key default gen_random_uuid(), sale_id uuid not null references business_sales(id),
 customer_id uuid not null references customer_accounts(id) on delete cascade, business_id uuid not null references businesses(id),
 state text not null default 'PENDING' check(state in ('PENDING','FULFILLED','CANCELLED')),
 receipt_id uuid references customer_receipts(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index customer_receipt_request_pending on customer_receipt_requests(sale_id,customer_id) where state='PENDING';
create index customer_receipt_request_business on customer_receipt_requests(business_id,state,created_at);

-- Protect the identity of delivered operations, including delivery-only purchases.
create function customer_portal_sale_identity_guard() returns trigger language plpgsql set search_path=public as $$
begin
 if (new.business_id is distinct from old.business_id or new.customer_document_id is distinct from old.customer_document_id)
 and (exists(select 1 from customer_sale_captures where sale_id=old.id)
 or exists(select 1 from customer_sale_deliveries where sale_id=old.id)
 or exists(select 1 from customer_receipts where sale_id=old.id)) then
 raise exception 'La identidad de una compra entregada no puede reasignarse.' using errcode='23514'; end if;
 return new;
end $$;
create trigger customer_portal_sale_identity before update of business_id,customer_document_id on business_sales
 for each row execute function customer_portal_sale_identity_guard();

do $$ declare t text; r text; begin
 foreach t in array array['customer_portal_settings','customer_portal_memberships','business_sale_settlements','business_sale_payments','customer_payment_pockets','customer_order_claims','customer_receipt_requests'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public',t);
 foreach r in array array['anon','authenticated'] loop
 if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on %I from %I',t,r); end if;
 end loop; end loop;
end $$;
revoke all on function customer_portal_sale_identity_guard() from public;

-- Extend verified capture to confirmed credit sales; preserve original ownership and consent gates.
create or replace function public.customer_capture_authorized_sale() returns trigger language plpgsql set search_path='' as $$
declare buyer record; destination uuid; enabled boolean; existing_owner uuid;
begin
 select customer_id into existing_owner from public.customer_sale_captures where sale_id=new.id;
 if existing_owner is not null then
  if tg_op='UPDATE' and (new.business_id<>old.business_id or regexp_replace(lower(coalesce(new.customer_document_id,'')),'[^a-z0-9]','','g')<>regexp_replace(lower(coalesce(old.customer_document_id,'')),'[^a-z0-9]','','g')) then
   raise exception 'Esta compra ya fue entregada a Customer. Su identidad no puede reasignarse.' using errcode='23514';
  end if;
  return new;
 end if;
 if (new.sale_status<>'PAID' and not (new.sale_status='PENDING' and coalesce(new.metadata->>'commercial_account','false')='true')) or coalesce(new.customer_document_id,'')='' then return new; end if;
 select r.customer_id,a.currency into buyer from public.customer_relationships r join public.customer_accounts a on a.id=r.customer_id
 where r.business_id=new.business_id and r.state='ACCEPTED'
 and r.document_key=regexp_replace(lower(new.customer_document_id),'[^a-z0-9]','','g')
 and not a.document_review_required
 and not exists(select 1 from public.customer_business_blocks bl where bl.customer_id=a.id and bl.business_id=new.business_id)
 for share of r;
 if not found then return new; end if;
 select coalesce(c.auto_capture,true),c.book_id into enabled,destination from public.customer_finance_connections c
 where c.customer_id=buyer.customer_id and c.business_id=new.business_id for share;
 -- Legacy accepted identity connections already included purchases by explicit consent.
 if enabled is false then return new; end if;
 if exists(select 1 from public.customer_sale_deliveries d where d.sale_id=new.id and d.customer_id<>buyer.customer_id)
 or exists(select 1 from public.customer_product_gift_orders g where g.sale_id=new.id and g.buyer_id<>buyer.customer_id) then return new; end if;
 insert into public.customer_finance_books(customer_id,name,currency,is_default) values(buyer.customer_id,'Personal',buyer.currency,true) on conflict(customer_id) where is_default do nothing;
 if destination is null then select id into destination from public.customer_finance_books where customer_id=buyer.customer_id and is_default; end if;
 insert into public.customer_sale_captures(sale_id,customer_id,business_id,book_id) values(new.id,buyer.customer_id,new.business_id,destination) on conflict do nothing;
 if found then
  insert into public.customer_finance_allocations(customer_id,kind,source_id,book_id) values(buyer.customer_id,'SALE',new.id,destination) on conflict do nothing;
  insert into public.customer_benefit_notifications(customer_id,business_id,event_key,kind,title,body,resource_id)
  values(buyer.customer_id,new.business_id,'purchase:'||new.id,'SALE','Compra registrada en tus finanzas','El negocio registró tu compra. Revisa productos, pagos y saldo pendiente.',new.id) on conflict do nothing;
 end if;
 return new;
end $$;

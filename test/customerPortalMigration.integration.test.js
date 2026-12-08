const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),{Client}=require('pg');
test('incremental portal migration preserves existing identities, commerce, programs, balances and personal files',async()=>{
 const db=new Client({connectionString:'postgresql://postgres@127.0.0.1:55441/qori_customer_qa'});await db.connect();
 try{
 assert.equal((await db.query('select current_database() name,inet_server_addr()::text host')).rows[0].name,'qori_customer_qa');
 await db.query('begin');await db.query("set local lock_timeout='5s'");
 // Reconstruct the pre-migration schema inside a rolled-back local-only transaction.
 await db.query('alter table customer_sale_adjustments drop column increase');
 await db.query('drop trigger customer_portal_sale_identity on business_sales; drop function customer_portal_sale_identity_guard()');
 await db.query('drop table customer_receipt_requests,customer_payment_pockets,customer_order_claims,business_sale_payments,business_sale_settlements,customer_portal_memberships,customer_portal_settings');
 await db.query("delete from customer_receipts where visibility='SHARED'");
 await db.query('alter table customer_receipts drop column sale_id,drop column business_id,drop column visibility,drop column actor_id,drop column provenance,drop column content_hash,alter column entry_id set not null');
 const tables=['customer_accounts','customer_relationships','players','business_sales','affiliates','affiliate_point_ledger','stamp_members','stamp_cycles','stamp_events','customer_entries','customer_finance_books','customer_cash_boxes','customer_receipts'];
 const snapshot=async()=>{const output={};for(const table of tables)output[table]=(await db.query(`select count(*)::int n,md5(coalesce(string_agg(row_to_json(t)::text,'' order by row_to_json(t)::text),'')) hash from ${table} t`)).rows[0];return output;};
 const before=await snapshot();assert.ok(before.business_sales.n>0);assert.ok(before.customer_receipts.n>0);
 await db.query(fs.readFileSync('supabase/migrations/20261208153533_customer_business_portals.sql','utf8'));
 // Added receipt metadata is ignored; every original byte and original field must remain.
 await db.query('alter table customer_receipts drop column sale_id,drop column business_id,drop column visibility,drop column actor_id,drop column provenance,drop column content_hash');
 assert.deepEqual(await snapshot(),before);
 assert.equal((await db.query('select count(*)::int n from customer_portal_memberships')).rows[0].n,0);
 }finally{await db.query('rollback');await db.end();}
});

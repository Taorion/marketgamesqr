const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const sync = require('../backend/src/services/commercialContactSyncService');

test('registered businesses appear as clients without inventing purchases', () => {
  const source = fs.readFileSync('empresa/js/app.js','utf8');
  const start=source.indexOf('function leadDirectoryIsCustomer('),end=source.indexOf('\n}',start)+2;
  const context=vm.createContext({leadDirectoryMetadata:row=>row.metadata||{}});
  vm.runInContext(source.slice(start,end),context);
  assert.equal(context.leadDirectoryIsCustomer({metadata:{qori_admin:{business_id:randomUUID()}},purchase_count:0}),true);
  assert.equal(context.leadDirectoryIsCustomer({metadata:{qori_admin:{prospect_id:randomUUID()}},purchase_count:0}),false);
  assert.equal(context.leadDirectoryIsCustomer({metadata:{},purchase_count:0}),false);
});

test('Admin enrollment and Orbital contact commit together in PostgreSQL', {skip:process.env.QORI_ORBITAL_QA!=='true'}, async t => {
  // Dedicated local cluster only; never load .env or use a production URL.
  const schema='qa_orbital_'+randomUUID().replaceAll('-','');
  const pool=new Pool({connectionString:'postgresql://postgres@127.0.0.1:55439/postgres',options:`-c search_path=${schema}`,max:4});
  await pool.query(`create schema ${schema}`);
  t.after(async()=>{await pool.query(`drop schema ${schema} cascade`);await pool.end();});
  await pool.query(`
    create table businesses(id uuid primary key default gen_random_uuid(),name text,slug text unique,
      plan_code text,subscription_status text,subscription_started_at timestamptz,settings jsonb default '{}',
      is_active boolean default true,created_at timestamptz default now(),plan_type text,portal_status text,
      portal_activated_at timestamptz,subscription_current_period_ends_at timestamptz,
      subscription_auto_renew_enabled boolean,subscription_auto_renew_status text);
    create table app_users(id uuid primary key default gen_random_uuid(),business_id uuid references businesses,
      email text unique,password_hash text,full_name text,role text,platform_role text,is_active boolean default true,created_at timestamptz default now());
    create table qori_sales_prospects(id uuid primary key default gen_random_uuid(),business_id uuid references businesses,
      seller_id uuid,contact_name text,business_name text,email text,phone text,stage text,notes text,next_contact_at timestamptz,created_at timestamptz default now());
    create table qori_commercial_audit(actor_id uuid,action text,entity_type text,entity_id uuid,detail jsonb);
    create table qori_sales_accounts(business_id uuid references businesses,seller_id uuid);
    create table business_manual_leads(id uuid primary key default gen_random_uuid(),business_id uuid references businesses,
      created_by_user_id uuid,name text,email text,phone text,company text,source text,source_detail text,notes text,
      metadata jsonb default '{}',seller_user_id uuid,created_at timestamptz default now(),updated_at timestamptz default now());
    create table players(id uuid primary key default gen_random_uuid(),business_id uuid references businesses,
      email text,phone text,metadata jsonb default '{}',seller_user_id uuid,created_at timestamptz default now());
    create table affiliates(id uuid primary key default gen_random_uuid(),business_id uuid references businesses,
      email text,phone text,card_metadata jsonb default '{}',seller_user_id uuid,created_at timestamptz default now());
  `);
  const internal=(await pool.query("insert into businesses(name,slug,settings) values('Orbital','orbital-innovation-sas','{\"internal_account\":true}') returning id")).rows[0];
  const other=(await pool.query("insert into businesses(name,slug) values('Other tenant','other') returning id")).rows[0];
  const adminId=randomUUID();
  await pool.query("insert into app_users(id,business_id,email,full_name,role) values($1,$2,'admin@example.test','Admin QA','QORI_SUPERADMIN')",[adminId,internal.id]);
  async function withTransaction(fn) {
    const client=await pool.connect();
    try {await client.query('begin');const result=await fn(client);await client.query('commit');return result;}
    catch(e){await client.query('rollback');throw e;}
    finally{client.release();}
  }
  const dependencies={
    'node:crypto':require('node:crypto'),
    bcryptjs:require('bcryptjs'),zod:require('zod'),
    '../utils/http':require('../backend/src/utils/http'),
    '../utils/validators':require('../backend/src/utils/validators'),
    '../config/db':{query:pool.query.bind(pool),withTransaction},
    '../services/commercialContactSyncService':sync,
    '../services/subscriptionService':{normalizePlanCode:value=>String(value||'').toUpperCase()},
    '../services/qrCreditService':{mapCreditAccount:value=>value},
    // Ancillary starter resources are outside this test; business, owner and CRM writes are real.
    '../services/adminProvisioningService':{ensureBaseBusinessRecords:async()=>({}),assignInitialAgreementTickets:async()=>null},
  };
  const commercialDependencies={
    ...dependencies,
    crypto:require('node:crypto'),
    './commercialContactSyncService':sync,
    './commercialAuthorization':require('../backend/src/services/commercialAuthorization'),
    './commercialTerms':require('../backend/src/services/commercialTerms'),
    './adminPermissions':require('../backend/src/services/adminPermissions'),
  };
  const commercial=vm.createContext({module:{exports:{}},require:id=>commercialDependencies[id]||{}});
  vm.runInContext(fs.readFileSync('backend/src/services/commercialAdminService.js','utf8'),commercial);
  dependencies['../services/commercialAdminService']=commercial.module.exports;
  const context=vm.createContext({module:{exports:{}},require:id=>dependencies[id]||{}});
  vm.runInContext(fs.readFileSync('backend/src/controllers/adminController.js','utf8'),context);
  async function submit(method,body,{explicitPlan=true}={}) {
    if(method==='createBusiness'&&explicitPlan&&!body.package_size)body={plan_code:'STARTER',...body};
    let status,data,error;
    await context.module.exports[method]({user:{id:adminId,role:'QORI_SUPERADMIN'},body},
      {status(v){status=v;return this;},json(v){data=v;}},e=>{error=e;});
    return {status,data,error};
  }
  const contact=id=>pool.query("select * from business_manual_leads where business_id=$1 and metadata->'qori_admin'->>'business_id'=$2",[internal.id,id]);
  let created;
  await t.test('ordinary admin business without owner becomes an Orbital client and is marked for reconciliation',async()=>{
    const r=await submit('createBusiness',{name:'Cliente admin',slug:'cliente-admin'});
    assert.ifError(r.error);assert.equal(r.status,201);created=r.data.business;
    assert.equal(created.settings.signup_type,'admin_business');
    const rows=(await contact(created.id)).rows;
    assert.equal(rows.length,1);assert.equal(rows[0].name,'Cliente admin');
    assert.equal(rows[0].company,'Cliente admin');assert.equal(rows[0].created_by_user_id,adminId);
    assert.equal((await pool.query('select id from business_manual_leads where business_id=$1',[other.id])).rowCount,0);
  });
  await t.test('retries and concurrent synchronization reuse the same contact',async()=>{
    const before=(await contact(created.id)).rows[0];
    const results=await Promise.all([withTransaction(c=>sync.syncCommercialBusiness(c,created.id,adminId,{required:true})),withTransaction(c=>sync.syncCommercialBusiness(c,created.id,adminId,{required:true}))]);
    assert.ok(results.every(row=>row.id===before.id&&!row.created));
    assert.equal((await contact(created.id)).rowCount,1);
  });
  await t.test('omitted, empty and whitespace slugs use the business name and handle concurrent duplicates',async()=>{
    const results=await Promise.all([undefined,'','   '].map(slug=>submit('createBusiness',{name:'Café del Río',...(slug===undefined?{}:{slug})})));
    for(const r of results){assert.ifError(r.error);assert.equal(r.status,201);assert.equal((await contact(r.data.business.id)).rowCount,1);}
    assert.deepEqual(results.map(r=>r.data.business.slug).sort(),['cafe-del-rio','cafe-del-rio-2','cafe-del-rio-3']);
    const custom=await submit('createBusiness',{name:'Otro nombre',slug:'mi-identificador'});
    assert.ifError(custom.error);assert.equal(custom.data.business.slug,'mi-identificador');
    const duplicate=await submit('createBusiness',{name:'Nombre duplicado',slug:'mi-identificador'});
    assert.equal(duplicate.error.status,400);assert.match(duplicate.error.message,/déjalo vacío/);
    assert.equal((await pool.query("select id from businesses where name='Nombre duplicado'")).rowCount,0);
  });
  await t.test('generated slugs remain valid for accents, symbol-only names and maximum-length names',async()=>{
    for(const name of ['✨✨','a'.repeat(160),'a'.repeat(160)]){
      const r=await submit('createBusiness',{name});assert.ifError(r.error);assert.equal(r.status,201);
      assert.match(r.data.business.slug,/^[a-z0-9-]{2,120}$/);
    }
  });
  await t.test('an existing Orbital identity is reused; the same email in another tenant remains untouched',async()=>{
    const email='owner@example.test';
    const player=(await pool.query("insert into players(business_id,email,metadata) values($1,$2,'{\"keep\":true}') returning *",[internal.id,email])).rows[0];
    const foreign=(await pool.query("insert into business_manual_leads(business_id,email,name) values($1,$2,'Preservar') returning *",[other.id,email])).rows[0];
    const r=await submit('createBusiness',{name:'Cliente con acceso',slug:'cliente-acceso',owner_email:email,owner_password:'12345678'});
    assert.ifError(r.error);assert.equal(r.status,201);
    const linkedPlayer=(await pool.query('select * from players where id=$1',[player.id])).rows[0];
    assert.equal(linkedPlayer.metadata.qori_admin.business_id,r.data.business.id);
    assert.equal(linkedPlayer.metadata.keep,true);assert.equal(Object.hasOwn(linkedPlayer.metadata,'0'),false);
    assert.equal((await contact(r.data.business.id)).rowCount,0);
    assert.deepEqual((await pool.query('select * from business_manual_leads where id=$1',[foreign.id])).rows[0],foreign);
  });
  await t.test('agreement enrollment creates one linked Orbital contact with owner details',async()=>{
    const r=await submit('createAgreementClient',{business_name:'Cliente convenio',slug:'cliente-convenio',owner_name:'Titular convenio',owner_email:'agreement@example.test',owner_password:'12345678'});
    assert.ifError(r.error);assert.equal(r.status,201);
    const row=(await contact(r.data.business.id)).rows[0];
    assert.equal(row.name,'Titular convenio');assert.equal(row.company,'Cliente convenio');assert.equal(row.email,'agreement@example.test');
  });
  await t.test('no package creates only a prospect and lead with correctly mapped names, email and phone',async()=>{
    const before=(await pool.query('select (select count(*)::int from businesses) businesses,(select count(*)::int from app_users) users')).rows[0];
    const r=await submit('createBusiness',{name:'Café de Ana',owner_name:'Ana Pérez',owner_email:'ana@example.test',contact_phone:'3001234567',package_notes:'Llamar mañana'},{explicitPlan:false});
    assert.ifError(r.error);assert.equal(r.status,201);assert.equal(r.data.business,null);assert.equal(r.data.registration_type,'PROSPECT');
    assert.equal(r.data.prospect.business_name,'Café de Ana');assert.equal(r.data.prospect.contact_name,'Ana Pérez');
    assert.equal(r.data.prospect.business_id,null);assert.equal(r.data.prospect.stage,'NEW');
    const row=(await pool.query("select * from business_manual_leads where business_id=$1 and metadata->'qori_admin'->>'prospect_id'=$2",[internal.id,r.data.prospect.id])).rows[0];
    assert.equal(row.name,'Ana Pérez');assert.equal(row.company,'Café de Ana');assert.equal(row.email,'ana@example.test');assert.equal(row.phone,'3001234567');
    assert.equal(row.metadata.qori_admin.business_id,null);assert.equal(row.metadata.qori_admin.plan_code,null);
    assert.deepEqual((await pool.query('select (select count(*)::int from businesses) businesses,(select count(*)::int from app_users) users')).rows[0],before);
    assert.equal((await pool.query('select * from qori_commercial_audit where entity_id=$1',[r.data.prospect.id])).rowCount,1);
  });
  await t.test('enrolled business contact mapping keeps the person and company separate and updates synced metadata',async()=>{
    const r=await submit('createBusiness',{name:'Empresa de Luis',owner_name:'Luis Torres',owner_email:'luis@example.test',owner_password:'12345678',contact_phone:'3011234567'});
    assert.ifError(r.error);
    let row=(await contact(r.data.business.id)).rows[0];assert.equal(row.name,'Luis Torres');assert.equal(row.company,'Empresa de Luis');assert.equal(row.phone,'3011234567');
    assert.equal(r.data.owner.full_name,'Luis Torres');
    await pool.query("update business_manual_leads set notes='Conservar seguimiento',metadata=jsonb_set(metadata,'{qori_admin,created_by_sync}','false') where id=$1",[row.id]);
    await pool.query("update businesses set name='Empresa nueva',settings=settings||'{\"contact_name\":\"Luis Actualizado\"}'::jsonb where id=$1",[r.data.business.id]);
    await withTransaction(c=>sync.syncCommercialBusiness(c,r.data.business.id,adminId,{required:true}));
    row=(await contact(r.data.business.id)).rows[0];assert.equal(row.name,'Luis Actualizado');assert.equal(row.company,'Empresa nueva');assert.equal(row.metadata.company,'Empresa nueva');
    assert.equal(row.notes,'Conservar seguimiento');assert.equal(row.metadata.qori_admin.created_by_sync,true);
    const duplicate=await submit('createBusiness',{registration_type:'PROSPECT',name:'No duplicar',owner_name:'Luis',owner_email:'luis@example.test'},{explicitPlan:false});
    assert.equal(duplicate.error.status,400);assert.match(duplicate.error.message,/ya está vinculado/);
    assert.equal((await pool.query("select * from qori_sales_prospects where business_name='No duplicar'")).rowCount,0);
  });
  await t.test('the real CRM classification predicate includes registered businesses, not unconverted prospects',async()=>{
    const source=fs.readFileSync('backend/src/services/leadCrmService.js','utf8');
    const expression=source.match(/shaped as \(\s*select \*,\s*(\([\s\S]*?\)) as is_customer/)[1];
    const result=await pool.query(`select ${expression} as is_customer, purchase_count from
      (values(false,false,0,'NEW'::text,$1::jsonb),(false,false,0,'NEW'::text,$2::jsonb))
      as sample(is_affiliate,has_stamp_card,purchase_count,stored_status,metadata)`,
      [JSON.stringify({qori_admin:{business_id:created.id}}),JSON.stringify({qori_admin:{prospect_id:randomUUID()}})]);
    assert.deepEqual(result.rows,[{is_customer:true,purchase_count:0},{is_customer:false,purchase_count:0}]);
  });
  await t.test('if Orbital is unavailable, neither the business nor its owner is committed',async()=>{
    await pool.query('update businesses set is_active=false where id=$1',[internal.id]);
    const r=await submit('createBusiness',{name:'Debe revertirse',slug:'rollback-business',owner_email:'rollback@example.test',owner_password:'12345678'});
    assert.equal(r.error.status,503);assert.match(r.error.publicMessage,/Orbital.*alta no se guardó/);
    assert.equal((await pool.query("select id from businesses where slug='rollback-business'")).rowCount,0);
    assert.equal((await pool.query("select id from app_users where email='rollback@example.test'")).rowCount,0);
    const prospect=await submit('createBusiness',{name:'Prospecto revertido',owner_name:'Ana',owner_email:'prospect-rollback@example.test'},{explicitPlan:false});
    assert.equal(prospect.error.status,503);
    assert.equal((await pool.query("select id from qori_sales_prospects where email='prospect-rollback@example.test'")).rowCount,0);
    await pool.query('update businesses set is_active=true where id=$1',[internal.id]);
  });
});

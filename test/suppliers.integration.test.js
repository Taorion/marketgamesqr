const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('crypto');
const fs=require('fs');
const path=require('path');
// Hard-coded loopback database: never use production credentials in these tests.
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_suppliers_qa';
process.env.DB_SSL='false';process.env.PUBLIC_APP_URL='http://localhost:3065';process.env.JWT_SECRET='suppliers-local-qa-only';
const {query,pool}=require('../backend/src/config/db');
const svc=require('../backend/src/services/supplierService');
const p=require('../backend/src/services/supplierPolicy');
let business,other,user,supplier,offer,purchase,link,server,base,token,foreignSupplier,quote;
const id=()=>crypto.randomUUID();
const profile=extra=>p.profileSchema.parse({name:'Suministros del Bosque',tax_id:'900.123.456-7',contact_name:'Valentina Mora',email:'ventas@example.test',phone:'573001234567',category:'Insumos de cafetería',city:'Bogotá',products:'Café, vasos y empaques biodegradables',...extra});
const record=(extra={})=>p.recordSchema.parse({request_id:id(),kind:'PURCHASE',title:'Abastecimiento de diciembre',reference:'FAC-2026-42',date:'2026-12-05',due_date:'2026-12-10',expected_date:'2026-12-10',items:[{name:'Café especial 500 g',quantity:10,unit_price:20000,discount_percent:10,tax_percent:19}],...extra});
test('supplier policy: precise totals, validation and state machine',()=>{
 assert.equal(p.calculate(record().items).total,214200);assert.equal(p.calculate(record().items).tax,34200);
 assert.equal(p.applicationSchema.safeParse({...profile(),request_id:id(),consent:false}).success,false);
 assert.equal(p.profileSchema.safeParse({...profile(),website:'javascript:alert(1)'}).success,false);
 assert.equal(p.canTransition('PURCHASE','DRAFT','RECEIVED'),false);assert.equal(p.canTransition('PURCHASE','RECEIVED','DRAFT'),false);
 assert.equal(p.paymentSchema.safeParse({request_id:id(),amount:-1,date:'2026-12-05',method:'CASH'}).success,false);
 assert.equal(p.date.safeParse('2026-02-31').success,false);
 assert.throws(()=>svc.validateFile({mime:'application/pdf',base64:Buffer.from('<script>x</script>').toString('base64')}),/válido/);
});
test('suppliers: persistence, public enrollment, ledger, tenant boundaries and HTTP',{skip:process.env.SUPPLIERS_INTEGRATION!=='1'},async t=>{
 await t.test('create isolated fixtures',async()=>{
  business=(await query(`insert into businesses(name,slug,plan_code,subscription_status,settings) values('Café Horizonte QA',$1,'PRO','ACTIVE',$2) returning *`,['suppliers-'+id(),{subscription:{lifetime_access:true,monthly_payment_required:false}}])).rows[0];
  other=(await query(`insert into businesses(name,slug,plan_code,subscription_status,settings) values('Otro negocio QA',$1,'PRO','ACTIVE',$2) returning *`,['other-suppliers-'+id(),{subscription:{lifetime_access:true,monthly_payment_required:false}}])).rows[0];
  const bcrypt=require('bcryptjs');user=(await query(`insert into app_users(business_id,email,password_hash,full_name,role) values($1,$2,$3,'Comprador QA','BUSINESS_OWNER') returning *`,[business.id,'suppliers-'+id()+'@example.test',await bcrypt.hash('Suppliers-local-2026!',10)])).rows[0];
  supplier=await svc.save(business.id,user.id,profile());foreignSupplier=await svc.save(other.id,user.id,profile({name:'Proveedor de otro negocio'}));
  assert.equal(supplier.status,'ACTIVE');await assert.rejects(()=>svc.save(business.id,user.id,profile()),/Ya existe/);
 });
 await t.test('public request never updates approved data and retries do not duplicate',async()=>{
  link=await svc.intake(business.id);assert.match(link.qr,/^data:image\/png/);
  const d=p.applicationSchema.parse({...profile({tax_id:'800.222.333-4',name:'Empaques Andinos'}),request_id:id(),consent:true});
  await Promise.all([svc.apply(link.token,d),svc.apply(link.token,d)]);
  let rows=await svc.list(business.id,{status:'PENDING'});assert.equal(rows.total,1);assert.equal(rows.rows[0].source,'PUBLIC');assert.ok(rows.rows[0].consent_at);
  await svc.apply(link.token,p.applicationSchema.parse({...profile({name:'Intento de sobrescritura'}),request_id:id(),consent:true}));assert.equal((await svc.detail(business.id,supplier.id)).supplier.name,'Suministros del Bosque');
  await svc.status(business.id,user.id,rows.rows[0].id,'ACTIVE','Documentación revisada');assert.equal((await svc.list(business.id,{status:'PENDING'})).total,0);
  await svc.intake(business.id,{enabled:false,introduction:'Convocatoria cerrada temporalmente'});await assert.rejects(()=>svc.apply(link.token,d),/no está disponible/);await svc.intake(business.id,{enabled:true,introduction:'Queremos conocer tu empresa y sus productos.'});
 });
 await t.test('catalog comparison and price history persist real price changes',async()=>{
  const data=p.offerSchema.parse({name:'Café especial 500 g',sku:'CAFE-500',unit:'bolsa 500 g',unit_price:21000,tax_percent:19,min_quantity:10,lead_days:3});
  offer=await svc.saveOffer(business.id,user.id,supplier.id,data);await svc.saveOffer(business.id,user.id,supplier.id,{...data,unit_price:20000},offer.id);await svc.saveOffer(business.id,user.id,supplier.id,{...data,unit_price:20000},offer.id);
  assert.equal((await svc.prices(business.id,offer.id)).length,2);assert.equal((await svc.compare(business.id,'CAFE-500')).rows.length,1);assert.equal((await svc.prices(other.id,offer.id)).length,0);
 });
 await t.test('purchase request is idempotent, quotes and drafts do not inflate metrics',async()=>{
  const data=record();const [a,b]=await Promise.all([svc.saveRecord(business.id,user.id,supplier.id,data),svc.saveRecord(business.id,user.id,supplier.id,data)]);assert.equal(a.id,b.id);purchase=a;
  quote=await svc.saveRecord(business.id,user.id,supplier.id,record({kind:'QUOTE',title:'Oferta para 2027',valid_until:'2026-12-08'}));
  const d=await svc.dashboard(business.id,'2026-01-01','2026-12-31');assert.equal(Number(d.summary.spent),0);assert.equal(Number(d.summary.balance),0);
  await assert.rejects(()=>svc.recordStatus(business.id,user.id,purchase.id,'RECEIVED',5,''),/no permite/);
 });
 await t.test('partial payments serialize and never exceed outstanding balance',async()=>{
  await svc.recordStatus(business.id,user.id,purchase.id,'ORDERED',0,'Pedido aprobado');
  const data=p.paymentSchema.parse({request_id:id(),amount:100000,date:'2026-12-05',method:'TRANSFER',reference:'TEST-001'});
  const [a,b]=await Promise.all([svc.payment(business.id,user.id,purchase.id,data),svc.payment(business.id,user.id,purchase.id,data)]);assert.equal(a.id,b.id);
  const outcomes=await Promise.allSettled([svc.payment(business.id,user.id,purchase.id,{...data,request_id:id(),amount:80000}),svc.payment(business.id,user.id,purchase.id,{...data,request_id:id(),amount:80000})]);assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal((await svc.recordDetail(business.id,purchase.id)).payments.length,2);
  await assert.rejects(()=>svc.recordStatus(business.id,user.id,purchase.id,'CANCELLED',0,''),/pagos registrados/);
 });
 await t.test('receipt measures purchased total and leaves accurate balance',async()=>{
  await svc.recordStatus(business.id,user.id,purchase.id,'RECEIVED',5,'Recepción completa');await svc.recordStatus(business.id,user.id,purchase.id,'RECEIVED',5,'Reintento');
  const d=await svc.dashboard(business.id,'2026-01-01','2026-12-31');assert.equal(Number(d.summary.spent),214200);assert.equal(Number(d.summary.purchases),1);assert.equal(Number(d.summary.balance),34200);assert.equal(d.ranking.length,1);
  assert.equal(Number((await svc.dashboard(business.id,'2025-01-01','2025-12-31')).summary.spent),0);assert.equal(Number((await svc.dashboard(business.id,'2025-01-01','2025-12-31')).summary.balance),34200);
  assert.equal(Number((await svc.detail(business.id,supplier.id)).metrics.rating),5);
 });
 await t.test('all private references enforce tenant boundary',async()=>{
  await assert.rejects(()=>svc.detail(other.id,supplier.id),/no encontrado/);await assert.rejects(()=>svc.save(other.id,user.id,profile(),supplier.id),/no encontrado/);
  await assert.rejects(()=>svc.saveOffer(other.id,user.id,foreignSupplier.id,p.offerSchema.parse({name:'Otro',unit:'u',unit_price:5}),offer.id),/no encontrado/);
  await assert.rejects(()=>svc.recordDetail(other.id,purchase.id),/no encontrado/);await assert.rejects(()=>svc.recordStatus(other.id,user.id,purchase.id,'RECEIVED',0,''),/no encontrado/);
  await assert.rejects(()=>svc.payment(other.id,user.id,purchase.id,p.paymentSchema.parse({request_id:id(),amount:1,date:'2026-12-05',method:'CASH'})),/no encontrado/);
  assert.equal((await svc.dashboard(other.id,'2026-01-01','2026-12-31')).ranking.length,0);
 });
 await t.test('private files persist and cannot cross suppliers or companies',async()=>{
  const {PDFDocument}=require('pdf-lib');const pdf=await PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save());const input={name:'cotizacion.pdf',mime:'application/pdf',base64:bytes.toString('base64'),record_id:quote.id};
  const file=await svc.upload(business.id,user.id,supplier.id,input);assert.deepEqual((await svc.download(business.id,file.id)).content,bytes);await assert.rejects(()=>svc.download(other.id,file.id),/no encontrado/);
  await assert.rejects(()=>svc.upload(other.id,user.id,foreignSupplier.id,input),/no encontrado/);
  const policies=await query("select relname,relrowsecurity from pg_class where relname in('business_suppliers','supplier_documents','supplier_payments','supplier_intake')");assert.equal(policies.rows.length,4);assert.ok(policies.rows.every(r=>r.relrowsecurity));
  assert.equal((await query("select has_table_privilege('anon','supplier_documents','SELECT') allowed")).rows[0].allowed,false);
 });
 await t.test('actual HTTP routes authenticate, validate roles and expose only public context',async()=>{
  const {app}=require('../backend/src/app');server=app.listen(0);await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`;
  token=require('jsonwebtoken').sign({sub:user.id,password_version:0},process.env.JWT_SECRET);const headers={Authorization:'Bearer '+token};
  assert.equal((await fetch(base+'/api/business/suppliers')).status,401);
  const response=await fetch(base+'/api/business/suppliers',{headers});assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).total,2);
  assert.equal((await fetch(base+'/api/business/suppliers/'+foreignSupplier.id,{headers})).status,404);
  const pub=await fetch(base+'/api/public/suppliers/'+link.token);assert.equal(pub.status,200);assert.deepEqual(Object.keys(await pub.json()).sort(),['introduction','name']);
  const invalid=await fetch(base+'/api/public/suppliers/'+link.token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:false})});assert.equal(invalid.status,400);
  await query("update app_users set role='VALIDATOR' where id=$1",[user.id]);assert.equal((await fetch(base+'/api/business/suppliers',{headers})).status,403);await query("update app_users set role='BUSINESS_OWNER' where id=$1",[user.id]);
  assert.equal((await fetch(base+'/proveedores/')).status,200);
 });
 await t.test('complete document and file libraries are searchable and scoped',async()=>{
  const records=await svc.library(business.id,supplier.id,'records','Oferta',0);assert.equal(records.total,1);assert.equal(records.rows[0].id,quote.id);
  const docs=await svc.library(business.id,supplier.id,'documents','cotizacion',0);assert.equal(docs.total,1);assert.equal(docs.rows[0].content,undefined);
  assert.equal((await svc.library(business.id,supplier.id,'records','',40)).rows.length,0);
  await assert.rejects(()=>svc.library(other.id,supplier.id,'records','',0),/no encontrado/);
  const r=await fetch(base+'/api/business/suppliers/'+supplier.id+'/library?type=documents',{headers:{Authorization:'Bearer '+token}});assert.equal(r.status,200);assert.equal((await r.json()).total,1);
 });
 await t.test('public portfolio is atomic, private, idempotent and never changes an existing supplier',async()=>{
  const {PDFDocument}=require('pdf-lib');const pdf=await PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save());
  const portfolio={name:'portafolio-servicios.pdf',mime:'application/pdf',base64:bytes.toString('base64')};
  const data=p.applicationSchema.parse({...profile({tax_id:'PORTFOLIO-'+id().slice(0,8)}),request_id:id(),consent:true,portfolio});
  const send=body=>fetch(base+'/api/public/suppliers/'+link.token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  for(const response of await Promise.all([send(data),send(data)]))assert.equal(response.status,200,await response.text());
  const row=(await query('select * from business_suppliers where business_id=$1 and request_id=$2',[business.id,data.request_id])).rows[0];assert.equal(row.status,'PENDING');assert.equal(row.profile.portfolio,undefined);
  const files=(await svc.detail(business.id,row.id)).documents;assert.equal(files.length,1);assert.equal(files[0].name,portfolio.name);assert.deepEqual((await svc.download(business.id,files[0].id)).content,bytes);
  assert.equal((await svc.list(business.id,{status:'PENDING'})).rows.find(s=>s.id===row.id).has_documents,true);
  assert.equal((await fetch(base+'/api/business/suppliers/documents/'+files[0].id)).status,401);await assert.rejects(()=>svc.download(other.id,files[0].id),/no encontrado/);
  const protectedDownload=await fetch(base+'/api/business/suppliers/documents/'+files[0].id,{headers:{Authorization:'Bearer '+token}});assert.equal(protectedDownload.status,200);assert.match(protectedDownload.headers.get('content-disposition'),/attachment/);assert.deepEqual(Buffer.from(await protectedDownload.arrayBuffer()),bytes);
  const before=(await svc.detail(business.id,supplier.id)).documents.length;
  assert.equal((await send({...data,...profile(),request_id:id()})).status,200);assert.equal((await svc.detail(business.id,supplier.id)).documents.length,before);
  const invalid={...data,tax_id:'BAD-PDF-'+id().slice(0,8),request_id:id(),portfolio:{...portfolio,base64:Buffer.from('%PDF-1.7\nnot a real PDF').toString('base64')}};
  assert.equal((await send(invalid)).status,400);assert.equal((await query('select 1 from business_suppliers where business_id=$1 and request_id=$2',[business.id,invalid.request_id])).rowCount,0);
  assert.equal(p.applicationSchema.safeParse({...data,portfolio:{...portfolio,mime:'image/png'}}).success,false);
  assert.equal(p.applicationSchema.safeParse({...data,portfolio:{...portfolio,base64:'A'.repeat(6990512)}}).success,false);
 });
 await t.test('public products and services persist atomically, remain reviewable and enter correct comparison groups',async()=>{
  const coffee=p.offerSchema.parse({name:'Café especial 500 g',kind:'PRODUCT',sku:'AND-500',description:'Origen colombiano',unit:'bolsa 500 g',unit_price:100,tax_percent:19,comparison_name:'Café especial',comparison_unit:'kg',comparison_quantity:0.5});
  const maintenance=p.offerSchema.parse({name:'Mantenimiento de máquinas',kind:'SERVICE',unit:'visita',price_mode:'ON_REQUEST',description:'Equipos de café y molinos'});
  const data=p.applicationSchema.parse({...profile({name:'Café Andino QA',tax_id:'CAT-'+id().slice(0,8)}),request_id:id(),consent:true,offers:[coffee,maintenance]});
  const response=await fetch(base+'/api/public/suppliers/'+link.token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(response.status,200,await response.text());
  await svc.apply(link.token,data);
  const pending=(await query('select * from business_suppliers where business_id=$1 and request_id=$2',[business.id,data.request_id])).rows[0];assert.equal(pending.profile.offers,undefined);
  const detail=await svc.detail(business.id,pending.id);assert.equal(detail.offers.length,2);assert.ok(detail.offers.every(o=>o.data.active));
  assert.equal((await svc.prices(business.id,detail.offers.find(o=>o.data.kind==='PRODUCT').id)).length,1);assert.equal((await svc.prices(business.id,detail.offers.find(o=>o.data.kind==='SERVICE').id)).length,0);
  assert.equal((await svc.compare(business.id,'AND-500')).total,0);
  const before=await svc.compare(business.id,'and-500',{status:'PENDING'});assert.equal(before.total,1);assert.equal(before.rows[0].normalized_price,238);
  await svc.status(business.id,user.id,pending.id,'ACTIVE','Catálogo revisado');
  const alternative=await svc.save(business.id,user.id,profile({name:'Café del Valle QA',tax_id:'ALT-'+id().slice(0,8)}));
  const kilo=await svc.saveOffer(business.id,user.id,alternative.id,p.offerSchema.parse({...coffee,name:'Café especial 1 kg',unit:'bolsa 1 kg',unit_price:180,comparison_quantity:1}));
  await svc.saveOffer(business.id,user.id,alternative.id,p.offerSchema.parse({...coffee,name:'Café especial de muestra',unit:'muestra',comparison_unit:'',comparison_quantity:1,unit_price:1}));
  await svc.saveOffer(business.id,user.id,alternative.id,p.offerSchema.parse({...coffee,name:'Café especial vencido',valid_until:'2020-01-01',unit_price:1}));
  const compared=await svc.compare(business.id,'cafe especial',{unit:'kg'});assert.equal(compared.total,2);assert.equal(compared.suppliers,2);assert.equal(compared.rows[0].id,kilo.id);assert.equal(compared.rows[0].best_price,214.2);assert.equal(compared.rows[1].normalized_price,238);assert.ok(compared.rows.every(r=>Number(r.group_suppliers)===2));
  const services=await svc.compare(business.id,'mantenimiento maquinas',{kind:'SERVICE'});assert.equal(services.total,1);assert.equal(services.on_request,1);assert.equal(services.rows[0].total_price,null);assert.equal(services.rows[0].normalized_price,null);
  assert.equal((await svc.compare(business.id,'mantenimiento',{kind:'PRODUCT'})).total,0);assert.equal((await svc.compare(other.id,'AND-500',{status:'ALL'})).total,0);
  const resp=await fetch(base+'/api/business/suppliers/compare?search=cafe%20especial&unit=kg&kind=PRODUCT',{headers:{Authorization:'Bearer '+token}});assert.equal(resp.status,200);assert.equal((await resp.json()).total,2);
  await svc.apply(link.token,{...data,request_id:id(),offers:[{...coffee,unit_price:99999}]});assert.equal((await svc.detail(business.id,pending.id)).offers.length,2);
  const invalid={...data,tax_id:'INVALID-'+id().slice(0,8),request_id:id(),offers:[{...coffee,comparison_quantity:0}]};assert.equal(p.applicationSchema.safeParse(invalid).success,false);
  const invalidResponse=await fetch(base+'/api/public/suppliers/'+link.token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(invalid)});assert.equal(invalidResponse.status,400);assert.equal((await query('select 1 from business_suppliers where request_id=$1',[invalid.request_id])).rowCount,0);
 });
 await t.test('catalog pagination and unknown prices cannot hide or misrank offers',async()=>{
  const offers=Array.from({length:45},(_,i)=>p.offerSchema.parse({name:'Conector QA '+i,unit:'unidad',unit_price:i+1,comparison_name:'Conector equivalente'}));
  const data=p.applicationSchema.parse({...profile({name:'Catálogo amplio QA',tax_id:'PAGE-'+id().slice(0,8)}),request_id:id(),consent:true,offers});await svc.apply(link.token,data);
  const first=await svc.compare(business.id,'conector qa',{status:'ALL'}),second=await svc.compare(business.id,'conector qa',{status:'ALL',offset:40});assert.equal(first.total,45);assert.equal(first.rows.length,40);assert.equal(second.rows.length,5);assert.equal(second.rows[0].best_price,1);assert.equal(new Set([...first.rows,...second.rows].map(r=>r.id)).size,45);
  assert.equal((await svc.compare(business.id,'conector qa',{status:'ALL',sort:'PRICE_DESC'})).rows[0].data.unit_price,45);
  assert.equal(p.applicationSchema.safeParse({...data,offers:Array(101).fill(offers[0])}).success,false);
  assert.equal(p.offerSchema.safeParse({...offers[0],comparison_quantity:0.5,comparison_unit:''}).success,false);
  assert.equal(p.offerSchema.safeParse({name:'Servicio sin precio',unit:'hora'}).success,false);
  assert.equal(p.offerSchema.parse({name:'Servicio por cotizar',unit:'hora',price_mode:'ON_REQUEST'}).unit_price,0);
  assert.equal((await svc.compare(business.id,'%',{status:'ALL'})).total,0);
 });
 await t.test('write isolated browser fixture',async()=>{const dir=path.join(__dirname,'../tmp/suppliers-qa');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'fixture.json'),JSON.stringify({business_id:business.id,user_id:user.id,email:user.email,password:'Suppliers-local-2026!',token,supplier_id:supplier.id,public_url:link.url,purchase_id:purchase.id},null,2));});
});
after(async()=>{if(server)await new Promise(r=>server.close(r));await pool.end();});

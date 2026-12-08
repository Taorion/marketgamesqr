const {test,after}=require('node:test'),assert=require('node:assert/strict'),crypto=require('crypto');
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_customer_qa';process.env.DB_SSL='false';process.env.NODE_ENV='test';process.env.JWT_SECRET='customer-portals-local-tests';process.env.AGENDA_PUSH_WORKER_ENABLED='false';process.env.CUSTOMER_LOCAL_MAILBOX='true';
const {query,pool}=require('../backend/src/config/db'),{app}=require('../backend/src/app'),jwt=require('jsonwebtoken'),svc=require('../backend/src/services/customerService');
let server,base;const uuid=()=>crypto.randomUUID();
async function api(path,token,body,method=body?'POST':'GET'){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}
async function account(){const doc=uuid().replaceAll('-',''),a=(await query("insert into customer_accounts(email,full_name,declared_document_key,finance_setup_state) values($1,'Cliente Portales QA',$2,'LEGACY') returning *",[uuid()+'@example.test',doc])).rows[0],token=crypto.randomBytes(32).toString('base64url');await query("insert into customer_sessions(customer_id,token_hash,expires_at) values($1,$2,now()+interval '1 day')",[a.id,crypto.createHash('sha256').update(token).digest('hex')]);await require('../backend/src/services/customerFinanceBooks').ensure(a);return {...a,token,doc};}
async function business(){const b=(await query("insert into businesses(name,slug,plan_code,subscription_status,settings) values('Portal QA',$1,'PRO','ACTIVE',$2::jsonb) returning *",[uuid(),JSON.stringify({subscription:{lifetime_access:true,monthly_payment_required:false}})])).rows[0];const u=(await query("insert into app_users(business_id,email,password_hash,full_name,role) values($1,$2,'qa','Dueño QA','BUSINESS_OWNER') returning *",[b.id,uuid()+'@example.test'])).rows[0];return {b,u,token:jwt.sign({sub:u.id,password_version:0},process.env.JWT_SECRET)};}
test('Customer portals connect two businesses, canonical commerce and private receipt workflows',async t=>{
 assert.equal((await query('select current_database() n')).rows[0].n,'qori_customer_qa');
 server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;
 const a=await account(),other=await account(),one=await business(),two=await business();let first,paidSale,receiptId,paymentId,box,book;
 const c=(p,b,m)=>api('/api/customer'+p,a.token,b,m),b=(shop,p,d,m)=>api('/api/business/customer-portal'+p,shop.token,d,m);
 const conf=(name,color)=>({name,description:'Portal de prueba',logo_url:'',cover_url:'',color,style:'rounded',hours:'9 a 6',contact:'Contacto de prueba',welcome:'Bienvenido',featured:'Contenido propio',modules:['home','purchases','account','stamps','points','products','activities','promotions','orders']});
 await t.test('drafts remain private, publication is versioned, stale writes fail',async()=>{
 for(const [shop,name,color] of [[one,'Café Azul','#123456'],[two,'Tienda Verde','#168451']]){
 let r=await b(shop,'/settings',{config:conf(name,color),revision:0,publish:false},'PUT');assert.equal(r.status,200,JSON.stringify(r));
 assert.equal((await api('/api/public/customer-portals/'+shop.b.slug)).status,404);
 r=await b(shop,'/settings',{config:conf(name,color),revision:1,publish:true},'PUT');assert.equal(r.status,200,JSON.stringify(r));
 const pub=await api('/api/public/customer-portals/'+shop.b.slug);assert.equal(pub.portal.name,name);assert.equal(pub.portal.color,color);assert.equal(pub.portal.revision,2);assert.equal(pub.sales,undefined);assert.equal(pub.portal.settings,undefined);
 assert.equal((await b(shop,'/settings',{config:conf('Stale','#000000'),revision:0,publish:true},'PUT')).status,400);
 }
 });
 await t.test('subscription is concurrent-safe and independent of identity and program enrollment',async()=>{
 const results=await Promise.all(Array.from({length:5},()=>c('/portals/businesses/'+one.b.id+'/membership',{active:true},'PUT')));assert.ok(results.every(r=>r.status===200),JSON.stringify(results));assert.equal(new Set(results.map(r=>r.membership.id)).size,1);
 await c('/portals/businesses/'+two.b.id+'/membership',{active:true},'PUT');assert.equal((await c('/portals')).businesses.length,2);
 assert.equal((await query('select count(*)::int n from customer_relationships where customer_id=$1',[a.id])).rows[0].n,0);
 assert.equal((await api('/api/customer/portals/businesses/'+one.b.id,other.token)).status,403);
 });
 await t.test('verified identity connects future sales without enrolling CRM contacts',async()=>{
 for(const shop of [one,two]){const proposal=await svc.proposeRelationship(shop.u,{public_id:a.public_id,document_id:a.doc,identity_checked:true});const r=await c('/relationships/'+proposal.relationship.id+'/decision',{action:'ACCEPT',document_id:a.doc,include_history:true,capture_purchases:true});assert.equal(r.status,200,JSON.stringify(r));}
 });
 await t.test('canonical checkout retry creates one credit purchase, no payment and no manual expense',async()=>{
 const payload={customer_name:a.full_name,customer_document_id:a.doc,product_name:'Compra fiada QA',sale_amount:'40000',currency:'COP',initial_paid:'0',payment_method:'CASH',idempotency_key:uuid()};
 const results=await Promise.all([b(one,'/sales',payload),b(one,'/sales',payload)]);assert.ok(results.every(r=>[200,201].includes(r.status)),JSON.stringify(results));first=results[0].sale.id;assert.equal(results[1].sale.id,first);
 const r=await c('/portals/sales/'+first);assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.sale.charged_minor,4000000);assert.equal(r.sale.paid_minor,0);assert.equal(r.sale.balance_minor,4000000);
 assert.equal((await c('/portals/businesses/'+two.b.id)).sales.length,0);
 assert.equal((await query('select count(*)::int n from customer_entries where customer_id=$1',[a.id])).rows[0].n,0);
 });
 await t.test('15000 payment leaves 25000 debt, one consumption expense and one cash outflow',async()=>{
 const payload={request_id:uuid(),amount:'15000',payment_method:'TRANSFER',reference:'QA-15000',reason:'Abono recibido'};
 const rr=await Promise.all([b(one,'/sales/'+first+'/payments',payload),b(one,'/sales/'+first+'/payments',payload)]);assert.ok(rr.every(r=>r.status===200),JSON.stringify(rr));paymentId=rr[0].payment.id;assert.equal(rr[1].payment.id,paymentId);
 const r=await c('/portals/sales/'+first);assert.equal(r.sale.balance_minor,2500000);assert.equal(r.sale.paid_minor,1500000);assert.equal(r.sale.payments.length,1);
 const dashboard=await c('/dashboard');assert.equal(dashboard.status,200,JSON.stringify(dashboard));assert.equal(dashboard.total_minor,4000000);assert.equal(dashboard.purchases,1);assert.equal(dashboard.payments_minor,1500000);
 book=(await c('/finance-books')).books[0];await query("update customer_finance_books set opening_amount=100000,opening_date=current_date where id=$1",[book.id]);
 const movements=await svc.movements({...a,finance_book:book},'2000-01-01','2100-01-01');const cash=require('../backend/src/services/customerWealthService').cashflow({...book,opening_amount:'100000',opening_date:new Date().toISOString().slice(0,10)},movements,[],new Date().toISOString().slice(0,10));assert.equal(cash.expense_minor,1500000);assert.equal(cash.closing_minor,8500000);const home=await c('/finance-home');assert.equal(home.balance_minor,8500000);assert.equal(home.pending_sales_minor,2500000);assert.equal(home.consumption_minor,4000000);assert.equal(home.spent_minor,1500000);assert.equal(home.projected_expenses_minor,4000000);
 assert.equal((await b(one,'/sales/'+first+'/payments',{...payload,amount:'16000'})).status,400);
 assert.equal((await b(two,'/sales/'+first+'/payments',{...payload,request_id:uuid()})).status,404);
 });
 await t.test('pocket assignment changes no money and validates split sum and ownership',async()=>{
 box=(await query('insert into customer_cash_boxes(customer_id,book_id,request_id,name) values($1,$2,$3,$4) returning *',[a.id,book.id,uuid(),'Nequi QA'])).rows[0];
 let r=await c('/portals/payments/'+paymentId+'/pockets',{revision:0,parts:[{box_id:box.id,amount:'15000'}]},'PUT');assert.equal(r.status,200,JSON.stringify(r));
 r=await c('/portals/payments/'+paymentId+'/pockets',{revision:1,parts:[]},'PUT');assert.equal(r.status,200);
 assert.equal((await c('/portals/payments/'+paymentId+'/pockets',{revision:2,parts:[{box_id:box.id,amount:'1'}]},'PUT')).status,400);
 assert.equal((await api('/api/customer/portals/payments/'+paymentId+'/pockets',other.token,{revision:0,parts:[]},'PUT')).status,404);
 assert.equal((await c('/portals/sales/'+first)).sale.paid_minor,1500000);
 });
 await t.test('customer upload, request, employee fulfillment, binary download and isolation',async()=>{
 const pdf=await require('pdf-lib').PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save());const file={filename:'recibo.pdf',mime_type:'application/pdf',base64:bytes.toString('base64'),visibility:'SHARED'};
 let r=await c('/portals/sales/'+first+'/receipts',file);assert.equal(r.status,200,JSON.stringify(r));receiptId=r.receipt.id;
 assert.equal((await c('/portals/sales/'+first+'/receipts',file)).receipt.id,receiptId);
 const requests=await Promise.all([c('/portals/sales/'+first+'/receipt-requests',{}),c('/portals/sales/'+first+'/receipt-requests',{})]);assert.equal(requests[0].request.id,requests[1].request.id);
 assert.equal((await b(one,'/accounts')).requests.filter(r=>r.sale_id===first&&r.state==='PENDING').length,1);
 const document=await require('pdf-lib').PDFDocument.create();document.addPage();document.setTitle('Recibo del negocio');const supplied={...file,base64:Buffer.from(await document.save()).toString('base64')};
 assert.equal((await b(two,'/sales/'+first+'/receipts',supplied)).status,404);
 r=await b(one,'/sales/'+first+'/receipts',supplied);assert.equal(r.status,200,JSON.stringify(r));
 const list=await c('/portals/sales/'+first);assert.equal(list.receipts.length,2);assert.equal(list.requests[0].state,'FULFILLED');assert.equal(list.sale.paid_minor,1500000);
 for(const [token,expected,prefix] of [[a.token,200,'customer/portals'],[other.token,404,'customer/portals'],[two.token,404,'business/customer-portal'],[one.token,200,'business/customer-portal']]){const response=await fetch(base+'/api/'+prefix+'/receipts/'+receiptId+'/download',{headers:{Authorization:'Bearer '+token}});assert.equal(response.status,expected);assert.match(response.headers.get('cache-control')||'',/no-store/);}
 assert.equal((await c('/portals/sales/'+first+'/receipts',{...file,mime_type:'image/png'})).status,400);
 });
 await t.test('unsubscribe preserves purchase, receipts and debt; resubscribe preserves identity',async()=>{
 const before=(await c('/portals')).businesses.find(b=>b.id===one.b.id);await c('/portals/businesses/'+one.b.id+'/membership',{active:false},'PUT');const r=await c('/portals/businesses/'+one.b.id);assert.equal(r.membership.state,'LEFT');assert.equal(r.sales[0].balance_minor,2500000);
 await c('/portals/businesses/'+one.b.id+'/membership',{active:true},'PUT');assert.equal((await c('/portals')).businesses.filter(b=>b.id===one.b.id).length,1);assert.equal((await c('/portals/sales/'+first)).receipts.length,2);
 });
 await t.test('correction and refund are separate, auditable, idempotent operations',async()=>{
 const payload={request_id:uuid(),amount:'30000',reason:'Devolución parcial de compra'};let r=await b(one,'/sales/'+first+'/adjustments',payload);assert.equal(r.status,200,JSON.stringify(r));assert.equal((await b(one,'/sales/'+first+'/adjustments',payload)).duplicate,true);
 let sale=(await c('/portals/sales/'+first)).sale;assert.equal(sale.charged_minor,1000000);assert.equal(sale.paid_minor,1500000);assert.equal(sale.balance_minor,-500000);
 r=await b(one,'/sales/'+first+'/payments',{request_id:uuid(),amount:'5000',refund:true,payment_method:'CASH',reference:'QA refund',reason:'Efectivo devuelto al cliente'});assert.equal(r.status,200,JSON.stringify(r));sale=(await c('/portals/sales/'+first)).sale;assert.equal(sale.balance_minor,0);assert.equal(sale.payments.length,2);
 const dashboard=await c('/dashboard');assert.equal(dashboard.total_minor,1000000);assert.equal(dashboard.purchases,1);
 });
 await t.test('new tables deny public data API access and migration does not enroll old contacts',async()=>{
 const tables=(await query("select relname,relrowsecurity from pg_class where relname=any($1)",[['customer_portal_memberships','customer_portal_settings','business_sale_payments','customer_receipt_requests']])).rows;assert.equal(tables.length,4);assert.ok(tables.every(t=>t.relrowsecurity));
 for(const table of tables)assert.equal((await query('select has_table_privilege($1,$2,$3) allowed',['anon',table.relname,'SELECT'])).rows[0].allowed,false);
 assert.equal((await query('select count(*)::int n from customer_portal_memberships where customer_id=$1',[other.id])).rows[0].n,0);
 });
 await t.test('canonical points and stamp programs remain scoped to their business and returns reverse effects',async()=>{
 const stamps=require('../backend/src/services/stampCardService');
 const members=[];
 for(const shop of [one,two]){
 const p=await stamps.saveProgram(shop.b.id,shop.u.id,{name:'Sellos de prueba',stamps_required:8,benefit_type:'FREE_GIFT',benefit_value:{label:'Café'},minimum_purchase:1,one_per_day:false,allow_manual:true,card_valid_days:365,ticket_valid_days:30,reward_cost:1000,ticket_cost:1000,terms:'Ocho compras en este negocio.',status:'ACTIVE'});
 const m=await stamps.enroll(shop.b.id,shop.u.id,{program_id:p.id,name:a.full_name,document_id:a.doc,email:a.email});members.push(m.member.id);
 }
 const affiliate=(await query("insert into affiliates(business_id,full_name,document_id,qr_token) values($1,$2,$3,$4) returning *",[one.b.id,a.full_name,a.doc,uuid()])).rows[0];
 const r=await b(one,'/sales',{customer_name:a.full_name,customer_document_id:a.doc,product_name:'Compra con programas',sale_amount:'100000',currency:'COP',initial_paid:'100000',payment_method:'CASH',idempotency_key:uuid()});assert.equal(r.status,201,JSON.stringify(r));paidSale=r.sale.id;
 const points=(await query('select points_total from affiliates where id=$1',[affiliate.id])).rows[0].points_total;assert.ok(points>0,'Canonical affiliate rules must award points');
 assert.equal((await query('select count(*)::int n from stamp_events where sale_id=$1',[paidSale])).rows[0].n,0,'A sale alone must not silently issue a stamp');
 const stampReference=uuid();await stamps.manualStamp(one.b.id,one.u.id,members[0],{reference:stampReference,note:'Compra verificada',purchase:{existing_sale_id:paidSale}});await stamps.manualStamp(one.b.id,one.u.id,members[0],{reference:stampReference,note:'Compra verificada',purchase:{existing_sale_id:paidSale}});
 const stampRows=await query('select member_id,count(*)::int n from stamp_events where member_id=any($1::uuid[]) and voided_at is null group by member_id',[members]);assert.equal(stampRows.rows.find(r=>r.member_id===members[1]),undefined);assert.equal(stampRows.rows.find(r=>r.member_id===members[0])?.n,1,'Explicit confirmation must award one canonical stamp');
 const own=(await c('/portals/businesses/'+one.b.id)).cards;assert.ok(own.some(c=>c.kind==='POINTS'&&c.points===points));
 const adjusted=await b(one,'/sales/'+paidSale+'/adjustments',{request_id:uuid(),amount:'100000',reason:'Devolución total de la compra'});assert.equal(adjusted.status,200,JSON.stringify(adjusted));assert.equal((await query('select points_total from affiliates where id=$1',[affiliate.id])).rows[0].points_total,0);assert.equal((await query('select count(*)::int n from stamp_events where sale_id=$1 and voided_at is null',[paidSale])).rows[0].n,0);
 });
 await t.test('order capability claim preserves original sale and rejects another owner',async()=>{
 const catalog=(await query("insert into smart_catalogs(business_id,title,slug,whatsapp_number,status) values($1,'Menú QA',$2,'3001234567','ACTIVE') returning id",[one.b.id,uuid()])).rows[0];
 const token=crypto.randomBytes(32).toString('hex');const order=(await query(`insert into catalog_orders(business_id,catalog_id,request_id,fingerprint,access_hash,session_id,customer_name,customer_phone,address,snapshot,total,sale_id) values($1,$2,$3,'qa',$4,$5,'Pedido QA','3001234567','Dirección QA','{}',10000,$6) returning id`,[one.b.id,catalog.id,uuid(),crypto.createHash('sha256').update(token).digest('hex'),uuid(),first])).rows[0];
 assert.equal((await c('/portals/orders/claim',{token})).status,200);assert.equal((await c('/portals/orders/claim',{token})).status,200);
 assert.equal((await api('/api/customer/portals/orders/claim',other.token,{token})).status,403);
 const r=await c('/portals/businesses/'+one.b.id);assert.equal(r.orders.find(o=>o.id===order.id).sale_id,first);assert.equal(r.sales.filter(s=>s.id===first).length,1);assert.equal((await c('/portals/businesses/'+two.b.id)).orders.length,0);
 });
 await t.test('mixed merchant payments, authorized charge increases and customer reports keep one sale',async()=>{
 const input={customer_name:a.full_name,customer_document_id:a.doc,product_name:'Pago mixto QA',sale_amount:'40000',currency:'COP',initial_paid:'15000',payment_method:'MIXED',payment_parts:[{method:'CASH',amount:'5000'},{method:'TRANSFER',amount:'10000'}],idempotency_key:uuid()};
 assert.equal((await b(two,'/sales',{...input,payment_parts:[{method:'CASH',amount:'1'}]})).status,400);
 const made=await b(two,'/sales',input);assert.equal(made.status,201,JSON.stringify(made));
 const id=made.sale.id,r=await c('/portals/sales/'+id);assert.equal(r.sale.payments.length,2);assert.equal(r.sale.balance_minor,2500000);
 assert.equal((await b(two,'/sales',{...input,customer_document_id:other.doc})).status,400);
 const correction={request_id:uuid(),amount:'5000',increase:true,reason:'Corrección autorizada del importe'};
 assert.equal((await b(two,'/sales/'+id+'/adjustments',correction)).status,200);assert.equal((await b(two,'/sales/'+id+'/adjustments',correction)).duplicate,true);
 assert.equal((await c('/portals/sales/'+id)).sale.balance_minor,3000000);
 assert.equal((await c('/sales/'+id+'/report',{reason:'Revisar el cargo adicional de esta compra'})).status,200);
 assert.equal((await b(two,'/accounts')).reports.filter(r=>r.sale_id===id).length,1);assert.equal((await b(one,'/accounts')).reports.filter(r=>r.sale_id===id).length,0);
 });
 await t.test('employee roles and branches cannot mutate or read another branch account',async()=>{
 const branch=(await query('insert into branches(business_id,name,slug) values($1,$2,$3) returning id',[one.b.id,'Sucursal QA',uuid()])).rows[0];
 const user=(await query("insert into app_users(business_id,branch_id,email,password_hash,full_name,role) values($1,$2,$3,'qa','Validador QA','VALIDATOR') returning id",[one.b.id,branch.id,uuid()+'@example.test'])).rows[0];
 const token=jwt.sign({sub:user.id,password_version:0},process.env.JWT_SECRET),call=(p,d,m)=>api('/api/business/customer-portal'+p,token,d,m);
 assert.equal((await call('/settings')).status,403);assert.equal((await call('/sales/'+first)).status,404);
 assert.equal((await call('/sales/'+first+'/payments',{request_id:uuid(),amount:'1',payment_method:'CASH',reason:'No autorizado'})).status,403);
 assert.equal((await fetch(base+'/api/business/customer-portal/receipts/'+receiptId+'/download',{headers:{Authorization:'Bearer '+token}})).status,404);
 assert.equal((await call('/accounts')).sales.length,0);
 });
 await t.test('disabled modules and an unpublished portal preserve private purchase history',async()=>{
 let r=await b(one,'/settings');const disabled={...r.draft,modules:['home']};r=await b(one,'/settings',{config:disabled,revision:r.portal.revision,publish:true},'PUT');assert.equal(r.status,200);
 const page=await c('/portals/businesses/'+one.b.id);assert.deepEqual(page.portal.modules,['home']);assert.equal(page.cards.length,0);assert.ok(page.sales.some(s=>s.id===first));
 await b(one,'/settings',{config:disabled,revision:r.portal.revision,unpublish:true},'PUT');assert.equal((await api('/api/public/customer-portals/'+one.b.slug)).status,404);assert.equal((await c('/portals/sales/'+first)).status,200);
 const current=await b(one,'/settings');await b(one,'/settings',{config:conf('Café Azul','#123456'),revision:current.portal.revision,publish:true},'PUT');
 });
 await t.test('personal receipts remain private, shared receipts cannot be deleted through the personal endpoint',async()=>{
 assert.equal((await c('/receipts/'+receiptId)).status,404);await c('/receipts/'+receiptId,null,'DELETE');assert.equal((await c('/portals/sales/'+first)).receipts.length,2);
 const entry=(await query("insert into customer_entries(customer_id,kind,amount,currency,occurred_at,merchant,request_id,book_id) values($1,'EXPENSE',1,'COP',now(),'Manual', $2,$3) returning id",[a.id,uuid(),book.id])).rows[0];
 const receipt=(await query("insert into customer_receipts(customer_id,entry_id,filename,mime_type,bytes) values($1,$2,'personal.pdf','application/pdf',$3) returning id",[a.id,entry.id,Buffer.from('%PDF-test')])).rows[0];
 assert.equal((await fetch(base+'/api/business/customer-portal/receipts/'+receipt.id+'/download',{headers:{Authorization:'Bearer '+one.token}})).status,404);
 });
});
after(async()=>{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await pool.end();});

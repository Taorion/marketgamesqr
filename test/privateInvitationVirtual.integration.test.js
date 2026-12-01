const {test,after}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_customer_qa';
process.env.DB_SSL='false';process.env.NODE_ENV='test';process.env.JWT_SECRET='invitation-isolated-qa';process.env.AGENDA_PUSH_WORKER_ENABLED='false';
const {query,pool,withTransaction}=require('../backend/src/config/db'),{app}=require('../backend/src/app');
const policy=require('../backend/src/services/privateInvitationPolicy');
const auth=require('../backend/src/services/customerAuthService');
const uuid=()=>crypto.randomUUID();let server,base,business,user;
async function api(path,body,headers={}) {const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
function person() {return {name:'Invitada Virtual',email:uuid()+'@example.test',document:uuid(),phone:String(Date.now())+Math.floor(Math.random()*1000),answers:{visit_date:'2026-12-15'},metadata:{activation_form:{responses:{interest:'Conocer el programa'}}}};}
async function activation(event={},capture={}) {
 const slug=uuid();
 await query(`insert into interactive_activations(company_id,user_id,title,category,activation_type,status,public_slug,terms,capture_config,reward_config,interaction_config)
 values($1,$2,'Encuentro virtual QA','premium','PRIVATE_INVITATION','active',$3,'Invitación QA',$4::jsonb,$5::jsonb,$6::jsonb)`,[business.id,user.id,slug,
 JSON.stringify({collect_participant_data:true,custom_fields:[{key:'interest',label:'¿Qué te interesa?',type:'text',required:true}],...capture}),
 JSON.stringify({reward_type:'FREE_GIFT',reward_value:{label:'Invitación'},reward_label:'Acceso al encuentro',expiration_days:30}),
 JSON.stringify(policy.normalizeInteraction('PRIVATE_INVITATION',{schedule:{mode:'FIXED_EVENT_DATE',fixed_date:'2026-12-15',service_label:'Encuentro virtual'},event}))]);
 return '/api/public/activations/'+slug;
}
test('virtual invitation registration protects links and issues guest QR',async t=>{
 assert.equal((await query('select current_database() n')).rows[0].n,'qori_customer_qa');
 business=(await query("insert into businesses(name,slug,plan_code,subscription_status,settings) values('Invitación QA',$1,'PRO','ACTIVE',$2::jsonb) returning *",[uuid(),JSON.stringify({subscription:{lifetime_access:true,monthly_payment_required:false}})])).rows[0];
 user=(await query("insert into app_users(business_id,email,password_hash,full_name,role) values($1,$2,'test','Dueño QA','BUSINESS_OWNER') returning *",[business.id,uuid()+'@example.test'])).rows[0];
 await query('insert into business_qr_credit_accounts(business_id,qr_balance,qr_purchased_total) values($1,100,100)',[business.id]);
 await query("insert into branches(business_id,name,slug) values($1,'Sede QA','qa')",[business.id]);
 server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;
 const meeting='https://meet.google.com/private-qa-secret',page='https://example.test/material-private';
 const path=await activation({modality:'VIRTUAL',meeting_url:meeting,page_url:page,time:'17:30'});
 await t.test('personal page survives repeated opens, old benefit links and QR scans without issuing another ticket',async()=>{
  const body=person(),done=await api(path+'/complete',body);assert.equal(done.status,201,JSON.stringify(done.data));
  const url=new URL(done.data.personal_invitation_url),token=url.pathname.split('/').pop();assert.match(url.pathname,/^\/invitacion\/[A-Za-z0-9_-]{43}$/);assert.equal(done.data.benefit_url,done.data.personal_invitation_url);
  const balance=(await query('select qr_balance from business_qr_credit_accounts where business_id=$1',[business.id])).rows[0].qr_balance;
  for(let i=0;i<2;i++){const response=await fetch(base+'/api/public/invitations/'+token);assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);const receipt=await response.json();assert.equal(receipt.attendee_name,body.name);assert.equal(receipt.event.meeting_url,meeting);assert.equal(receipt.event.date,'2026-12-15');assert.equal(receipt.personal_invitation_url,url.href);assert.ok(!JSON.stringify(receipt).includes(body.email));assert.ok(!JSON.stringify(receipt).includes(body.document));}
  assert.equal((await query('select qr_balance from business_qr_credit_accounts where business_id=$1',[business.id])).rows[0].qr_balance,balance);
  assert.equal((await api('/api/public/claim/'+token)).data.personal_invitation_url,url.href);
  const image=Buffer.from(done.data.qr_image_data_url.split(',')[1],'base64'),{data,info}=await require('sharp')(image).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const decoded=require('jsqr')(new Uint8ClampedArray(data),info.width,info.height);assert.ok(decoded,'QR must decode');assert.equal(decoded.data,url.href);
  assert.equal(require('../backend/src/utils/token').normalizeToken(decoded.data),token,'Validator still recognizes the canonical QR token');
  const landing=await fetch(base+url.pathname);assert.equal(landing.status,200);assert.match(await landing.text(),/Tu invitación personal/);assert.equal(landing.headers.get('referrer-policy'),'no-referrer');
  await query("update qr_codes set status='CANCELLED' where token=$1",[token]);const cancelled=(await api('/api/public/invitations/'+token)).data;assert.equal(cancelled.status,'UNAVAILABLE');assert.equal(cancelled.event.meeting_url,null);assert.equal(cancelled.qr_image_data_url,null);
  await query("update qr_codes set status='ACTIVE',expires_at=now()-interval '1 minute' where token=$1",[token]);assert.equal((await api('/api/public/invitations/'+token)).data.status,'EXPIRED');
 });
 await t.test('unknown and unfinished receipt tokens never expose event access',async()=>{
  assert.equal((await api('/api/public/invitations/'+crypto.randomBytes(32).toString('base64url'))).status,404);
  assert.equal((await api('/api/public/invitations/'+uuid())).status,404);
  const started=await api(path+'/participants',person());assert.equal(started.status,201);const receipt=await api('/api/public/invitations/'+started.data.game_session_token);assert.equal(receipt.status,404);assert.ok(!JSON.stringify(receipt.data).includes(meeting));
 });
 await t.test('confirmed invitations without an award also retain a private receipt',async()=>{
  const p=await activation({modality:'VIRTUAL',meeting_url:meeting});await query("update interactive_activations set reward_mode='manual_approval' where public_slug=$1",[p.split('/').pop()]);
  const done=await api(p+'/complete',person());assert.equal(done.status,201);assert.equal(done.data.rewarded,false);const token=new URL(done.data.personal_invitation_url).pathname.split('/').pop();
  const receipt=await api('/api/public/invitations/'+token);assert.equal(receipt.status,200,JSON.stringify(receipt.data));assert.equal(receipt.data.event.meeting_url,meeting);assert.ok(receipt.data.qr_image_data_url);
 });
 await t.test('public GET and participant start never expose event links',async()=>{
  const publicData=await api(path);assert.equal(publicData.status,200);assert.equal(publicData.data.activation.interaction_config.event.has_links,true);
  assert.ok(!JSON.stringify(publicData.data).includes(meeting));assert.ok(!JSON.stringify(publicData.data).includes(page));
  const start=await api(path+'/participants',person());assert.equal(start.status,201,JSON.stringify(start.data));assert.ok(!JSON.stringify(start.data).includes(meeting));
  const stolen=await api(path+'/complete',{participant_id:start.data.participant.id,game_session_token:uuid(),answers:{visit_date:'2026-12-15'}});assert.equal(stolen.status,403);
  const complete=await api(path+'/complete',{participant_id:start.data.participant.id,game_session_token:start.data.game_session_token,answers:{visit_date:'2026-12-15'}});
  assert.equal(complete.status,201,JSON.stringify(complete.data));assert.equal(complete.data.invitation_access.meeting_url,meeting);
 });
 await t.test('missing contact fields or required extra answers cannot receive links',async()=>{
  for(const key of ['name','email','document','phone','metadata']){const body=person();delete body[key];const r=await api(path+'/complete',body);assert.equal(r.status,400,JSON.stringify(r.data));assert.ok(!JSON.stringify(r.data).includes(meeting));}
 });
 await t.test('anonymous direct confirmation generates QR without Customer account and rejects identity replay',async()=>{
  const body=person(),r=await api(path+'/complete',body);assert.equal(r.status,201,JSON.stringify(r.data));assert.equal(r.data.rewarded,true);assert.ok(r.data.qr_image_data_url);assert.equal(r.data.invitation_access.meeting_url,meeting);assert.equal(r.data.invitation_access.page_url,page);assert.equal(r.data.credit_account,undefined);
  assert.equal((await query('select id from customer_accounts where email=$1',[body.email])).rowCount,0);
  const replay=await api(path+'/complete',body);assert.equal(replay.status,400);assert.ok(!JSON.stringify(replay.data).includes(meeting));
 });
 await t.test('complete and incomplete Customer cookies do not block guest invitation or replace entered identity',async()=>{
  for(const complete of [true,false]){
   const account=(await query('insert into customer_accounts(email,full_name,declared_document_key) values($1,$2,$3) returning *',[uuid()+'@example.test',complete?'Cliente QA':'',complete?uuid():null])).rows[0];
   const session=await withTransaction(db=>auth.createSession(db,account,'invitation-qa'));
   const body=person(),r=await api(path+'/complete',body,{Cookie:'qori_customer_session='+session.token,'X-Qori-Web':'1'});
   assert.equal(r.status,201,JSON.stringify(r.data));assert.ok(r.data.qr_image_data_url);assert.equal((await query('select email from interactive_activation_participants where id=$1',[r.data.participant.id])).rows[0].email,body.email);
  }
 });
 await t.test('presential, virtual and hybrid events permit empty optional links',async()=>{
  for(const modality of ['IN_PERSON','VIRTUAL','HYBRID']){const p=await activation({modality}),r=await api(p+'/complete',person());assert.equal(r.status,201,JSON.stringify(r.data));assert.equal(r.data.invitation_access.meeting_url,null);assert.equal(r.data.invitation_access.page_url,null);}
 });
 await t.test('legacy anonymous capture cannot bypass registration when links exist',async()=>{
  const p=await activation({modality:'VIRTUAL',meeting_url:meeting},{collect_participant_data:false});assert.equal((await api(p)).data.activation.capture_config.collect_participant_data,true);
  const r=await api(p+'/complete',{answers:{visit_date:'2026-12-15'}});assert.equal(r.status,400);assert.ok(!JSON.stringify(r.data).includes(meeting));
 });
 await t.test('editing an existing invitation persists optional links, preserves schedule and enforces tenant ownership',async()=>{
  const service=require('../backend/src/services/interactiveActivationService');
  const row=(await query('select * from interactive_activations where public_slug=$1',[path.split('/').pop()])).rows[0];
  const config={...row.interaction_config,event:{modality:'HYBRID',page_url:page,meeting_url:'',time:'09:00'}};
  await service.updateInteractiveActivation(business.id,row.id,{interaction_config:config});
  const saved=(await query('select interaction_config from interactive_activations where id=$1',[row.id])).rows[0].interaction_config;
  assert.equal(saved.event.page_url,page);assert.equal(saved.event.meeting_url,null);assert.equal(saved.schedule.fixed_date,'2026-12-15');
  await assert.rejects(()=>service.updateInteractiveActivation(uuid(),row.id,{interaction_config:config}),/encontrada/);
  await assert.rejects(()=>service.updateInteractiveActivation(business.id,row.id,{interaction_config:{event:{meeting_url:'javascript:alert(1)'}}}),/enlace/);
  assert.equal((await api(path)).data.activation.interaction_config.event.page_url,undefined);
 });
});
test('event URLs accept only web links and all access fields are optional',()=>{
 for(const bad of ['javascript:alert(1)','data:text/html,hello','https://user:secret@example.test','not-a-url'])assert.throws(()=>policy.normalizeEvent({meeting_url:bad}),/enlace/);
 assert.equal(policy.normalizeEvent({}).meeting_url,null);assert.equal(policy.normalizeEvent({page_url:'https://example.test'}).page_url,'https://example.test/');
 assert.throws(()=>policy.normalizeEvent({time:'25:00'}),/hora/);assert.throws(()=>policy.normalizeEvent({timezone:'invalid'}),/horaria/);
});
after(async()=>{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await pool.end();});

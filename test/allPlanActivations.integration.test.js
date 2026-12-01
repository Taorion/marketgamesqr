const {test,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID:uuid}=require('node:crypto');
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_customer_qa';
process.env.DB_SSL='false';process.env.NODE_ENV='test';process.env.JWT_SECRET='all-plan-activations-local-only';process.env.AGENDA_PUSH_WORKER_ENABLED='false';
const {query,pool}=require('../backend/src/config/db'),{app}=require('../backend/src/app');
const {PLAN_CATALOG,planFromBusiness}=require('../backend/src/services/subscriptionService');
const {ACTIVATION_CATALOG,getPublicInteractiveActivation,startInteractiveParticipant}=require('../backend/src/services/interactiveActivationService');
const jwt=require('jsonwebtoken'),{env}=require('../backend/src/config/env');
let server,base,n=0,foreign;
const endpoint='/api/business/interactive-activations';
const body=type=>({activation_type:type,title:'Acceso QA '+type,status:'draft',reward_mode:'fixed',reward_config:{reward_label:'Premio QA',reward_type:'FREE_GIFT'},capture_config:{collect_participant_data:false},game_config:type==='ORDER_OPTIONS'?{sequences:[['Elegir','Comprar','Disfrutar']]}:{}});
async function api(path,u,data,method=data?'POST':'GET'){
 const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-Forwarded-For':`198.18.${Math.floor(++n/250)}.${n%250+1}`,Authorization:'Bearer '+jwt.sign({sub:u.id,password_version:0},env.jwtSecret)},...(data?{body:JSON.stringify(data)}:{})});
 return {status:r.status,data:await r.json()};
}
after(async()=>{if(server)await new Promise(r=>server.close(r));await pool.end();});
test('Every plan can create and activate every supported game without upgrading',async t=>{
 assert.equal((await query('select current_database() n')).rows[0].n,'qori_customer_qa');
 server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;
 const expected=ACTIVATION_CATALOG.map(x=>x.type).sort();assert.equal(expected.length,20);
 for(const code of Object.keys(PLAN_CATALOG))await t.test(code,async()=>{
  const id=uuid();
  const b=(await query(`insert into businesses(id,name,slug,plan_code,subscription_status,portal_status,subscription_current_period_ends_at,growth_expires_at,plan_type)
   values($1::uuid,$2,$1::text,$3,'ACTIVE','ACTIVE',now()+interval '30 days',now()+interval '30 days',$4) returning *`,[id,'Todos los juegos QA',code,code==='GROWTH_TEMPORAL'?'growth_temporal':code==='TICKET_BASE'?'ticket_base':null])).rows[0];
  const u=(await query("insert into app_users(email,password_hash,full_name,role,business_id) values($1,'qa','QA','BUSINESS_OWNER',$2) returning *",[uuid()+'@example.test',id])).rows[0];
  await query('insert into business_qr_credit_accounts(business_id,qr_balance,qr_purchased_total) values($1,100,100)',[id]);
  const plan=planFromBusiness(b);assert.equal(plan.code,code);assert.equal(plan.features.interactive_activations,true);assert.equal(plan.limits.allowed_interactive_activation_types,null);assert.equal(plan.limits.activation_types_month,null);
  const catalog=await api(endpoint+'/catalog',u);assert.equal(catalog.status,200,JSON.stringify(catalog));assert.deepEqual(catalog.data.items.map(x=>x.type).sort(),expected);
  for(const type of expected){
   const created=await api(endpoint,u,body(type));assert.equal(created.status,201,type+JSON.stringify(created));const a=created.data.activation;
   const active=await api(endpoint+'/'+a.id,u,{status:'active'},'PATCH');assert.equal(active.status,200,type+JSON.stringify(active));
   assert.ok(await getPublicInteractiveActivation(a.public_slug));
   const start=await startInteractiveParticipant(a.public_slug,{});assert.ok(start.participant.id,type);
   assert.equal((await api(endpoint+'/'+a.id,u,{status:'paused'},'PATCH')).status,200);
   foreign ||= {...a,owner:id};
  }
  assert.equal((await query('select qr_balance from business_qr_credit_accounts where business_id=$1',[id])).rows[0].qr_balance,100,'creating and starting games does not consume reward tickets');
  if(foreign.owner!==id){const denied=await api(endpoint+'/'+foreign.id,u,{title:'Cambio ajeno'},'PATCH');assert.ok([403,404].includes(denied.status),JSON.stringify(denied));}
  if(plan.free_program){
   assert.equal((await api('/api/business/customer/directory',u,{published:true,category:'QA',city:'Bogotá',address:'Calle QA',description:'Negocio de prueba'},'PUT')).status,200);
   const results=await Promise.all(Array.from({length:4},()=>api(endpoint,u,{...body('SEALED_LETTER'),status:'active'})));
   assert.equal(results.filter(r=>r.status===201).length,2,JSON.stringify(results));
   const a=results.find(r=>r.status===201).data.activation;
   const published=await api('/api/business/customer/publications',u,{kind:'ACTIVITY',resource_id:a.id,title:'Actividad de prueba',status:'PUBLISHED'});
   assert.equal(published.status,200,JSON.stringify(published));
  }
  await query("update businesses set subscription_status='SUSPENDED',portal_status='SUSPENDED' where id=$1",[id]);
  assert.equal((await api(endpoint+'/catalog',u)).status,403,'cached catalog does not bypass suspension');
 });
});

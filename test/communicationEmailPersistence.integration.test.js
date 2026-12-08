const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const qaUrl=process.env.MAIL_EDITOR_TEST_DATABASE_URL;
test('templates and rich communications persist per tenant; provider payload keeps format and clickable links',{skip:!qaUrl},async()=>{
 assert.ok(['localhost','127.0.0.1'].includes(new URL(qaUrl).hostname),'Local QA database only');process.env.DATABASE_URL=qaUrl;process.env.DB_SSL='false';process.env.RESEND_API_KEY='re_local_test_only_no_delivery';
 const {pool,query}=require('../backend/src/config/db'),templates=require('../backend/src/services/communicationEmailTemplateService'),service=require('../backend/src/services/businessCommunicationService');
 const a=randomUUID(),b=randomUUID(),user=randomUUID(),captured=[],originalFetch=global.fetch;
 global.fetch=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');captured.push(JSON.parse(options.body));return {ok:true,json:async()=>({id:'mock-'+randomUUID()})};};
 const email_content={version:1,mode:'html',html:'<h2 class="brand">Hola {{nombre}}</h2><p><strong>Oferta especial</strong> <a href="https://example.com/oferta?a=1&amp;b=2">Reserva tu lugar</a></p><p>https://example.org/catalogo</p>',css:'.brand{color:#1256ed}',preheader:'Un mensaje para ti',action_label:'Reservar ahora'};
 try{
  await query('insert into businesses(id,name,slug,plan_code,settings) values ($1,$2,$3,$4,$5::jsonb),($6,$7,$8,$4,$5::jsonb)',[a,'QA Mail A','qa-mail-'+a,'SCALE',JSON.stringify({communication_sender_email:'equipo@example.test',communication_sender_name:'QA Mail'}),b,'QA Mail B','qa-mail-'+b]);
  await query("insert into app_users(id,business_id,email,password_hash,full_name,role) values ($1,$2,$3,'not-a-real-login','QA Editor','BUSINESS_OWNER')",[user,a,user+'@example.test']);
  const payload={name:'Promoción QA',subject:'Hola {{nombre}}',email_content,action_url:'https://example.com/reservar'};
  let {template}=await templates.create(a,user,payload);assert.equal((await templates.list(a)).templates.length,1);assert.equal((await templates.list(b)).templates.length,0);
  await assert.rejects(()=>templates.update(b,user,template.id,{...payload,revision:1}),/no está disponible/);
  await assert.rejects(()=>templates.remove(b,template.id),/no encontrada/);
  ({template}=await templates.update(a,user,template.id,{...payload,name:'Versión 2',revision:1}));assert.equal(template.revision,2);
  await assert.rejects(()=>templates.update(a,user,template.id,{...payload,revision:1}),/cambió/);
  const created=await service.createBusinessCommunication(a,user,{title:'Correo QA',communication_type:'EMAIL',status:'DRAFT',subject:payload.subject,metadata:{email_content},action_url:payload.action_url});const id=created.communication.id;
  assert.match(created.communication.email_body,/Reserva tu lugar/);assert.match(created.communication.metadata.email_content.html,/<strong>/);
  const edited=await service.updateBusinessCommunication(a,user,id,{title:'Correo QA editado',metadata:{email_content:{...email_content,action_label:'Conocer la oferta'}}});assert.equal(edited.communication.metadata.email_content.action_label,'Conocer la oferta');
  const detail=await service.getBusinessCommunication(a,id);assert.equal(detail.communication.metadata.email_content.css,'.brand{color:#1256ed}');
  await assert.rejects(()=>service.getBusinessCommunication(b,id),/no encontrada/i);
  const refs=[{source_id:randomUUID(),source_type:'DIRECT_EMAIL',recipient_email:'ana@example.test',recipient_name:'Ana Pérez'}],key=randomUUID();
  const result=await service.sendBusinessCommunication(a,user,id,refs,true,'owner@example.test',key);assert.equal(result.results.sent,1);assert.equal(captured.length,1);
  assert.match(captured[0].html,/Hola Ana/);assert.match(captured[0].html,/<strong>Oferta especial<\/strong>/);assert.match(captured[0].html,/href="https:\/\/example.com\/oferta\?a=1&amp;b=2"/);assert.match(captured[0].html,/Conocer la oferta/);assert.match(captured[0].html,/color:#1256ed/);assert.match(captured[0].text,/https:\/\/example.com\/oferta/);assert.ok(captured[0].headers['List-Unsubscribe']);
  await service.sendBusinessCommunication(a,user,id,refs,true,'owner@example.test',key);assert.equal(captured.length,1,'idempotent replay does not send twice');
  await templates.remove(a,template.id);assert.equal((await templates.list(a)).templates.length,0);assert.equal((await service.getBusinessCommunication(a,id)).communication.id,id);
  assert.equal((await query("select relrowsecurity from pg_class where oid='public.business_email_templates'::regclass")).rows[0].relrowsecurity,true);
 }finally{global.fetch=originalFetch;await query('delete from business_communications where business_id=any($1::uuid[])',[[a,b]]);await query('delete from business_email_templates where business_id=any($1::uuid[])',[[a,b]]);await query('delete from app_users where id=$1',[user]);await query('delete from businesses where id=any($1::uuid[])',[[a,b]]);await pool.end();}
});

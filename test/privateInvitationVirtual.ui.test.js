const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const html=fs.readFileSync(require.resolve('../activacion/index.html'),'utf8'),source=fs.readFileSync(require.resolve('../activacion/activation.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
const activation={activation_type:'PRIVATE_INVITATION',public_slug:'invitation-qa',title:'Encuentro de negocios',description:'Confirma tu asistencia',status:'active',active:true,category:'premium',business:{name:'Negocio QA'},capture_config:{collect_participant_data:true,custom_fields:[{key:'interest',label:'Tu interés',type:'text',required:true}]},interaction_config:{schedule:{mode:'FIXED_EVENT_DATE',fixed_date:'2026-12-15'},event:{modality:'VIRTUAL',time:'17:30',timezone:'America/Bogota',has_links:true}},visual_config:{},reward_config:{}};
test('full invitation UI keeps Customer optional, submits custom answers, reveals safe links and restores retry',async()=>{
 const d=new JSDOM(html,{url:'https://gosqori.com/activacion/invitation-qa?customer_invitation=11111111-1111-4111-a111-111111111111',runScripts:'outside-only'}),w=d.window,calls=[];let fail=true;
 w.QoriCustomerContextReady=Promise.resolve(true);
 w.fetch=async(path,options={})=>{calls.push({path,options});const completion=options.method==='POST';const data=completion?(fail?{message:'Intenta de nuevo'}:{rewarded:false,message:'Confirmado',invitation_access:{title:'Encuentro',date:'2026-12-15',meeting_url:'https://meet.google.com/qa',page_url:'https://example.test/material',page_label:'Material del encuentro'}}):{activation};return {ok:!completion||!fail,status:completion&&fail?503:200,text:async()=>JSON.stringify(data)};};
 try{
  w.eval(source);await tick();await tick();assert.equal(w.document.querySelector('#participantForm').classList.contains('hidden'),false);
  for(const [id,value] of Object.entries({participantName:'Laura',participantFirstSurname:'Ejemplo',participantPhone:'3001234567',participantEmail:'qa@example.test',participantDocument:'QA123'}))w.document.getElementById(id).value=value;
  const extra=w.document.querySelector('#activationCustomForm input');assert.ok(extra);assert.equal(extra.required,true);extra.value='Aprender';
  w.document.querySelector('#participantForm button').click();await tick();assert.ok(w.document.querySelector('#privateInvitationForm'));assert.equal(w.document.querySelector('a[href="https://meet.google.com/qa"]'),null);
  w.document.querySelector('#privateInvitationForm button').click();await tick();await tick();assert.equal(w.document.querySelector('#privateInvitationForm button').disabled,false);assert.match(w.document.querySelector('#privateInvitationForm button').textContent,/Confirmar fecha/);
  fail=false;w.document.querySelector('#privateInvitationForm button').click();await tick();await tick();
  const post=calls.filter(c=>c.options.method==='POST').at(-1);assert.equal(post.path,'/api/public/activations/invitation-qa/complete');assert.equal(JSON.parse(post.options.body).metadata.activation_form.responses.interest,'Aprender');
  const meeting=w.document.querySelector('a[href="https://meet.google.com/qa"]');assert.ok(meeting);assert.equal(meeting.target,'_blank');assert.match(meeting.rel,/noopener/);assert.match(w.document.querySelector('#ticketResult').textContent,/Tu invitación está lista/);
 }finally{w.close();}
});
test('creator and existing invitation editor round-trip optional event fields',()=>{
 const app=fs.readFileSync(require.resolve('../empresa/js/app.js'),'utf8');
 const helpers=app.slice(app.indexOf('function readInvitationEvent('),app.indexOf('function updatePrivateInvitationScheduleFields('));
 const d=new JSDOM('<form></form>',{runScripts:'outside-only'}),w=d.window;
 try {w.eval(helpers);for(const prefix of ['privateInvitation','editInvitation']){
  const form=w.document.querySelector('form');form.innerHTML=w.invitationEventFields(prefix);
  assert.equal(form.querySelectorAll('[required]').length,0);
  form.querySelector('#'+prefix+'ModalityInput').value='VIRTUAL';form.querySelector('#'+prefix+'MeetingUrlInput').value='https://meet.google.com/test';
  const event=w.readInvitationEvent(w.document,prefix);assert.equal(event.modality,'VIRTUAL');assert.equal(event.meeting_url,'https://meet.google.com/test');assert.equal(event.page_url,'');
  form.querySelector('#'+prefix+'MeetingUrlInput').value='';assert.equal(w.readInvitationEvent(w.document,prefix).meeting_url,'');
 }}finally{w.close();}
});

const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const cards=[{id:'polli',business_id:'rey',business_name:'Rey del sabor',title:'POLLIPUNTOS',kind:'STAMP',stamps:5,goal:12,status:'ACTIVE'},{id:'ali',business_id:'rey',business_name:'Rey del sabor',title:'ALIPUNTOS',kind:'STAMP',stamps:7,goal:12,status:'ACTIVE'}];
const load=(w,name)=>w.eval(fs.readFileSync(path.join(__dirname,'../customer-web',name),'utf8'));
function setup(hash='#businesses'){
 const w=new JSDOM('<div id="app"></div><div id="announcement"></div><main></main>',{url:'https://example.test/customer/'+hash,runScripts:'outside-only'}).window;
 for(const name of ['wallet-model.js','business-portals.js'])load(w,name);
 return {w,host:w.document.querySelector('main')};
}
async function settle(check){for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,5));}throw Error('UI did not settle');}
test('existing stamp programs are visible and openable without a portal subscription',async()=>{
 const {w,host}=setup(),opened=[],calls=[];
 try{
  await w.QoriBusinessPortals.render(host,{cards,request:async p=>{calls.push(p);return {businesses:[]};},openCard:(...args)=>opened.push(args)},'businesses');
  assert.equal(host.querySelectorAll('[data-benefit-business]').length,1);
  assert.match(host.textContent,/POLLIPUNTOS.*5 de 12 sellos/s);assert.match(host.textContent,/ALIPUNTOS.*7 de 12 sellos/s);
  assert.doesNotMatch(host.textContent,/Tu primer negocio empieza/);
  host.querySelectorAll('[data-owned-card]').forEach(b=>b.click());
  assert.deepEqual(opened,[['STAMP','polli'],['STAMP','ali']]);assert.deepEqual(calls,['/portals']);
 }finally{w.close();}
});
test('paused or unpublished portals do not hide already owned cards, history or same-name businesses',async()=>{
 const {w,host}=setup();try{
  await w.QoriBusinessPortals.render(host,{cards:[...cards,{...cards[0],id:'old',business_id:'other',status:'EXPIRED'}],request:async()=>({businesses:[{id:'rey',slug:'rey',name:'Rey del sabor',membership_state:'LEFT',published:false}]}),openCard(){}},'businesses');
  assert.equal(host.querySelectorAll('[data-benefit-business]').length,2);assert.equal(host.querySelectorAll('[data-owned-card]').length,3);assert.match(host.querySelector('[data-owned-card="old"]').textContent,/Vencida/);
 }finally{w.close();}
});
test('owned-card labels are escaped and empty accounts retain onboarding',async()=>{
 const {w,host}=setup();try{
  await w.QoriBusinessPortals.render(host,{cards:[{...cards[0],business_name:'<img src=x>',title:'<script>bad</script>'}],request:async()=>({businesses:[]})},'businesses');
  assert.equal(host.querySelector('img,script'),null);assert.match(host.textContent,/<script>bad<\/script>/);
  await w.QoriBusinessPortals.render(host,{cards:[],request:async()=>({businesses:[]})},'businesses');assert.equal(host.querySelector('[data-owned-card]'),null);assert.match(host.textContent,/Tu primer negocio empieza/);
 }finally{w.close();}
});
test('a detached business screen ignores late responses',async()=>{
 const {w,host}=setup();try{
  let resolve;const pending=w.QoriBusinessPortals.render(host,{cards,request:()=>new Promise(r=>resolve=r)},'businesses');host.remove();resolve({businesses:[]});await pending;assert.equal(host.querySelector('[data-owned-card]'),null);
 }finally{w.close();}
});
function shell(w,{books=[],signedIn=true}={}){
 const account={id:'customer',full_name:'Cliente QA',declared_document_key:'qa123',finance_setup_state:'PENDING'};
 w.setInterval=()=>0;w.HTMLElement.prototype.scrollIntoView=function(){};
 w.QoriAccounting={selector(){}};w.QoriNotifications={stop(){},watch(){}};
 w.QoriAuthAccess={render(app,ctx){app.innerHTML='<button id="login">Entrar</button>';app.querySelector('button').onclick=()=>{signedIn=true;return ctx.enter(account);};}};
 w.fetch=async url=>({ok:signedIn,status:signedIn?200:401,headers:new Map(),json:async()=>!signedIn?{error:{message:'Inicia sesión'}}:url.endsWith('/me')?{account}:url.endsWith('/finance-books')?{books}:url.endsWith('/relationships')?{relationships:[]}:url.endsWith('/portals')?{businesses:[]}:{cards,purchased_gifts:[],pending_invitations:0,pending_benefits:[]}});
 for(const name of ['session-guard.js','business-wallet.js','app.js'])load(w,name);
}
test('Mis tarjetas is visible in navigation and works before finance setup',async()=>{
 const {w,host}=setup('#wallet');host.remove();try{
  shell(w);await settle(()=>w.document.querySelector('#cardGroups [data-id="polli"]'));
  assert.ok(w.document.querySelector('nav a[href="#wallet"][aria-current="page"]'));
  assert.match(w.document.querySelector('#cardGroups').textContent,/7 \/ 12 sellos/);assert.doesNotMatch(w.document.body.textContent,/No pudimos cargar tus contabilidades/);
 }finally{w.close();}
});
test('a direct wallet link returns to the cards after login',async()=>{
 const {w,host}=setup('#wallet');host.remove();try{
  shell(w,{signedIn:false});await settle(()=>w.document.querySelector('#login'));await w.document.querySelector('#login').onclick();await settle(()=>w.document.querySelector('#cardGroups'));
  assert.equal(w.location.hash,'#wallet');assert.match(w.document.querySelector('#cardGroups').textContent,/POLLIPUNTOS/);
 }finally{w.close();}
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const source=fs.readFileSync('empresa/js/app.js','utf8');
const html=fs.readFileSync('empresa/index.html','utf8');
const listener=source.slice(source.indexOf('logoutButton.addEventListener("click", async () => {'),source.indexOf('const MANUAL_PORTAL_REFRESH_SELECTOR'));
function setup(support,fail=false){
 const button=html.match(/<button[^>]+id="logoutButton"[^>]*>[\s\S]*?<\/button>/)[0];
 const dom=new JSDOM(button),events=[];
 let handler;
 const logoutButton=dom.window.document.getElementById('logoutButton');
 const original=logoutButton.addEventListener.bind(logoutButton);
 logoutButton.addEventListener=(name,fn)=>{handler=fn;original(name,fn);};
 vm.runInNewContext(listener,{
  logoutButton,SUPPORT_MODE:support,
  window:{QoriAgendaPush:{deactivate:async()=>events.push('push-unsubscribed')},location:{pathname:'/empresa/',replace:path=>events.push(path)}},
  endSupportSession:async()=>{events.push('support-revoked');if(fail)throw Error('Reintenta el cierre');},
  stopValidatorScanner:()=>events.push('scanner-stopped'),resetQrBatchProgress:()=>{},
  clearSession:()=>events.push('session-cleared'),showFeedback:message=>events.push(message),
 });
 return {dom,events,handler,logoutButton};
}
test('phone header exposes one clearly named session-exit button using the existing logout handler',async()=>{
 const {dom,events,handler,logoutButton}=setup(false);
 assert.equal(logoutButton.textContent,'Cerrar sesión');
 assert.equal(logoutButton.type,'button');assert.equal(logoutButton.hidden,false);
 assert.equal((html.match(/id="logoutButton"/g)||[]).length,1);
 await handler();
 assert.deepEqual(events,['push-unsubscribed','scanner-stopped','session-cleared','/empresa/']);dom.window.close();
});
test('the same logout button finishes support without clearing the regular sessions',async()=>{
 const {dom,events,handler}=setup(true);await handler();assert.deepEqual(events,['support-revoked']);dom.window.close();
});
test('a failed support exit stays open and reports the error for retry',async()=>{
 const {dom,events,handler}=setup(true,true);await handler();assert.deepEqual(events,['support-revoked','Reintenta el cierre']);dom.window.close();
});

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
function setup(t,hash=''){
  const dom=new JSDOM(fs.readFileSync('admin/index.html','utf8'),{url:'https://qori.test/admin/'+hash,runScripts:'outside-only'});
  t.after(()=>dom.window.close());
  const w=dom.window;w.scrollTo=()=>{};let loads=0;
  w.QoriCommercial={openTab:async key=>w.QoriAdminWorkspace.revealCommercial(key)};
  w.eval(fs.readFileSync('admin/js/workspace.js','utf8'));
  const configure=(role='QORI_SUPERADMIN',loadLegacy=async()=>{loads++;})=>w.QoriAdminWorkspace.configure({user:{id:role,role},loadLegacy});
  configure();
  return {w,configure,get loads(){return loads;},api:w.QoriAdminWorkspace,visible:()=>[...w.document.querySelectorAll('.admin-view')].filter(el=>!el.hidden).map(el=>el.dataset.view)};
}
test('one workspace at a time, persistent form state and shared client selector',async t=>{
  const h=setup(t);await h.api.restore();assert.deepEqual(h.visible(),['overview']);
  await h.api.open('newBusiness');h.w.document.getElementById('businessName').value='Negocio en edición';
  await h.api.open('accounts');assert.deepEqual(h.visible(),['accounts']);
  await h.api.open('newBusiness');assert.equal(h.w.document.getElementById('businessName').value,'Negocio en edición');assert.equal(h.loads,1);
  await h.api.open('service');assert.equal(h.w.document.getElementById('adminClientContext').hidden,false);
  assert.equal(h.w.document.querySelectorAll('#businessFilter').length,1);
  await h.api.open('newBusiness');assert.equal(h.w.document.getElementById('adminClientContext').hidden,true);
});
test('direct links survive commercial bootstrap and history restores the active section',async t=>{
  const h=setup(t,'#admin/accounts');h.api.commercialChanged('overview');await h.api.restore();assert.deepEqual(h.visible(),['accounts']);
  await h.api.open('reports');assert.equal(h.w.location.hash,'#admin/reports');
  h.w.history.replaceState(null,'','#clientes');h.w.dispatchEvent(new h.w.HashChangeEvent('hashchange'));await new Promise(r=>setImmediate(r));
  assert.deepEqual(h.visible(),['newBusiness']);
});
test('menu search, keyboard close and role changes preserve authorization boundaries',async t=>{
  const h=setup(t);h.w.document.getElementById('adminMenuButton').click();assert.equal(h.w.document.getElementById('adminMenuButton').getAttribute('aria-expanded'),'true');
  h.w.document.dispatchEvent(new h.w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(h.w.document.getElementById('adminMenuButton').getAttribute('aria-expanded'),'false');
  const search=h.w.document.getElementById('adminMenuSearch');search.value='campana';search.dispatchEvent(new h.w.Event('input'));
  assert.ok([...h.w.document.querySelectorAll('#adminNavigationItems button:not([hidden])')].every(b=>/campa/i.test(b.textContent)));
  h.api.clear();h.configure('QORI_SELLER');await h.api.open('accounts');assert.deepEqual(h.visible(),['overview']);
  assert.equal(h.w.document.querySelector('#adminNavigationItems [data-admin-view="accounts"]'),null);
  assert.equal(h.w.document.getElementById('adminNewBusiness').hidden,true);
});
test('a failed load can be retried and switching views while loading does not jump back',async t=>{
  const h=setup(t);let reject,resolve;h.configure('QORI_SUPERADMIN',()=>new Promise((a,b)=>{resolve=a;reject=b;}));
  const pending=h.api.open('reports');await h.api.open('accounts');reject(new Error('Sin conexión'));await pending;assert.deepEqual(h.visible(),['accounts']);
  const retry=h.api.open('reports');resolve();await retry;assert.deepEqual(h.visible(),['reports']);
  assert.equal(h.w.document.getElementById('adminWorkspaceNotice').textContent,'');
});

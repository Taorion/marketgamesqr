const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'qori-web/index.html'),'utf8'),script=fs.readFileSync(path.join(root,'qori-web/js/home-interactive.js'),'utf8');
function fixture(t,url='https://gosqori.com/'){
 const dom=new JSDOM(html,{url,runScripts:'outside-only',pretendToBeVisual:true});t.after(()=>dom.window.close());
 const w=dom.window;w.matchMedia=()=>({matches:true,addEventListener(){}});w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 w.fetch=async()=>{throw Error('Unexpected network request');};w.eval(script);return w;
}
test('four sections retain tools, brand, consents, resources and real entry points',t=>{
 const d=fixture(t).document;assert.equal(d.querySelectorAll('main > section').length,4);assert.equal(d.querySelectorAll('h1').length,1);
 for(const href of ['/pense-en-ti/','/paquetes/','/empresa/','/seller/','/qori-customer/','/academia-vendedores/','/cultivar-ventas/'])assert.ok(d.querySelector(`a[href="${href}"]`),href);
 for(const a of d.querySelectorAll('a[href^="#"]'))assert.ok(d.getElementById(a.getAttribute('href').slice(1)));
 for(const key of ['terms_accepted','privacy_accepted'])assert.equal(d.querySelector(`[name="${key}"]`).required,true);
 assert.match(d.querySelector('.qx-hero').textContent,/clientes, productos, ventas y proveedores/);
});
test('all six tools support circular arrows, keyboard navigation and contextual detail',t=>{
 const w=fixture(t),d=w.document,tabs=[...d.querySelectorAll('[data-tool]')];assert.equal(tabs.length,6);
 for(const tab of tabs){tab.click();assert.equal(d.querySelectorAll('.qx-slide:not([hidden])').length,1);assert.equal(d.getElementById(tab.getAttribute('aria-controls')).hidden,false);assert.equal(tab.tabIndex,0);}
 d.querySelector('[data-tool-direction="1"]').click();assert.equal(tabs[0].getAttribute('aria-selected'),'true');
 const key=(node,key)=>node.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
 tabs[0].focus();key(tabs[0],'ArrowLeft');assert.equal(d.activeElement,tabs[5]);key(tabs[5],'Home');assert.equal(d.activeElement,tabs[0]);key(tabs[0],'End');assert.equal(d.activeElement,tabs[5]);
 d.querySelector('[data-tool-detail="5"]').click();assert.equal(d.getElementById('qxToolDetail').open,true);assert.match(d.getElementById('qxDetailNote').textContent,/datos registrados/);d.getElementById('qxToolDetail').close();assert.equal(tabs[5].getAttribute('aria-selected'),'true');
});
test('four business scenarios each have four steps; manual selection stops playback',t=>{
 const w=fixture(t),d=w.document,select=d.getElementById('qxBusinessType');
 for(let business=0;business<4;business++){select.value=String(business);select.dispatchEvent(new w.Event('change'));for(const tab of d.querySelectorAll('[data-step]')){tab.click();assert.equal(d.querySelectorAll('[data-step][aria-selected="true"]').length,1);assert.equal(d.getElementById('qxStepTitle').textContent,tab.querySelector('strong').textContent);assert.ok(d.getElementById('qxStepText').textContent.length>20);}}
 d.getElementById('qxPlayJourney').click();assert.equal(d.getElementById('qxPlayJourney').getAttribute('aria-pressed'),'true');d.querySelector('[data-step="1"]').click();assert.equal(d.getElementById('qxPlayJourney').getAttribute('aria-pressed'),'false');
});
test('menu transitions to details, returns focus and supports existing deep links',t=>{
 const w=fixture(t),d=w.document,toggle=d.getElementById('qxMenuToggle');toggle.focus();toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'true');
 const button=d.querySelector('#qxMenu [data-method="0"]');button.focus();button.click();assert.equal(d.getElementById('qxMenu').open,false);assert.equal(d.getElementById('qxMethod').open,true);
 for(const tab of d.querySelectorAll('[data-method-tab]')){tab.click();assert.equal(d.querySelectorAll('.qx-method-panel:not([hidden])').length,1);}
 d.getElementById('qxMethod').close();assert.equal(d.activeElement,toggle);assert.equal(d.body.classList.contains('qx-dialog-open'),false);
 w.location.hash='#filosofia';w.dispatchEvent(new w.HashChangeEvent('hashchange'));assert.equal(d.getElementById('qxMethod').open,true);assert.equal(d.getElementById('qxMethodPanel0').hidden,false);
});
test('contact failures preserve inputs and repeated submissions do not send twice',async t=>{
 const w=fixture(t),d=w.document,form=d.getElementById('contact-form');let resolve,calls=0;
 w.fetch=()=>{calls++;return new Promise(r=>resolve=r);};form.elements.name.value='Ana';form.elements.email.value='ana@example.test';form.elements.message.value='Quiero conocer Qori';form.elements.terms_accepted.checked=true;form.elements.privacy_accepted.checked=true;
 form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(calls,1);
 resolve({ok:false,json:async()=>({error:{message:'Revisa el correo de contacto.'}})});await new Promise(r=>setImmediate(r));assert.equal(form.elements.name.value,'Ana');assert.match(d.getElementById('contact-form-status').textContent,/Revisa el correo/);assert.equal(form.querySelector('[type="submit"]').disabled,false);
 w.fetch=async()=>({ok:true,json:async()=>({message:'Enviado'})});form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setImmediate(r));assert.equal(form.elements.name.value,'');assert.equal(d.getElementById('contact-form-status').dataset.state,'success');
});
test('referrals survive free-program and plan links even with blocked storage',t=>{
 const w=fixture(t,'https://gosqori.com/?advisor=seller-qa&prospect_ref=prospect-qa');Object.defineProperty(w,'localStorage',{get(){throw Error('Storage blocked');}});
 w.eval(fs.readFileSync(path.join(root,'qori-web/js/seller-referral.js'),'utf8'));w.QoriReferral.decorate();
 for(const a of w.document.querySelectorAll('a[href*="pense-en-ti"]')){const u=new URL(a.href);assert.equal(u.searchParams.get('seller'),'seller-qa');assert.equal(u.searchParams.get('prospect_ref'),'prospect-qa');}
 for(const a of w.document.querySelectorAll('a[href*="paquetes"]'))assert.equal(new URL(a.href).searchParams.get('advisor'),'seller-qa');
});

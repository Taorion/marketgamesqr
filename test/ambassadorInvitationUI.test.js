const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const policy=require('../backend/src/services/sellerCommissionPolicy').publicPolicy();
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function fixture({vet=false,fetcher}={}) {
  const path='/embajadores/'+(vet?'veterinario/':'');
  const dom=new JSDOM(fs.readFileSync('qori-web'+path+'index.html','utf8'),{url:'https://gosqori.com'+path,runScripts:'outside-only'});
  dom.window.fetch=fetcher|| (async(url,options)=>{assert.equal(url,'/api/seller/terms');assert.equal(options.method,undefined);return {ok:true,json:async()=>({commission_policy:policy})};});
  dom.window.eval(fs.readFileSync('qori-web/embajadores/experience.js','utf8'));
  await tick();return dom.window;
}
test('invitation variants support accessible selection, guided steps and correct sector defaults',async()=>{
  for(const vet of [false,true]){const w=await fixture({vet});try{
    const d=w.document;
    assert.equal(d.querySelector('[data-case][aria-selected=true]').dataset.case,vet?'pets':'retail');
    for(const selector of ['[data-product]','[data-case]','[data-step]']){
      const tabs=[...d.querySelectorAll(selector)];tabs[0].focus();
      tabs[0].dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));
      assert.equal(d.activeElement,tabs.at(-1));assert.equal(tabs.at(-1).getAttribute('aria-selected'),'true');
      assert.equal(tabs.filter(t=>t.tabIndex===0).length,1);
      for(const tab of tabs){tab.click();assert.equal(d.getElementById(tab.getAttribute('aria-controls')).getAttribute('aria-labelledby'),tab.id);}
    }
    assert.equal(d.querySelector('#nextStep').disabled,true);d.querySelector('[data-step="0"]').click();assert.equal(d.querySelector('#previousStep').disabled,true);d.querySelector('#nextStep').click();assert.equal(d.querySelector('#stepPosition').textContent,'2 de 5');
    d.querySelector('#menuToggle').click();d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(d.querySelector('#menuToggle').getAttribute('aria-expanded'),'false');
    assert.equal(d.querySelector('.adhesion a.button').getAttribute('href'),'/seller/#postular');
  }finally{w.close();}}
});
test('all plan scenarios use current policy and invalid quantities remove the estimate',async()=>{
 const w=await fixture();try{const d=w.document,count=d.querySelector('#commissionCount'),select=d.querySelector('#commissionPlan');
  count.value='7';count.dispatchEvent(new w.Event('input'));
  for(const plan of policy.plans){select.value=plan.code;select.dispatchEvent(new w.Event('change'));assert.equal(d.querySelectorAll('#commissionMonths article').length,6);assert.equal(Number(d.querySelector('#commissionStatus strong').textContent.replace(/\D/g,'')),7*plan.reference_total_cop);}
  for(const value of ['','0','-1','1.5','101']){count.value=value;count.dispatchEvent(new w.Event('input'));assert.equal(d.querySelectorAll('#commissionMonths article').length,0);assert.equal(count.getAttribute('aria-invalid'),'true');}
 }finally{w.close();}
});
test('failed and malformed policies expose retry without stale estimates and recover',async()=>{
 let payload=null;const w=await fixture({fetcher:async()=>({ok:payload!==null,json:async()=>payload})});try{const d=w.document;
  assert.equal(d.querySelector('#commissionRetry').hidden,false);assert.equal(d.querySelector('#commissionPlan').disabled,true);
  payload={commission_policy:{...policy,plans:[{...policy.plans[0],months:[]}]}};d.querySelector('#commissionRetry').click();await tick();assert.equal(d.querySelectorAll('#commissionMonths article').length,0);assert.equal(d.querySelector('#commissionRetry').hidden,false);
  payload={commission_policy:policy};d.querySelector('#commissionRetry').click();await tick();assert.equal(d.querySelectorAll('#commissionMonths article').length,6);assert.equal(d.querySelector('#commissionPlan').disabled,false);
 }finally{w.close();}
});
test('plan labels are rendered as text even when supplied by the API',async()=>{
 const name='<img src=x onerror="window.injected=true">';const w=await fixture({fetcher:async()=>({ok:true,json:async()=>({commission_policy:{...policy,plans:[{...policy.plans[0],name}]}})})});
 try{assert.equal(w.document.querySelector('#commissionStatus img'),null);assert(w.document.querySelector('#commissionStatus').textContent.includes(name));assert.equal(w.injected,undefined);}finally{w.close();}
});
test('sharing preserves the variant, offers manual copy on failure and respects cancellation',async()=>{
 for(const vet of [false,true]){const w=await fixture({vet});try{const d=w.document;
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async()=>{throw Error('Unavailable');}}});await d.querySelector('#shareInvitation').onclick();assert.equal(d.querySelector('#copyFallback').hidden,false);assert.equal(d.querySelector('#invitationLink').value,'https://gosqori.com/embajadores/'+(vet?'veterinario/':''));
  w.navigator.share=async()=>{const e=Error('Cancelled');e.name='AbortError';throw e;};await d.querySelector('#shareInvitation').onclick();assert.equal(d.querySelector('#copyFallback').hidden,true);assert.equal(d.querySelector('#shareStatus').textContent,'');assert.equal(d.querySelector('#shareInvitation').disabled,false);
 }finally{w.close();}}
});

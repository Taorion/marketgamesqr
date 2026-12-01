const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const {PLAN_CATALOG}=require('../backend/src/services/subscriptionService');
const source=fs.readFileSync('empresa/js/app.js','utf8'),html=fs.readFileSync('empresa/index.html','utf8');
function fn(name){const start=source.indexOf('function '+name+'(');assert.ok(start>=0,name);return source.slice(start,source.indexOf('\n}',start)+2);}
test('Every published game selector is enabled and has no upgrade badge on every plan',()=>{
 const picker=html.match(/<div class="full activation-type-picker"[\s\S]*?<input id="activationTypeInput"/)[0];
 const w=new JSDOM(picker,{runScripts:'outside-only'}).window;
 try{
  w.activationTypePicker=w.document.querySelector('.activation-type-picker');w.planTierBadges={GROWTH:{label:'Escala'},PRO:{label:'Expande'}};
  w.eval(['normalizePlanTierCode','interactiveTypeForLegacyType','requiredPlanForActivationType','applyFeatureTierBadge','allowedInteractiveActivationTypes','isActivationTypeAllowedByPlan','syncActivationTypeAccess'].map(fn).join('\n'));
  for(const plan of Object.values(PLAN_CATALOG)){
   w.currentPlan=()=>plan;w.syncActivationTypeAccess();
   const buttons=[...w.document.querySelectorAll('[data-activation-type]')];assert.equal(buttons.length,20);
   for(const button of buttons){assert.equal(button.getAttribute('aria-disabled'),'false',plan.code+' '+button.dataset.activationType);assert.equal(button.classList.contains('plan-locked'),false);assert.equal(button.querySelector('.feature-tier-badge'),null);}
  }
 }finally{w.close();}
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

test('public activations retain appearance but never reveal the private editor snapshot', () => {
  const source = read('backend/src/services/interactiveActivationService.js');
  const start = source.indexOf('function publicActivation(');
  const end = source.indexOf('\nfunction redactScratchRewardConfig',start);
  const scope = { mapActivation: row => ({...row}), brandStyle: () => ({}), invitationPolicy: {publicInteraction: (_,config)=>config},mapScoreRule:rule=>rule,mapTouchZone:zone=>zone };
  vm.createContext(scope);
  vm.runInContext(source.slice(start,end),scope);
  const row = {status:'active',activation_type:'TRIVIA',visual_config:{appearance:{primary:'#123456'},builder_draft:{fields:[{id:'answer',value:'secret answer'}]}}};
  const result = scope.publicActivation(row);
  assert.equal(result.visual_config.appearance.primary,'#123456');
  assert.equal(Object.hasOwn(result.visual_config,'builder_draft'),false);
  assert.equal(row.visual_config.builder_draft.fields[0].value,'secret answer');
});

test('preview API paths are blocked before fetch and cannot publish or register a participant', async () => {
  const source = read('activacion/activation.js');
  const start = source.indexOf('async function api('),end=source.indexOf('\nfunction ',start);
  let calls=0;
  const scope={activationStudioPreview:true,fetch:()=>{calls++;}};
  vm.createContext(scope);vm.runInContext(source.slice(start,end),scope);
  for(const endpoint of ['participants','complete','summit','chase']) {
    await assert.rejects(scope.api('/api/public/activations/test/'+endpoint,{method:'POST'}),/Vista previa/);
  }
  assert.equal(calls,0);
});

test('all canonical catalog cards have an actual experience thumbnail', () => {
  const html=read('empresa/index.html');
  const picker=html.slice(html.indexOf('id="activationTypePicker"'),html.indexOf('id="activationTypeInput"'));
  const types=[...picker.matchAll(/data-activation-type="([A-Z_]+)"/g)].map(match=>match[1]);
  assert.equal(types.length,20);
  for(const type of types) assert.ok(fs.statSync(path.join(root,'empresa/img/activation-studio',type+'.jpg')).size>1000,type);
});

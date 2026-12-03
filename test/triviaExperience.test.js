const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(path.join(__dirname, '../activacion/activation.js'), 'utf8');
function section(start, end) { return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))); }
function setup(questions) {
  const dom = new JSDOM('<main id="body"></main><span id="progress"></span>');
  const context = { document:dom.window.document, currentActivation:{activation_type:'TRIVIA_QUIZ',questions},
    experienceBody:dom.window.document.getElementById('body'), progressLabel:dom.window.document.getElementById('progress'),
    setProgress:()=>{}, escapeHtml:value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) };
  vm.createContext(context);
  vm.runInContext(section('function isTriviaExperience()', 'function renderQuestionExperience()') + section('function collectAnswers()', 'function renderChoiceExperience()'), context);
  return context;
}
test('trivia keeps answer values, escapes business content and gives questions accessible names',()=>{
  const q={id:'q1',question_text:'¿Café <especial>?',required:true,options:[{value:0,label:'Sin azúcar'},{value:'B',label:'<img src=x onerror=alert(1)>'}]};
  const c=setup([q]);c.experienceBody.innerHTML=c.renderTriviaQuestion(q,0);
  const radio=c.experienceBody.querySelector('input');
  assert.equal(radio.value,'0');assert.equal(radio.required,true);
  assert.equal(c.experienceBody.querySelector('img'),null);
  assert.equal(c.experienceBody.querySelector('.answer-text').textContent,'Sin azúcar');
  const group=c.experienceBody.querySelector('[role=group]');
  assert.equal(c.document.getElementById(group.getAttribute('aria-labelledby')).textContent,'¿Café <especial>?');
});
test('changing an answer keeps one selection, submits its key and updates progress',()=>{
  const q={id:'q1',question_text:'Elige',required:true,options:{A:'Primera opción',B:'Segunda opción'}};
  const c=setup([q]);c.experienceBody.innerHTML=c.renderTriviaQuestion(q,0);
  const inputs=c.experienceBody.querySelectorAll('input');inputs[0].checked=true;inputs[1].checked=true;c.updateQuestionProgress();
  assert.equal(c.experienceBody.querySelectorAll('input:checked').length,1);
  assert.equal(c.collectAnswers().q1,'B');assert.equal(c.progressLabel.textContent,'1 de 1 preguntas respondidas');
  assert.equal(c.experienceBody.querySelector('.trivia-answer-state').textContent,'Respondida');
  assert.equal(c.experienceBody.querySelectorAll('.is-selected').length,1);
});
test('plain options and multiple selections retain their values',()=>{
  const q={id:'q1',question_text:'Elige',question_type:'MULTIPLE_CHOICE',options:['Café','Té']};
  const c=setup([q]);c.experienceBody.innerHTML=c.renderTriviaQuestion(q,0);
  c.experienceBody.querySelectorAll('input').forEach(input=>{input.checked=true;});
  assert.deepEqual(Array.from(c.collectAnswers().q1),['Café','Té']);
});
test('a pending submission cannot be duplicated and a failed request restores the original action',async()=>{
  let rejectRequest,calls=0;
  const button={disabled:false,textContent:'Enviar respuestas y ver resultado'};
  const c={activationStudioPreview:false,experienceBody:{querySelector:()=>button},isTriviaExperience:()=>true,
    currentActivation:{activation_type:'TRIVIA_QUIZ',public_slug:'test'},participantPayload:()=>({}),
    window:{location:{href:'http://localhost/qa'}},navigator:{userAgent:'QA'},setStatus:()=>{},
    api:()=>{calls++;return new Promise((resolve,reject)=>{rejectRequest=reject;});}};
  vm.createContext(c);vm.runInContext(section('async function completeActivation(', 'async function renderResult('),c);
  const first=c.completeActivation({answers:{q1:'A'}});await c.completeActivation({answers:{q1:'A'}});
  assert.equal(calls,1);assert.equal(button.disabled,true);
  rejectRequest(new Error('Conexión interrumpida'));await first;
  assert.equal(button.disabled,false);assert.equal(button.textContent,'Enviar respuestas y ver resultado');
});

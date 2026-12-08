const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),{JSDOM}=require('jsdom');
const source=name=>fs.readFileSync('customer-web/'+name,'utf8');
const settle=()=>new Promise(resolve=>setTimeout(resolve,10));
function windowFor(path='/customer/') {return new JSDOM('<main id="app"></main><div id="resetContent"></div>',{url:'https://example.test'+path,runScripts:'outside-only'}).window;}
function submit(w,id){w.document.querySelector(id).dispatchEvent(new w.SubmitEvent('submit',{bubbles:true,cancelable:true}));}
test('forgot password asks only for email; sending never opens password or code fields',async()=>{
 const w=windowFor(),calls=[],ctx={state:{authMode:'login',email:''},brand:()=>'',request:async(path,body)=>{calls.push({path,body});return path==='/auth/options'?{providers:[]}:{message:'Si el correo pertenece a una cuenta, recibirás un enlace.'};}};
 try{w.eval(source('auth-access.js'));w.QoriAuthAccess.render(w.document.querySelector('#app'),ctx);w.document.querySelector('[name=email]').value='buyer@example.test';w.document.querySelector('[data-auth-mode=reset]').click();
  assert.ok(w.document.querySelector('#passwordRecoveryForm'));assert.equal(w.document.querySelector('[name=password],[name=confirmation],[name=code]'),null);assert.equal(w.document.querySelector('[name=email]').value,'buyer@example.test');
  submit(w,'#passwordRecoveryForm');await settle();const sent=calls.filter(c=>c.path.includes('/reset/'));assert.equal(sent.length,1);assert.deepEqual(JSON.parse(JSON.stringify(sent[0].body)),{email:'buyer@example.test'});assert.equal(sent[0].path,'/auth/web/password/reset/request');assert.equal(ctx.state.challenge,null);assert.equal(w.document.querySelector('[name=password],[name=code]'),null);assert.match(w.document.querySelector('#recoveryStatus').textContent,/recibirás un enlace/);
  w.document.querySelector('[data-recovery-login]').click();assert.ok(w.document.querySelector('#passwordLoginForm'));w.document.querySelector('[data-auth-mode=signup]').click();assert.ok(w.document.querySelector('[name=password]'));assert.ok(w.document.querySelector('[name=confirmation]'));
 }finally{w.close();}
});
test('back to login ignores an outstanding recovery response',async()=>{
 const w=windowFor('/customer/#password-recovery');let resolve;const ctx={state:{authMode:'reset',email:'qa@example.test'},brand:()=>'',request:path=>path==='/auth/options'?Promise.resolve({providers:[]}):new Promise(r=>resolve=r)};
 try{w.eval(source('auth-access.js'));w.QoriAuthAccess.render(w.document.querySelector('#app'),ctx);submit(w,'#passwordRecoveryForm');w.document.querySelector('[data-recovery-login]').click();resolve({message:'Sent'});await settle();assert.ok(w.document.querySelector('#passwordLoginForm'));assert.equal(w.location.hash,'#login');assert.equal(w.document.querySelector('#recoveryStatus'),null);}finally{w.close();}
});
test('direct recovery route opens the email form with the real app bootstrap',async()=>{
 const w=windowFor('/customer/#password-recovery');
 try{w.fetch=async()=>({ok:false,status:401,headers:new w.Headers(),json:async()=>({error:{message:'Inicia sesión'}})});for(const name of ['session-guard.js','auth-access.js','app.js'])w.eval(source(name));await settle();assert.ok(w.document.querySelector('#passwordRecoveryForm'));assert.equal(w.document.querySelector('[name=password]'),null);}finally{w.close();}
});
test('missing or expired link never shows a password form',async()=>{
 for(const hash of ['', '#token='+ 'a'.repeat(43)]){const w=windowFor('/customer/reset-password.html'+hash),calls=[];try{w.fetch=async(url,options)=>{calls.push({url,options});return {ok:false,status:401,json:async()=>({error:{message:'Enlace vencido'}})};};w.eval(source('reset-password.js'));await settle();assert.equal(w.document.querySelector('form'),null);assert.equal(w.document.querySelector('a').getAttribute('href'),'/customer/#password-recovery');assert.equal(w.location.hash,'');assert.equal(calls.length,hash?1:0);}finally{w.close();}}
});
test('valid email link is inspected first, scrubbed from URL and usable only for the confirmed new password',async()=>{
 const token='b'.repeat(43),w=windowFor('/customer/reset-password.html#token='+token),calls=[];let verify;
 try{w.fetch=async(url,options)=>{calls.push({url,options,body:JSON.parse(options.body)});if(url.endsWith('/inspect'))await new Promise(r=>verify=r);return {ok:true,status:200,json:async()=>url.endsWith('/inspect')?{valid:true}:{message:'Inicia sesión con la nueva contraseña.'}};};
  w.eval(source('reset-password.js'));assert.equal(w.document.querySelector('form'),null);assert.equal(w.location.hash,'');assert.equal(w.localStorage.length,0);assert.equal(calls[0].body.token,token);verify();await settle();assert.ok(w.document.querySelector('#resetPasswordForm'));
  w.document.querySelector('[name=password]').value='Una clave segura nueva';w.document.querySelector('[name=confirmation]').value='Otra clave distinta';submit(w,'form');await settle();assert.equal(calls.length,1);assert.match(w.document.querySelector('#resetError').textContent,/no coinciden/);
  w.document.querySelector('[name=confirmation]').value='Una clave segura nueva';submit(w,'form');await settle();assert.equal(calls.length,2);assert.ok(calls[1].url.endsWith('/complete'));assert.equal(calls[1].body.token,token);assert.equal(calls[1].options.referrerPolicy,'no-referrer');assert.equal(calls[1].options.cache,'no-store');assert.match(w.document.body.textContent,/Contraseña actualizada/);assert.equal(w.document.querySelector('form'),null);assert.ok(!JSON.stringify(w.localStorage).includes(token));assert.equal(w.document.querySelector('a').getAttribute('href'),'/customer/#login');
 }finally{w.close();}
});
test('network verification failure is retryable without exposing the password form',async()=>{
 const w=windowFor('/customer/reset-password.html#token='+'c'.repeat(43));let count=0;
 try{w.fetch=async()=>{if(++count===1)throw new w.TypeError('offline');return {ok:true,status:200,json:async()=>({valid:true})};};w.eval(source('reset-password.js'));await settle();assert.equal(w.document.querySelector('form'),null);w.document.querySelector('[data-retry]').click();await settle();assert.ok(w.document.querySelector('#resetPasswordForm'));assert.equal(count,2);}finally{w.close();}
});

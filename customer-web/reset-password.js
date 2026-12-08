/* The email capability stays in memory, never in storage, query strings or referrers. */
(() => {
 'use strict';
 const host=document.getElementById('resetContent');
 let token=new URLSearchParams(location.hash.slice(1)).get('token')||'';
 history.replaceState(null,'',location.pathname);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function request(action,body){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{const response=await fetch('/api/customer/auth/web/password/reset/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-Qori-Web':'1'},body:JSON.stringify(body),signal:controller.signal});
   const result=await response.json();if(!response.ok)throw Object.assign(Error(result.error?.message||'No pudimos completar la operación.'),{status:response.status});return result;
  }catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.');throw e;}finally{clearTimeout(timer);}
 }
 function unavailable(message){token='';host.innerHTML='<h2>Necesitas un enlace válido</h2><p role="alert">'+esc(message)+'</p><a class="primary" href="/customer/#password-recovery">Solicitar un nuevo enlace</a><div class="auth-actions"><a href="/customer/#login">Volver a iniciar sesión</a></div>';}
 async function inspect(){
  if(!/^[A-Za-z0-9_-]{43}$/.test(token))return unavailable('Abre el enlace que enviamos a tu correo para crear la nueva contraseña.');
  host.innerHTML='<h2>Verificando tu enlace…</h2><p role="status">Espera un momento.</p>';
  try{await request('inspect',{token});render();}
  catch(e){if(e.status===400||e.status===401)return unavailable(e.message);host.innerHTML='<h2>No pudimos verificar el enlace</h2><p role="alert">'+esc(e.message)+'</p><button class="primary" data-retry>Reintentar</button>';host.querySelector('[data-retry]').onclick=inspect;}
 }
 function render(){
  host.innerHTML='<span class="pill">Correo verificado por el enlace</span><h2>Crea tu nueva contraseña</h2><p>Mínimo 12 caracteres. Puedes usar una frase fácil de recordar. Al guardar, se cerrarán las sesiones anteriores de esta cuenta.</p><form id="resetPasswordForm" class="stack"><label class="field">Nueva contraseña<span class="auth-password"><input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required><button class="quiet" type="button" data-show aria-label="Mostrar contraseña" aria-pressed="false">Ver</button></span></label><label class="field">Repite la contraseña<input name="confirmation" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><p id="resetError" class="error" role="alert" tabindex="-1"></p><button class="primary wide" type="submit">Guardar nueva contraseña</button></form>';
  host.querySelector('[data-show]').onclick=e=>{const input=host.querySelector('[name=password]'),visible=input.type==='password';input.type=visible?'text':'password';e.target.textContent=visible?'Ocultar':'Ver';e.target.setAttribute('aria-pressed',String(visible));e.target.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');};
  host.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type=submit]');if(button.disabled)return;const password=form.elements.password.value,confirmation=form.elements.confirmation.value;
   if(password!==confirmation){host.querySelector('#resetError').textContent='Las contraseñas no coinciden.';return;}
   button.disabled=true;host.querySelector('#resetError').textContent='';
   try{const result=await request('complete',{token,password,confirmation});token='';
    try{localStorage.setItem('qori-session-change',crypto.randomUUID());}catch{}
    navigator.serviceWorker?.controller?.postMessage({type:'QORI_SESSION_CHANGED'});
    host.innerHTML='<h2>Contraseña actualizada</h2><p role="status">'+esc(result.message)+'</p><a class="primary wide" href="/customer/#login">Iniciar sesión</a>';
   }catch(error){if(error.status===401)return unavailable(error.message);host.querySelector('#resetError').textContent=error.message;host.querySelector('#resetError').focus();}finally{button.disabled=false;}
  };
 }
 inspect();
})();

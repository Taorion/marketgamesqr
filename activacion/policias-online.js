(function(root){
 'use strict';
 const $=s=>document.querySelector(s),C=root.QoriChaseCore,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const api='/api/public/chase-online',storage='qori-chase-online-guest';let token=null,creating=null,watchId=null,current=null,page=0,busy=false,directoryBusy=false,generation=0;
 let noticeUntil=0;const notice=text=>{noticeUntil=Date.now()+8000;$('[data-directory-message]').textContent=text;};
 try{token=sessionStorage.getItem(storage);$('[data-public-alias]').value=sessionStorage.getItem(storage+'-alias')||'';}catch(_){}
 watchId=new URLSearchParams(location.search).get('watch');
 const rememberWatch=id=>{const url=new URL(location.href);if(id){url.searchParams.set('watch',id);url.searchParams.delete('room');}else url.searchParams.delete('watch');history.replaceState(null,'',url.href);};
 async function request(url,options={}){if(!options.method||options.method==='GET')url+=(url.includes('?')?'&':'?')+'layout_revision=4';const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...options.headers}});const data=await response.json();if(!response.ok){const e=new Error(data.message||'No pudimos conectar. Intenta de nuevo.');e.status=response.status;throw e;}return data;}
 async function identity(){if(token)return token;if(!creating)creating=request(api+'/session',{method:'POST',body:'{}'}).then(data=>{token=data.guest_token;try{sessionStorage.setItem(storage,token);}catch(_){}return token;}).finally(()=>creating=null);return creating;}
 const game=root.QoriChase.mount($('#online-game'),{online:true,onError:notice,onState:state=>{current=state;$('[data-online-hall]').hidden=!!state;if(!state)refresh();},request:async(body,{signal}={})=>{
  if(body.action==='watch'){const data=await request(api+'/rooms/'+encodeURIComponent(body.watch_id)+'/watch',{signal});watchId=body.watch_id;rememberWatch(watchId);return data;}
  if(watchId){if(body.action==='leave'){watchId=null;rememberWatch(null);return {room:null};}if(!['resume','state'].includes(body.action))throw Error('Estás mirando esta partida. Vuelve al tablón para jugar.');try{return await request(api+'/rooms/'+encodeURIComponent(watchId)+'/watch',{signal});}catch(e){watchId=null;rememberWatch(null);throw e;}}
  const send=async()=>request(api+'/action',{method:'POST',signal,body:JSON.stringify({...body,layout_revision:4,guest_token:await identity()})});
  try{return await send();}catch(e){if(e.status!==403||!e.message.includes('acceso venció'))throw e;token=null;try{sessionStorage.removeItem(storage);}catch(_){}return send();}
 }});
 const alias=$('[data-public-alias]'),localAlias=$('#online-game [data-alias]');localAlias.value=alias.value;
 const sync=source=>{alias.value=localAlias.value=source.value;try{sessionStorage.setItem(storage+'-alias',source.value);}catch(_){}};alias.oninput=()=>sync(alias);localAlias.oninput=()=>sync(localAlias);
 for(const world of C.WORLDS){const option=document.createElement('option');option.value=world.id;option.textContent=world.name;$('[data-directory-world]').append(option);}
 async function refresh(){
  if(current||document.hidden||directoryBusy)return;directoryBusy=true;const stamp=++generation;
  const params=new URLSearchParams({page:String(page)});if($('[data-directory-world]').value)params.set('scenario',$('[data-directory-world]').value);if($('[data-directory-status]').value)params.set('status',$('[data-directory-status]').value);
  try{const data=await request(api+'/rooms?'+params);if(stamp!==generation||current)return;
   const rooms=data.rooms.filter(r=>$('[data-directory-status]').value!=='waiting'||r.joinable);
   $('[data-directory-list]').innerHTML=rooms.map(r=>{const world=C.world(r.scenario_id);return `<article class="online-room"><img src="/activacion/chase-worlds/${world.id}.webp?v=18" alt="" width="300" height="194"><div class="online-room-content"><small>${esc(r.code)} · ${r.status==='waiting'?'EN EL LOBBY':r.status==='countdown'?'COMENZANDO':'EN VIVO'}</small><h3>${esc(world.name)}</h3><p>${r.players}/${r.capacity} jugadores · ${r.joinable?r.free_slots+' plazas libres':'Puedes mirar'}</p><div class="online-room-actions"><button data-public-join="${esc(r.code)}" ${r.joinable?'':'disabled'}>Unirme</button><button data-public-watch="${esc(r.id)}">Mirar</button></div></div></article>`;}).join('');
   if(Date.now()>=noticeUntil)$('[data-directory-message]').textContent=rooms.length?'Elige una sala. Los cupos se confirman al entrar.':'No hay salas disponibles con este filtro. Crea una pública para que otros puedan encontrarte.';
   $('[data-page-prev]').hidden=page===0;$('[data-page-next]').hidden=!data.has_more;
  }catch(e){$('[data-directory-message]').textContent=e.message+' Puedes pulsar Actualizar.';}finally{directoryBusy=false;}
 }
 async function join(code){if(!alias.value.trim()){alias.focus();notice('Escribe un apodo para entrar a jugar.');return;}await game.perform('join',{alias:alias.value.trim(),code});}
 $('[data-directory-list]').onclick=async e=>{const joinButton=e.target.closest('[data-public-join]'),watchButton=e.target.closest('[data-public-watch]');if(current||busy||!joinButton&&!watchButton)return;busy=true;try{if(joinButton)await join(joinButton.dataset.publicJoin);else await game.perform('watch',{watch_id:watchButton.dataset.publicWatch});}finally{busy=false;if(!current)refresh();}};
 $('[data-quick]').onclick=async()=>{if(busy||current)return;if(!alias.value.trim()){alias.focus();$('[data-directory-message]').textContent='Elige tu apodo y te buscamos una sala.';return;}busy=true;$('[data-quick]').disabled=true;try{const data=await request(api+'/rooms?status=waiting');const open=data.rooms.find(r=>r.joinable);if(open)await join(open.code);else await game.perform('create',{alias:alias.value.trim(),visibility:'public',player_limit:8,scenario_id:$('[data-directory-world]').value||'burgo'});}catch(e){$('[data-directory-message]').textContent=e.message;}finally{busy=false;$('[data-quick]').disabled=false;}};
 const setup=mode=>{$('#online-game [data-entry-mode="'+mode+'"]').click();$('#online-game').scrollIntoView?.({behavior:'smooth',block:'start'});localAlias.focus();};
 $('[data-host]').onclick=()=>setup('create');$('[data-code-entry]').onclick=()=>setup('join');
 $('[data-directory-refresh]').onclick=()=>refresh();for(const selector of ['[data-directory-world]','[data-directory-status]'])$(selector).onchange=()=>{page=0;generation++;refresh();};
 $('[data-page-prev]').onclick=()=>{page=Math.max(0,page-1);refresh();};$('[data-page-next]').onclick=()=>{page++;refresh();};
 const refreshTimer=setInterval(refresh,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 window.addEventListener('pagehide',()=>{clearInterval(refreshTimer);game.destroy();},{once:true});
 refresh();
})(globalThis);

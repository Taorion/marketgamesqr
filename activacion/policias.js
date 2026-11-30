(function(root){
  'use strict';
  const C=root.QoriChaseCore;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(container,options){
    container.innerHTML=root.QoriChaseShell(C,esc);
    const $=s=>container.querySelector(s),el=$('.chase'),canvas=$('[data-scene]'),view=QoriChaseView.create(canvas);
    let previewDuration=180;
    let state=null,previous=null,received=performance.now(),dead=false,ws=null,socketKey=null,seq=0,round=null,raf,mutating=false,polling=false,lastEvent=0,lastCountdown=null,lastInput=0,lastPacket='',audio=null,volume=.35,overview=false,duplicate=false;
    let watchTarget='';
    if(options.online){
      el.classList.add('is-online');
      const duration=document.createElement('label');duration.textContent='Duración de la ronda';const durationSelect=document.createElement('select');durationSelect.dataset.duration='';durationSelect.setAttribute('aria-label','Duración de la ronda');for(const n of [1,2,3,4,5]){const option=document.createElement('option');option.value=String(n*60);option.textContent=n+' minuto'+(n===1?'':'s');option.selected=n===3;durationSelect.append(option);}duration.append(durationSelect);$('[data-setup]').append(duration);
      durationSelect.onchange=()=>{if(state)action('duration',{duration_seconds:Number(durationSelect.value)});else previewDuration=Number(durationSelect.value);};
      $('[data-capacity]').parentElement.firstChild.textContent='Cupos máximos de la sala';
      const setup=document.createElement('div');setup.className='chase-online-setup';setup.innerHTML='<label>Acceso a la sala<select data-online-visibility><option value="public">Pública · cualquiera puede entrar o mirar</option><option value="private">Privada · solo con código</option></select></label><small>En una sala pública, la persecución empieza automáticamente cuando hay ambos equipos conectados.</small>';$('[data-entry-create]').prepend(setup);
      const spectator=document.createElement('div');spectator.className='chase-watch-control';spectator.hidden=true;spectator.innerHTML='<label>Estás mirando<select data-watch-target aria-label="Cámara de espectador"><option value="">Vista general</option></select></label>';$('[data-scene]').parentElement.before(spectator);
      spectator.querySelector('select').onchange=e=>{watchTarget=e.target.value;overview=false;};
    }
    const keys=new Set(),controllers=new Set();let stick={x:0,y:0},pointer=null;
    const message=text=>{$('[data-message]').textContent=text||'';};
    let transportVersion=0;
    const abortable=async body=>{const c=new AbortController();controllers.add(c);
      const cancelled=new Promise((_,reject)=>c.signal.addEventListener('abort',()=>{const error=new Error('Solicitud cancelada');error.name='AbortError';reject(error);},{once:true}));
      const timeout=setTimeout(()=>c.abort(),10000);
      try{return await Promise.race([options.request({...body,layout_revision:4},{signal:c.signal}),cancelled]);}finally{clearTimeout(timeout);controllers.delete(c);}
    };
    function clearRoom(clearCode=false){
      transportVersion++;const socket=ws;ws=null;socketKey=null;socket?.close();
      state=null;previous=null;round=null;seq=0;lastEvent=0;lastCountdown=null;rosterKey='';duplicate=false;overview=false;$('[data-map]').textContent='Ver mapa completo';
      keys.clear();stick={x:0,y:0};pointer=null;lastPacket='';
      if(clearCode){$('[data-code]').value='';entryMode='create';screen='play';companyOpen=false;}paintUI();options.onState?.(null);
    }
    function sound(kind){
      if(!audio||volume===0||document.hidden)return;
      const notes=kind==='capture'?[620,330,180]:kind==='rescue'?[392,523,784]:kind==='finish'?[392,494,587,784]:[660];
      notes.forEach((f,i)=>{const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.09;osc.type='square';osc.frequency.value=f;gain.gain.setValueAtTime(volume*.06,t);gain.gain.exponentialRampToValueAtTime(.001,t+.14);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.15);});
    }
    function unlock(){if(!audio){try{audio=new(root.AudioContext||root.webkitAudioContext)();}catch(_){}}audio?.resume();}
    function own(){return state?.players.find(p=>p.id===state.own_id);}
    function connect(live){
      if(!live||duplicate||dead)return;
      if(ws&&[0,1].includes(ws.readyState)&&socketKey===state?.id)return;
      ws?.close();socketKey=state?.id;
      const socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+live.path);ws=socket;
      socket.onopen=()=>{if(ws===socket)socket.send(JSON.stringify({type:'auth',token:live.token}));};
      socket.onmessage=e=>{try{const data=JSON.parse(e.data);if(data.type==='state'&&ws===socket)accept(data.room);}catch(_){}};
      socket.onclose=e=>{if(ws!==socket)return;if(e.code===4001){duplicate=true;message('Esta sesión está abierta en otra pestaña. Recarga aquí para recuperarla.');}ws=null;};
      socket.onerror=()=>{};
    }
    function accept(next){
      if(dead||!next)return;
      if(state?.id===next.id&&next.server_now<state.server_now)return;
      if(next.round_id!==round||next.scenario_id!==state?.scenario_id){round=next.round_id;seq=0;previous=null;lastEvent=next.event_seq||0;overview=false;$('[data-map]').textContent='Ver mapa completo';}
      else previous=state;
      const enteringPlay=next.status==='running'&&state?.status!=='running';
      state=next;received=performance.now();if(enteringPlay&&!$('[data-help-dialog]').open)canvas.focus({preventScroll:true});
      if(own())$('[data-alias]').value=own().name;
      seq=Math.max(seq,(own()?.input_sequence??-1)+1);
      for(const event of next.events||[]){if(event.id>lastEvent){sound(event.type);if(event.type==='capture'||event.type==='rescue'){const p=next.players.find(q=>q.id===event.player);message(p?.name+(event.type==='capture'?' fue capturado.':' está libre de nuevo.'));}}lastEvent=Math.max(lastEvent,event.id);}
      paintUI();options.onState?.(state);
    }
    function roster(players){return players.map(p=>`<div class="chase-player ${p.id===state.own_id?'is-you':''}" style="--player:${esc(p.color)}"><canvas class="chase-avatar" data-portrait="${esc(p.id)}" aria-hidden="true"></canvas><div><b>${esc(p.name)}${p.id===state.own_id?' · tú':''}</b><small>${p.team==='police'?'Guarda · policía':p.team==='thief'?'Rufián · ladrón':'Por elegir equipo'}${p.abandoned?' · Abandonó':p.captured?' · Capturado':state.status==='waiting'?(p.ready?' · Listo':' · En sala'):' · Libre'}</small></div><i style="background:${p.connected?p.color:'#677382'}" title="${p.connected?'Conectado':'Reconectando'}"></i></div>`).join('');}
    let rosterKey='',hasResult=false,previewId='burgo',previewCapacity=options.online?8:2,identityKey='',screen='play',entryMode='create',companyOpen=false,worldFilter='all',screenPhase='entry';
    root.QoriChaseView.portrait?.($('[data-hero-guard]'),{team:'police',color:C.COLORS[1]});
    root.QoriChaseView.portrait?.($('[data-hero-rogue]'),{team:'thief',color:C.COLORS[0]});
    function paintIdentity(){
      const p=own(),waiting=state?.status==='waiting',playing=['running','countdown'].includes(state?.status);
      $('[data-identity]').hidden=!p||!playing;$('[data-preparation]').hidden=!!state&&!waiting;
      $('[data-readiness]').hidden=!waiting;
      const step=!state?'room':waiting?'teams':'play';
      for(const item of container.querySelectorAll('[data-step]')){if(item.dataset.step===step)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');}
      const identity=JSON.stringify(p&&[p.id,p.name,p.color,p.team,p.captured]);
      if(identity!==identityKey){identityKey=identity;
        if(p){$('[data-own-name]').textContent=p.name+' · tú';$('[data-identity]').style.setProperty('--player',p.color);root.QoriChaseView.portrait?.($('[data-own-portrait]'),p);}
        for(const team of ['police','thief'])root.QoriChaseView.portrait?.($('[data-role-portrait="'+team+'"]'),{...p,team,color:p?.color||C.COLORS[0]});
      }
      if(p){$('[data-own-state]').textContent=p.captured?'EN PRISIÓN':p.team==='police'?'GUARDA':'RUFIÁN';$('[data-identity]').dataset.captured=String(!!p.captured);$('[data-objective]').textContent=p.captured?'Tu equipo aún puede ganar. Un compañero puede rescatarte.':p.team==='police'?'Captura a todos los ladrones.':'Resiste hasta el final. Rescata a tus compañeros.';}
      if(waiting){
        const missing=Math.max(0,C.capacity(state)-state.players.length),unassigned=state.players.filter(q=>!q.team).length,offline=state.players.filter(q=>!q.connected).length;
        const ready=state.online?state.players.length>=2&&['police','thief'].every(t=>state.players.some(p=>p.team===t))&&!offline:state.team_selection?C.teamsReady(state)&&!offline:state.players.length>=2&&!offline;
        $('[data-readiness]').dataset.complete=String(ready);
        $('[data-readiness-title]').textContent=ready?'La compañía está preparada':missing?'Faltan '+missing+' por llegar':offline?'Esperando conexión':unassigned?'Falta elegir bando':'Preparando la sala';
        $('[data-readiness-detail]').textContent=ready?(state.host_id===state.own_id?'Ya puedes iniciar la persecución.':'El anfitrión puede iniciar la persecución.') :missing?'Comparte el código o ajusta la cantidad de jugadores.':offline?'La partida podrá empezar cuando todos estén conectados.':unassigned?'Cada persona elige guarda o ladrón mientras haya cupo.':'Debe haber al menos un guarda y un ladrón.';
      }
    }
    function finalRoster(){return ['police','thief'].map(team=>`<section class="chase-result-team ${state.winner===team?'is-winner':''}"><h4>${team==='police'?'Los guardas':'Los rufianes'}<span>${state.winner===team?'EQUIPO GANADOR':'COMPAÑÍA RIVAL'}</span></h4>${roster(state.players.filter(p=>p.team===team))}</section>`).join('');}
    function paintScreens(){
      const phase=state?.status||'entry',playing=['countdown','running'].includes(phase),browse=phase==='entry'||phase==='waiting';
      if(screenPhase!==phase){if(!browse||screenPhase==='finished'||phase==='entry')screen='play';companyOpen=false;screenPhase=phase;}
      if(!browse)screen='play';el.dataset.screen=screen;el.classList.toggle('company-open',companyOpen&&playing);
      $('[data-world-panel]').hidden=!browse||screen!=='worlds';$('.chase-sidebar').hidden=screen==='worlds'||playing&&!companyOpen;
      $('[data-nav-screen="worlds"]').hidden=!browse;$('[data-nav-screen="play"]').textContent=playing?'En partida':phase==='finished'?'Resultado':state?'Mi sala':'Jugar';
      for(const b of container.querySelectorAll('[data-nav-screen]'))b.setAttribute('aria-pressed',String(b.dataset.navScreen===screen));
      $('[data-company-toggle]').hidden=!playing;$('[data-company-toggle]').setAttribute('aria-expanded',String(companyOpen));$('[data-company-toggle]').textContent=companyOpen?'Ocultar compañía':'Ver compañía';$('[data-company-close]').hidden=!playing;
      $('[data-session-label]').hidden=playing;$('[data-session-label]').textContent=state?'SALA '+state.code:'UNA PARTIDA ENTRE AMIGOS';
      $('[data-stage-world]').hidden=!browse;$('[data-stage-world]').textContent=screen==='worlds'?'Volver a mi partida ↗':'Cambiar escenario ↗';
      $('[data-entry-create]').hidden=entryMode!=='create';$('[data-entry-join]').hidden=entryMode!=='join';
      $('[data-setup]').hidden=!!state&&phase!=='waiting'||!state&&entryMode==='join';
      for(const b of container.querySelectorAll('[data-entry-mode]')){b.setAttribute('aria-pressed',String(b.dataset.entryMode===entryMode));b.disabled=mutating;}
    }
    function changeScreen(next){if(next==='worlds'&&state&&state.status!=='waiting')return;screen=next;paintScreens();}
    function filterWorlds(){
      const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),query=normalize($('[data-world-search]').value.trim());
      const nature=new Set(['forest','ice','swamp','autumn','garden']),towns=new Set(['borough','victorian','castle','harbor','canal','market','clockwork']);let count=0;
      for(const card of container.querySelectorAll('[data-world-choice]')){const w=C.world(card.dataset.worldChoice),group=nature.has(w.biome)?'nature':towns.has(w.biome)?'towns':'fantasy';card.hidden=!(worldFilter==='all'||worldFilter===group)||!normalize(w.name+' '+w.description+' '+w.id).includes(query);if(!card.hidden)count++;}
      for(const b of container.querySelectorAll('[data-world-filter]'))b.setAttribute('aria-pressed',String(b.dataset.worldFilter===worldFilter));
      $('[data-world-matches]').textContent=count+' de 20 escenarios';$('[data-world-empty]').hidden=count>0;
    }
    function paintUI(){
      const has=!!state,phase=state?.status||'entry',waiting=phase==='waiting';
      el.dataset.phase=phase;el.classList.toggle('is-entry',!has);el.classList.toggle('is-finished',phase==='finished');
      $('[data-entry]').hidden=has;$('[data-entry-actions]').hidden=has;$('[data-lobby]').hidden=!has;
      $('[data-setup]').hidden=has&&!waiting;$('[data-world-panel]').hidden=has&&!waiting;
      $('[data-panel-kicker]').textContent=has?'TU COMPAÑÍA':'EL SIGUIENTE CAPÍTULO';
      $('[data-panel-title]').textContent=has?(waiting?'Prepara la persecución':'Juntos hasta el final'):'Reúne a tu compañía';
      $('[data-panel-copy]').textContent=has?(waiting?'Comparte la invitación y elige tu bando.':'El reloj sigue corriendo mientras consultas a tu equipo.'):'Crea una sala o entra con una invitación. Tu compañía te espera.';
      $('[data-stage-status]').textContent=has?(waiting?'LA SALA ESTÁ ABIERTA':phase==='running'?'LA PERSECUCIÓN HA COMENZADO':'TU PARTIDA'):'ELIGE TU TERRITORIO';
      $('[data-count-label]').textContent=has&&!waiting?'LOS LADRONES':'LA COMPAÑÍA';
      for(const selector of ['[data-create]','[data-join]','[data-ready]','[data-exit]','[data-new-room]','[data-benefit]','[data-saved-benefit]'])$(selector).disabled=mutating;
      if(options.online){$('[data-duration]').value=String(state?.config?.duration_seconds||previewDuration);$('[data-duration]').disabled=mutating||has&&(state.status!=='waiting'||state.host_id!==state.own_id);}
      $('[data-capacity]').value=has?C.capacity(state):previewCapacity;
      $('[data-capacity]').disabled=mutating||has&&(state.status!=='waiting'||state.host_id!==state.own_id);
      const selected=C.world(state?.scenario_id||previewId);$('[data-world]').value=selected.id;
      $('[data-world]').disabled=mutating||has&&(state.status!=='waiting'||state.host_id!==state.own_id);
      $('[data-world-description]').textContent=selected.description+' Recorre sus calles y tres terrazas conectadas por seis rampas.';
      $('[data-world-note]').textContent=has?(state.status!=='waiting'?'Escenario fijado durante esta ronda.':state.host_id===state.own_id?'Tu elección se comparte con toda la sala.':'El anfitrión elige el escenario.'):'Elige y mira el escenario antes de crear tu sala.';
      el.style.setProperty('--world-accent',selected.accent);
      $('[data-world-title]').textContent=selected.name;
      $('[data-world-number]').textContent=String(C.WORLDS.findIndex(w=>w.id===selected.id)+1).padStart(2,'0');
      container.querySelectorAll('[data-world-choice]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.worldChoice===selected.id));b.disabled=$('[data-world]').disabled;});
      $('[data-world-prev]').disabled=$('[data-world-next]').disabled=$('[data-world]').disabled;
      if(state?.status==='finished')hasResult=true;
      $('[data-saved-benefit]').hidden=!hasResult||has&&state.status!=='waiting';
      $('[data-exit]').hidden=!has;
      paintIdentity();
      paintScreens();
      el.classList.toggle('is-spectating',!!state?.spectator);
      if(options.online){
        $('[data-benefit]').hidden=true;$('[data-saved-benefit]').hidden=true;
        const control=$('.chase-watch-control');control.hidden=!state?.spectator;
        if(state?.spectator){
          const select=$('[data-watch-target]'),ids=state.players.map(p=>p.id+':'+p.name).join('/');
          if(select.dataset.players!==ids){select.dataset.players=ids;select.innerHTML='<option value="">Vista general</option>'+state.players.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');if(!state.players.some(p=>p.id===watchTarget))watchTarget='';select.value=watchTarget;}
        }
      }
      if(!has){el.classList.remove('is-playing');$('.chase-timer').classList.remove('is-urgent');$('[data-time-fill]').style.width='100%';$('[data-results]').hidden=true;$('[data-overlay]').hidden=true;$('[data-clock]').textContent='03:00';$('[data-team]').textContent='Elige tu apodo';$('[data-team]').style.color='';$('[data-count]').textContent='2–8 participantes';$('[data-instruction]').textContent='Explora el atlas y reúne a tus amigos. El casco y el antifaz distinguen los bandos.';return;}
      const p=own(),finished=state.status==='finished',closed=state.status==='closed';
      el.classList.toggle('is-playing',['countdown','running'].includes(state.status));
      $('[data-roomcode]').textContent=state.code;
      $('[data-team]').textContent=p?(p.team==='police'?'CASCO · Guarda':p.team==='thief'?'ANTIFAZ · Rufián':'Elige tu equipo'):'Observando';
      $('[data-team]').style.color=p?.color||'';
      const thieves=state.players.filter(q=>q.team==='thief');$('[data-count]').textContent=waiting?state.players.length+'/'+C.capacity(state)+' en sala':`${thieves.filter(q=>!q.captured).length} libres · ${thieves.filter(q=>q.captured).length} presos`;
      $('[data-team-picker]').hidden=!waiting;
      for(const team of ['police','thief']){const b=$('[data-choose-'+team+']');b.disabled=mutating||!waiting||!p||!C.canChoose(state,p,team);b.setAttribute('aria-pressed',String(p?.team===team));$('[data-role-'+team+']').textContent=(p?.team===team?'✓ ':'')+(team==='police'?'Ser guarda':'Ser ladrón')+(b.disabled&&waiting&&!mutating?' · Sin cupo':'');}
      $('[data-party-size]').textContent=state.players.length+' / '+C.capacity(state);
      $('[data-team-slots]').textContent=state.players.filter(q=>q.team==='police').length+' guardas · '+thieves.length+' ladrones · '+state.players.filter(q=>!q.team).length+' por elegir';
      $('[data-team-note]').textContent=p?.team_forced?'Se te asignó '+(p.team==='police'?'guarda':'ladrón')+' para asegurar ambos equipos. Puedes cambiar si se libera un cupo.':'Elige mientras haya cupo. Cada equipo admite hasta '+(C.capacity(state)-1)+' jugadores; se reserva un lugar para el otro.';
      const key=JSON.stringify(state.players.map(({x,y,z,dx,dy,moving,input_sequence,...p})=>p))+state.status+state.winner;
      if(key!==rosterKey){rosterKey=key;$('[data-roster]').innerHTML=roster(state.players);if(finished)$('[data-final-roster]').innerHTML=finalRoster();container.querySelectorAll('[data-portrait]').forEach(canvas=>{const p=state.players.find(p=>p.id===canvas.dataset.portrait);if(p)root.QoriChaseView.portrait?.(canvas,p);});}
      $('.chase-lobby-actions').hidden=!waiting;$('[data-start]').hidden=state.host_id!==state.own_id;$('[data-start]').disabled=mutating||(state.team_selection?!C.teamsReady(state)||state.players.some(q=>!q.connected):state.players.length<2);
      if(state.online)$('[data-start]').disabled=mutating||state.players.length<2||!['police','thief'].every(t=>state.players.some(p=>p.team===t))||state.players.some(p=>!p.connected);
      $('[data-ready]').disabled=mutating||!p;
      $('[data-ready]').textContent=p?.ready?'Listo ✓':'Estoy listo';
      $('[data-lobby-note]').textContent=waiting?(state.team_selection?'Para iniciar: '+C.capacity(state)+' jugadores conectados, todos con equipo y al menos uno de cada. El anfitrión puede ajustar la cantidad; las señales de listo son informativas.':state.host_id===state.own_id?'Eres anfitrión. Puedes iniciar con 2 a 8 conectados; las señales de listo son informativas.':'El anfitrión iniciará la partida. Puedes marcarte listo.'):'Cada color es una persona. El equipo gana junto.';
      if(state.online)$('[data-lobby-note]').textContent=state.visibility==='public'?'La sala empieza automáticamente con al menos un guarda y un ladrón conectados. Los cupos son el máximo; no hace falta llenarlos.':'Sala por código. El anfitrión puede empezar con ambos equipos conectados.';
      $('[data-results]').hidden=!finished;
      $('[data-instruction]').textContent=p?.captured?'Estás capturado. Un ladrón libre puede tocarte para rescatarte. Sigue observando.':p?.team==='police'?'Captura a todos por contacto. Puedes vigilar la entrada de la prisión.':'Escapa y rescata a tus compañeros tocándolos dentro de la prisión.';
      if(state.spectator)$('[data-instruction]').textContent='Estás mirando. Elige un personaje para seguirlo o contempla el mapa completo. No ocupas un cupo.';
      if(finished){$('[data-winner]').textContent=state.winner==='police'?'¡Ganan los policías!':'¡Ganan todos los ladrones!';$('[data-reason]').textContent=state.reason==='all_captured'?'Todos los ladrones quedaron presos al mismo tiempo.':state.reason==='police_left'?'El equipo policial abandonó la persecución.':'Terminó el tiempo y quedó al menos un ladrón libre. También ganan sus compañeros presos.';$('[data-restart]').disabled=mutating||state.host_id!==state.own_id&&state.players.some(q=>q.id===state.host_id&&q.connected);}
      if(finished){$('[data-personal-result]').textContent=p?.team===state.winner?'TU EQUIPO GANÓ':'RONDA COMPLETADA';$('[data-round-summary]').textContent=thieves.filter(q=>!q.captured).length+' ladrones libres · '+thieves.filter(q=>q.captured).length+' en prisión · '+C.world(state.scenario_id).name;$('[data-rematch-note]').textContent=$('[data-restart]').disabled&&!mutating?'El anfitrión prepara la revancha. También puedes cambiar de sala.':'¿Otra persecución? La revancha abre el lobby para volver a elegir escenario y bando.';}
      $('[data-exit]').textContent=closed?'Volver a las salas':'Salir de la sala';
      if(closed)message('La sala se cerró por inactividad. Pulsa Volver a las salas para crear o unirte a otra.');
      $('[data-overlay]').hidden=!closed;$('[data-overlay]').textContent=closed?'SALA CERRADA':'';
    }
    async function action(name,extra={}){
      if(mutating||dead)return;mutating=true;unlock();message('');paintUI();
      try{const data=await abortable({action:name,room_id:options.online||['leave','scenario','capacity','team'].includes(name)?state?.id:undefined,round_id:state?.round_id||undefined,...extra});if(dead)return;
        if(name==='resume'&&data.has_result)hasResult=true;
        if(name==='claim'){await options.onResult?.(data);message(data.message);}
        else if(name==='leave'){clearRoom(true);options.onExit?.();message('Ya puedes crear una sala o unirte con otro código.');}
        else{if(data.room)accept(data.room);else if(name==='resume')clearRoom();connect(data.live);}
      }catch(error){if(!dead){message(error.name==='AbortError'?'La conexión tardó demasiado. Puedes reintentar.':error.message);options.onError?.(error.message);}}finally{mutating=false;if(!dead)paintUI();}
    }
    $('[data-create]').onclick=()=>action('create',{alias:$('[data-alias]').value,scenario_id:previewId,player_limit:previewCapacity,...(options.online?{visibility:$('[data-online-visibility]').value,duration_seconds:previewDuration}:{})});
    $('[data-capacity]').onchange=()=>{const n=Number($('[data-capacity]').value);if(state)action('capacity',{player_limit:n});else{previewCapacity=n;paintUI();}};
    for(const team of ['police','thief'])$('[data-choose-'+team+']').onclick=()=>action('team',{team});
    function chooseWorld(id){if($('[data-world]').disabled)return;if(state)action('scenario',{scenario_id:id});else{previewId=id;paintUI();}}
    $('[data-world]').onchange=()=>chooseWorld($('[data-world]').value);
    container.querySelectorAll('[data-world-choice]').forEach(b=>b.onclick=()=>chooseWorld(b.dataset.worldChoice));
    for(const [selector,step] of [['[data-world-prev]',-1],['[data-world-next]',1]])$(selector).onclick=()=>{const i=C.WORLDS.findIndex(w=>w.id===$('[data-world]').value);chooseWorld(C.WORLDS[(i+step+C.WORLDS.length)%C.WORLDS.length].id);};
    $('[data-join]').onclick=()=>action('join',{alias:$('[data-alias]').value,code:$('[data-code]').value.trim().toUpperCase()});
    $('[data-start]').onclick=()=>action('start');$('[data-ready]').onclick=()=>action('ready',{ready:!own()?.ready});
    $('[data-restart]').onclick=()=>action('restart');$('[data-benefit]').onclick=()=>action('claim');
    $('[data-saved-benefit]').onclick=()=>action('claim');
    $('[data-new-room]').onclick=()=>action('leave');
    $('[data-exit]').onclick=()=>state?action('leave'):options.onExit?.();
    $('[data-map]').onclick=()=>{overview=!overview;$('[data-map]').textContent=overview?'Seguir mi personaje':'Ver mapa completo';};
    $('[data-volume]').oninput=e=>{volume=Number(e.target.value)/100;unlock();try{localStorage.setItem('qori-chase-volume',String(volume));}catch(_){}};
    try{const saved=localStorage.getItem('qori-chase-volume');if(saved!==null)volume=Math.max(0,Math.min(1,Number(saved)||0));$('[data-volume]').value=volume*100;}catch(_){}
    const invited=new URLSearchParams(location.search).get('room');if(invited){$('[data-code]').value=invited.slice(0,6);entryMode='join';}
    for(const b of container.querySelectorAll('[data-nav-screen]'))b.onclick=()=>changeScreen(b.dataset.navScreen);
    $('[data-stage-world]').onclick=()=>changeScreen(screen==='worlds'?'play':'worlds');
    $('[data-return-play]').onclick=()=>{changeScreen('play');(state?($('[data-team-picker] button:not([disabled])')||$('[data-ready]')):$('[data-alias]')).focus({preventScroll:true});};
    for(const b of container.querySelectorAll('[data-entry-mode]'))b.onclick=()=>{entryMode=b.dataset.entryMode;paintScreens();};
    $('[data-world-search]').oninput=filterWorlds;for(const b of container.querySelectorAll('[data-world-filter]'))b.onclick=()=>{worldFilter=b.dataset.worldFilter;filterWorlds();};
    function toggleCompany(open){companyOpen=open;reset();paintScreens();(open?$('[data-company-close]'):canvas).focus({preventScroll:true});}
    $('[data-company-toggle]').onclick=()=>toggleCompany(!companyOpen);$('[data-company-close]').onclick=()=>toggleCompany(false);
    $('[data-share]').onclick=async()=>{const url=new URL(location.href);url.searchParams.set('room',state.code);try{await navigator.clipboard.writeText(url.href);message('Enlace copiado. Compártelo con tu equipo.');}catch(_){message('Comparte el código '+state.code+' y el enlace de esta activación.');}};
    const help=$('[data-help-dialog]');let helpTrigger=null;
    const restoreHelpFocus=()=>{if(companyOpen)$('[data-company-close]').focus({preventScroll:true});else if(state?.status==='running')canvas.focus({preventScroll:true});else helpTrigger?.focus();};
    const closeHelp=()=>{if(help.close)help.close();else help.removeAttribute('open');restoreHelpFocus();};
    for(const selector of ['[data-help]','[data-help-footer]'])$(selector).onclick=e=>{reset();helpTrigger=e.currentTarget;if(help.showModal)help.showModal();else help.setAttribute('open','');};
    $('[data-close-help]').onclick=$('[data-help-play]').onclick=closeHelp;
    help.addEventListener('close',restoreHelpFocus);
    $('[data-fullscreen]').onclick=async()=>{try{if(document.fullscreenElement===el)await document.exitFullscreen();else if(el.requestFullscreen)await el.requestFullscreen();else message('Tu navegador no admite pantalla completa. Puedes ampliar la ventana.');}catch(_){message('No se pudo ampliar la pantalla. Puedes seguir jugando aquí.');}};
    function keyboard(event,down){const key=event.key.toLowerCase();if(down&&key==='escape'&&companyOpen&&!help.open){toggleCompany(false);return;}if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key))return;if(!down){keys.delete(key);return;}if(!own()||help.open||companyOpen||state?.status!=='running'||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)||event.target.tagName==='BUTTON'&&key.startsWith('arrow'))return;event.preventDefault();keys.add(key);unlock();}
    const keyDown=e=>keyboard(e,true),keyUp=e=>keyboard(e,false),reset=()=>{keys.clear();stick={x:0,y:0};sendInput(true);};
    window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);window.addEventListener('blur',reset);
    function visibility(){if(document.hidden){reset();audio?.suspend();}else if(audio)audio.resume();}document.addEventListener('visibilitychange',visibility);
    const joystick=$('[data-joystick]'),knob=joystick.querySelector('span');
    function touch(e){const r=joystick.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/40,y=(e.clientY-r.top-r.height/2)/40,n=Math.max(1,Math.hypot(x,y));stick={x:x/n,y:y/n};knob.style.transform=`translate(${stick.x*35}px,${stick.y*35}px)`;e.preventDefault();}
    joystick.onpointerdown=e=>{pointer=e.pointerId;joystick.setPointerCapture(pointer);unlock();touch(e);};joystick.onpointermove=e=>{if(e.pointerId===pointer)touch(e);};
    joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=()=>{pointer=null;stick={x:0,y:0};knob.style.transform='';sendInput(true);};
    function intention(){let x=stick.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),y=stick.y+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);return C.screenInput(x,y);}
    function sendInput(force=false){
      if(dead||duplicate||state?.status!=='running'||!own())return;
      const now=performance.now(),i=intention(),packet=JSON.stringify(i);
      if(!force&&now-lastInput<75||!force&&packet===lastPacket&&now-lastInput<250)return;
      lastInput=now;lastPacket=packet;const body={type:'input',round_id:state.round_id,seq:seq++,...i};
      if(ws?.readyState===1)ws.send(JSON.stringify(body));else if(!polling){polling=true;const version=transportVersion;abortable({...body,action:'input'}).then(data=>{if(version!==transportVersion)return;if(data.room)accept(data.room);else if(data.room===null)clearRoom();connect(data.live);}).catch(()=>{}).finally(()=>polling=false);}
    }
    const heartbeat=setInterval(async()=>{
      if(dead||duplicate||polling||mutating||!state)return;
      if(ws?.readyState===1){ws.send(JSON.stringify({type:'heartbeat'}));return;}
      polling=true;const version=transportVersion;try{const data=await abortable({action:'state'});if(version!==transportVersion)return;if(data.room)accept(data.room);connect(data.live);}catch(_){if(version===transportVersion)message('Reconectando… Tu personaje permanece en la sala.');}finally{polling=false;}
    },1000);
    function frame(time){
      if(dead)return;sendInput();
      const now=state?state.server_now+performance.now()-received:0;
      $('[data-connection]').textContent=ws?.readyState===1?'● En vivo':state?'Reconectando · HTTP':'El barrio te espera';
      if(state){
        if(state.online&&state.status==='waiting'&&state.auto_starts){const remaining=Math.max(0,Math.ceil((state.auto_starts-now)/1000));$('[data-readiness-title]').textContent=remaining?'La persecución empieza en '+remaining+' s':'Esperando a los jugadores conectados';$('[data-readiness-detail]').textContent='Puedes elegir bando mientras haya cupo.';}
        const seconds=state.status==='waiting'||state.status==='countdown'?(state.config?.duration_seconds||180):Math.max(0,Math.ceil((state.ends-now)/1000));$('[data-clock]').textContent=state.status==='finished'?'FINAL':`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
        $('.chase-timer').classList.toggle('is-urgent',state.status==='running'&&seconds<=30);
        $('[data-time-fill]').style.width=(state.status==='finished'?0:Math.min(100,seconds/(state.config?.duration_seconds||180)*100))+'%';
        if(state.status==='countdown'&&now<state.starts){const n=Math.ceil((state.starts-now)/1000);$('[data-overlay]').hidden=false;$('[data-overlay]').textContent=n;if(n!==lastCountdown){lastCountdown=n;sound('countdown');}}
        else if(state.status!=='closed')$('[data-overlay]').hidden=true;
      }
      let render=state||{scenario_id:previewId,players:[]};
      if(state){const t=Math.min(1,(performance.now()-received)/100);render={...state,server_now:now,players:state.players.map(p=>{const before=previous?.players.find(q=>q.id===p.id);if(!before||p.captured!==before.captured||Math.hypot(p.x-before.x,p.y-before.y)>2)return p;return {...p,x:before.x+(p.x-before.x)*t,y:before.y+(p.y-before.y)*t,z:(before.z||0)+((p.z||0)-(before.z||0))*t};})};}
      if(state?.spectator)render={...render,camera_target:watchTarget};
      view.draw(render,state?.own_id,time,overview);raf=requestAnimationFrame(frame);
    }
    paintUI();raf=requestAnimationFrame(frame);action('resume');
    return {perform:action,destroy(){dead=true;cancelAnimationFrame(raf);clearInterval(heartbeat);controllers.forEach(c=>c.abort());ws?.close();audio?.close();window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',visibility);container.innerHTML='';}};
  }
  root.QoriChase={mount};
})(globalThis);

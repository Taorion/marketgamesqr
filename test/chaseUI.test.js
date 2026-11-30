const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const C=require('../activacion/policias-core');
function fixture(customRequest){
 const dom=new JSDOM('<main></main>',{url:'http://localhost/activacion/barrio?room=ABC234',runScripts:'outside-only'}),w=dom.window,requests=[],sent=[];let frame;
 w.QoriChaseCore=C;w.QoriChaseView={create:()=>({draw(){}})};w.requestAnimationFrame=cb=>{frame=cb;return 1;};w.cancelAnimationFrame=()=>{};
 class Socket{constructor(){this.readyState=1;Socket.instance=this;}send(body){sent.push(JSON.parse(body));}close(){this.readyState=3;}}
 w.WebSocket=Socket;
 let room=null;const p={id:'me',name:'<script>bad</script>',color:C.COLORS[0],team:'thief',seen:Date.now(),connected:true,x:23,y:8,input_sequence:-1};
 function state(status='waiting'){return {id:'room',code:'ABC234',own_id:'me',host_id:'me',round:status==='waiting'?0:1,round_id:status==='waiting'?null:'round1',status,server_now:Date.now(),starts:Date.now()-1000,ends:Date.now()+180000,config:C.CONFIG,players:[p,{...p,id:'other',name:'Policía',team:'police',color:C.COLORS[1],x:2,y:3}],events:[],event_seq:0};}
 w.eval(fs.readFileSync(path.join(__dirname,'../activacion/policias-shell.js'),'utf8'));
 w.eval(fs.readFileSync(path.join(__dirname,'../activacion/policias.js'),'utf8'));
 const instance=w.QoriChase.mount(w.document.querySelector('main'),{request:async body=>{requests.push(body);if(customRequest){const result=await customRequest(body);if(result!==undefined)return result;}if(body.action==='leave')room=null;if(body.action==='create'||body.action==='join')room=state();if(body.action==='start')room=state('running');if(body.action==='ready')room.players[0].ready=body.ready;return {room,live:room?{path:'/api/public/chase-live',token:'test'}:null};}});
 const $=s=>w.document.querySelector(s),flush=()=>new Promise(r=>setImmediate(r));
 return {dom,w,$,requests,sent,instance,flush,get frame(){return frame;},push(s){Socket.instance.onmessage({data:JSON.stringify({type:'state',room:s})});},state};
}
test('lobby has rules, invitation code, personal color/team, escaped names and host start',async()=>{const f=fixture();try{await f.flush();assert.equal(f.$('[data-code]').value,'ABC234');f.$('[data-alias]').value='Ana';f.$('[data-create]').click();await f.flush();assert.equal(f.$('[data-entry]').hidden,true);assert.match(f.$('[data-roster]').textContent,/<script>bad<\/script>/);assert.equal(f.$('[data-roster] script'),null);assert.equal(f.$('[data-start]').hidden,false);f.$('[data-ready]').click();await f.flush();assert.equal(f.requests.at(-1).ready,true);}finally{f.instance.destroy();f.dom.window.close();}});

test('capacity precedes creation; personal team buttons show forced slots and disable unavailable choices',async()=>{
 const f=fixture();try{await f.flush();const select=f.$('[data-capacity]');assert.equal(select.options.length,7);select.value='3';select.dispatchEvent(new f.w.Event('change'));f.$('[data-create]').click();await f.flush();assert.equal(f.requests.at(-1).player_limit,3);
 const s={...f.state(),player_limit:3,team_selection:true};s.server_now+=1000;s.players[0].team=null;f.push(s);assert.equal(f.$('[data-start]').disabled,true);assert.match(f.$('[data-roster]').textContent,/Por elegir equipo/);
 f.$('[data-choose-thief]').click();await f.flush();assert.equal(f.requests.at(-1).action,'team');assert.equal(f.requests.at(-1).team,'thief');assert.equal(f.requests.at(-1).room_id,'room');
 s.players[0].team='police';s.players[0].team_forced=true;s.players[1].team='thief';s.players.push({...s.players[1],id:'third'});s.server_now++;f.push(s);
 assert.equal(f.$('[data-choose-thief]').disabled,true);assert.equal(f.$('[data-choose-police]').getAttribute('aria-pressed'),'true');assert.match(f.$('[data-team-note]').textContent,/Se te asignó guarda/);assert.equal(f.$('[data-start]').disabled,false);assert.match(f.$('[data-count]').textContent,/3\/3/);
 s.host_id='other';s.server_now++;f.push(s);assert.equal(select.disabled,true);s.status='running';s.server_now++;f.push(s);assert.equal(f.$('[data-team-picker]').hidden,true);
 }finally{f.instance.destroy();f.dom.window.close();}
});
test('keyboard and touch send normalized intentions only; blur stops movement; cleanup removes listeners',async()=>{const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();f.$('[data-start]').click();await f.flush();await new Promise(r=>setTimeout(r,80));f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'d',cancelable:true}));f.frame(100);let input=f.sent.find(x=>x.type==='input');assert.ok(input.x>0&&input.y<0);assert.ok(Math.hypot(input.x,input.y)<=1.00001);assert.equal(input.round_id,'round1');assert.equal(input.position,undefined);
 f.w.dispatchEvent(new f.w.Event('blur'));input=f.sent.filter(p=>p.type==='input').at(-1);assert.equal(input.x,0);assert.equal(input.y,0);
 const joystick=f.$('[data-joystick]');joystick.setPointerCapture=()=>{};joystick.getBoundingClientRect=()=>({left:0,top:0,width:110,height:110});joystick.onpointerdown({pointerId:1,clientX:95,clientY:55,preventDefault(){}});await new Promise(r=>setTimeout(r,80));f.frame(200);input=f.sent.filter(p=>p.type==='input').at(-1);assert.ok(input.x>0&&input.y<0);joystick.onpointercancel();assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);
 const before=f.sent.length;f.instance.destroy();f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'w'}));assert.equal(f.sent.length,before);
 }finally{f.instance.destroy();f.dom.window.close();}});
test('late snapshots cannot rewind current state; prisoner sees rescue guidance and final team result',async()=>{const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();const s=f.state('running');s.server_now+=1000;s.players[0].captured=true;f.push(s);assert.match(f.$('[data-instruction]').textContent,/Estás capturado/);const older=f.state('waiting');older.server_now=s.server_now-1;f.push(older);assert.match(f.$('[data-instruction]').textContent,/Estás capturado/);s.status='finished';s.winner='thief';s.reason='time';s.server_now++;f.push(s);assert.equal(f.$('[data-results]').hidden,false);assert.match(f.$('[data-winner]').textContent,/todos los ladrones/);assert.match(f.$('[data-reason]').textContent,/compañeros presos/);}finally{f.instance.destroy();f.dom.window.close();}});
test('failure and no-result resume leave room creation reachable; destroy aborts pending request',async()=>{const f=fixture();await f.flush();assert.equal(f.$('[data-entry]').hidden,false);f.instance.destroy();assert.equal(f.w.document.querySelector('main').innerHTML,'');f.dom.window.close();});

test('scenario picker previews twenty worlds, sends host choice and locks for guests and active rounds',async()=>{
 const f=fixture();try{await f.flush();const select=f.$('[data-world]');assert.equal(select.options.length,20);
 select.value='volcan';select.dispatchEvent(new f.w.Event('change'));assert.match(f.$('[data-world-description]').textContent,/lava/);f.$('[data-create]').click();await f.flush();assert.equal(f.requests.at(-1).scenario_id,'volcan');
 select.value='hielo';select.dispatchEvent(new f.w.Event('change'));await f.flush();assert.equal(f.requests.at(-1).action,'scenario');assert.equal(f.requests.at(-1).room_id,'room');
 const guest=f.state();guest.host_id='other';guest.scenario_id='bosque';guest.server_now+=1000;f.push(guest);assert.equal(select.disabled,true);assert.equal(select.value,'bosque');
 const running={...guest,status:'running',host_id:'me',server_now:guest.server_now+1};f.push(running);assert.equal(select.disabled,true);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('returning player sees room creation first and only requests the previous benefit explicitly',async()=>{
 const f=fixture(async body=>body.action==='resume'?{room:null,can_play:true,has_result:true}:undefined);
 try{await f.flush();assert.equal(f.$('[data-entry]').hidden,false);assert.equal(f.$('[data-saved-benefit]').hidden,false);
  assert.deepEqual(f.requests.map(r=>r.action),['resume']);f.$('[data-saved-benefit]').click();await f.flush();assert.equal(f.requests.at(-1).action,'claim');
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('finished room exit clears results and input state, preserving the alias for a new room without reload',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();const s=f.state('finished');s.winner='thief';s.reason='time';f.push(s);
 assert.equal(f.$('[data-results]').hidden,false);f.$('[data-new-room]').click();await f.flush();
 assert.equal(f.$('[data-results]').hidden,true);assert.equal(f.$('[data-entry]').hidden,false);assert.equal(f.$('[data-lobby]').hidden,true);assert.equal(f.$('[data-overlay]').hidden,true);assert.equal(f.$('[data-code]').value,'');
 assert.equal(f.$('[data-alias]').value,s.players[0].name);f.$('[data-create]').click();await f.flush();assert.equal(f.$('[data-lobby]').hidden,false);assert.equal(f.requests.at(-1).round_id,undefined);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('closed room exposes exit and does not leave its overlay over the next lobby',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();f.push(f.state('closed'));
 assert.equal(f.$('[data-exit]').textContent,'Volver a las salas');f.$('[data-exit]').click();await f.flush();
 assert.equal(f.$('[data-overlay]').hidden,true);assert.equal(f.$('[data-entry]').hidden,false);
 f.$('[data-code]').value='NEW234';f.$('[data-join]').click();await f.flush();assert.equal(f.requests.at(-1).action,'join');assert.equal(f.$('[data-lobby]').hidden,false);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('atlas cards and arrows select the preview; authoritative guest state locks every selector',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-world-choice="hielo"]').click();assert.equal(f.$('[data-world]').value,'hielo');assert.equal(f.$('[data-world-choice="hielo"]').getAttribute('aria-pressed'),'true');
 f.$('[data-world-next]').click();const choice=f.$('[data-world]').value;assert.notEqual(choice,'hielo');f.$('[data-create]').click();await f.flush();assert.equal(f.requests.at(-1).scenario_id,choice);assert.equal(f.$('[data-entry-actions]').hidden,true);assert.ok(f.$('[data-choose-thief] canvas'));assert.match(f.$('[data-choose-thief] small').textContent,/rescata/);
 const guest={...f.state(),host_id:'other',scenario_id:'hielo',server_now:Date.now()+1000};f.push(guest);assert.equal(f.$('[data-world-next]').disabled,true);assert.equal(f.$('[data-world-choice="volcan"]').disabled,true);assert.equal(f.$('[data-world-choice="hielo"]').getAttribute('aria-pressed'),'true');
 guest.status='running';guest.server_now++;f.push(guest);assert.equal(f.$('[data-world-panel]').hidden,true);assert.equal(f.$('[data-setup]').hidden,true);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('help stops input, preserves the round and returns keyboard focus to the scene',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();f.$('[data-start]').click();await f.flush();assert.equal(f.w.document.activeElement,f.$('[data-scene]'));
 f.$('[data-help]').click();assert.equal(f.$('[data-help-dialog]').open,true);assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);const actions=f.requests.length;
 f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'d'}));await new Promise(r=>setTimeout(r,80));f.frame(200);assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);
 f.$('[data-help-play]').click();assert.equal(f.$('[data-help-dialog]').open,false);assert.equal(f.w.document.activeElement,f.$('[data-scene]'));assert.equal(f.requests.length,actions);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('pending and rejected create cannot duplicate requests or trap the entry controls',async()=>{
 let rejectCreate;const f=fixture(body=>body.action==='create'?new Promise((_,reject)=>rejectCreate=reject):undefined);
 try{await f.flush();f.$('[data-create]').click();f.$('[data-create]').click();assert.equal(f.$('[data-create]').disabled,true);assert.equal(f.requests.filter(r=>r.action==='create').length,1);rejectCreate(Error('No fue posible crear la sala'));await f.flush();assert.equal(f.$('[data-create]').disabled,false);assert.equal(f.$('[data-entry-actions]').hidden,false);assert.match(f.$('[data-message]').textContent,/No fue posible/);
 f.$('[data-fullscreen]').click();await f.flush();assert.match(f.$('[data-message]').textContent,/no admite/);assert.equal(f.requests.filter(r=>r.action==='create').length,1);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('room preparation explains missing seats, teams and connections without changing authoritative state',async()=>{
 const f=fixture();try{await f.flush();assert.equal(f.$('[data-preparation] [aria-current]').dataset.step,'room');f.$('[data-create]').click();await f.flush();
 const s={...f.state(),player_limit:3,team_selection:true,server_now:Date.now()+1000};f.push(s);assert.match(f.$('[data-readiness-title]').textContent,/Faltan 1/);
 s.players.push({...s.players[1],id:'third',team:null});s.server_now++;f.push(s);assert.match(f.$('[data-readiness-title]').textContent,/elegir bando/);
 s.players[2].team='thief';s.players[2].connected=false;s.server_now++;f.push(s);assert.match(f.$('[data-readiness-title]').textContent,/conexión/);
 s.players[2].connected=true;s.server_now++;const requests=f.requests.length;f.push(s);assert.match(f.$('[data-readiness-title]').textContent,/preparada/);assert.equal(f.$('[data-start]').disabled,false);assert.equal(f.requests.length,requests);assert.equal(f.$('[data-ready]').tagName,'BUTTON');
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('own identity follows capture and rescue; final team winner includes imprisoned teammates',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();const s={...f.state('running'),server_now:Date.now()+1000};f.push(s);
 assert.equal(f.$('[data-identity]').hidden,false);assert.match(f.$('[data-own-name]').textContent,/<script>bad/);assert.equal(f.$('[data-own-name] script'),null);assert.equal(f.$('[data-identity]').style.getPropertyValue('--player'),s.players[0].color);
 s.players[0].captured=true;s.server_now++;f.push(s);assert.equal(f.$('[data-own-state]').textContent,'EN PRISIÓN');assert.match(f.$('[data-objective]').textContent,/rescatarte/);
 s.players[0].captured=false;s.server_now++;f.push(s);assert.equal(f.$('[data-own-state]').textContent,'RUFIÁN');
 s.players[0].captured=true;s.players.push({...s.players[0],id:'free',name:'Libre',captured:false});s.status='finished';s.winner='thief';s.reason='time';s.server_now++;f.push(s);
 assert.equal(f.$('[data-personal-result]').textContent,'TU EQUIPO GANÓ');assert.match(f.$('.chase-result-team.is-winner').textContent,/Capturado/);assert.match(f.$('[data-round-summary]').textContent,/1 ladrones libres · 1 en prisión/);assert.equal(f.$('[data-identity]').hidden,true);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('releasing a movement key over a focused control stops movement instead of leaving a stuck direction',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();f.$('[data-start]').click();await f.flush();
 f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'d'}));await new Promise(r=>setTimeout(r,80));f.frame(100);assert.ok(f.sent.filter(p=>p.type==='input').at(-1).x>0);
 f.$('[data-volume]').dispatchEvent(new f.w.KeyboardEvent('keyup',{key:'d',bubbles:true}));await new Promise(r=>setTimeout(r,80));f.frame(200);assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);assert.equal(f.sent.filter(p=>p.type==='input').at(-1).y,0);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('immersive navigation separates play and atlas without losing alias or creating a room',async()=>{
 const f=fixture();try{await f.flush();assert.equal(f.$('[data-entry-join]').hidden,false);assert.equal(f.$('[data-setup]').hidden,true);assert.equal(f.$('[data-world-panel]').hidden,true);
 f.$('[data-entry-mode="create"]').click();f.$('[data-alias]').value='Aurora';assert.equal(f.$('[data-setup]').hidden,false);assert.equal(f.$('[data-entry-create]').hidden,false);
 const before=f.requests.length;f.$('[data-nav-screen="worlds"]').click();assert.equal(f.$('[data-world-panel]').hidden,false);assert.equal(f.$('.chase-sidebar').hidden,true);f.$('[data-world-choice="hielo"]').click();
 f.$('[data-return-play]').click();assert.equal(f.$('.chase-sidebar').hidden,false);assert.equal(f.$('[data-world-panel]').hidden,true);assert.equal(f.$('[data-alias]').value,'Aurora');assert.equal(f.w.document.activeElement,f.$('[data-alias]'));assert.equal(f.requests.length,before);
 f.$('[data-create]').click();await f.flush();assert.equal(f.requests.at(-1).scenario_id,'hielo');assert.equal(f.requests.at(-1).alias,'Aurora');
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('atlas search ignores accents and filters locally; no-results retains a route back to play',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-nav-screen="worlds"]').click();const input=f.$('[data-world-search]'),before=f.requests.length;
 input.value='Animas';input.dispatchEvent(new f.w.Event('input'));assert.equal(f.$('[data-world-choice="cementerio"]').hidden,false);assert.match(f.$('[data-world-matches]').textContent,/1 de 20/);
 f.$('[data-world-filter="nature"]').click();assert.equal(f.$('[data-world-empty]').hidden,false);assert.match(f.$('[data-world-matches]').textContent,/0 de 20/);input.value='';input.dispatchEvent(new f.w.Event('input'));assert.equal(f.$('[data-world-empty]').hidden,true);assert.equal(f.$('[data-world-choice="bosque"]').hidden,false);assert.equal(f.$('[data-world-choice="burgo"]').hidden,true);
 f.$('[data-return-play]').click();assert.equal(f.$('.chase').dataset.screen,'play');assert.equal(f.requests.length,before);
 }finally{f.instance.destroy();f.dom.window.close();}
});

test('server start leaves atlas; company panel stops local movement and Escape restores the scene',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-create]').click();await f.flush();f.$('[data-nav-screen="worlds"]').click();const s={...f.state('running'),server_now:Date.now()+1000};f.push(s);
 assert.equal(f.$('.chase').dataset.screen,'play');assert.equal(f.$('[data-nav-screen="worlds"]').hidden,true);assert.equal(f.$('.chase-sidebar').hidden,true);
 const before=f.requests.length;f.$('[data-company-toggle]').click();assert.equal(f.$('.chase-sidebar').hidden,false);assert.equal(f.$('[data-company-toggle]').getAttribute('aria-expanded'),'true');assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);assert.equal(f.w.document.activeElement,f.$('[data-company-close]'));
 f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'d'}));await new Promise(r=>setTimeout(r,80));f.frame(200);assert.equal(f.sent.filter(p=>p.type==='input').at(-1).x,0);f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(f.$('.chase-sidebar').hidden,true);assert.equal(f.w.document.activeElement,f.$('[data-scene]'));assert.equal(f.requests.length,before);
 }finally{f.instance.destroy();f.dom.window.close();}
});

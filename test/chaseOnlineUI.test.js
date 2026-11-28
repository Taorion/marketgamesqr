const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),C=require('../activacion/policias-core');
const read=name=>fs.readFileSync(path.join(__dirname,'../activacion/'+name),'utf8');
function fixture({empty=false,url='https://example.test/jugar/guardias-y-rufianes/',expired=false}={}){
 const dom=new JSDOM(read('policias-online.html'),{url,runScripts:'outside-only'}),w=dom.window,requests=[],sent=[],frames=[];let frame,room=null,denied=expired;
 Object.defineProperty(w.document,'hidden',{value:false});w.QoriChaseCore=C;w.QoriChaseView={portrait(){},create:()=>({draw:s=>frames.push(s)})};w.requestAnimationFrame=cb=>{frame=cb;return 1;};w.cancelAnimationFrame=()=>{};
 class Socket{constructor(){Socket.instance=this;this.readyState=1;}send(body){sent.push(JSON.parse(body));}close(){this.readyState=3;}}w.WebSocket=Socket;
 const state=(spectator=false)=>({online:true,spectator,visibility:'public',id:'00000000-0000-4000-8000-000000000001',code:'ABC234',own_id:spectator?null:'me',host_id:'me',round:1,round_id:'00000000-0000-4000-8000-000000000002',status:spectator?'running':'waiting',scenario_id:'burgo',server_now:Date.now(),starts:Date.now()-1000,ends:Date.now()+180000,auto_starts:Date.now()+15000,config:C.CONFIG,player_limit:8,team_selection:true,events:[],event_seq:0,players:[{id:'me',name:'Luna',team:'thief',x:50,y:20,color:C.COLORS[0],connected:true},{id:'other',name:'<img src=x>',team:'police',x:2,y:3,color:C.COLORS[1],connected:true}]});
 w.fetch=async(url,options={})=>{const body=options.body?JSON.parse(options.body):null;requests.push({url,body});let data;
  if(url.endsWith('/session'))data={id:'me',guest_token:'test-guest-token-with-enough-characters'};
  else if(url.includes('/watch'))data={room:room=state(true),live:{path:'/api/public/chase-live',token:'watch'}};
  else if(url.includes('/rooms?'))data={rooms:empty?[]:[{id:state().id,code:'ABC234',scenario_id:'burgo',players:2,capacity:8,free_slots:6,joinable:true,status:'waiting'},{id:'full',code:'DEF234',scenario_id:'hielo',players:8,capacity:8,free_slots:0,joinable:false,status:'running'}],has_more:false};
  else {if(denied){denied=false;return {ok:false,status:403,json:async()=>({message:'Tu acceso venció. Vuelve a entrar al juego.'})};}if(['create','join'].includes(body.action))room=state();if(body.action==='leave')room=null;data={room,live:room?{path:'/api/public/chase-live',token:'play'}:null};}
  return {ok:true,status:200,json:async()=>data};
 };
 if(expired)w.sessionStorage.setItem('qori-chase-online-guest','expired-token');
 for(const name of ['policias-shell.js','policias.js','policias-online.js'])w.eval(read(name));
 const flush=async()=>{for(let i=0;i<7;i++)await new Promise(r=>setImmediate(r));};
 return {w,dom,requests,sent,frames,flush,$:s=>w.document.querySelector(s),get frame(){return frame;},destroy(){w.dispatchEvent(new w.Event('pagehide'));dom.window.close();}};
}
test('public directory shows seats and watching, blocks a full room and joins without invitation coordination',async()=>{
 const f=fixture();try{await f.flush();assert.equal(f.$('[data-directory-list]').children.length,2);assert.equal(f.$('[data-public-join="DEF234"]').disabled,true);assert.equal(f.$('[data-public-watch="full"]').disabled,false);
 f.$('[data-public-join="ABC234"]').click();await f.flush();assert.match(f.$('[data-directory-message]').textContent,/apodo/);
 f.$('[data-public-alias]').value='Viajero';f.$('[data-public-alias]').dispatchEvent(new f.w.Event('input'));f.$('[data-public-join="ABC234"]').click();await f.flush();
 const join=f.requests.find(r=>r.body?.action==='join');assert.equal(join.body.code,'ABC234');assert.equal(join.body.alias,'Viajero');assert.ok(join.body.guest_token);assert.equal(f.$('[data-online-hall]').hidden,true);assert.equal(f.$('[data-start]').disabled,false);
 assert.equal(f.$('[data-benefit]').hidden,true);f.$('[data-exit]').click();await f.flush();assert.equal(f.$('[data-online-hall]').hidden,false);
 }finally{f.destroy();}
});
test('quick play creates a public eight-seat room when empty; explicit hosting allows private access',async()=>{
 const f=fixture({empty:true});try{await f.flush();assert.match(f.$('[data-directory-message]').textContent,/No hay salas/);f.$('[data-public-alias]').value='Nieve';f.$('[data-public-alias]').dispatchEvent(new f.w.Event('input'));f.$('[data-quick]').click();await f.flush();
 const body=f.requests.find(r=>r.body?.action==='create').body;assert.equal(body.visibility,'public');assert.equal(body.player_limit,8);
 f.$('[data-exit]').click();await f.flush();f.$('[data-online-visibility]').value='private';f.$('[data-create]').click();await f.flush();assert.equal(f.requests.filter(r=>r.body?.action==='create').at(-1).body.visibility,'private');
 }finally{f.destroy();}
});
test('spectating needs no player membership, offers per-player camera and never transmits movement',async()=>{
 const f=fixture();try{await f.flush();f.$('[data-public-watch]').click();await f.flush();assert.equal(f.$('.chase').classList.contains('is-spectating'),true);assert.match(f.w.location.search,/watch=/);assert.equal(f.$('[data-watch-target]').options.length,3);assert.equal(f.$('[data-watch-target] img'),null);assert.equal(f.$('[data-ready]').disabled,true);
 f.$('[data-watch-target]').value='other';f.$('[data-watch-target]').dispatchEvent(new f.w.Event('change'));f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'d'}));f.frame(500);assert.equal(f.frames.at(-1).camera_target,'other');assert.equal(f.sent.filter(s=>s.type==='input').length,0);
 const before=f.requests.filter(r=>r.body?.action==='leave').length;f.$('[data-exit]').click();await f.flush();assert.equal(f.requests.filter(r=>r.body?.action==='leave').length,before);assert.equal(f.w.location.search,'');assert.equal(f.$('[data-online-hall]').hidden,false);
 }finally{f.destroy();}
});
test('shared watch links reopen as spectators and expired guest credentials recover once',async()=>{
 const watcher=fixture({url:'https://example.test/jugar/guardias-y-rufianes/?watch=00000000-0000-4000-8000-000000000001'});try{await watcher.flush();assert.equal(watcher.$('.chase').classList.contains('is-spectating'),true);assert.equal(watcher.requests.filter(r=>r.url.endsWith('/session')).length,0);}finally{watcher.destroy();}
 const f=fixture({expired:true});try{await f.flush();assert.equal(f.requests.filter(r=>r.url.endsWith('/session')).length,1);assert.equal(f.$('[data-online-hall]').hidden,false);}finally{f.destroy();}
});

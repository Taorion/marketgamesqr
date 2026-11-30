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

test('online host selects duration when creating and changing lobby; guests see read-only settings',async()=>{const f=fixture({empty:true});try{await f.flush();f.$('[data-host]').click();f.$('#online-game [data-alias]').value='Luna';const d=f.$('[data-duration]');assert.deepEqual([...d.options].map(o=>o.value),['60','120','180','240','300']);d.value='300';d.dispatchEvent(new f.w.Event('change'));f.$('[data-create]').click();await f.flush();assert.equal(f.requests.find(r=>r.body?.action==='create').body.duration_seconds,300);d.value='60';d.dispatchEvent(new f.w.Event('change'));await f.flush();assert.equal(f.requests.find(r=>r.body?.action==='duration').body.duration_seconds,60);f.frame(100);const room={...f.frames.at(-1),own_id:'other',host_id:'me',config:{...C.CONFIG,duration_seconds:240}};f.w.WebSocket.instance.onmessage({data:JSON.stringify({type:'state',room})});assert.equal(d.value,'240');assert.equal(d.disabled,true);}finally{f.destroy();}});

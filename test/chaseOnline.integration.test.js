const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{Client}=require('pg');
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55447/qori_chase_online_qa';process.env.DB_SSL='false';process.env.JWT_SECRET='online-local-qa-only';
const {pool,query}=require('../backend/src/config/db'),S=require('../backend/src/services/chaseOnlineService'),C=require('../activacion/policias-core');
test.before(async()=>{
 assert.equal(new URL(process.env.DATABASE_URL).pathname,'/qori_chase_online_qa');
 const admin=new Client({connectionString:'postgresql://postgres@127.0.0.1:55447/postgres'});await admin.connect();try{if(!(await admin.query("select 1 from pg_database where datname='qori_chase_online_qa'")).rowCount)await admin.query('create database qori_chase_online_qa');}finally{await admin.end();}
 await query(fs.readFileSync(path.join(__dirname,'../database/migrations/20261129001000_qori_chase_online.sql'),'utf8').replaceAll('create table ','create table if not exists ').replaceAll('create index ','create index if not exists '));
});
test.beforeEach(()=>query('truncate qori_chase_online_rooms cascade'));test.after(()=>pool.end());
const guest=()=>S.guest(),call=(p,action,extra={})=>S.act(S.authenticate(p.guest_token),{action,...extra}),create=(p,extra={})=>call(p,'create',{alias:'Luna',player_limit:8,...extra});
const mutate=async(id,fn)=>{const row=(await query('select state from qori_chase_online_rooms where id=$1',[id])).rows[0];fn(row.state);await query('update qori_chase_online_rooms set state=$2 where id=$1',[id,row.state]);};
async function pair(extra={}){const a=guest(),b=guest(),r=await create(a,extra);return {a,b,room:(await call(b,'join',{alias:'Sol',code:r.room.code})).room};}
test('worldwide public directory filters availability without exposing private rooms, credentials or organization data',async()=>{
 const pub=await create(guest(),{scenario_id:'bosque'}),priv=await create(guest(),{visibility:'private',scenario_id:'hielo'});
 const list=await S.list();assert.deepEqual(list.rooms.map(r=>r.id),[pub.room.id]);assert.equal(list.rooms[0].free_slots,7);
 assert.equal((await S.list({scenario:'hielo'})).rooms.length,0);assert.equal((await S.list({scenario:'bosque',status:'waiting'})).rooms.length,1);
 assert.ok(!JSON.stringify(list).includes('guest_token'));assert.ok(!JSON.stringify(list).includes('host_id'));assert.ok(!JSON.stringify(list).includes('activation_id'));
 await assert.rejects(S.watch(priv.room.id),/espectadores/);const viewer=await S.watch(pub.room.id);assert.equal(viewer.spectator,true);assert.equal(viewer.own_id,null);assert.ok(viewer.players.every(p=>p.seen===undefined&&p.input===undefined));
});
test('eight independent guests race for seats; ninth rejected, unique colors, opposite roles reserved',async()=>{
 const people=Array.from({length:9},guest),r=await create(people[0]);
 const joined=await Promise.allSettled(people.slice(1).map((p,i)=>call(p,'join',{code:r.room.code,alias:'P'+i})));
 assert.equal(joined.filter(r=>r.status==='fulfilled').length,7);assert.match(joined.find(r=>r.status==='rejected').reason.message,/llena/);
 const room=(await call(people[0],'state')).room;assert.equal(room.players.length,8);assert.equal(new Set(room.players.map(p=>p.color)).size,8);
 assert.equal(room.players.filter(p=>p.team==='police').length,4);assert.equal(room.players.filter(p=>p.team==='thief').length,4);
 const present=people.filter(p=>room.players.some(q=>q.id===p.id));await call(present[7],'team',{team:'police'});for(const p of present.slice(0,7))await call(p,'team',{team:'thief'});await assert.rejects(call(present[7],'team',{team:'thief'}),/otro equipo/);
 assert.equal((await S.watch(room.id)).players.length,8);assert.equal((await S.list()).rooms[0].joinable,false);
});
test('public rooms start with two connected roles automatically without requiring all eight seats',async()=>{
 const {a,room}=await pair();assert.ok(room.auto_starts>Date.now());assert.equal(room.player_limit,8);
 await mutate(room.id,s=>{s.auto_starts=Date.now()-1;});const running=(await S.tick(room.id));assert.equal(running.status,'countdown');assert.equal(running.players.length,2);
 assert.equal((await S.list()).rooms[0].joinable,false);await assert.rejects(call(guest(),'join',{alias:'Late',code:room.code}),/ya comenzó/);
 const before=(await call(a,'resume')).room;assert.equal(before.round_id,running.round_id);assert.equal(before.players[0].color,room.players[0].color);
});
test('private rooms require host start, reject spectators and remain joinable by code',async()=>{
 const {a,b,room}=await pair({visibility:'private'});assert.equal(room.auto_starts,null);assert.equal((await S.list()).rooms.length,0);
 await assert.rejects(call(b,'start'),/anfitrión/);assert.equal((await call(a,'start')).room.status,'countdown');await assert.rejects(S.watch(room.id),/espectadores/);
});
test('spectator cannot move, join the roster, extend a disconnected player lease or obtain activation authority',async()=>{
 const {a,room}=await pair();const before=(await query('select state from qori_chase_online_rooms where id=$1',[room.id])).rows[0].state;
 const claims={scope:'online',role:'spectator',room:room.id,sub:guest().id};
 await S.streamAction(claims,{type:'heartbeat'});await assert.rejects(S.streamAction(claims,{type:'input',round_id:'fake',seq:0,x:1,y:0}),/solo pueden mirar/);
 const after=(await query('select state from qori_chase_online_rooms where id=$1',[room.id])).rows[0].state;
 assert.deepEqual(after.players,before.players);assert.equal((await query('select count(*)::int n from qori_chase_online_members')).rows[0].n,2);
 assert.throws(()=>S.authenticate(a.guest_token.slice(0,-8)+'tampered'),/venció/);
});
test('stale sockets and delayed rounds cannot mutate another room or a rematch',async()=>{
 const {a,room}=await pair();await call(a,'leave');const newer=(await create(a)).room;
 await assert.rejects(S.streamAction({scope:'online',role:'player',room:room.id,sub:a.id},{type:'input',seq:10,x:1,y:0}),/sala cambió/);
 assert.equal((await call(a,'state')).room.id,newer.id);
 const b=guest();await call(b,'join',{alias:'Partner',code:newer.code});const first=(await call(a,'start')).room;
 await mutate(newer.id,s=>C.finish(s,'thief','time',Date.now()));const lobby=(await call(a,'restart',{round_id:first.round_id})).room;
 assert.ok(lobby.players.every(p=>!p.captured&&p.z===0));assert.equal(lobby.players[0].color,first.players[0].color);
 const second=(await call(a,'start',{round_id:first.round_id})).room;assert.notEqual(second.round_id,first.round_id);await assert.rejects(call(a,'team',{round_id:first.round_id,team:'police'}),/ronda cambió/);
});
test('empty/disconnected lobbies disappear; host departure transfers authority; expired sessions can create again',async()=>{
 const {a,b,room}=await pair();await call(a,'leave');assert.equal((await call(b,'state')).room.host_id,b.id);
 await mutate(room.id,s=>s.players.forEach(p=>p.seen=Date.now()-31000));await S.sweep();assert.equal((await S.list()).rooms.length,0);assert.equal((await call(b,'resume')).room,null);
 assert.notEqual((await create(b)).room.id,room.id);await call(b,'leave');assert.equal((await S.list()).rooms.length,0);
});
test('directory pagination is bounded and only active public rooms are eligible',async()=>{
 for(let i=0;i<26;i++)await create(guest(),{scenario_id:i%2?'bosque':'hielo'});
 const first=await S.list(),second=await S.list({page:1});assert.equal(first.rooms.length,24);assert.equal(first.has_more,true);assert.equal(second.rooms.length,2);assert.equal(second.has_more,false);
 assert.equal(new Set(first.rooms.concat(second.rooms).map(r=>r.id)).size,26);
 const r=(await query("select id from qori_chase_online_rooms limit 1")).rows[0];await mutate(r.id,s=>{s.version=0;});assert.equal((await S.list()).rooms.length,24);
 const permissions=(await query("select relrowsecurity,has_table_privilege('anon',oid,'select') anon_read,has_table_privilege('authenticated',oid,'select') authenticated_read from pg_class where relname in ('qori_chase_online_rooms','qori_chase_online_members')")).rows;
 assert.equal(permissions.length,2);assert.ok(permissions.every(p=>p.relrowsecurity&&!p.anon_read&&!p.authenticated_read));
});
test('HTTP and WebSocket players plus spectator share a real round, capture, result and rematch',async()=>{
 const express=require('express'),{WebSocket}=require('ws'),app=express(),controller=require('../backend/src/controllers/chaseOnlineController'),live=require('../backend/src/services/chaseLiveService');
 app.use(express.json());app.post('/session',controller.session);app.post('/action',controller.action);app.get('/rooms',controller.list);app.get('/rooms/:id/watch',controller.watch);app.use((e,req,res,next)=>res.status(e.status||400).json({message:e.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const stop=live.attach(server),origin='http://127.0.0.1:'+server.address().port,sockets=[];
 const post=async(url,body={})=>{const response=await fetch(origin+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:response.status,...await response.json()};};
 const connect=data=>new Promise((resolve,reject)=>{const ws=new WebSocket(origin.replace('http','ws')+data.path,{origin});sockets.push(ws);ws.on('error',reject);ws.once('open',()=>ws.send(JSON.stringify({type:'auth',token:data.token})));ws.once('message',raw=>resolve({ws,state:JSON.parse(raw).room}));});
 try{
  const a=await post('/session'),b=await post('/session'),create=await post('/action',{guest_token:a.guest_token,action:'create',alias:'Alice',player_limit:2});assert.equal(create.status,200);
  const joined=await post('/action',{guest_token:b.guest_token,action:'join',alias:'Bob',code:create.room.code});assert.equal(joined.status,200);
  const w1=await connect(create.live),w2=await connect(joined.live),observed=await fetch(origin+'/rooms/'+create.room.id+'/watch').then(r=>r.json()),watcher=await connect(observed.live);
  assert.equal(watcher.state.own_id,null);assert.equal(watcher.state.spectator,true);assert.equal(w1.state.own_id,a.id);assert.equal(w2.state.own_id,b.id);
  const latest=[];watcher.ws.on('message',raw=>latest.push(JSON.parse(raw).room));
  const start=await post('/action',{guest_token:a.guest_token,action:'start'});assert.equal(start.room.status,'countdown');
  await mutate(create.room.id,s=>{s.status='running';s.starts=Date.now()-100;s.updated=Date.now()-25;s.players.forEach(p=>Object.assign(p,{x:8,y:15,z:0,seen:Date.now()}));});
  const deadline=Date.now()+5000;while(!latest.some(s=>s.winner==='police'&&s.status==='finished')&&Date.now()<deadline)await new Promise(r=>setTimeout(r,30));assert.ok(latest.some(s=>s.winner==='police'&&s.status==='finished'));assert.ok(latest.every(s=>s.own_id===null&&s.spectator));
  const rematch=await post('/action',{guest_token:a.guest_token,action:'restart',round_id:start.room.round_id});assert.equal(rematch.room.status,'waiting');assert.ok(rematch.room.players.every(p=>!p.captured));
  const forged=await post('/action',{guest_token:observed.live.token,action:'start'});assert.equal(forged.status,403);
  const rejected=new Promise(r=>watcher.ws.once('close',(code)=>r(code)));watcher.ws.send(JSON.stringify({type:'input',round_id:start.room.round_id,seq:99,x:1,y:0}));assert.equal(await rejected,1008);
  for(const field of [{player_limit:9},{x:999},{visibility:'secret'}])assert.equal((await post('/action',{guest_token:a.guest_token,action:'create',...field})).status,400);
 }finally{for(const ws of sockets)ws.terminate();stop();await new Promise(r=>server.close(r));}
});

test('layout revisions isolate old clients, preserve legacy rooms, and survive a rematch',async()=>{
 const a=guest(),b=guest(),old=guest();const current=await create(a,{layout_revision:3});
 assert.equal(current.room.layout_revision,3);
 await assert.rejects(call(b,'join',{code:current.room.code,alias:'Old'}),/Actualiza/);
 await assert.rejects(S.watch(current.room.id),/Actualiza/);
 assert.equal((await S.watch(current.room.id,3)).layout_revision,3);
 assert.equal((await S.list()).rooms.length,0);assert.equal((await S.list({layout_revision:3})).rooms.length,1);
 const legacy=await create(old);assert.equal(legacy.room.layout_revision,2);
 assert.deepEqual((await S.list()).rooms.map(r=>r.id),[legacy.room.id]);
 await call(b,'join',{code:current.room.code,alias:'New',layout_revision:3});
 const first=(await call(a,'start',{layout_revision:3})).room;
 await mutate(current.room.id,s=>C.finish(s,'thief','time',Date.now()));
 const again=(await call(a,'restart',{round_id:first.round_id,layout_revision:3})).room;assert.equal(again.layout_revision,3);
 assert.ok(again.players.every(p=>!p.captured));
 await call(a,'leave');await call(b,'leave');assert.equal((await S.list({layout_revision:3})).rooms.length,1);
 await call(b,'join',{code:legacy.room.code,alias:'Compatible',layout_revision:3});assert.equal((await call(b,'state',{layout_revision:3})).room.layout_revision,2);
});

test('every scenario supports layout 4 rooms, spectators, restart and legacy client rejection',async()=>{
 for(const world of C.WORLDS){const a=guest(),b=guest(),old=guest(),created=await create(a,{layout_revision:4,scenario_id:world.id,visibility:'public'}),room=created.room;
  assert.equal(room.layout_revision,4);assert.equal(room.scenario_id,world.id);assert.equal(C.mapFor(world.id,room.layout_revision).districts.length,9);
  assert.ok((await S.list({layout_revision:4})).rooms.some(r=>r.id===room.id));assert.ok(!(await S.list({layout_revision:3})).rooms.some(r=>r.id===room.id));
  await assert.rejects(call(old,'join',{code:room.code,alias:'Old',layout_revision:3}),/Actualiza/);await assert.rejects(S.watch(room.id,3),/Actualiza/);
  const watched=await S.streamAction({scope:'online',role:'spectator',room:room.id},{type:'heartbeat'});assert.equal(watched.layout_revision,4);assert.equal(watched.spectator,true);
  await call(b,'join',{code:room.code,alias:'New',layout_revision:4});const started=(await call(a,'start',{layout_revision:4})).room;assert.equal(started.layout_revision,4);
  await mutate(room.id,s=>C.finish(s,'thief','time',Date.now()));const replay=(await call(a,'restart',{layout_revision:4,round_id:started.round_id})).room;assert.equal(replay.layout_revision,4);assert.equal(replay.status,'waiting');
  await call(a,'leave');await call(b,'leave');
 }
});

test('all twenty expedition rooms preserve revision 5 for players, spectators and rematches; old clients stay isolated',async()=>{
 for(const world of C.WORLDS){const a=guest(),b=guest(),old=guest(),created=await create(a,{layout_revision:5,scenario_id:world.id,visibility:'public'}),room=created.room,map=C.mapFor(world.id,5);
  assert.equal(room.layout_revision,5);assert.ok(map.width>=74);assert.ok((await S.list({layout_revision:5})).rooms.some(r=>r.id===room.id));assert.ok(!(await S.list({layout_revision:4})).rooms.some(r=>r.id===room.id));await assert.rejects(call(old,'join',{code:room.code,alias:'Old',layout_revision:4}),/Actualiza/);await assert.rejects(S.watch(room.id,4),/Actualiza/);
  const watched=await S.watch(room.id,5);assert.equal(watched.layout_revision,5);assert.equal((await S.streamAction({scope:'online',role:'spectator',room:room.id,sub:old.id},{type:'heartbeat'})).layout_revision,5);await assert.rejects(S.streamAction({scope:'activation',role:'spectator',room:room.id,sub:old.id},{type:'heartbeat'}),/inválido/);await call(b,'join',{code:room.code,alias:'New',layout_revision:5});assert.equal((await S.streamAction({scope:'online',role:'player',room:room.id,sub:b.id},{type:'heartbeat'})).layout_revision,5);const started=(await call(a,'start',{layout_revision:5})).room;assert.equal(started.layout_revision,5);for(const p of started.players)assert.equal(C.blocked(p.x,p.y,C.CONFIG.radius,map),false);
  await mutate(room.id,s=>C.finish(s,'thief','time',Date.now()));const replay=(await call(a,'restart',{layout_revision:5,round_id:started.round_id})).room;assert.equal(replay.layout_revision,5);assert.equal(replay.status,'waiting');await call(a,'leave');await call(b,'leave');
 }
});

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
test('all twenty expedition rooms preserve revision 6 for players, spectators and rematches; old clients stay isolated',async()=>{
 for(const world of C.WORLDS){const a=guest(),b=guest(),old=guest(),created=await create(a,{layout_revision:6,scenario_id:world.id,visibility:'public'}),room=created.room,map=C.mapFor(world.id,6);
  assert.equal(room.layout_revision,6);assert.ok(map.width>=74);assert.ok((await S.list({layout_revision:6})).rooms.some(r=>r.id===room.id));assert.ok(!(await S.list({layout_revision:4})).rooms.some(r=>r.id===room.id));await assert.rejects(call(old,'join',{code:room.code,alias:'Old',layout_revision:4}),/Actualiza/);await assert.rejects(S.watch(room.id,4),/Actualiza/);
  const watched=await S.watch(room.id,6);assert.equal(watched.layout_revision,6);assert.equal((await S.streamAction({scope:'online',role:'spectator',room:room.id,sub:old.id},{type:'heartbeat'})).layout_revision,6);await assert.rejects(S.streamAction({scope:'activation',role:'spectator',room:room.id,sub:old.id},{type:'heartbeat'}),/inválido/);await call(b,'join',{code:room.code,alias:'New',layout_revision:6});assert.equal((await S.streamAction({scope:'online',role:'player',room:room.id,sub:b.id},{type:'heartbeat'})).layout_revision,6);const started=(await call(a,'start',{layout_revision:6})).room;assert.equal(started.layout_revision,6);for(const p of started.players)assert.equal(C.blocked(p.x,p.y,C.CONFIG.radius,map),false);
  await mutate(room.id,s=>C.finish(s,'thief','time',Date.now()));const replay=(await call(a,'restart',{layout_revision:6,round_id:started.round_id})).room;assert.equal(replay.layout_revision,6);assert.equal(replay.status,'waiting');await call(a,'leave');await call(b,'leave');
 }
});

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

test('duration is validated on the server, shared with guests, preserved by manual start and rematch',async()=>{
 for(const seconds of [60,120,180,240,300]){const {a,b,room}=await pair({visibility:'private',duration_seconds:seconds});assert.equal(room.config.duration_seconds,seconds);await assert.rejects(call(b,'duration',{duration_seconds:60}),/anfitrión/);const started=(await call(a,'start')).room;assert.equal(started.ends-started.starts,seconds*1000);await assert.rejects(call(a,'duration',{duration_seconds:60,round_id:started.round_id}),/siguiente ronda/);await mutate(room.id,s=>C.finish(s,'thief','time',Date.now()));const replay=(await call(a,'restart',{round_id:started.round_id})).room;assert.equal(replay.config.duration_seconds,seconds);await assert.rejects(call(a,'duration',{duration_seconds:60,round_id:'stale'}),/ronda cambió/);const changed=(await call(a,'duration',{duration_seconds:120,round_id:started.round_id})).room;assert.equal(changed.config.duration_seconds,120);assert.equal((await call(b,'state')).room.config.duration_seconds,120);const next=(await call(a,'start',{round_id:started.round_id})).room;assert.equal(next.ends-next.starts,120000);}
 for(const duration_seconds of [0,59,61,301,-60,null,'60'])await assert.rejects(create(guest(),{duration_seconds}),/duración/);
 assert.equal((await create(guest())).room.config.duration_seconds,180);
});
test('public auto-start uses host duration, spectators receive it, room settings remain isolated',async()=>{
 const first=await pair({duration_seconds:60}),other=await pair({duration_seconds:300});await call(first.a,'duration',{duration_seconds:240});assert.equal((await call(other.a,'state')).room.config.duration_seconds,300);await mutate(first.room.id,s=>s.auto_starts=Date.now()-1);const started=await S.tick(first.room.id);assert.equal(started.ends-started.starts,240000);assert.equal((await S.watch(first.room.id)).config.duration_seconds,240);
});

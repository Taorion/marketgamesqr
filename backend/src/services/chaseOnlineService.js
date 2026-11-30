const crypto=require('node:crypto'),jwt=require('jsonwebtoken');
const {env}=require('../config/env'),{query,withTransaction}=require('../config/db');
const {badRequest,forbidden,notFound}=require('../utils/http');
const C=require('../../../activacion/policias-core'),{snapshot}=require('./chaseService');
const AUD='qori-chase-guest-v1',key=crypto.createHmac('sha256',env.jwtSecret).update(AUD).digest();
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=()=>Array.from({length:6},()=>alphabet[crypto.randomInt(alphabet.length)]).join('');
const AUTO_MS=15000;
const durationSeconds=(value=180)=>{if(![60,120,180,240,300].includes(value))throw badRequest('Elige una duración de 1, 2, 3, 4 o 5 minutos.');return value;};
function guest(){const id=crypto.randomUUID();return {guest_token:jwt.sign({sub:id},key,{algorithm:'HS256',audience:AUD,expiresIn:'30d'}),id};}
function authenticate(token){try{const p=jwt.verify(token,key,{algorithms:['HS256'],audience:AUD});if(!/^[0-9a-f-]{36}$/i.test(p.sub))throw Error();return p.sub;}catch(_){throw forbidden('Tu acceso venció. Vuelve a entrar al juego.');}}
const playable=s=>s.players.length>=2&&s.players.every(p=>p.team&&!p.abandoned)&&['police','thief'].every(team=>s.players.some(p=>p.team===team));
function publicState(row,id,now=Date.now(),spectator=false){return {...snapshot(row,id,now),online:true,spectator,visibility:row.visibility,auto_starts:row.state.auto_starts||null};}
async function save(db,row){await db.query('update qori_chase_online_rooms set state=$2,status=$3,host_id=$4,expires_at=to_timestamp($5/1000.0) where id=$1',[row.id,row.state,row.state.status,row.host_id,row.state.expires]);}
async function advance(db,row,now){
 const s=row.state;C.advance(s,now);
 if(s.status==='waiting'){
  const removed=s.players.filter(p=>now-p.seen>=C.CONFIG.abandon_ms);s.players=s.players.filter(p=>now-p.seen<C.CONFIG.abandon_ms);
  if(removed.length)await db.query('delete from qori_chase_online_members where room_id=$1 and player_id=any($2::uuid[])',[row.id,removed.map(p=>p.id)]);
  if(!s.players.length)s.status='closed';
  else if(!s.players.some(p=>p.id===row.host_id))row.host_id=s.players[0].id;
  if(s.status==='waiting'&&row.visibility==='public'&&playable(s)){
   if(!s.auto_starts)s.auto_starts=now+AUTO_MS;
   if(now>=s.auto_starts&&s.players.every(p=>now-p.seen<C.CONFIG.disconnected_ms)){C.start(s,now,crypto.randomUUID(),s.config||{});s.auto_starts=null;}
  }else s.auto_starts=null;
 }
 if(s.status==='closed')await db.query('delete from qori_chase_online_members where room_id=$1',[row.id]);
 await save(db,row);return row;
}
async function list({scenario,status,page=0,layout_revision=2}={}){
 const rows=(await query(`select id,code,visibility,state,created_at from qori_chase_online_rooms
  where visibility='public' and status in ('waiting','countdown','running') and expires_at>now()
   and state->>'version'=$1 and exists(select 1 from jsonb_array_elements(state->'players') p where (p->>'seen')::numeric>$2)
   and coalesce((state->>'layout_revision')::int,2)<=$6
   and ($3::text is null or state->>'scenario_id'=$3) and ($4::text is null or status=$4)
  order by created_at desc,id limit 25 offset $5`,[String(C.VERSION),Date.now()-C.CONFIG.disconnected_ms,scenario||null,status||null,page*24,layout_revision])).rows;
 return {rooms:rows.slice(0,24).map(r=>({id:r.id,code:r.code,layout_revision:r.state.layout_revision||2,scenario_id:r.state.scenario_id,status:r.state.status,players:r.state.players.length,capacity:C.capacity(r.state),free_slots:Math.max(0,C.capacity(r.state)-r.state.players.length),joinable:r.state.status==='waiting'&&r.state.players.length<C.capacity(r.state),auto_starts:r.state.auto_starts||null})),has_more:rows.length>24,page,server_now:Date.now()};
}
async function watch(roomId,revision=2){return withTransaction(async db=>{
 const row=(await db.query("select * from qori_chase_online_rooms where id=$1 and visibility='public' for update",[roomId])).rows[0];
 if(!row)throw notFound('Esta sala no está disponible para espectadores.');
 if((row.state.layout_revision||2)>revision)throw badRequest('Actualiza Guardias y Rufianes a la versión más reciente para ver los escenarios nuevos.');
 await advance(db,row,Date.now());if(row.state.status==='closed')throw notFound('La sala terminó o quedó vacía.');
 return publicState(row,null,Date.now(),true);
});}
async function leave(db,row,id,now){
 const s=row.state,p=s.players.find(p=>p.id===id);
 if(p&&['countdown','running'].includes(s.status)){p.abandoned=true;p.seen=now-C.CONFIG.abandon_ms;p.input={x:0,y:0,until:0};if(p.team==='thief')C.capture(s,p,null,now,'abandon');C.contacts(s,now);}
 await db.query('delete from qori_chase_online_members where player_id=$1 and room_id=$2',[id,row.id]);
 if(s.status==='waiting'){s.players=s.players.filter(p=>p.id!==id);C.forceTeams(s);C.place(s);s.auto_starts=null;}
 const members=(await db.query('select player_id from qori_chase_online_members where room_id=$1',[row.id])).rows;
 if(!members.length)s.status='closed';else if(row.host_id===id)row.host_id=members[0].player_id;
 await save(db,row);
}
async function act(id,body){return withTransaction(async db=>{
 await db.query("set local statement_timeout='8s'");
 await db.query('select pg_advisory_xact_lock(hashtextextended($1,1))',[id]);
 let member=(await db.query('select room_id from qori_chase_online_members where player_id=$1',[id])).rows[0],row;
 const now=Date.now();
 if(member){row=(await db.query('select * from qori_chase_online_rooms where id=$1 for update',[member.room_id])).rows[0];if(body.bound_room&&row?.id!==body.bound_room)throw forbidden('La sala cambió. Vuelve a conectar.');if(row)await advance(db,row,now);if(!row||row.state.status==='closed'||!row.state.players.some(p=>p.id===id)){member=null;row=null;}}
 if(body.bound_room&&!row)throw forbidden('La sesión de la sala terminó.');
 if(['resume','leave','state'].includes(body.action)&&!row)return {room:null};
 if(body.action==='leave'){if(body.room_id&&body.room_id!==row.id)return {room:publicState(row,id,now)};await leave(db,row,id,now);return {room:null};}
 if(!row&&body.action==='create'){
  const state=C.lobby(now);state.layout_revision=[3,4,5,6].includes(body.layout_revision)?body.layout_revision:2;state.config=C.normalize({duration_seconds:durationSeconds(body.duration_seconds)});state.player_limit=body.player_limit||8;state.team_selection=true;state.scenario_id=body.scenario_id||'burgo';
  for(let i=0;i<5&&!row;i++)row=(await db.query('insert into qori_chase_online_rooms(code,host_id,visibility,state) values($1,$2,$3,$4) on conflict(code) do nothing returning *',[code(),id,body.visibility||'public',state])).rows[0];
  if(!row)throw badRequest('No se pudo crear la sala. Intenta de nuevo.');
 }else if(!row&&body.action==='join'){
  row=(await db.query('select * from qori_chase_online_rooms where code=$1 for update',[body.code||''])).rows[0];if(!row)throw notFound('No encontramos esa sala.');await advance(db,row,now);
 }else if(!row)throw forbidden('Primero entra a una sala.');
 if(body.action==='join'&&body.code!==row.code)throw badRequest('Sal de tu sala antes de entrar a otra.');
 if(body.room_id&&body.room_id!==row.id)throw badRequest('La sala cambió. Vuelve a conectar.');
 const s=row.state;if(body.action!=='leave'&&!body.bound_room&&(s.layout_revision||2)>(body.layout_revision||2))throw badRequest('Actualiza Guardias y Rufianes a la versión más reciente para entrar en los escenarios nuevos.');let p=s.players.find(p=>p.id===id);
 if(!p){
  if(!['create','join'].includes(body.action)||s.status!=='waiting')throw badRequest('La sala ya comenzó o está cerrada. Puedes observar las salas públicas.');
  if(s.players.length>=C.capacity(s))throw badRequest('La sala está llena. Elige otra o entra a mirar.');
  const name=String(body.alias||'').trim();if(!name||name.length>16)throw badRequest('Escribe un apodo de 1 a 16 caracteres.');
  const inserted=await db.query('insert into qori_chase_online_members(player_id,room_id) values($1,$2) on conflict(player_id) do nothing returning player_id',[id,row.id]);if(!inserted.rowCount)throw badRequest('Ya estás en otra sala.');
  p={id,name,color:C.COLORS.find(c=>!s.players.some(p=>p.color===c)),team:s.players.filter(p=>p.team==='police').length<s.players.filter(p=>p.team==='thief').length?'police':'thief',ready:true,seen:now,captured:false};s.players.push(p);C.forceTeams(s);C.place(s);
 }
 if(s.round>0&&['ready','start','restart','scenario','capacity','team','duration'].includes(body.action)&&body.round_id!==s.round_id)throw badRequest('La ronda cambió. Actualiza la sala.');
 p.seen=now;
 if(['ready','team','capacity','scenario','start','duration'].includes(body.action)&&s.status!=='waiting')throw badRequest('Espera a la siguiente ronda.');
 if(body.action==='ready')p.ready=body.ready===true;
 if(body.action==='team'){
  if(!C.canChoose(s,p,body.team))throw badRequest('Debe quedar un cupo para el otro equipo.');p.team=body.team;p.team_forced=false;C.forceTeams(s);C.place(s);
 }
 if(['capacity','scenario','start','duration'].includes(body.action)){
  if(row.host_id!==id)throw forbidden('Solo el anfitrión puede cambiar esta opción.');
  if(body.action==='capacity'){
   if(!body.player_limit||body.player_limit<s.players.length||['police','thief'].some(t=>s.players.filter(p=>p.team===t).length>=body.player_limit))throw badRequest('Elige cupos suficientes para ambos equipos.');s.player_limit=body.player_limit;C.forceTeams(s);
  }
  if(body.action==='duration'){if(body.duration_seconds===undefined)throw badRequest('Elige la duración de la ronda.');s.config=C.normalize({duration_seconds:durationSeconds(body.duration_seconds)});s.auto_starts=null;}
  if(body.action==='scenario'){if(!C.WORLDS.some(w=>w.id===body.scenario_id))throw badRequest('Escenario no disponible.');s.scenario_id=body.scenario_id;C.place(s);}
  if(body.action==='start'){if(!playable(s)||s.players.some(p=>now-p.seen>=C.CONFIG.disconnected_ms))throw badRequest('Se necesita al menos un guarda y un ladrón conectados.');C.start(s,now,crypto.randomUUID(),s.config||{});s.auto_starts=null;}
 }
 if(body.action==='restart'){
  if(!['finished','closed'].includes(s.status)||!s.finished)throw badRequest('Espera a que termine la partida.');
  if(row.host_id!==id&&s.players.some(p=>p.id===row.host_id&&now-p.seen<C.CONFIG.disconnected_ms))throw forbidden('El anfitrión prepara la revancha.');
  const members=(await db.query('select player_id from qori_chase_online_members where room_id=$1',[row.id])).rows.map(p=>p.player_id);
  s.players=s.players.filter(p=>members.includes(p.id)&&now-p.seen<C.CONFIG.disconnected_ms);
  await db.query('delete from qori_chase_online_members where room_id=$1 and not(player_id=any($2::uuid[]))',[row.id,s.players.map(p=>p.id)]);
  row.host_id=id;Object.assign(s,{status:'waiting',winner:null,reason:null,events:[],expires:now+C.CONFIG.lobby_ms,auto_starts:null});
  s.players.forEach(p=>Object.assign(p,{captured:false,abandoned:false,ready:true,input:null}));C.forceTeams(s);C.place(s);
 }
 if(body.action==='input')C.input(s,p,body,now);
 await advance(db,row,now);return {room:publicState(row,id,now)};
});}
async function streamAction(claims,body){
 if(claims.scope==='online'&&claims.role==='spectator'){if(body.type!=='heartbeat')throw forbidden('Los espectadores solo pueden mirar.');return watch(claims.room,6);}
 if(claims.scope!=='online'||claims.role!=='player')throw forbidden('Acceso inválido.');
 const result=await act(claims.sub,{...body,bound_room:claims.room,action:body.type==='input'?'input':'state'});
 if(!result.room||result.room.id!==claims.room)throw forbidden('La sala cambió. Vuelve a conectar.');return result.room;
}
async function tick(id){return withTransaction(async db=>{const row=(await db.query('select * from qori_chase_online_rooms where id=$1 for update skip locked',[id])).rows[0];if(!row)return null;await advance(db,row,Date.now());return publicState(row,null);});}
async function sweep(){return withTransaction(async db=>{
 const rows=(await db.query("select * from qori_chase_online_rooms where status<>'closed' order by (state->>'updated')::numeric limit 128 for update skip locked")).rows;for(const row of rows)await advance(db,row,Date.now());
 await db.query("delete from qori_chase_online_rooms where expires_at<now()-interval '1 day'");
});}
module.exports={guest,authenticate,list,watch,act,streamAction,tick,sweep,playable};

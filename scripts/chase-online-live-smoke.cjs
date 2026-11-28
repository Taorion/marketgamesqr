// Authorized release smoke: two temporary guests, one public room and a spectator.
// Uses only the public HTTP/WebSocket contracts and movement intentions. No DB writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),{WebSocket}=require('ws'),C=require('../activacion/policias-core');
const origin='https://gosqori.com',api=origin+'/api/public/chase-online',sockets=[],people=[];let roomId;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,options={}){const response=await fetch(url,{...options,signal:AbortSignal.timeout(15000)}),data=await response.json();if(!response.ok)throw Error(response.status+': '+data.message);return data;}
const post=(path,body={})=>get(api+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const action=(p,action,extra={})=>post('/action',{guest_token:p.guest_token,action,...extra});
function connect(live){return new Promise((resolve,reject)=>{
 const ws=new WebSocket(origin.replace('https','wss')+live.path,{origin});const peer={ws,room:null};sockets.push(peer);const timeout=setTimeout(()=>reject(Error('WebSocket timeout')),15000);
 ws.on('open',()=>ws.send(JSON.stringify({type:'auth',token:live.token})));ws.on('error',reject);ws.on('message',raw=>{const data=JSON.parse(raw);if(data.room){peer.room=data.room;clearTimeout(timeout);resolve(peer);}});
 });}
function pathTo(from,to,map){
 const key=p=>p.x+','+p.y,start={x:Math.round(from.x*2)/2,y:Math.round(from.y*2)/2},goal=key({x:Math.round(to.x*2)/2,y:Math.round(to.y*2)/2});
 const queue=[start],parents=new Map([[key(start),null]]);
 for(let i=0;i<queue.length;i++){const p=queue[i];if(key(p)===goal){const path=[];let at=p;while(at){path.push(at);at=parents.get(key(at));}return path.reverse().filter((q,j,a)=>j===0||j===a.length-1||(q.x-a[j-1].x)!==(a[j+1].x-q.x)||(q.y-a[j-1].y)!==(a[j+1].y-q.y));}
  for(const [x,y]of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){const q={x:p.x+x,y:p.y+y};if(!parents.has(key(q))&&C.traversable(p,q,map,.42)){parents.set(key(q),p);queue.push(q);}}
 }throw Error('No route');
}
async function main(){
 const version=await get(origin+'/api/version');const expected=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();assert.equal(version.render_git_commit,expected);
 let timer;const checks=[];
 try{
  people.push(await post('/session'),await post('/session'));const created=await action(people[0],'create',{alias:'Qori-QA-Luna',visibility:'public',player_limit:2,scenario_id:'burgo'});roomId=created.room.id;
  assert.ok((await get(api+'/rooms')).rooms.some(r=>r.id===roomId));checks.push('public_directory');
  const joined=await action(people[1],'join',{alias:'Qori-QA-Sol',code:created.room.code});const thief=await connect(created.live),cop=await connect(joined.live),observer=await connect((await get(api+'/rooms/'+roomId+'/watch')).live);assert.equal(observer.room.spectator,true);assert.equal(observer.room.own_id,null);checks.push('two_guests_and_spectator');
  timer=setInterval(()=>{for(const peer of sockets)if(peer.ws.readyState===1)peer.ws.send(JSON.stringify({type:'heartbeat'}));},900);
  let deadline=Date.now()+25000;while(cop.room.status!=='running'&&Date.now()<deadline)await sleep(150);assert.equal(cop.room.status,'running');checks.push('automatic_start');
  const round=cop.room.round_id,guard=cop.room.players.find(p=>p.id===people[1].id),rogue=cop.room.players.find(p=>p.id===people[0].id),route=pathTo(guard,rogue,C.mapFor(cop.room.scenario_id));let index=1,seq=100;
  deadline=Date.now()+60000;
  while(cop.room.status==='running'&&Date.now()<deadline){const p=cop.room.players.find(p=>p.id===people[1].id),target=route[Math.min(index,route.length-1)];let dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);if(d<.22&&index<route.length-1){index++;continue;}const scale=Math.max(.45,d);cop.ws.send(JSON.stringify({type:'input',round_id:round,seq:seq++,x:dx/scale,y:dy/scale}));await sleep(100);}
  assert.equal(cop.room.status,'finished');assert.equal(cop.room.winner,'police');assert.ok(cop.room.players.find(p=>p.id===people[0].id).captured);checks.push('movement_contact_prison_police_victory');
  await sleep(200);assert.equal(observer.room.winner,'police');assert.equal(thief.room.winner,'police');
  const rematch=await action(people[0],'restart',{room_id:roomId,round_id:round});assert.equal(rematch.room.status,'waiting');assert.ok(rematch.room.players.every(p=>!p.captured));checks.push('same_room_rematch');
  const next=await action(people[0],'start',{room_id:roomId,round_id:round});assert.notEqual(next.room.round_id,round);checks.push('new_round_identifier');
 }finally{
  if(timer)clearInterval(timer);for(const peer of sockets)peer.ws.terminate();
  for(const p of people)try{await action(p,'leave',{room_id:roomId});}catch(e){console.error('Cleanup: '+e.message);}
 }
 assert.ok(!(await get(api+'/rooms')).rooms.some(r=>r.id===roomId));checks.push('room_removed_after_exit');
 const report={commit:expected,checks,temporary_guests:2,room_closed:true,checked_at:new Date().toISOString()};fs.writeFileSync('tmp/chase-online-live.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

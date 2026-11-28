const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../activacion/policias-core');

test('every ramp can be climbed and descended by both teams without a jump or client elevation',()=>{
 for(const world of C.WORLDS){const m=C.mapFor(world.id);
  for(const r of m.ramps)for(const team of ['police','thief']){
   const horizontal=r.axis==='x',sign=r.from===0?1:-1;
   const p={team,x:horizontal?r.x+(sign>0?-.4:r.w+.4):r.x+r.w/2,y:horizontal?r.y+r.h/2:r.y+(sign>0?-.4:r.h+.4),z:0};
   const initial={...p};
   const distance=4.8,steps=Math.ceil(distance/(C.CONFIG[team==='police'?'police_speed':'thief_speed']*.025));
   for(let i=0;i<steps;i++)C.move(p,horizontal?sign:0,horizontal?0:sign,25,C.CONFIG,m);
   assert.ok(p.z>=Math.max(r.from,r.to)-.001,world.id+' ascent '+team);
   for(let i=0;i<steps;i++)C.move(p,horizontal?-sign:0,horizontal?0:-sign,25,C.CONFIG,m);
   assert.equal(p.z,0,world.id+' descent');assert.ok(Math.hypot(p.x-initial.x,p.y-initial.y)<.001);
  }
 }
});

test('cliffs stop movement in both directions, diagonal corner cutting and long-step tunnelling',()=>{
 const m=C.MAP,p=m.platforms[0],y=p.y+1;
 for(const [x,dx]of [[p.x-.5,1],[p.x+.5,-1]]){const actor={x,y,team:'police'};const start=x;C.move(actor,dx,0,1000,C.CONFIG,m);assert.ok(Math.abs(actor.x-start)<.25);}
 const actor={x:p.x-.5,y:p.y-.5,team:'police'};C.move(actor,1,1,1000,C.CONFIG,m);assert.equal(C.elevation(actor.x,actor.y,m),0);
 assert.equal(C.traversable({x:p.x-1,y},{x:p.x+1,y},m),false);
 assert.equal(C.touching({x:p.x-.1,y},{x:p.x+.1,y},m),false);
});

test('upper-floor captures teleport to ground prison, rescue and recapture retain authority',()=>{
 const s=C.lobby(0);s.players=Array.from({length:4},(_,i)=>({id:String(i),seen:3000,color:C.COLORS[i]}));C.balance(s.players);C.start(s,0,'upper-round',{});C.advance(s,3000);
 const deck=C.MAP.platforms[0],[thief,cop,rescuer]=s.players;
 Object.assign(thief,{x:deck.x+deck.w/2,y:deck.y+deck.h/2,z:deck.z});Object.assign(cop,{x:thief.x+.4,y:thief.y,z:deck.z});C.contacts(s,3025);
 assert.equal(thief.captured,true);assert.equal(thief.z,0);assert.equal(s.events[0].z,deck.z);
 Object.assign(rescuer,{x:thief.x+.4,y:thief.y,z:0});C.contacts(s,3050);assert.equal(thief.captured,false);
 Object.assign(cop,{x:thief.x,y:thief.y,z:0});C.contacts(s,3075);assert.equal(s.winner,'police');assert.equal(s.events.filter(e=>e.type==='capture').length,3);
 C.start(s,10000,'next-round',{});assert.ok(s.players.every(p=>p.z===0&&!p.captured));assert.equal(C.input(s,thief,{round_id:'upper-round',seq:99,x:1,y:0,z:100},13000),false);
});

test('physics upgrade closes old rooms before movement or result mutation',()=>{
 const s=C.lobby(0);s.version=C.VERSION-1;s.status='running';s.starts=0;s.ends=180000;s.players=[{id:'legacy',x:15,y:15,z:0}];
 const players=JSON.stringify(s.players);C.advance(s,4000);assert.equal(s.status,'closed');assert.equal(JSON.stringify(s.players),players);assert.equal(s.winner,undefined);
});

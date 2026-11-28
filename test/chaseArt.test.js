const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture,available}=require('./helpers/chaseArtFixture');
const options={skip:available?false:'Optional native Canvas: npm install --prefix tmp/chase-art-tools --no-package-lock --ignore-scripts @napi-rs/canvas@1.2.1'};
const hash=c=>crypto.createHash('sha256').update(c.toBuffer('image/png')).digest('hex');
test('eight player scene renders lobby, pursuit, prison and effects without mutating authoritative state',options,()=>{
 const f=fixture(),before=JSON.stringify(f.state),count=f.allocations;
 for(const status of ['waiting','countdown','running','finished','closed']){const state={...f.state,status,events:[{type:'capture',player:'2',x:17,y:12,at:5800},{type:'rescue',player:'4',x:23.5,y:19.8,at:5800}]};f.view.draw(state,'0',6000);}
 assert.equal(JSON.stringify(f.state),before);assert.equal(f.allocations,count,'No new offscreen surfaces in the frame loop');
 const pixels=f.canvas.getContext('2d').getImageData(0,0,1080,700).data;let opaque=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]===255)opaque++;assert.equal(opaque,1080*700);
});
test('all eight portraits retain distinct personal colors and readable role differences',options,()=>{
 const f=fixture(),images=new Set();for(const p of f.state.players){const c=f.native.createCanvas(64,72);f.context.QoriChaseView.portrait(c,p);images.add(hash(c));const other=f.native.createCanvas(64,72);f.context.QoriChaseView.portrait(other,{...p,team:p.team==='police'?'thief':'police'});assert.notEqual(hash(c),hash(other));}assert.equal(images.size,8);
});

test('spectator cameras can follow any player without claiming a personal avatar',options,()=>{
 const f=fixture({reduced:true}),s={...f.state,spectator:true,camera_target:'0'},before=JSON.stringify(f.state);f.view.draw(s,null,6000);const first=hash(f.canvas);f.view.draw({...s,camera_target:'1'},null,6000);assert.notEqual(hash(f.canvas),first);f.view.draw({...s,camera_target:''},null,6000);assert.notEqual(hash(f.canvas),first);assert.equal(JSON.stringify(f.state),before);
});
test('mobile follow camera and overview render different valid frames, including prison teleport',options,()=>{
 const f=fixture({width:390,height:390});f.view.draw(f.state,'0',6000,false);const follow=hash(f.canvas);f.view.draw(f.state,'0',6000,true);assert.notEqual(hash(f.canvas),follow);Object.assign(f.state.players[0],{x:21.2,y:18,captured:true});f.view.draw(f.state,'0',6200,false);assert.equal(f.canvas.width,390);assert.equal(f.canvas.height,390);
});

test('desktop cameras follow each own avatar across the expanded world, floors and prison',options,()=>{
 const f=fixture({width:1280,height:720,reduced:true}),C=require('../activacion/policias-core'),m=C.MAP,deck=m.platforms[0];
 const before=JSON.stringify(f.state);f.view.draw(f.state,'0',6100,false);const a=hash(f.canvas);
 f.view.draw(f.state,'1',6100,false);assert.notEqual(hash(f.canvas),a,'each player has a different camera');
 f.view.draw(f.state,'0',6100,true);assert.notEqual(hash(f.canvas),a,'overview is explicit on desktop');
 const state=structuredClone(f.state);Object.assign(state.players[0],{x:deck.x+deck.w/2,y:deck.y+deck.h/2,z:deck.z});
 f.view.draw(state,'0',6100);const upper=hash(f.canvas);Object.assign(state.players[0],m.cells[0],{z:0,captured:true});f.view.draw(state,'0',6100);assert.notEqual(hash(f.canvas),upper);
 assert.equal(JSON.stringify(f.state),before);
});
test('animation advances but reduced-motion scene is stable',options,()=>{
 const animated=fixture();animated.view.draw(animated.state,'0',6100);const first=hash(animated.canvas);animated.view.draw(animated.state,'0',6500);assert.notEqual(hash(animated.canvas),first);
 const reduced=fixture({reduced:true});reduced.view.draw(reduced.state,'0',6100);const still=hash(reduced.canvas);reduced.view.draw(reduced.state,'0',6500);assert.equal(hash(reduced.canvas),still);
});

test('articulated sprites have twelve distinct strides, eight facings and separate prison/unassigned poses',options,()=>{
 const f=fixture(),c=f.native.createCanvas(100,110),ctx=c.getContext('2d');
 const render=(p,t)=>{ctx.clearRect(0,0,100,110);f.context.QoriChaseView.sprite(ctx,p,50,95,t,1.1);return hash(c);};
 for(const team of ['police','thief']){
  const p={...f.state.players[0],team,moving:true,captured:false,dx:1,dy:0},poses=new Set();
  for(let i=0;i<12;i++)poses.add(render(p,i*48));assert.equal(poses.size,12);
  const dirs=new Set(),cachedDirs=new Set();for(const [dx,dy]of [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]){dirs.add(render({...p,dx,dy},144));f.view.draw({...f.state,players:[{...p,dx,dy}]},null,144);cachedDirs.add(hash(f.canvas));}assert.equal(dirs.size,8);assert.equal(cachedDirs.size,8);
  assert.notEqual(render({...p,moving:false},144),render({...p,captured:true},144));assert.notEqual(render(p,144),render({...p,team:null},144));
 }
});

test('biome motion and event effects preserve state, expire and respect reduced motion',options,()=>{
 const f=fixture();for(const id of ['bosque','volcan','hielo','reloj']){const s={...f.state,scenario_id:id},before=JSON.stringify(s);f.view.draw(s,'0',6100);const first=hash(f.canvas);f.view.draw(s,'0',6550);assert.notEqual(hash(f.canvas),first);assert.equal(JSON.stringify(s),before);}
 const s={...f.state,events:[{type:'capture',player:'2',x:15,y:12,at:5800}],server_now:6000};f.view.draw(s,'0',6100);const effect=hash(f.canvas);f.view.draw({...s,events:[]},'0',6100);assert.notEqual(hash(f.canvas),effect);const clean=hash(f.canvas);f.view.draw({...s,server_now:7000},'0',6100);assert.equal(hash(f.canvas),clean);
 const r=fixture({reduced:true});for(const id of ['bosque','volcan','reloj']){const s={...r.state,scenario_id:id};r.view.draw(s,'0',6100);const first=hash(r.canvas);r.view.draw(s,'0',6550);assert.equal(hash(r.canvas),first);}
});

test('idle characters preserve their last facing; new rounds reset presentation memory',options,()=>{
 const f=fixture(),p={...f.state.players[0],moving:true,captured:false,dx:-1,dy:-1},s={...f.state,players:[p]};
 f.view.draw(s,null,6200);f.view.draw({...s,players:[{...p,moving:false}]},null,6200);const facing=hash(f.canvas);
 const stopped={...s,players:[{...p,moving:false,dx:0,dy:0}]},before=JSON.stringify(stopped);f.view.draw(stopped,null,6200);assert.equal(hash(f.canvas),facing);assert.equal(JSON.stringify(stopped),before);
 f.view.draw({...stopped,round_id:'next-round'},null,6200);assert.notEqual(hash(f.canvas),facing);
});

test('fountain, windmill, books and gears animate with bounded surfaces and respect reduced motion',options,()=>{
 for(const reduced of [false,true]){const f=fixture({reduced});for(const scenario_id of ['jardin','otono','biblioteca','reloj','victoriano','hielo']){
  const s={...f.state,scenario_id,players:[]};f.view.draw(s,null,6100);const before=hash(f.canvas),surfaces=f.allocations;f.view.draw(s,null,6700);assert.equal(f.allocations,surfaces);if(reduced)assert.equal(hash(f.canvas),before,scenario_id);else assert.notEqual(hash(f.canvas),before,scenario_id);
 }}
});

const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),C=require('../activacion/policias-core');
const hash=m=>crypto.createHash('sha256').update(JSON.stringify(m)).digest('hex');
test('interiors occupy all four quadrants, furnish raised routes and have a central plaza in all 20 maps',()=>{
 for(const w of C.WORLDS){const m=C.mapFor(w.id,3),old=C.mapFor(w.id,2);assert.equal(m.layout_revision,3);assert.ok(m.obstacles.length>=50,w.id);assert.equal(m.plazas.length,1,w.id+' interior plaza');assert.ok(m.districts.length>=6,w.id+' distinct blocks');
  for(const [qx,qy]of [[0,0],[1,0],[0,1],[1,1]])assert.ok(m.obstacles.filter(o=>o.kind!=='bars'&&o.x>m.width*.12&&o.x<m.width*.88&&o.y>m.height*.12&&o.y<m.height*.88&&+(o.x>m.width/2)===qx&&+(o.y>m.height/2)===qy).length>=4,w.id+' interior quadrant '+qx+qy);
  for(const p of m.platforms)assert.ok(m.obstacles.filter(o=>o.z===p.z&&o.x>=p.x&&o.x<p.x+p.w&&o.y>=p.y&&o.y<p.y+p.h).length>=3,w.id+' furnished terrace');
  assert.ok(m.obstacles.length>old.obstacles.length*1.5,w.id);assert.ok(m.roads.length>=20);assert.ok(m.obstacles.some(o=>o.art),w.id+' landmark');
 }
});
test('persisted v2 rooms keep byte-identical geometry; new rounds explicitly declare layout 4',()=>{
 const legacy=require('./fixtures/legacy-layout-hashes.json');for(const w of C.WORLDS)assert.equal(hash(C.mapFor(w.id,2)),legacy[w.id],w.id);
 assert.equal(C.lobby(0).layout_revision,4);
 const room=C.lobby(0);delete room.layout_revision;room.players=[{id:'a',team:'thief'},{id:'b',team:'police'}];C.start(room,0,'legacy',{});assert.equal(room.layout_revision,undefined);C.capture(room,room.players[0],room.players[1],3000);assert.equal(room.players[0].x,C.mapFor('burgo',2).cells[0].x);
});
test('supplied set dressing has no peripheral skyline loop; scenery is based on the physical map',()=>{
 const view=fs.readFileSync(path.join(__dirname,'../activacion/policias-view.js'),'utf8');assert.ok(!view.includes('iso(-3.2,u'));assert.ok(!view.includes('Authored peripheral districts'));assert.ok(view.includes('M.roads'));assert.ok(view.includes('layout_revision'));
});

const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../activacion/policias-core');
test('all 20 realms reserve a connected street grid and organized neighborhoods',()=>{
 for(const w of C.WORLDS){const m=C.mapFor(w.id);assert.equal(m.layout_revision,4,w.id);assert.equal(m.districts.length,9);assert.equal(new Set(m.districts.map(d=>d.id)).size,9);assert.equal(m.platforms.length,3);assert.equal(m.ramps.length,6);assert.equal(m.plazas.length,1);
  const streets=m.roads.filter(r=>['avenue','promenade','lane'].includes(r.kind));assert.equal(streets.length,12);
  for(const r of streets){assert.ok(r.a.x===r.b.x||r.a.y===r.b.y);const x=Math.min(r.a.x,r.b.x)-r.width/2,y=Math.min(r.a.y,r.b.y)-r.width/2,ex=Math.max(r.a.x,r.b.x)+r.width/2,ey=Math.max(r.a.y,r.b.y)+r.width/2;for(const o of m.obstacles.filter(o=>!o.z)){assert.ok(o.x+o.w<=x||o.x>=ex||o.y+o.h<=y||o.y>=ey,w.id+' blocked '+r.kind+' by '+o.visual_asset);}}
  for(const d of m.districts.filter(d=>['neighborhood','grove'].includes(d.style))){const lots=m.obstacles.filter(o=>o.district===d.id&&o.lot!=null);assert.ok(lots.length>=4,w.id+' sparse '+d.name);assert.equal(new Set(lots.map(o=>o.lot)).size,lots.length);for(const row of [0,1]){const facades=lots.filter(o=>Math.floor(o.lot/3)===row);assert.ok(facades.length>=2);const ys=facades.map(o=>o.y+o.h);assert.ok(Math.max(...ys)-Math.min(...ys)<=.5,w.id+' aligned facade row');}}
  for(const o of m.obstacles)assert.ok(m.districts.some(d=>d.id===o.district),'Every prop belongs to a district');
 }
});
test('existing revision 2 and 3 rooms retain byte-identical maps',()=>{
 for(const [revision,fixture]of [[2,'legacy-layout-hashes'],[3,'interior-layout-hashes']]){const hashes=require('./fixtures/'+fixture+'.json');for(const w of C.WORLDS)assert.equal(crypto.createHash('sha256').update(JSON.stringify(C.mapFor(w.id,revision))).digest('hex'),hashes[w.id],w.id+' revision '+revision);}
 assert.equal(C.lobby(0).layout_revision,4);
});

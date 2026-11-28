const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture,available}=require('./helpers/chaseArtFixture');
const options={skip:available?false:'Install optional native Canvas QA dependency'};
const hash=canvas=>crypto.createHash('sha256').update(canvas.toBuffer('image/png')).digest('hex');

test('delayed painted atlas replaces fallback once, preserving round state and bounded frame surfaces',options,()=>{
  const decoded=fixture({reduced:true}).context.QoriChaseArt;
  let pending,requested;function Image(){pending=decoded;Object.defineProperty(pending,'src',{set(value){requested=value;},configurable:true});return pending;}
  const f=fixture({reduced:true,painted:false,Image}),before=JSON.stringify(f.state);
  f.view.draw(f.state,'0',6240);const fallback=hash(f.canvas),surfaces=f.allocations;
  assert.equal(requested,'/activacion/chase-art/medieval-atlas-v1.webp');
  assert.equal(typeof pending.onload,'function');
  f.view.draw(f.state,'0',6280);assert.equal(f.allocations,surfaces);assert.equal(hash(f.canvas),fallback);
  pending.onload();f.view.draw(f.state,'0',6280);assert.notEqual(hash(f.canvas),fallback);
  const loaded=f.allocations;assert.ok(loaded>surfaces);f.view.draw(f.state,'0',6320);assert.equal(f.allocations,loaded);
  assert.equal(JSON.stringify(f.state),before);
});

test('a failed atlas download leaves a fully playable procedural renderer',options,()=>{
  const f=fixture({painted:false,Image:class {set src(value){this.failedUrl=value;}}}),before=JSON.stringify(f.state),count=f.allocations;
  for(const status of ['waiting','running','finished'])f.view.draw({...f.state,status},'0',6240);
  assert.equal(JSON.stringify(f.state),before);assert.equal(f.allocations,count);
  const d=f.canvas.getContext('2d').getImageData(0,0,1,1).data;assert.equal(d[3],255);
});

test('shipped atlas has six independent transparent cells with detailed opaque subjects',options,()=>{
  const f=fixture(),c=f.native.createCanvas(1536,1024),ctx=c.getContext('2d');ctx.drawImage(f.context.QoriChaseArt,0,0);
  for(let cell=0;cell<6;cell++){
    const d=ctx.getImageData(cell%3*512,Math.floor(cell/3)*512,512,512).data;let clear=0,solid=0;const colors=new Set();
    for(let i=0;i<d.length;i+=4){if(d[i+3]<5)clear++;if(d[i+3]>230){solid++;colors.add(d[i]+','+d[i+1]+','+d[i+2]);}}
    assert.ok(clear>20000,'Transparent padding for cell '+cell);assert.ok(solid>15000,'Visible subject for cell '+cell);assert.ok(colors.size>2000,'Textured materials for cell '+cell);
  }
});

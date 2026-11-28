const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../activacion/policias-core'),{fixture,available}=require('./helpers/chaseArtFixture');
const options={skip:available?false:'Optional native Canvas required'};
function layout(axis,z){
 const p={id:'ramp-test',x:8,y:8,w:6,h:6,z,axis};
 const ramps=[-1,1].map(sign=>axis==='x'?{x:sign<0?4:14,y:9.5,w:4,h:3,from:sign<0?0:z,to:sign<0?z:0,axis,platform:p.id}:{x:9.5,y:sign<0?4:14,w:3,h:4,from:sign<0?0:z,to:sign<0?z:0,axis,platform:p.id});
 return {width:22,height:22,platforms:[p],ramps,obstacles:[],cells:[],prison:{x:40,y:40,w:5,h:5}};
}
function render(map){const f=fixture({width:1060,height:700,reduced:true,core:{...C,mapFor:()=>map}});f.view.draw({...f.state,players:[]},null,6240,true);return f;}
const pixel=(f,x,y)=>Array.from(f.canvas.getContext('2d').getImageData(Math.round(x),Math.round(y),1,1).data).join(',');

test('rear ramps never overwrite the interior of their upper landing on either axis or height',options,()=>{
 for(const axis of ['x','y'])for(const z of [2,3,4]){
  const m=layout(axis,z),withRamp=render(m),without=render({...m,ramps:m.ramps.filter(r=>r.from!==0)});
  for(let x=8.3;x<13.8;x+=.2)for(let y=8.3;y<13.8;y+=.2){
   const q=withRamp.view.iso(x,y,z*24);assert.equal(pixel(withRamp,q.x,q.y),pixel(without,q.x,q.y),axis+' height '+z+' landing '+x+','+y);
  }
 }
});

test('front ramps have opaque masonry between the walking surface and the street',options,()=>{
 for(const axis of ['x','y']){
  const m=layout(axis,4),withRamp=render(m),without=render({...m,ramps:[]}),r=m.ramps[1];let changed=0,total=0;
  for(let t=.2;t<.81;t+=.1)for(let h=.25;h<.76;h+=.25){
   const x=axis==='x'?r.x+r.w*t:r.x+r.w,y=axis==='y'?r.y+r.h*t:r.y+r.h;
   const q=withRamp.view.iso(x,y,(r.from+(r.to-r.from)*t)*24*h);total++;
   if(pixel(withRamp,q.x,q.y)!==pixel(without,q.x,q.y))changed++;
  }
  assert.ok(changed/total>.85,axis+' solid wedge silhouette');
 }
});

test('a player halfway up a steep rear ramp is occluded by the upper landing',options,()=>{
 const m=layout('x',4),f=render(m),r=m.ramps[0],x=r.x+r.w/2,y=r.y+r.h/2,z=C.elevation(x,y,m),q=f.view.iso(x,y,z*24);
 const read=()=>Array.from(f.canvas.getContext('2d').getImageData(Math.round(q.x),Math.round(q.y)-4,1,1).data);
 const empty=read(),player={...f.state.players[0],x,y,z,captured:false,moving:false};
 f.view.draw({...f.state,players:[player]},null,6240,true);const occupied=read();
 assert.ok(occupied.slice(0,3).every((v,i)=>Math.abs(v-empty[i])<=40),'Terrain covers the feet while a faint silhouette remains');
});

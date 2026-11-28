// Deterministic native Canvas renders, not browser screenshots.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const C=require('../activacion/policias-core'),{fixture}=require('../test/helpers/chaseArtFixture');
const out=path.resolve(__dirname,'../docs/qa/policias-ramps');fs.mkdirSync(out,{recursive:true});
const previous=execFileSync('git',['show','19278351:activacion/policias-view.js'],{encoding:'utf8'});
for(const [name,source]of [['before',previous],['after',undefined]]){
 const host=fixture(),sheet=host.native.createCanvas(1260,720),ctx=sheet.getContext('2d');ctx.fillStyle='#26362f';ctx.fillRect(0,0,1260,720);
 for(const [row,axis]of ['x','y'].entries())for(const [col,z]of [2,3,4].entries()){
  const p={id:'proof',x:8,y:8,w:6,h:6,z,axis};
  const ramps=[-1,1].map(sign=>axis==='x'?{x:sign<0?4:14,y:9.5,w:4,h:3,from:sign<0?0:z,to:sign<0?z:0,axis,platform:p.id}:{x:9.5,y:sign<0?4:14,w:3,h:4,from:sign<0?0:z,to:sign<0?z:0,axis,platform:p.id});
  const m={width:22,height:22,platforms:[p],ramps,obstacles:[],cells:[],prison:{x:40,y:40,w:5,h:5}};
  const f=fixture({width:1060,height:700,reduced:true,source,core:{...C,mapFor:()=>m}});
  f.view.draw({...f.state,players:[]},null,6240,true);
  // Full scene is 1060x700, so this crop is an exact 1:1 view of the ramps.
  ctx.drawImage(f.canvas,320,245,420,340,col*420,row*360+20,420,340);
  ctx.fillStyle='#eed6a3';ctx.font='14px sans-serif';ctx.fillText('Eje '+axis+' · altura '+z,col*420+12,row*360+18);
 }
 fs.writeFileSync(path.join(out,name+'.png'),sheet.toBuffer('image/png'));
}
const f=fixture({width:1280,height:720,reduced:true});const m=C.mapFor('burgo'),r=m.ramps[0];
for(const [name,t]of [['lower',.1],['middle',.5],['upper',.9]]){
 const x=r.axis==='x'?r.x+r.w*t:r.x+r.w/2,y=r.axis==='y'?r.y+r.h*t:r.y+r.h/2;
 const p={...f.state.players[0],x,y,z:C.elevation(x,y,m),captured:false,moving:false};
 f.view.draw({...f.state,players:[p]},p.id,6240);fs.writeFileSync(path.join(out,name+'.png'),f.canvas.toBuffer('image/png'));
}
console.log('Saved before/after six-ramp contact sheets and three player ascent views. Native Canvas only.');

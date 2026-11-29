// Native renderer evidence for the actual rectangular terraces reported by the user.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const C=require('../activacion/policias-core'),{fixture}=require('../test/helpers/chaseArtFixture');
const folder=path.resolve(__dirname,'../docs/qa/policias-ramp-wall');fs.mkdirSync(folder,{recursive:true});
const m=C.MAP,W=(m.width+m.height)*20+180,H=(m.width+m.height)*10+260;
const previous=execFileSync('git',['show','577d43eb:activacion/policias-view.js'],{encoding:'utf8'}),current=fs.readFileSync(path.join(__dirname,'../activacion/policias-view.js'),'utf8');
const host=fixture(),sheet=host.native.createCanvas(1200,680),ctx=sheet.getContext('2d');ctx.fillStyle='#26372e';ctx.fillRect(0,0,1200,680);
for(const [row,source]of [previous,current].entries()){
 const f=fixture({width:W,height:H,reduced:true,source});f.view.draw({...f.state,players:[]},null,6240,true);
 m.ramps.filter(r=>r.from>0).forEach((r,i)=>{
  const p=f.view.iso(r.x+r.w/2,r.y+r.h/2,(r.from+r.to)*12);
  ctx.drawImage(f.canvas,p.x-100,p.y-110,200,160,i*400,row*340+20,400,320);
  ctx.font='14px sans-serif';ctx.fillStyle='#f1deb4';ctx.fillText((row?'DESPUÉS':'ANTES')+' · '+m.platforms[i].name,i*400+10,row*340+16);
 });
}
fs.writeFileSync(path.join(folder,'comparison.png'),sheet.toBuffer('image/png'));
console.log('Real-map before/after renderer comparison saved. Not a browser screenshot.');

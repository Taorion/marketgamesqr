// Reproducible images from the actual game Canvas renderer, not browser screenshots.
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {fixture}=require('../test/helpers/chaseArtFixture'),C=require('../activacion/policias-core');
const folder=path.resolve(__dirname,'../docs/qa/policias-medieval');fs.mkdirSync(folder,{recursive:true});
const save=(name,canvas)=>fs.writeFileSync(path.join(folder,name+'.png'),canvas.toBuffer('image/png'));
const f=fixture({width:1280,height:720,reduced:true});
function prepare(f,id,x,y){
  f.state.scenario_id=id;C.place(f.state);f.state.players.forEach(p=>{p.captured=false;p.moving=false;});
  const map=C.mapFor(id);if(x===undefined){const deck=map.platforms[0];x=deck.x+deck.w/2;y=deck.y+deck.h/2;}
  for(const [i,dx,dy]of [[0,0,0],[1,-.9,.3]])Object.assign(f.state.players[i],{x:x+dx,y:y+dy,z:C.elevation(x+dx,y+dy,map),dx:1,dy:0});
  return map;
}
prepare(f,'burgo',36,20);f.view.draw(f.state,'0',6240);save('burgo-pursuit',f.canvas);
prepare(f,'burgo',13.7,7.6);f.view.draw(f.state,'0',6240);save('old-quarter',f.canvas);
for(const i of [0,2])C.capture(f.state,f.state.players[i],f.state.players[1],4500);
f.view.draw(f.state,'0',6240);save('prison',f.canvas);
for(const id of ['bosque','castillo','canales']){prepare(f,id);f.view.draw(f.state,'0',6240);save(id,f.canvas);}
const mobile=fixture({width:390,height:520,reduced:true});prepare(mobile,'burgo',13.7,7.6);mobile.view.draw(mobile.state,'0',6240);save('mobile',mobile.canvas);
const sheet=f.native.createCanvas(1056,280),ctx=sheet.getContext('2d');ctx.fillStyle='#323b33';ctx.fillRect(0,0,1056,280);ctx.font='18px Georgia';ctx.fillStyle='#ead7ad';ctx.fillText('Qori · Guardias y rufianes · figuras y movimiento',24,28);
for(let i=0;i<8;i++)for(let role=0;role<2;role++){
  f.context.QoriChaseView.sprite(ctx,{color:C.COLORS[i],team:role?'thief':'police',moving:true,dx:Math.cos(i*Math.PI/4),dy:Math.sin(i*Math.PI/4)},65+i*132,132+role*124,i*48,1.55);
}
save('characters',sheet);
const perf=fixture({width:1280,height:720});prepare(perf,'burgo',36,20);const samples=[];
for(let i=0;i<70;i++){const at=performance.now();perf.view.draw(perf.state,'0',6240+i*17);if(i>=10)samples.push(performance.now()-at);}
samples.sort((a,b)=>a-b);const report={environment:'Native Skia Canvas, not browser FPS',players:8,frames:60,p50_ms:+samples[30].toFixed(2),p95_ms:+samples[57].toFixed(2),images:8};
fs.writeFileSync(path.join(folder,'render-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));

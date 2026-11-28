// Native Canvas evidence from the shipped renderer, not browser screenshots or browser FPS.
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {fixture}=require('../test/helpers/chaseArtFixture'),C=require('../activacion/policias-core');
const folder=path.resolve(__dirname,'../docs/qa/policias-expanded');fs.mkdirSync(folder,{recursive:true});
const f=fixture(),save=(name,c)=>fs.writeFileSync(path.join(folder,name+'.png'),c.toBuffer('image/png'));
const prepare=(f,id)=>{const m=C.mapFor(id),p=m.platforms[0];f.state.scenario_id=id;C.place(f.state);f.state.players.forEach(q=>q.captured=false);Object.assign(f.state.players[0],{x:p.x+p.w/2,y:p.y+p.h/2,z:p.z});Object.assign(f.state.players[1],{x:p.x+p.w/2+2,y:p.y+p.h/2,z:p.z});f.state.server_now=6240;return m;};
for(const id of ['burgo','bosque','volcan','hielo','castillo','canales']){prepare(f,id);f.view.draw(f.state,'0',6240,true);save(id+'-overview',f.canvas);f.view.draw(f.state,'0',6240);save(id+'-terrace',f.canvas);}
const m=prepare(f,'burgo'),r=m.ramps[0];Object.assign(f.state.players[0],{x:r.x+r.w/2,y:r.y+r.h/2,z:C.elevation(r.x+r.w/2,r.y+r.h/2,m)});f.view.draw(f.state,'0',6400);save('ramp-follow',f.canvas);
C.capture(f.state,f.state.players[0],f.state.players[1],6400);f.state.server_now=6550;f.view.draw(f.state,'0',6550);save('prison-follow',f.canvas);
const mobile=fixture({width:390,height:520});prepare(mobile,'castillo');mobile.view.draw(mobile.state,'0',6240);save('mobile-follow',mobile.canvas);
const report={environment:'Native Skia Canvas; not browser FPS',worlds:20,samples:[]};
for(const id of ['burgo','bosque','castillo']){prepare(f,id);const timings=[];for(let i=0;i<70;i++){const start=performance.now();f.view.draw(f.state,'0',6100+i*17);if(i>=10)timings.push(performance.now()-start);}timings.sort((a,b)=>a-b);report.samples.push({world:id,players:8,frames:60,p50_ms:+timings[30].toFixed(2),p95_ms:+timings[57].toFixed(2)});}
fs.writeFileSync(path.join(folder,'render-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));

// Real renderer, deterministic fixture states. No production connections or claimed browser FPS.
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks'),{execFileSync}=require('node:child_process');
const {fixture}=require('../test/helpers/chaseArtFixture'),C=require('../activacion/policias-core');
const folder=path.resolve(__dirname,'../docs/qa/policias-art-v10');fs.mkdirSync(folder,{recursive:true});
const f=fixture(),save=(name,c)=>fs.writeFileSync(path.join(folder,name+'.png'),c.toBuffer('image/png'));
for(const id of ['burgo','bosque','volcan','castillo','hielo','reloj','jardin','otono','biblioteca']){const s={...f.state,scenario_id:id};f.view.draw(s,'0',6240,true);save(id,f.canvas);}
const sheet=f.native.createCanvas(960,730),c=sheet.getContext('2d');c.fillStyle='#202b37';c.fillRect(0,0,960,730);
const headings=['REPOSO','CARRERA 1','CARRERA 2','CARRERA 3','CARRERA 4','ESPALDA','PRISIÓN','POR ELEGIR'];
headings.forEach((s,i)=>{c.font='bold 11px monospace';c.textAlign='center';c.fillStyle='#dfc993';c.fillText(s,i*120+60,23);});
f.state.players.forEach((p,row)=>headings.forEach((_,col)=>{const a={...p,captured:col===6,moving:col>0&&col<6,team:col===7?null:p.team,dx:col===5?-1:1,dy:col===5?-.5:0};f.context.QoriChaseView.sprite(c,a,col*120+60,112+row*86,48*col,1);if(!col){c.font='10px monospace';c.fillStyle=p.color;c.textAlign='center';c.fillText(p.name,60,128+row*86);}}));save('animaciones',sheet);
const fx={...f.state,server_now:6300,events:[{type:'capture',player:'2',x:15,y:12,at:6100},{type:'rescue',player:'4',x:23.5,y:19.8,at:6150}]};f.view.draw(fx,'0',6300,true);save('captura-y-rescate',f.canvas);
const mobile=fixture({width:390,height:390});mobile.view.draw(f.state,'0',6240);save('movil',mobile.canvas);
const measure=source=>{const f=fixture({source}),t=[];for(let i=0;i<70;i++){const a=performance.now();f.view.draw(f.state,'0',6100+i*17);if(i>=10)t.push(performance.now()-a);}t.sort((a,b)=>a-b);return {p50_ms:+t[30].toFixed(2),p95_ms:+t[57].toFixed(2),frames:60};};
const previous=execFileSync('git',['show','a07e994a:activacion/policias-view.js'],{encoding:'utf8'}),report={environment:'Native Skia fixture, eight players; not browser FPS',previous:measure(previous),current:measure()};fs.writeFileSync(path.join(folder,'render-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));

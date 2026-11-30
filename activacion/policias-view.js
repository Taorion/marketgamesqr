/* Guardias y Rufianes: painted fantasy world, simulation-aligned geometry. */
/* High-resolution painted world art; presentation only, no simulation mutations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QoriPaintedWorld=api;})(globalThis,function(){
 'use strict';
 const ASSETS=/* WORLD_METADATA */{"townhouse":{"file":"architecture.png","x":33,"y":6,"w":440,"h":506,"kind":"building"},"smithy":{"file":"architecture.png","x":518,"y":7,"w":495,"h":505,"kind":"building"},"clockshop":{"file":"architecture.png","x":1066,"y":6,"w":422,"h":506,"kind":"building"},"archive":{"file":"architecture.png","x":35,"y":512,"w":445,"h":500,"kind":"building"},"pavilion":{"file":"architecture.png","x":548,"y":512,"w":440,"h":492,"kind":"building"},"watchtower":{"file":"architecture.png","x":1099,"y":512,"w":354,"h":512,"kind":"building"},"snowhall":{"file":"landmarks.png","x":12,"y":0,"w":487,"h":496,"kind":"building"},"caravanserai":{"file":"landmarks.png","x":520,"y":6,"w":495,"h":506,"kind":"building"},"sanctum":{"file":"landmarks.png","x":1047,"y":7,"w":470,"h":505,"kind":"building"},"foundry":{"file":"landmarks.png","x":12,"y":515,"w":489,"h":482,"kind":"building"},"chapel":{"file":"landmarks.png","x":518,"y":512,"w":503,"h":492,"kind":"building"},"observatory":{"file":"landmarks.png","x":1035,"y":512,"w":488,"h":487,"kind":"building"},"oak":{"file":"nature.png","x":63,"y":5,"w":509,"h":434,"kind":"tree"},"willow":{"file":"nature.png","x":649,"y":5,"w":476,"h":431,"kind":"tree"},"fir":{"file":"nature.png","x":1267,"y":3,"w":415,"h":441,"kind":"tree"},"geode":{"file":"nature.png","x":70,"y":450,"w":435,"h":427,"kind":"prop"},"maple":{"file":"nature.png","x":592,"y":444,"w":588,"h":434,"kind":"tree"},"palm":{"file":"nature.png","x":1262,"y":444,"w":434,"h":434,"kind":"tree"},"crates":{"file":"props.png","x":38,"y":0,"w":366,"h":296,"kind":"prop"},"cart":{"file":"props.png","x":483,"y":0,"w":377,"h":296,"kind":"prop"},"bench":{"file":"props.png","x":931,"y":0,"w":364,"h":296,"kind":"prop"},"planter":{"file":"props.png","x":1353,"y":0,"w":398,"h":296,"kind":"prop"},"fountain":{"file":"props.png","x":50,"y":296,"w":338,"h":295,"kind":"prop"},"statue":{"file":"props.png","x":564,"y":296,"w":208,"h":295,"kind":"prop"},"boulder":{"file":"props.png","x":919,"y":296,"w":378,"h":295,"kind":"prop"},"brazier":{"file":"props.png","x":1420,"y":296,"w":266,"h":295,"kind":"prop"},"lectern":{"file":"props.png","x":81,"y":591,"w":280,"h":296,"kind":"prop"},"mechanism":{"file":"props.png","x":486,"y":591,"w":336,"h":296,"kind":"prop"},"crystal-planter":{"file":"props.png","x":920,"y":591,"w":369,"h":284,"kind":"prop"},"pots":{"file":"props.png","x":1381,"y":591,"w":344,"h":296,"kind":"prop"},"grass":{"file":"materials.png","x":0,"y":0,"w":512,"h":512,"kind":"material"},"cobble":{"file":"materials.png","x":512,"y":0,"w":512,"h":512,"kind":"material"},"wall":{"file":"materials.png","x":1024,"y":0,"w":512,"h":512,"kind":"material"},"snow":{"file":"materials.png","x":0,"y":512,"w":512,"h":512,"kind":"material"},"sand":{"file":"materials.png","x":512,"y":512,"w":512,"h":512,"kind":"material"},"basalt":{"file":"materials.png","x":1024,"y":512,"w":512,"h":512,"kind":"material"},"city":{"file":"horizons.png","x":0,"y":0,"w":1774,"h":296,"kind":"horizon"},"forest":{"file":"horizons.png","x":0,"y":296,"w":1774,"h":295,"kind":"horizon"},"mountains":{"file":"horizons.png","x":0,"y":591,"w":1774,"h":296,"kind":"horizon"}};
 const STYLES={
  borough:{buildings:['townhouse','smithy','clockshop','pavilion'],trees:['oak','oak','willow'],ground:'grass',horizon:'city'},
  victorian:{buildings:['clockshop','archive','townhouse'],trees:['oak','willow'],ground:'cobble',horizon:'city'},
  castle:{buildings:['watchtower','archive','townhouse'],trees:['oak','oak'],ground:'grass',horizon:'city'},
  forest:{buildings:['townhouse','chapel'],trees:['oak','willow','oak'],ground:'grass',horizon:'forest'},
  autumn:{buildings:['smithy','townhouse'],trees:['maple','maple','oak'],ground:'grass',horizon:'forest'},
  garden:{buildings:['pavilion','watchtower'],trees:['willow','oak','maple'],ground:'grass',horizon:'forest'},
  swamp:{buildings:['chapel','townhouse'],trees:['willow','willow','oak'],ground:'grass',horizon:'forest'},
  ice:{buildings:['snowhall','snowhall','watchtower'],trees:['fir','fir','geode'],ground:'snow',horizon:'mountains'},
  volcano:{buildings:['foundry','smithy','foundry'],trees:['geode','boulder'],ground:'basalt',horizon:'mountains'},
  crystal:{buildings:['sanctum','sanctum','observatory'],trees:['geode','geode'],ground:'basalt',horizon:'mountains'},
  desert:{buildings:['caravanserai','caravanserai','pavilion'],trees:['palm','palm'],ground:'sand',horizon:'mountains'},
  market:{buildings:['pavilion','caravanserai','clockshop'],trees:['palm','oak'],ground:'sand',horizon:'city'},
  clockwork:{buildings:['clockshop','foundry','smithy'],trees:['oak','willow'],ground:'cobble',horizon:'city'},
  library:{buildings:['archive','archive','watchtower'],trees:['willow','geode'],ground:'cobble',horizon:'city'},
  ruins:{buildings:['chapel','chapel','watchtower'],trees:['oak','willow'],ground:'grass',horizon:'forest'},
  graveyard:{buildings:['chapel','archive'],trees:['willow','oak'],ground:'cobble',horizon:'mountains'},
  moon:{buildings:['observatory','sanctum','watchtower'],trees:['geode','fir'],ground:'snow',horizon:'mountains'},
  cloud:{buildings:['observatory','watchtower','sanctum'],trees:['willow','geode'],ground:'cobble',horizon:'mountains'},
  harbor:{buildings:['clockshop','townhouse','pavilion'],trees:['oak','palm'],ground:'cobble',horizon:'city'},
  canal:{buildings:['townhouse','pavilion','archive'],trees:['willow','oak'],ground:'grass',horizon:'city'}
 };
 const style=biome=>STYLES[biome]||STYLES.borough;
 function select(biome,o,index){const s=style(biome),area=o.w*o.h;
  if(o.visual_asset&&ASSETS[o.visual_asset])return o.visual_asset;
  if(['bars','wall','lava'].includes(o.kind))return null;
  if(['house','shop','cafe'].includes(o.kind))return ['forest','swamp','autumn'].includes(biome)&&index%3!==0?s.trees[index%s.trees.length]:s.buildings[index%s.buildings.length];
  if(o.kind==='garden')return area>2.5?s.trees[index%s.trees.length]:(['crystal','moon','volcano'].includes(biome)?'crystal-planter':'planter');
  if(o.kind==='bench')return 'bench';
  if(o.kind==='car')return biome==='clockwork'?'mechanism':biome==='volcano'?'brazier':'cart';
  return biome==='library'?'lectern':biome==='ruins'?'boulder':biome==='graveyard'?'statue':index%5===1?'pots':'crates';
 }
 function createBank(document,provided={},ImageClass,{timeoutMs=8000}={}){
  const tiles=new Map(),failed=new Set();let promise,version=0;
  function bake(sheet,image){for(const [id,a]of Object.entries(ASSETS)){if(a.file!==sheet)continue;const limit=a.kind==='horizon'?1536:512,k=Math.min(1,limit/Math.max(a.w,a.h));const c=document.createElement('canvas');c.width=Math.ceil(a.w*k);c.height=Math.ceil(a.h*k);const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,a.x,a.y,a.w,a.h,0,0,c.width,c.height);if(a.kind==='horizon'){ctx.save();ctx.globalCompositeOperation='destination-in';const fade=ctx.createLinearGradient(0,c.height*.15,0,c.height);fade.addColorStop(0,'#000');fade.addColorStop(.55,'#0008');fade.addColorStop(1,'#0000');ctx.fillStyle=fade;ctx.fillRect(0,0,c.width,c.height);ctx.restore();}c.paintedAsset=id;tiles.set(id,c);}}
  function prepare(){if(promise)return promise;const jobs=[...new Set(Object.values(ASSETS).map(a=>a.file))].map(file=>new Promise(resolve=>{
   if(provided[file]){bake(file,provided[file]);resolve();return;}if(!ImageClass){failed.add(file);resolve();return;}
   let image,done=false,timer;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);try{if(ok)bake(file,image);else failed.add(file);}catch(_){failed.add(file);}if(image){image.onload=image.onerror=null;}image=null;resolve();};timer=setTimeout(()=>finish(false),timeoutMs);
   try{image=new ImageClass();image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src='/activacion/painted-world/'+file;}catch(_){finish(false);}
  }));promise=Promise.all(jobs).then(()=>{version++;return {failed:[...failed],count:tiles.size};});return promise;}
  const get=id=>tiles.get(id);
  function surface(c,id,at,w,h,units=8,opacity=1){const art=get(id);if(!art)return false;const p=at(0,0),u=at(1,0),v=at(0,1),scale=units/art.width;
   c.save();c.beginPath();[p,at(w,0),at(w,h),at(0,h)].forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();c.clip();c.globalAlpha*=opacity;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.translate(p.x,p.y);c.transform((u.x-p.x)*scale,(u.y-p.y)*scale,(v.x-p.x)*scale,(v.y-p.y)*scale,0,0);c.fillStyle=c.createPattern(art,'repeat');c.fillRect(0,0,w/scale,h/scale);c.restore();return true;
  }
  function backdrop(c,T,W,H){const art=get(style(T.biome).horizon);if(!art)return;c.save();c.globalAlpha=.7;c.drawImage(art,0,0,W,Math.min(H*.45,W*art.height/art.width));c.restore();}
  function measure(T,o,index,iso){const id=select(T.biome,o,index);if(!id)return null;const art=get(id),spec=ASSETS[id],kind=spec?.kind||'prop';
   const footprint=(o.w+o.h)*20,anchor=iso(o.x+o.w*.5,o.y+o.h*.5),base=kind==='tree'?anchor.y+Math.min(15,footprint*.12):iso(o.x+o.w,o.y+o.h).y-1;
   // Larger physical lots support full-size architecture without painting walls across lanes.
   const w=Math.max(kind==='tree'?210:id==='watchtower'?145:28,Math.min(footprint*(kind==='tree'?2.15:kind==='building'&&o.streetScale?1.14:.98),kind==='building'?320:kind==='tree'?280:135)),h=art?w*art.height/art.width:Math.max(24,o.hz||30);
   return {paintedWorld:true,hero:true,kind,entry:{asset:id},anchor,base,w,h,index,visualHeight:Math.max(20,h-(o.w+o.h)*5)};
  }
  function draw(c,T,o,index,iso){const layout=measure(T,o,index,iso);if(!layout)return null;const {entry,anchor,base,w,h}=layout,art=get(entry.asset);
   c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   if(art)c.drawImage(art,anchor.x-w/2,base-h,w,h);
   else {const g=c.createLinearGradient(anchor.x-w/2,base-h,anchor.x+w/2,base);g.addColorStop(0,T.stone);g.addColorStop(1,T.roof);c.fillStyle=g;c.beginPath();c.roundRect(anchor.x-w*.35,base-h*.7,w*.7,h*.7,6);c.fill();}
   c.restore();return layout;
  }
  function animate(c,decor,T,time,reduced){const {anchor,base,w,h,index,entry,kind}=decor,t=reduced?0:time;
   if(['smithy','clockshop','foundry'].includes(entry.asset)){c.save();for(let k=0;k<3;k++){const phase=(t/4200+k/3)%1;c.globalAlpha*=.65;c.fillStyle='#e4e6df20';c.beginPath();c.ellipse(anchor.x+w*.24+phase*6,base-h*.93-phase*22,2+phase*5,2+phase*3,0,0,Math.PI*2);c.fill();}c.restore();}
   if(['sanctum','observatory','geode','crystal-planter','brazier','foundry'].includes(entry.asset)){
    const p={x:anchor.x,y:base-h*.46},r=Math.min(23,w*.2),g=c.createRadialGradient(p.x,p.y,1,p.x,p.y,r);g.addColorStop(0,(entry.asset==='brazier'||entry.asset==='foundry'?'#ffb66c':T.magic)+'48');g.addColorStop(1,T.magic+'00');c.save();c.globalAlpha*=.65+Math.sin(t/1300+index)*.2;c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2);c.restore();
   }
   if(kind==='tree'&&!reduced){c.save();for(let k=0;k<2;k++){const a=t/2200+index+k*3,x=anchor.x+Math.sin(a)*w*.25,y=base-h*.5+Math.cos(a*.8)*h*.14;c.globalAlpha*=.55;c.fillStyle=T.accent;c.beginPath();c.arc(x,y,1.1,0,Math.PI*2);c.fill();}c.restore();}
  }
  return {prepare,get,surface,backdrop,measure,draw,animate,get version(){return version;},get count(){return tiles.size;},get failed(){return [...failed];}};
 }
 return {ASSETS,STYLES,style,select,createBank,revision:'painted-world-1'};
});

(function(root){
  'use strict';
  const C=root.QoriChaseCore,W=1080,H=700,INK='#39382f',CREAM='#ffe3aa';
  const iso=(x,y,z=0)=>({x:500+(x-y)*20,y:110+(x+y)*10-z});
  const noise=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
  function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function poly(c,points,fill,stroke){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}}
  function line(c,a,b,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
  function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
  function tint(hex,amount){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,v+amount));return `rgb(${f(n>>16)},${f((n>>8)&255)},${f(n&255)})`;}
  function glow(c,x,y,r,color){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffcb7900');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  // Art direction is independent of simulation: enamel, living stone and gold.
  const MAGIC_PALETTES={
    burgo:['#163e50','#497968','#bac9ab','#248b82','#509b78','#ffda8c','#8effdc','#e6a3ef'],
    volcan:['#341a4d','#62475e','#b78596','#7d386a','#b47061','#ffd38a','#ff946a','#f3acfc'],
    bosque:['#103b4a','#3e7763','#97b49c','#327a84','#46b77d','#f1d994','#9dffe4','#bca6ff'],
    hielo:['#283b69','#97cbd4','#daedf0','#4d8fa7','#7cc8c5','#ffdfac','#a9ffff','#c5a4ff'],
    castillo:['#29375b','#687e87','#c4c7b1','#4c61a5','#4c9e86','#ffe2a2','#9cfff2','#c29dff'],
    victoriano:['#273755','#647e82','#c8b7b7','#386d90','#4da58b','#ffcf8f','#90ebf8','#d5a6f2'],
    puerto:['#12475a','#618f88','#c8be99','#267d91','#46ae94','#ffe0a2','#91ffeb','#a0baff'],
    desierto:['#3b2e64','#b79b84','#efcea2','#428b9e','#63ad91','#ffe4a6','#a2f5ef','#e7a7f8'],
    pantano:['#173a44','#48786d','#98b3a2','#426b91','#53a785','#dceca3','#acffbd','#bca4ef'],
    cementerio:['#262b50','#67738b','#b9bed4','#685a9d','#649b96','#dfc6ff','#afdfef','#e9a1fc'],
    nubes:['#596eaf','#a5c7d1','#f1e2bf','#6c85bd','#80c5af','#ffe9ad','#b0fff3','#d8b1ff'],
    cristal:['#302354','#8477aa','#c7b2e3','#7954b7','#9b86c7','#ffe4b4','#e1b0ff','#84f2ef'],
    reloj:['#233c55','#6c8b84','#cbb997','#328d92','#57ac8c','#ffe09a','#a2ffe5','#f0b197'],
    mercado:['#383451','#988e98','#dbc6a6','#a356a4','#64a99a','#ffe1a1','#8ef4e4','#f6a9df'],
    biblioteca:['#292b56','#8183a0','#cbbcd6','#6459ae','#759eaa','#ffdfab','#c2c6ff','#a8ffec'],
    ruinas:['#1b454f','#718e7c','#bfcbae','#4c9b90','#65b58c','#ffe2aa','#a9ffde','#baabfa'],
    otono:['#493251','#a08e72','#dfc99b','#9a566d','#cda75e','#ffe39c','#ffdb9f','#efa7d7'],
    canales:['#173b58','#588e94','#c0d1c0','#3a9aab','#55b69b','#ffe3a8','#a0ffff','#d8a6fa'],
    jardin:['#244858','#739c87','#e1d9b3','#479c97','#78be8c','#ffe3af','#b1ffe0','#ffb5df'],
    luna:['#202e5b','#7f9cbb','#d7e0d4','#5689ac','#7bbcb6','#f4e2bd','#b5edff','#cdaaff']
  };
  function knot(c,x,y,r,color,flat=.52){
    c.save();c.translate(x,y);c.scale(1,flat);c.strokeStyle=color;c.lineWidth=1.7;
    for(let k=0;k<3;k++){c.beginPath();for(let i=0;i<=32;i++){const a=i*Math.PI*2/32,rr=r*(.56+.25*Math.cos(a));const px=Math.cos(a+k*Math.PI*2/3)*rr,py=Math.sin(a+k*Math.PI*2/3)*rr;i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.stroke();}
    c.beginPath();c.arc(0,0,r*.96,0,Math.PI*2);c.stroke();c.restore();
  }
  function grain(canvas,seed=19){
    const c=canvas.getContext('2d'),frame=c.getImageData(0,0,canvas.width,canvas.height),d=frame.data;let n=seed|0;
    for(let i=0;i<d.length;i+=4){n^=n<<13;n^=n>>>17;n^=n<<5;if(d[i+3]<128)continue;const v=(n>>>0)%11-5;d[i]+=v;d[i+1]+=v;d[i+2]+=v;}
    c.putImageData(frame,0,0);
  }
  function label(c,text,x,y,color=CREAM,size=10){c.font=`bold ${size}px Georgia`;c.textAlign='center';const w=c.measureText(text).width+12;rect(c,x-w/2,y-11,w,16,'#14202bed');rect(c,x-w/2,y-11,2,16,color);c.fillStyle=color;c.fillText(text,x,y);}


  // Partial ordering of 3D footprints. A long building's front corner cannot
  // decide whether a shorter object is behind its other side.
  function depthOrder(items){
    const base=items.slice().sort((a,b)=>a.sort-b.sort),edges=base.map(()=>[]),degree=base.map(()=>0);
    const before=(a,b)=>a.x1<=b.x0+.001||a.y1<=b.y0+.001||a.z1<=b.z0+.001;
    for(let i=0;i<base.length;i++)for(let j=i+1;j<base.length;j++){
      const a=base[i],b=base[j];if(!a.bounds||!b.bounds)continue;
      if(a.x+a.w<b.x||b.x+b.w<a.x||a.y+a.h<b.y||b.y+b.h<a.y)continue;
      let ab=before(a.bounds,b.bounds),ba=before(b.bounds,a.bounds);
      if(ab===ba)continue;
      const from=ab?i:j,to=ab?j:i;edges[from].push(to);degree[to]++;
    }
    const result=[],done=new Set();
    while(result.length<base.length){let i=degree.findIndex((n,i)=>!done.has(i)&&n===0);if(i<0)i=base.findIndex((_,i)=>!done.has(i));done.add(i);result.push(base[i]);for(const j of edges[i])degree[j]--;}
    return result;
  }

  // Architecture never moves. Cache its pairwise constraints once per scene;
  // only players, portals and mission objects need fresh comparisons per frame.
  function createDepthOrder(fixed){
    const before=(a,b)=>a.x1<=b.x0+.001||a.y1<=b.y0+.001||a.z1<=b.z0+.001;
    const relation=(a,b)=>{
      if(!a.bounds||!b.bounds||a.x+a.w<b.x||b.x+b.w<a.x||a.y+a.h<b.y||b.y+b.h<a.y)return 0;
      const ab=before(a.bounds,b.bounds),ba=before(b.bounds,a.bounds);return ab===ba?0:ab?1:-1;
    };
    const staticEdges=[];
    for(let i=0;i<fixed.length;i++)for(let j=i+1;j<fixed.length;j++){
      const r=relation(fixed[i],fixed[j]);if(r)staticEdges.push(r===1?[fixed[i],fixed[j]]:[fixed[j],fixed[i]]);
    }
    return dynamic=>{
      const base=[...fixed,...dynamic].sort((a,b)=>a.sort-b.sort),indices=new Map(base.map((o,i)=>[o,i]));
      const edges=base.map(()=>[]),degree=base.map(()=>0),done=new Uint8Array(base.length);
      const link=(a,b)=>{const i=indices.get(a),j=indices.get(b);edges[i].push(j);degree[j]++;};
      for(const [a,b]of staticEdges)link(a,b);
      for(let i=0;i<dynamic.length;i++){
        const a=dynamic[i];for(const b of fixed){const r=relation(a,b);if(r===1)link(a,b);else if(r===-1)link(b,a);}
        for(let j=i+1;j<dynamic.length;j++){const b=dynamic[j],r=relation(a,b);if(r===1)link(a,b);else if(r===-1)link(b,a);}
      }
      const result=[];
      while(result.length<base.length){let i=degree.findIndex((n,i)=>!done[i]&&n===0);if(i<0)i=base.findIndex((_,i)=>!done[i]);done[i]=1;result.push(base[i]);for(const j of edges[i])degree[j]--;}
      return result;
    };
  }

  const lootBank=root.QoriChaseLootArt?.createBank(document,root.QoriChaseLootImages,root.Image);
  function lootSprite(c,id,x,y,width,height,alpha=1){const sprite=lootBank?.get(id);if(!sprite)return false;const scale=Math.min(width/sprite.width,height/sprite.height),w=sprite.width*scale,h=sprite.height*scale;c.save();c.globalAlpha*=alpha;c.drawImage(sprite,x-w/2,y-h,w,h);c.restore();return true;}
  const scenery=root.QoriChaseScenery;
  const sceneryBank=null;
  const paintedWorld=root.QoriPaintedWorld.createBank(document,root.QoriChaseWorldImages||{},root.Image);
  // One shared decoded atlas; a failed/slow download keeps the procedural renderer playable.
  let atlasReady=!!root.QoriChaseArt;
  let paintedAtlas=root.QoriChaseArt||null,atlasLoaded=Promise.resolve();
  function ensureAtlas(){
    if(paintedAtlas||typeof root.Image!=='function')return;
    paintedAtlas=new root.Image();atlasLoaded=new Promise(resolve=>{paintedAtlas.onload=()=>{atlasReady=true;resolve();};paintedAtlas.onerror=resolve;});paintedAtlas.src='/activacion/chase-art/medieval-atlas-v1.webp';
  }

  const legendArt=new Map();let legendVersion=0,legendReady=null;
  function ensureLegend(){
    if(legendReady)return legendReady;
    function bake(image,id){if(!image.width||!image.height)return;const scan=document.createElement('canvas'),k=Math.min(1,512/Math.max(image.width,image.height));scan.width=Math.ceil(image.width*k);scan.height=Math.ceil(image.height*k);const c=scan.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,0,0,scan.width,scan.height);const d=c.getImageData(0,0,scan.width,scan.height).data;let x0=scan.width,y0=scan.height,x1=-1,y1=-1;
      for(let y=0;y<scan.height;y++)for(let x=0;x<scan.width;x++)if(d[(y*scan.width+x)*4+3]>18){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
      if(x1>=0){const sprite=document.createElement('canvas');sprite.width=x1-x0+1;sprite.height=y1-y0+1;sprite.getContext('2d').drawImage(scan,x0,y0,sprite.width,sprite.height,0,0,sprite.width,sprite.height);sprite.legendAsset=id;legendArt.set(id,sprite);legendVersion++;}scan.width=scan.height=1;
    }
    legendReady=Promise.all(['oak','tavern','sanctuary','moss','paving'].map(id=>new Promise(resolve=>{
      if(root.QoriChaseLegendImages?.[id]){try{bake(root.QoriChaseLegendImages[id],id);}catch(_){}resolve();return;}
      if(typeof root.Image!=='function'){resolve();return;}let image=new root.Image(),done=false;const timeout=setTimeout(()=>finish(false),8000);function finish(ok){if(done)return;done=true;clearTimeout(timeout);try{if(ok)bake(image,id);}catch(_){}image.onload=image.onerror=null;image=null;resolve();}image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src='/activacion/legend-art/'+id+'.png';
    })));return legendReady;
  }
  function landmarkPlan(map,biome,dressing){
    const picked=new Map(),placed=[],forest=['forest','swamp','autumn','garden'].includes(biome),urban=['borough','victorian','harbor','market','clockwork','canal'].includes(biome);
    const candidates=map.obstacles.map((o,i)=>({o,i,kind:scenery?.sprites[dressing[i]?.asset]?.kind})).filter(({o,kind})=>Math.min(o.w,o.h)>=1.65&&Math.max(o.w,o.h)/Math.min(o.w,o.h)<2.2&&(kind==='tree'||kind==='building'||['house','cafe','shop','garden'].includes(o.kind))&&Math.hypot(o.x+o.w/2-map.prison.x-2.5,o.y+o.h/2-map.prison.y-2.5)>5.5);
    candidates.sort((a,b)=>b.o.w*b.o.h-a.o.w*a.o.h||a.i-b.i);let buildings=0,trees=0;
    for(const {o,i,kind}of candidates){const tree=kind==='tree'||o.kind==='garden'||forest&&i%3!==0;if(tree?trees>=7:buildings>=5)continue;const x=o.x+o.w/2,y=o.y+o.h/2;if(placed.some(p=>Math.hypot(p.x-x,p.y-y)<(tree?4:5)))continue;const id=tree?(trees++%4===3&&!forest?'sanctuary':'oak'):(urban&&buildings%3!==2?'tavern':'sanctuary');if(!tree)buildings++;picked.set(i,id);placed.push({x,y});}
    return picked;
  }
/* Supplied full-colour character art. Originals and animation poses stay raster. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QoriPlayableArt=api;})(globalThis,function(){
 'use strict';
 const ASSETS={"thief":{"original":{"file":"rufian-ambar-original.png","frames":[{"x":292,"y":66,"w":598,"h":1138}]},"sheet":{"file":"rufian-poses.png","frames":[{"x":94,"y":9,"w":174,"h":332},{"x":473,"y":10,"w":143,"h":328},{"x":801,"y":11,"w":210,"h":319},{"x":1180,"y":10,"w":158,"h":322},{"x":79,"y":375,"w":195,"h":319},{"x":477,"y":375,"w":141,"h":326},{"x":790,"y":376,"w":215,"h":306},{"x":1174,"y":374,"w":172,"h":324},{"x":124,"y":725,"w":128,"h":355},{"x":482,"y":730,"w":128,"h":343},{"x":830,"y":731,"w":137,"h":343},{"x":1209,"y":732,"w":123,"h":344}]}},"police":{"original":{"file":"guardia-turquesa-original.png","frames":[{"x":283,"y":82,"w":615,"h":1123}]},"sheet":{"file":"guardia-poses.png","frames":[{"x":79,"y":8,"w":189,"h":345},{"x":465,"y":8,"w":149,"h":343},{"x":783,"y":8,"w":223,"h":344},{"x":1199,"y":8,"w":139,"h":343},{"x":83,"y":370,"w":186,"h":337},{"x":469,"y":370,"w":141,"h":342},{"x":781,"y":370,"w":220,"h":338},{"x":1183,"y":370,"w":166,"h":341},{"x":120,"y":729,"w":135,"h":351},{"x":487,"y":731,"w":121,"h":350},{"x":823,"y":729,"w":154,"h":351},{"x":1204,"y":729,"w":124,"h":350}]}}};
 const CONFIG=Object.freeze({revision:'individual-clothing-1',height:83,runStep:120,runFrames:4,bakeHeight:256,timeoutMs:8000});
 const PALETTE=Object.freeze(['#ffcb52','#56c9ff','#f276a6','#9fe078','#bb9bff','#ff9257','#52dfca','#f0eef9']);
 const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
 function hsv(r,g,b){const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=d?(max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4)*60:0;return [h,max?d/max:0,max/255];}
 // Select only the coloured fabric, leaving skin, hair, linen, leather and metal.
 // The rogue's golden cloth shares hues with skin: restrict it to the coat band.
 function clothWeight(team,r,g,b,y){const [h,s,v]=hsv(r,g,b);if(team==='police')return smooth(163,176,h)*(1-smooth(205,218,h))*smooth(.18,.4,s)*smooth(.08,.2,v);
  return smooth(.22,.27,y)*(1-smooth(.56,.61,y))*smooth(27,32,h)*(1-smooth(46,53,h))*smooth(.36,.58,s)*smooth(.1,.22,v);
 }
 function fabric(data,width,height,team){const weights=new Float32Array(width*height),light=new Float32Array(width*height),saturation=new Float32Array(width*height);for(let i=0;i<weights.length;i++){const k=i*4;if(!data[k+3])continue;weights[i]=clothWeight(team,data[k],data[k+1],data[k+2],Math.floor(i/width)/height);if(weights[i]<.001)continue;const max=Math.max(data[k],data[k+1],data[k+2]),min=Math.min(data[k],data[k+1],data[k+2]);light[i]=max;saturation[i]=.72+(max?(max-min)/max:0)*.43;}return {weights,light,saturation};}
 function recolor(data,width,height,team,color,mask=fabric(data,width,height,team)){const n=parseInt(color.slice(1),16),red=n>>16,green=(n>>8)&255,blue=n&255,max=Math.max(red,green,blue)||1,rr=red/max-1,gg=green/max-1,bb=blue/max-1,brightness=max/(255*.96),out=new Uint8ClampedArray(data),{weights,light,saturation}=mask;
  for(let i=0;i<weights.length;i++){const weight=weights[i];if(weight<.001)continue;const k=i*4,value=Math.min(255,light[i]*brightness),sat=saturation[i],old=1-weight;out[k]=data[k]*old+(1+rr*sat)*value*weight;out[k+1]=data[k+1]*old+(1+gg*sat)*value*weight;out[k+2]=data[k+2]*old+(1+bb*sat)*value*weight;}return {data:out,weights};
 }
 function pose(p,time=0){
  const moving=!!p.moving&&!p.captured&&!p.abandoned,vx=(p.dx||0)-(p.dy||0),vy=((p.dx||0)+(p.dy||0))*.5;
  const back=!p.captured&&!p.reacting&&vy<-.18,flip=vx<-.05,frame=((Math.floor(time/CONFIG.runStep)%4)+4)%4;
  return {moving,back,flip,frame,index:p.reacting?10:p.captured?11:moving?(back?4:0)+frame:back?9:8};
 }
 function createBank(document,provided={},ImageClass,options={}){
  const images=new Map(),tiles=new Map(),variants=new Map(),errors=new Set();let ready,version=0;
  function prepare(){if(ready)return ready;
   const jobs=[];for(const [team,sets]of Object.entries(ASSETS))for(const [kind,asset]of Object.entries(sets)){
    const key=team+'/'+kind,loaded=provided[key]||provided[asset.file];
    if(loaded){images.set(key,loaded);version++;continue;}
    jobs.push(new Promise(resolve=>{if(!ImageClass){errors.add(asset.file);resolve();return;}let timer,settled=false;const finish=(image)=>{if(settled)return;settled=true;clearTimeout(timer);if(image){images.set(key,image);version++;}else errors.add(asset.file);resolve();};
     timer=setTimeout(()=>finish(null),options.timeoutMs??CONFIG.timeoutMs);
     try{const image=new ImageClass();image.onload=()=>finish(image);image.onerror=()=>finish(null);image.src='/activacion/playable-illustrations/'+asset.file;}catch(_){finish(null);}
    }));
   }
   const warm=()=>{for(const team of ['thief','police']){tile(team,'original',0);for(let i=0;i<12;i++)tile(team,'sheet',i);}};warm();
   ready=Promise.all(jobs).then(async()=>{warm();for(const color of PALETTE){for(const team of ['thief','police']){colored(tile(team,'original',0),team,color);for(let i=0;i<12;i++)colored(tile(team,'sheet',i),team,color);}if(typeof setTimeout==='function')await new Promise(resolve=>setTimeout(resolve,0));}return {errors:[...errors]};});return ready;
  }
  function tile(team,kind,index){const key=team+'/'+kind+'/'+index;if(tiles.has(key))return tiles.get(key);const image=images.get(team+'/'+kind),box=ASSETS[team]?.[kind]?.frames[index];if(!image||!box)return null;
   const c=document.createElement('canvas');c.height=CONFIG.bakeHeight;c.width=Math.ceil(box.w/box.h*c.height);const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,box.x,box.y,box.w,box.h,0,0,c.width,c.height);c.poseKey=key;tiles.set(key,c);return c;
  }
  function colored(art,team,color){color=String(color||'').toLowerCase();if(!art||!PALETTE.includes(color))return art;const key=art.poseKey+'/'+color;if(variants.has(key))return variants.get(key);if(!art.fabricPixels){art.fabricPixels=art.getContext('2d').getImageData(0,0,art.width,art.height).data;art.fabricMask=fabric(art.fabricPixels,art.width,art.height,team);}const c=document.createElement('canvas');c.width=art.width;c.height=art.height;const ctx=c.getContext('2d'),pixels=ctx.createImageData(c.width,c.height);pixels.data.set(recolor(art.fabricPixels,c.width,c.height,team,color,art.fabricMask).data);ctx.putImageData(pixels,0,0);variants.set(key,c);return c;}
  function draw(c,p,x,y,time=0,scale=1,original=false){
   prepare();const team=p.team==='police'?'police':'thief',state=pose(p,time);
   // The reference itself is the first forward stride and the role portrait.
   const useOriginal=original||(state.moving&&!state.back&&state.frame===0),base=(useOriginal?tile(team,'original',0):tile(team,'sheet',state.index))||tile(team,'original',0),art=colored(base,team,p.color);
   c.save();c.translate(x,y);c.scale(scale,scale);
   c.fillStyle='#0e1d2860';c.beginPath();c.ellipse(0,.3,12,3.8,0,0,Math.PI*2);c.fill();
   c.strokeStyle=p.color||'#ffe4a2';c.lineWidth=1.8;c.beginPath();c.ellipse(0,.4,11.5,4.1,0,0,Math.PI*2);c.stroke();
   if(art){
    const phase=time/CONFIG.runStep*Math.PI/2,bob=original?0:state.moving?-Math.abs(Math.sin(phase))*1.4:Math.sin(time/1400)*.38;
    c.translate(0,bob);if(state.flip&&!original)c.scale(-1,1);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    const height=CONFIG.height-(p.captured?1:0),width=art.width/art.height*height;c.drawImage(art,-width/2,-height,width,height);
   }else{c.fillStyle=p.color||'#ffe4a2';c.font='bold 11px sans-serif';c.textAlign='center';c.fillText('…',0,-16);}
   c.restore();return !!art;
  }
  return {prepare,draw,get version(){return version;},get size(){return tiles.size;},get variants(){return variants.size;},get errors(){return [...errors];},get ready(){return images.size===4;}};
 }
 return {ASSETS,CONFIG,PALETTE,pose,createBank,recolor,clothWeight};
});

  const illustratedPlayers=root.QoriPlayableArt.createBank(document,root.QoriChasePlayerImages||{},root.Image);
  function illustratedActor(c,p,x,y,time,scale=1){if(p.team!=='police'&&p.team!=='thief')return actor(c,p,x,y,time,scale);return illustratedPlayers.draw(c,p,x,y,time,scale);}
  // Taorion storybook actors, inspired by the supplied eight playable portraits.
  // Drawn from articulated geometry: no stretching of a single running picture.
  const PLAYER_ART=Object.freeze({revision:'storybook-1',frames:24,runStep:32,idleStep:96,cellWidth:88,cellHeight:96,atlasSlots:192,density:2,height:79});
  function playerPose(p,time){const moving=!!p.moving&&!p.captured&&!p.abandoned,step=moving?PLAYER_ART.runStep:PLAYER_ART.idleStep,frame=((Math.floor(time/step)%24)+24)%24;return {moving,frame,time:frame*step,step};}
  function civilianStyle(p){const n=String(p.name||p.id||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /tizon|lua|salma|vera|bronce|pedernal|herrero|carpinter|tallador|cantero|relojero/.test(n)?0:/\b(iria|oria)\b|escrib|archiv|notari|bibliot/.test(n)?1:/ada|posader/.test(n)?3:/narel|junco|seda|pescador|barquer|gondoler/.test(n)?4:/aero|alba|faroler|vigia/.test(n)?5:/avellana|rosal|moliner|jardiner/.test(n)?6:/elia|sepulturer/.test(n)?7:/dorian|deshollin/.test(n)?8:2;}
  function civilianColor(p){let h=0;for(const ch of String(p.name||'client').normalize('NFD'))h=(h*31+ch.charCodeAt(0))>>>0;return C.COLORS[h%C.COLORS.length];}
  function actor(c,p,x,y,time,scale=1){
    const pose=playerPose(p,time),seed=Math.max(0,C.COLORS.indexOf(p.color)),phase=(pose.frame/24+seed/8)*Math.PI*2,run=pose.moving,guard=p.team==='police',rogue=p.team==='thief',civil=!guard&&!rogue,job=civil?civilianStyle(p):0,prison=!!p.captured;
    const vx=(p.dx||0)-(p.dy||0),vy=((p.dx||0)+(p.dy||0))*.5,n=Math.hypot(vx,vy),fx=n?vx/n:0,fy=n?vy/n:1,back=fy<-.18,profile=Math.abs(fx),w=1-profile*.17,far=fx>=0?-1:1;
    const color=p.color||C.COLORS[0],ink='#302a32',gold='#efc877',goldDark='#9f6c3e',cream='#ffedc5',skin=['#edb27e','#d99b6e','#bd7a55','#e6aa77'][seed%4],hair=civil&&job===3?'#b8ab94':['#874a29','#47312b','#5e3828','#382d30'][seed%4];
    const shade=tint(color,-62),light=tint(color,28),magic=guard?'#a6fff0':civil?'#ffe5a2':'#b9ffdf',bob=run?Math.cos(phase*2)*.85:Math.sin(phase)*.38,lean=run?fx*2.1:0,sag=prison?2.1:0,flow=Math.sin(phase-.7)*(run?3.5:.7)-fx*(run?2.7:0);
    const E=(xx,yy,rx,ry,fill,stroke=null,sw=.7)=>{c.beginPath();c.ellipse(xx,yy,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke();}};
    const L=(x1,y1,x2,y2,fill,width=1)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=fill;c.lineWidth=width;c.stroke();};
    const B=(fn,fill,stroke=ink,width=.85)=>{c.beginPath();fn();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}};
    const P=(ps,fill,stroke=ink,width=.7)=>B(()=>{ps.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();},fill,stroke,width);
    const G=(x1,y1,x2,y2,cs)=>{const g=c.createLinearGradient(x1,y1,x2,y2);cs.forEach((v,i)=>g.addColorStop(i/(cs.length-1),v));return g;};
    const sparkle=(xx,yy,r,co)=>{P([[xx-r,yy],[xx-r*.23,yy-r*.25],[xx,yy-r*1.6],[xx+r*.23,yy-r*.25],[xx+r,yy],[xx+r*.23,yy+r*.25],[xx,yy+r*1.6],[xx-r*.23,yy+r*.25]],co,null);};
    const button=(xx,yy,r=.85)=>{E(xx,yy,r,r,gold,goldDark,.45);E(xx-.22,yy-.27,r*.38,r*.38,cream);};
    const stitch=(xx,yy,len)=>{for(let i=0;i<len;i+=2)L(xx,yy+i,xx+.3,yy+i+.8,cream,.35);};
    const weave=(xx,yy,ww,hh,amount=40)=>{c.save();c.clip();for(let i=0;i<amount;i++){const u=((i*37)%101)/101,v=((i*61)%103)/103;c.fillStyle=i%3?'#fff0cb16':'#3c25361a';c.fillRect(xx+u*ww,yy+v*hh,.4,.65);}c.restore();};
    const knotBadge=(xx,yy,r)=>{E(xx,yy,r,r,gold,goldDark,.6);for(let i=0;i<3;i++){c.save();c.translate(xx,yy);c.rotate(i*Math.PI*2/3);B(()=>{c.moveTo(0,0);c.bezierCurveTo(-r,-r*.7,-r*.2,-r*1.1,r*.35,-r*.45);c.quadraticCurveTo(r*.5,r*.2,0,0);},null,'#80552e',.5);c.restore();}E(xx-.6,yy-.5,.45,.45,cream);};
    const lantern=(xx,yy,r=1)=>{c.save();c.translate(xx,yy);c.scale(r,r);E(0,0,4.6,4.6,'#ffe7a516');P([[-2,-2],[0,-3.4],[2,-2],[1.45,1.8],[0,3],[-1.45,1.8]],gold,ink,.55);P([[-1.1,-1.4],[1.1,-1.4],[.7,1.5],[-.7,1.5]],'#fff1a6',null);L(0,-1.3,0,1.7,'#b27b3b',.55);L(-2,-2.2,2,-2.2,cream,.55);E(0,-3.6,.7,.65,gold,ink,.3);c.restore();};
    c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
    E(0,.3,12,3.5,'#10202b42');E(0,.1,7.5,2.2,'#13252e42');
    // Light follows the moving cloth, never the collision body or the floor layer.
    if(run&&!civil){for(let i=0;i<3;i++){const t=(pose.frame/24+i/3)%1;c.save();c.globalAlpha*=.5*(1-t);sparkle(-fx*(10+t*12)+(i-1)*2,-33-fy*t*7+Math.sin(t*3)*4,1.1-t*.6,magic);c.restore();}}
    const cloth=G(-12,-48,12,-23,[light,color,shade]),leather=G(-5,-23,7,-4,['#a07450','#674934','#403339']),pants=G(-7,-25,9,-10,['#76543d','#4c3a34','#302d34']),face=G(-7,-63,8,-52,[tint(skin,20),skin,tint(skin,-34)]);
    // Legs have bent knees, an airborne recovery and a planted contact phase.
    for(const d of [far,-far]){const a=phase+(d<0?Math.PI:0),swing=run?Math.cos(a)*6.3:0,lift=run?Math.max(0,Math.sin(a))*5.1:0,hip={x:d*3.7*w+lean,y:-25+sag-bob},foot={x:d*4*w+fx*swing,y:fy*swing*.62-lift},knee={x:d*4.4*w+fx*swing*.38+lean*.4,y:-13+fy*swing*.23-lift*.5};
      L(hip.x,hip.y,knee.x,knee.y,ink,8.5);L(knee.x,knee.y,foot.x,foot.y-2,ink,7.5);L(hip.x,hip.y,knee.x,knee.y,pants,7);L(knee.x,knee.y,foot.x,foot.y-2,leather,6.1);
      B(()=>{c.moveTo(foot.x-3.3,foot.y-5);c.quadraticCurveTo(foot.x,foot.y-6,foot.x+3,foot.y-3);c.lineTo(foot.x+fx*3+3,foot.y-.5);c.quadraticCurveTo(foot.x+fx*3+2.5,foot.y+1.8,foot.x-3.3,foot.y+.6);c.closePath();},leather,ink,.85);
      L(foot.x-2.8,foot.y+.7,foot.x+fx*2.6+2.2,foot.y+.3,'#c5a074',.9);P([[knee.x-3.8,knee.y+.6],[knee.x+3.8,knee.y+.2],[knee.x+3,knee.y+3.1],[knee.x-3.1,knee.y+3.7]],'#a0714c',ink,.6);L(knee.x-2.7,knee.y+1.3,knee.x+2.5,knee.y+1,goldDark,.6);button(knee.x+1.8,knee.y+2.2,.65);L(hip.x-1,hip.y+4,knee.x-1.5,knee.y-1,'#9c7651',.65);
    }
    c.save();c.translate(lean,sag-bob);c.rotate(run?fx*.025:0);
    // The guard's mantle and rogue's hip scarf have different silhouettes.
    const mantle=()=>{B(()=>{c.moveTo(-6,-51);c.quadraticCurveTo(-17,-46,-16+flow*.2,-39);c.quadraticCurveTo(-10+flow,-32,flow,-35);c.quadraticCurveTo(10+flow,-31,16+flow*.2,-39);c.quadraticCurveTo(15,-48,6,-51);c.closePath();},G(-14,-48,16,-34,[light,color,shade]),ink,.95);B(()=>{c.moveTo(-14,-40);c.quadraticCurveTo(-8+flow,-35,flow,-37);c.quadraticCurveTo(10+flow,-34,14+flow*.2,-40);},null,cream,1.1);for(const d of [-1,1])B(()=>{c.moveTo(d*6,-48);c.quadraticCurveTo(d*8,-42,d*12+flow*.4,-39);},null,d<0?light:shade,.85);if(back){knotBadge(flow*.25,-41.5,3.1);stitch(flow*.3,-38,2);}};
    if(guard&&!back)mantle();
    if(rogue){B(()=>{c.moveTo(4,-27);c.bezierCurveTo(12,-28,12+flow,-21,18+flow,-18);c.lineTo(13+flow,-17);c.lineTo(13+flow,-13);c.quadraticCurveTo(7,-16,4,-27);c.closePath();},G(4,-28,18,-14,['#75bca8','#397d7d','#28505f']),ink,.7);L(8,-25,13+flow,-18,'#a9d9bc',.6);}
    function arm(d){const a=phase+(d<0?Math.PI:0),swing=run?Math.sin(a):Math.sin(phase)*.05,shoulder={x:d*9*w,y:-46},elbow={x:d*12*w-fx*swing*3,y:-37-fy*swing*3},hand={x:d*12*w-fx*swing*6,y:-29-fy*swing*4-Math.max(0,swing)*2};if(prison){elbow.x=d*9;elbow.y=-35;hand.x=d*3;hand.y=-31;}if(civil){hand.y-=job===1?7:2;hand.x-=d*(job===1?4:0);}
      L(shoulder.x,shoulder.y,elbow.x,elbow.y,ink,10);L(elbow.x,elbow.y,hand.x,hand.y,ink,7.5);L(shoulder.x,shoulder.y,elbow.x,elbow.y,cloth,8.6);L(elbow.x,elbow.y,hand.x,hand.y,skin,6.1);
      const cx=elbow.x+(hand.x-elbow.x)*.12,cy=elbow.y+(hand.y-elbow.y)*.12;L(cx-2.5,cy-.6,cx+2.7,cy+.4,ink,4.8);L(cx-2.5,cy-.8,cx+2.7,cy+.2,cream,3.2);L(cx-2.4,cy+.6,cx+2.4,cy+1.3,'#c4a478',.8);
      if(guard){L(elbow.x+(hand.x-elbow.x)*.43,elbow.y+(hand.y-elbow.y)*.43,hand.x,hand.y,leather,6.5);button(hand.x+.7,hand.y-1.8,.7);}
      E(hand.x,hand.y+1.2,3.2,3.4,face,ink,.65);B(()=>{c.moveTo(hand.x-2.2,hand.y);c.quadraticCurveTo(hand.x-.4,hand.y-.9,hand.x+.5,hand.y+1.3);},null,tint(skin,-30),.6);L(hand.x+1,hand.y+1,hand.x+2,hand.y+1.4,tint(skin,-38),.5);
      if(rogue&&d===-1){P([[shoulder.x-2,shoulder.y-1],[shoulder.x+2,shoulder.y-.7],[shoulder.x+2.2,shoulder.y+2.7],[shoulder.x-1.6,shoulder.y+3.1]],'#946547',ink,.55);for(let i=0;i<3;i++)L(shoulder.x-2.5+i*2,shoulder.y-.8,shoulder.x-2.4+i*2,shoulder.y+.2,goldDark,.55);}
    }
    arm(far);
    B(()=>{c.moveTo(-7.4*w,-50);c.quadraticCurveTo(0,-52,7.4*w,-50);c.quadraticCurveTo(10,-42,8,-34);c.lineTo(10+flow*.15,-25);c.lineTo(3,-22.5);c.lineTo(0,-26);c.lineTo(-3,-22.5);c.lineTo(-10+flow*.15,-25);c.quadraticCurveTo(-8,-37,-7.4*w,-50);c.closePath();},cloth,ink,.95);weave(-11,-51,22,28,90);
    // Small seams are lit individually, rather than outlined with a black grid.
    for(const d of [-1,1]){L(d*7,-36,d*8.5,-26,d<0?light:shade,1);L(d*2.6,-24,d*8.7,-26,cream,.7);stitch(d*7.5,-34,6);}
    if(!back){P([[-4.2,-49],[4.2,-49],[3.3,-29],[-3.3,-29]],civil&&job===0?cream:'#684733',ink,.5);for(let i=0;i<4;i++)button(1,-44+i*3.5,.65);
      P([[-7.2,-49],[-3.5,-51],[-1.2,-40],[-5.7,-43]],light,goldDark,.6);P([[7.2,-49],[3.5,-51],[1.2,-40],[5.7,-43]],color,goldDark,.6);L(-6.6,-48,-2.5,-41,cream,.7);L(6.6,-48,2.5,-41,cream,.7);
      P([[-3,-51],[0,-49],[3,-51],[4,-47],[1.2,-44],[0,-48],[-2,-44],[-4,-47]],cream,'#c4a276',.5);
      if(guard){L(-8,-45,7,-33,ink,3.4);L(-8,-45,7,-33,'#916443',2.3);B(()=>{c.moveTo(-3,-47);c.quadraticCurveTo(1,-43,5,-47);},null,gold,1);knotBadge(-4,-47,1.9);knotBadge(5,-47,1.9);for(let i=0;i<3;i++)button(5,-40+i*3.5,.8);}
      if(rogue)lantern(-5,-44,1);if(civil&&job===1)knotBadge(-5,-45,2);
    }
    L(-8,-29,8,-29,ink,4.4);L(-7.5,-29.4,7.5,-29.4,'#95663e',2.9);L(-7,-30.7,7,-30.7,goldDark,.6);P([[-2.2,-31.4],[2.2,-31.4],[2.2,-27.3],[-2.2,-27.3]],gold,ink,.55);P([[-1.2,-30.5],[1.2,-30.5],[1.2,-28.2],[-1.2,-28.2]],'#614731',null);L(0,-29.3,1.6,-29.3,cream,.7);
    if(!back){B(()=>{c.moveTo(6,-27);c.quadraticCurveTo(11,-29,11,-24);c.lineTo(10,-20);c.quadraticCurveTo(6,-19,5.8,-23);c.closePath();},leather);L(6.5,-25.6,10.5,-25.6,goldDark,.8);button(8.5,-24.2,.65);}
    if(civil&&[0,3,6].includes(job)){const artisan=job===0;P([[-6,-43],[6,-43],[7,-23],[-7,-23]],G(-6,-43,7,-23,artisan?['#b18b61','#684d3c']:['#fff0c8','#d5b58d']),ink,.7);weave(-7,-43,14,20);P([[-3.8,-34],[3.8,-34],[3.4,-29],[-3.4,-29]],artisan?'#87634b':'#e1c49b','#b38d68',.55);L(-4,-23,4,-23,cream,.75);L(-5,-42,-4,-49,artisan?'#856344':cream,1.5);L(5,-42,4,-49,artisan?'#856344':cream,1.5);if(artisan){button(-4,-42,.65);button(4,-42,.65);L(-1,-35,-1,-29,'#a1b9b7',1.2);L(1.3,-35,1.3,-30,'#b89567',1.3);}}
    if(civil&&job===4){for(let i=0;i<4;i++)L(-6,-43+i*3,6,-43+i*3,cream,1.2);P([[-5,-48],[5,-48],[3,-44],[0,-45],[-3,-44]],'#bf6852',goldDark,.6);}
    if(civil&&job===7){B(()=>{c.moveTo(-5,-51);c.quadraticCurveTo(-16,-44,-12,-23);c.lineTo(0,-20);c.lineTo(12,-23);c.quadraticCurveTo(16,-44,5,-51);c.lineTo(3,-39);c.lineTo(-3,-39);c.closePath();},G(-12,-50,12,-22,['#6e7596','#3c425a']),goldDark,.8);knotBadge(0,-43,2);}
    if(guard&&back)mantle();arm(-far);
    if(guard&&!back){for(const d of [-1,1]){B(()=>{c.moveTo(d*4,-51);c.quadraticCurveTo(d*11,-49,d*15,-43);c.quadraticCurveTo(d*12,-40,d*7,-43);c.lineTo(d*3,-48);c.closePath();},G(-15,-50,15,-40,[light,color,shade]),ink,.8);weave(-15,-51,30,12,45);B(()=>{c.moveTo(d*4,-49);c.quadraticCurveTo(d*8,-43,d*14,-43);},null,cream,.8);}knotBadge(-4,-48,1.7);knotBadge(4,-48,1.7);B(()=>{c.moveTo(-3,-47);c.quadraticCurveTo(0,-44,3,-47);},null,gold,.85);}
    // Full expressive face, ears and curls. Head stays anchored to the neck.
    const hx=fx*1.5,hy=-59+(prison?1.2:0),hw=7.6-profile*1.5;
    L(-1,-52,1,-49,skin,5.5);
    E(hx,hy-1.7,hw+1.4,9.4,hair,ink,.8);
    if(!back){E(hx-far*hw,hy+1,1.9,2.6,skin,ink,.55);E(hx-far*hw,hy+1,.8,1.3,tint(skin,-28));}
    B(()=>{c.moveTo(hx-hw,hy-3.7);c.quadraticCurveTo(hx,hy-10,hx+hw,hy-3.7);c.lineTo(hx+hw*.82,hy+3.4);c.quadraticCurveTo(hx+fx*2.6,hy+9,hx-hw*.75,hy+3.7);c.closePath();},back?hair:face,ink,.7);
    if(!back){const eyeY=hy-.6,turn=fx*1.4,blink=!run&&(pose.frame===21||pose.frame===22);if(rogue){B(()=>{c.moveTo(hx-hw+.4,eyeY-2.3);c.quadraticCurveTo(hx,eyeY-1.5,hx+hw-.4,eyeY-2);c.lineTo(hx+hw-.6,eyeY+2.5);c.quadraticCurveTo(hx+3,eyeY+4,hx+.3,eyeY+1.7);c.quadraticCurveTo(hx-3,eyeY+4,hx-hw+.4,eyeY+2.1);c.closePath();},'#28272e',ink,.55);}
      for(const d of [-1,1]){if(profile>.9&&d===-Math.sign(fx))continue;const ex=hx+d*(3.1-profile*.5)+turn,ew=profile>.6&&d===-Math.sign(fx)?1.15:1.85;if(blink)L(ex-ew,eyeY+.5,ex+ew,eyeY+.6,ink,.85);else{E(ex,eyeY+.3,ew,1.6,'#fff3d9',ink,.5);E(ex+fx*.45,eyeY+.4,1,1.25,'#87582f');E(ex+fx*.45,eyeY+.4,.5,.95,'#292b31');E(ex+fx*.45-.35,eyeY-.1,.35,.45,'#fffde8');}L(ex-ew,eyeY-2.6,ex+ew,eyeY-2.8+(prison?d*.5:0),hair,.9);}
      P([[hx+fx*2,hy+1],[hx+fx*3.8+.6,hy+2.7],[hx+fx*1.2-.7,hy+2.6]],tint(skin,20),null);L(hx+fx*2-.2,hy+3,hx+fx*2+1.1,hy+3,tint(skin,-40),.5);
      B(()=>{c.moveTo(hx+fx-1.7,hy+4.6);c.quadraticCurveTo(hx+fx+.7,hy+(prison?4.2:5.8),hx+fx+3,hy+4.3);},null,'#824b3b',.7);E(hx-3.7,hy+3,1.3,.5,'#db8e6d55');
      if(civil&&job===1){for(const d of [-1,1]){c.beginPath();c.ellipse(hx+d*3+turn,eyeY+.2,2.6,2.2,0,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=.7;c.stroke();}L(hx-.5+turn,eyeY,hx+.5+turn,eyeY,gold,.7);}
    }
    // Sculpted locks use light and shadow; the silhouette is not a round helmet.
    for(const [i,lock]of [[-6,0,2.8],[-3,-3,3.5],[1,-2,3.1],[5,-1,2.8],[-5,3,2],[0,2,2.9]].entries()){const xx=hx+lock[0],yy=hy-7+lock[1],r=lock[2],drift=run?Math.sin(phase+i*.5)*.45:0;B(()=>{c.moveTo(xx-r,yy+2);c.bezierCurveTo(xx-r-1,yy-3,xx+r*.6,yy-r*1.8,xx+r+1,yy-r);c.quadraticCurveTo(xx+1,yy-r,xx+r*.65+drift,yy+1.8);c.quadraticCurveTo(xx-.3,yy+4,xx-r,yy+2);c.closePath();},G(xx-r,yy-r,xx+r,yy+2,[tint(hair,38),hair,tint(hair,-17)]),ink,.6);B(()=>{c.moveTo(xx-r*.5,yy);c.quadraticCurveTo(xx-.3,yy-r,xx+r*.7,yy-r-.4);},null,tint(hair,53),.5);}
    if(back){for(let i=0;i<5;i++){const xx=hx-5+i*2.4;B(()=>{c.moveTo(xx,hy-4);c.quadraticCurveTo(xx-1,hy+1,xx+1,hy+3.6-Math.sin(i));},null,tint(hair,i%2?20:-16),.8);}}
    if(guard){
      B(()=>{c.moveTo(hx-9,hy-5.9);c.bezierCurveTo(hx-14,hy-9,hx-5,hy-13,hx+2,hy-15);c.quadraticCurveTo(hx+9,hy-17,hx+9.2,hy-11);c.lineTo(hx+7,hy-6.5);c.quadraticCurveTo(hx-1,hy-2.8,hx-9,hy-5.9);c.closePath();},G(hx-9,hy-15,hx+9,hy-5,[light,color,shade]),ink,.85);weave(hx-13,hy-17,25,14,70);
      B(()=>{c.moveTo(hx-8,hy-7);c.quadraticCurveTo(hx-2,hy-6,hx+4,hy-14);},null,light,.9);B(()=>{c.moveTo(hx-7,hy-8);c.quadraticCurveTo(hx-2,hy-12,hx+3,hy-14);},null,shade,.55);
      B(()=>{c.moveTo(hx-8.8,hy-6);c.quadraticCurveTo(hx,hy-3,hx+8.3,hy-7);},null,'#8d6349',2.2);
      if(!back){B(()=>{c.moveTo(hx-5,hy-5);c.quadraticCurveTo(hx+fx*7+4,hy-8,hx+fx*5+10,hy-4.8);c.quadraticCurveTo(hx+fx*4+6,hy-1.2,hx-5,hy-3.8);c.closePath();},shade,ink,.75);B(()=>{c.moveTo(hx-3,hy-4.7);c.quadraticCurveTo(hx+6,hy-6.3,hx+fx*5+9,hy-4.5);},null,light,.6);knotBadge(hx-3,hy-6.5,1.8);}
    }
    if(civil&&job===0){B(()=>{c.moveTo(hx-8,hy-7);c.quadraticCurveTo(hx,hy-11,hx+8,hy-7);c.lineTo(hx+7,hy-5);c.quadraticCurveTo(hx,hy-7,hx-7,hy-5);c.closePath();},'#866446',ink,.65);if(!back)for(const d of [-1,1]){E(hx+d*3,hy-7.5,2.4,2,'#6da7a3',gold,.75);E(hx+d*3-.5,hy-8,.5,.5,cream);}}
    if(civil&&job===3){E(hx-7,hy-9,3,3,hair,ink,.7);L(hx-7,hy-11,hx-6,hy-7,cream,.65);if(!back){L(hx-5,hy+2,hx-3.8,hy+2.3,'#996c55',.4);L(hx+4,hy+2,hx+5.2,hy+2.3,'#996c55',.4);}for(let i=0;i<3;i++){L(7+i, -29,7+i,-23+i*.5,gold,1);L(7+i,-24+i*.5,8.5+i,-24+i*.5,gold,.8);}E(8,-29.5,1.5,1.2,gold,ink,.5);}
    if(civil&&job===4){B(()=>{c.moveTo(hx-8,hy-6);c.quadraticCurveTo(hx-9,hy-15,hx+3,hy-13);c.quadraticCurveTo(hx+8,hy-12,hx+8,hy-6);c.closePath();},'#42626f',ink,.8);L(hx-7,hy-6.5,hx+7,hy-6.5,cream,1.3);}
    if(civil&&job===5){lantern(-6,-42,1.4);P([[6,-48],[10,-45],[10,-40],[7,-42]],'#aaccca',gold,.65);}
    if(civil&&job===6){E(hx,hy-5.5,11,2.6,'#cda15d',ink,.75);B(()=>{c.moveTo(hx-7,hy-6);c.lineTo(hx-5,hy-12);c.quadraticCurveTo(hx,hy-15,hx+5,hy-12);c.lineTo(hx+7,hy-6);c.closePath();},'#e3bb76',ink,.75);L(hx-6,hy-7,hx+6,hy-7,'#688966',1.5);for(let i=0;i<5;i++)L(hx-5+i*2.3,hy-11,hx-5+i*2.3,hy-9,'#a47d4d',.45);}
    if(civil&&job===8){E(hx,hy-6,10,2.5,'#35404c',ink,.8);P([[hx-7,hy-7],[hx-6,hy-17],[hx+6,hy-17],[hx+7,hy-7]],G(hx-7,hy-12,hx+7,hy-12,['#67717a','#343946']),ink,.75);L(hx-6,hy-8,hx+6,hy-8,'#936859',1.5);}
    if(civil&&job===1){P([[5,-37],[12,-38],[13,-27],[6,-26]],'#526b7b',gold,.8);L(11,-36,12,-28,cream,1);knotBadge(8.4,-32,1.5);}
    if(civil&&job===2){L(-7,-47,8,-31,'#714e35',2.3);B(()=>{c.moveTo(7,-34);c.quadraticCurveTo(16,-35,15,-29);c.lineTo(14,-23);c.lineTo(7,-24);c.closePath();},'#97673e',ink,.85);P([[7,-34],[15,-33],[14,-29],[8,-29]],'#b1834d',goldDark,.65);button(11,-29.5,.8);}
    if(prison){L(-3,-30,3,-30,'#91a4a8',1.2);for(const d of [-1,1]){c.beginPath();c.ellipse(d*3,-30,1.8,2.3,0,0,Math.PI*2);c.strokeStyle='#b7c9c5';c.lineWidth=1;c.stroke();}}
    if(!prison&&!p.abandoned){c.save();c.globalAlpha*=.45+Math.sin(phase)*.2;sparkle(guard?-3:-5,guard?-65:-44,1.4,cream);c.restore();}
    c.restore();c.restore();
  }

  function portrait(canvas,p){canvas.width=192;canvas.height=216;const draw=()=>{const c=canvas.getContext('2d');if(!c)return;c.clearRect(0,0,192,216);illustratedPlayers.draw(c,{...p,dx:1,dy:0,moving:false,captured:false},96,204,0,2.35,true);};draw();illustratedPlayers.prepare().then(draw);}

 // The Wayfinder shares the authoritative positions, never guesses unseen gameplay state.
 function createWayfinder(map,theme){
  const terrain=document.createElement('canvas');terrain.width=360;terrain.height=Math.round(360*map.height/map.width);const c=terrain.getContext('2d'),scale=360/map.width;
  c.fillStyle='#12353c';c.fillRect(0,0,terrain.width,terrain.height);c.lineCap='round';
  for(const r of map.roads||[]){c.strokeStyle=r.kind==='avenue'?'#7caa9b':'#436d68';c.lineWidth=Math.max(1,r.width*scale*.55);c.beginPath();c.moveTo(r.a.x*scale,r.a.y*scale);c.lineTo(r.b.x*scale,r.b.y*scale);c.stroke();}
  for(const p of map.platforms){c.fillStyle='#576482';c.fillRect(p.x*scale,p.y*scale,p.w*scale,p.h*scale);c.strokeStyle='#b7b5dc';c.lineWidth=1;c.strokeRect(p.x*scale,p.y*scale,p.w*scale,p.h*scale);}
  for(const r of map.ramps){c.fillStyle='#bfa56d';c.fillRect(r.x*scale,r.y*scale,r.w*scale,r.h*scale);}
  for(const o of map.obstacles){c.fillStyle=o.kind==='garden'?'#285e50':o.kind==='bars'?'#efd596':'#879083';c.fillRect(o.x*scale,o.y*scale,Math.max(1,o.w*scale),Math.max(1,o.h*scale));}
  let markers=[],bounds=null,selected=null,round=null,trail=[];
  function click(x,y){if(!bounds||x<bounds.x||y<bounds.y||x>bounds.x+bounds.w||y>bounds.y+bounds.h)return false;const hit=markers.map(m=>({m,d:Math.hypot(m.sx-x,m.sy-y)})).sort((a,b)=>a.d-b.d)[0];selected=hit&&hit.d<20?hit.m.id:null;return true;}
  function draw(ctx,{width,height,dpr,players,me,state,camera,sourceW,sourceH,time,reduced}){
   if(round!==state.round_id){round=state.round_id;trail=[];selected=null;}
   const compact=width<=760,mw=compact?142:212,mh=mw*map.height/map.width,mx=width-mw-22,my=height-mh-(compact?78:66),panel={x:mx-10,y:my-34,w:mw+20,h:mh+87};bounds={x:mx,y:my,w:mw,h:mh};
   const at=p=>({x:mx+p.x/map.width*mw,y:my+p.y/map.height*mh}),ally=p=>p.team===me.team&&(p.faction==='rival')===(me.faction==='rival'),crew=players.filter(ally),prisoners=crew.filter(p=>p.captured),mission=state.mission;
   if(!trail.length||Math.hypot(me.x-trail.at(-1).x,me.y-trail.at(-1).y)>1.2){trail.push({x:me.x,y:me.y});if(trail.length>100)trail.shift();}
   markers=[];const mark=(id,p,label,kind,color)=>{const q=at(p);markers.push({...p,id,label,kind,color,sx:q.x,sy:q.y});};
   for(const g of mission?.items||[])if(g.owner===null)mark(g.id,g,g.chest?'Cofre':'Gema',g.chest?'chest':'gem',g.chest?'#ffe6a0':'#82f6e2');
   if(mission?.package&&!mission.packageTaken)mark('package',mission.package,mission.package.name||'Encargo','chest','#ffe6a0');
   if(mission?.packageTaken&&!mission.delivered)mark('delivery',mission.client,'Entrega · '+mission.client.name,'chest','#ffe6a0');
   const checkpoint=mission?.checkpoints?.[mission.visited];if(checkpoint)mark('checkpoint',checkpoint,'Baliza '+checkpoint.number,'chest','#ffe6a0');
   for(const pair of state.portals||[])for(const key of ['a','b'])mark('portal-'+pair.id+key,pair[key],pair.ready_at>state.server_now?'Portal · '+Math.ceil((pair.ready_at-state.server_now)/1000)+' s':'Portal disponible','portal',pair.ready_at>state.server_now?'#7d8195':'#b5c2ff');
   for(const p of players)mark('player-'+p.id,p,(p.id===me.id?'Tú':p.name)+(p.captured?' · preso':''),p.id===me.id?'own':p.captured?'prisoner':ally(p)?'ally':'opponent',p.color||'#fff');
   const target=markers.find(m=>m.id===selected)||markers.find(m=>m.kind==='prisoner'&&crew.some(p=>'player-'+p.id===m.id&&p.id!==me.id))||markers.find(m=>m.id==='delivery')||markers.find(m=>m.id==='package')||markers.filter(m=>m.kind==='gem'||m.kind==='chest').sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0];
   ctx.save();ctx.scale(dpr,dpr);ctx.fillStyle='#09252df5';ctx.beginPath();ctx.roundRect(panel.x,panel.y,panel.w,panel.h,15);ctx.fill();ctx.strokeStyle='#dec68b';ctx.lineWidth=1.5;ctx.stroke();ctx.strokeStyle='#6bc8b575';ctx.strokeRect(panel.x+5,panel.y+5,panel.w-10,panel.h-10);
   ctx.drawImage(terrain,mx,my,mw,mh);ctx.save();ctx.beginPath();ctx.rect(mx,my,mw,mh);ctx.clip();
   if(trail.length){ctx.strokeStyle='#8bead1aa';ctx.lineWidth=1.5;ctx.setLineDash([2,3]);ctx.beginPath();trail.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.stroke();ctx.setLineDash([]);}
   const unproject=(x,y)=>{const u=(x-90-map.height*20)/20,v=(y-150)/10;return at({x:(u+v)/2,y:(v-u)/2});},corners=[[camera.x,camera.y],[camera.x+sourceW,camera.y],[camera.x+sourceW,camera.y+sourceH],[camera.x,camera.y+sourceH]].map(([x,y])=>unproject(x,y));ctx.strokeStyle='#f4e8bcaa';ctx.fillStyle='#fff3be10';ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();ctx.stroke();
   if(target){const p=at(me);ctx.strokeStyle=target.color+'aa';ctx.lineWidth=1;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(target.sx,target.sy);ctx.stroke();ctx.setLineDash([]);}
   ctx.restore();
   for(const m of markers){ctx.save();ctx.translate(m.sx,m.sy);ctx.fillStyle=m.color;ctx.strokeStyle='#071c27';ctx.lineWidth=1.5;ctx.beginPath();if(['gem','own'].includes(m.kind)){ctx.moveTo(0,-5);ctx.lineTo(4,0);ctx.lineTo(0,5);ctx.lineTo(-4,0);ctx.closePath();}else if(m.kind==='opponent'){ctx.moveTo(0,-4);ctx.lineTo(4,4);ctx.lineTo(-4,4);ctx.closePath();}else if(['prisoner','chest'].includes(m.kind))ctx.rect(-4,-3,8,6);else ctx.arc(0,0,m.kind==='portal'?5:3,0,Math.PI*2);ctx.fill();ctx.stroke();if(m.kind==='prisoner'){ctx.strokeStyle='#102330';for(const x of [-2,1]){ctx.beginPath();ctx.moveTo(x,-3);ctx.lineTo(x,3);ctx.stroke();}}if(m.kind==='own'||m.id===target?.id){ctx.strokeStyle=m.id===target?.id?'#e9d799':'#fff';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,7+(reduced?0:Math.sin(time/420)*1.2),0,Math.PI*2);ctx.stroke();}if(m.z>.2){ctx.fillStyle='#e5ddff';ctx.font='bold 9px Georgia';ctx.fillText('↑',5,-4);}ctx.restore();}
   ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle='#e8d5a1';ctx.font='bold '+(compact?10:12)+'px Georgia';ctx.fillText('✦ ASTROLABIO ✦',mx,my-17);ctx.font='bold 9px Georgia';ctx.fillStyle='#a8e5d3';ctx.fillText('ALIADOS '+crew.length+' · '+prisoners.length+' EN PRISIÓN',mx,my+mh+15);ctx.fillStyle='#f5e2b2';const label=target?target.label+(target.z>.2?' ↑':''):'Explora los caminos';ctx.fillText(label.length>(compact?22:31)?label.slice(0,compact?20:29)+'…':label,mx,my+mh+29);ctx.fillStyle='#acd3d6';ctx.font='9px Georgia';ctx.fillText(target?Math.round(Math.hypot(target.x-me.x,target.y-me.y))+' m · toca un símbolo para orientar':'Toca un símbolo · M amplía',mx,my+mh+42);
   for(const [x,y]of [[panel.x+8,panel.y+8],[panel.x+panel.w-8,panel.y+8],[panel.x+8,panel.y+panel.h-8],[panel.x+panel.w-8,panel.y+panel.h-8]]){ctx.strokeStyle='#d7be80';ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.closePath();ctx.stroke();}ctx.restore();
  }
  return {draw,click,dispose(){terrain.width=terrain.height=1;markers=[];trail=[];}};
 }

  function createScene(canvas,id='burgo',revision=4,variant=0){
    const original=C.world(id),palette={
      burgo:{sky:'#414d45',ground:'#8a8966',stone:'#b9ae8e',roof:'#596361',foliage:'#75804c',accent:'#ebc58a'},
      bosque:{sky:'#263c32',ground:'#68724d',stone:'#a69a77',roof:'#5a674a',foliage:'#71884a',accent:'#ddce90'},
      castillo:{sky:'#3c4b49',ground:'#929078',stone:'#b7ae94',roof:'#596566',foliage:'#74804e',accent:'#e2bc76'},
      victoriano:{sky:'#394544',ground:'#858471',stone:'#bd987a',roof:'#53605e',foliage:'#73824f',accent:'#e5bc7e'},
      mercado:{sky:'#57554a',ground:'#a49a7b',stone:'#d1bd91',roof:'#a66e4f',foliage:'#7e8a51',accent:'#e7c58b'},
      canales:{sky:'#354e50',ground:'#959681',stone:'#c3b294',roof:'#586b6b',foliage:'#778b57',accent:'#e7cc96'},
      jardin:{sky:'#43554a',ground:'#8c9470',stone:'#c7bd98',roof:'#758878',foliage:'#7b914e',accent:'#dfb6a0'}
    }[original.id]||{},colors=MAGIC_PALETTES[original.id]||MAGIC_PALETTES.burgo,
    T={...original,...palette,...Object.fromEntries(['sky','ground','stone','roof','foliage','accent','magic','bloom'].map((key,i)=>[key,colors[i]]))},M=C.mapFor(T.id,revision,variant),classic=['borough','victorian','canal'].includes(T.biome);
    const enchantedSprites=new Map();
    const dressing=[],dressed=new Map(),legendPlan=new Map();
    const W=(M.width+M.height)*20+180,H=(M.width+M.height)*10+260;
    const iso=(x,y,z=0)=>({x:90+M.height*20+(x-y)*20,y:150+(x+y)*10-z});
  function tile(c,x,y,w,h,z,color,stroke){poly(c,[iso(x,y,z),iso(x+w,y,z),iso(x+w,y+h,z),iso(x,y+h,z)],color,stroke);}
  function prism(c,x,y,w,h,z,top,left,right,base=0){
    poly(c,[iso(x,y+h,base),iso(x+w,y+h,base),iso(x+w,y+h,z),iso(x,y+h,z)],left,INK);
    poly(c,[iso(x+w,y,base),iso(x+w,y+h,base),iso(x+w,y+h,z),iso(x+w,y,z)],right,INK);
    tile(c,x,y,w,h,z,top,INK);
  }

    const wayfinder=createWayfinder(M,T);const output=canvas.getContext('2d'),scene=document.createElement('canvas');scene.width=W;scene.height=H;
    // Bake at 2x in a tiny scratch surface, then retain 192 display-size poses.
    // Batch atlas writes before scene reads, avoiding a full texture copy per player.
    const atlas=document.createElement('canvas'),poseCanvas=document.createElement('canvas'),density=PLAYER_ART.density,columns=16,capacity=PLAYER_ART.atlasSlots;
    atlas.width=columns*88;atlas.height=Math.ceil(capacity/columns)*96;poseCanvas.width=88*density;poseCanvas.height=96*density;
    const ac=atlas.getContext('2d'),pc=poseCanvas.getContext('2d'),poses=new Map(),slots=new Array(capacity);let cursor=0;
    function cachedActor(p,x,y,time,prepareOnly=false){
      if(p.team==='police'||p.team==='thief'){if(!prepareOnly)illustratedActor(ctx,p,x,y,time);return;}
      const direction=Math.abs(p.dx||0)+Math.abs(p.dy||0)<.001?8:(Math.round(Math.atan2(p.dy||0,p.dx||0)/(Math.PI/4))+8)%8,pose=playerPose(p,time);
      const key=[p.color,p.team,p.team==='civilian'?civilianStyle(p):0,direction,pose.moving,!!p.captured,!!p.abandoned,pose.frame].join('/');let slot=poses.get(key);
      if(slot===undefined){slot=cursor++%capacity;if(slots[slot])poses.delete(slots[slot]);slots[slot]=key;poses.set(key,slot);const sx=slot%columns*88,sy=Math.floor(slot/columns)*96;
        pc.clearRect(0,0,poseCanvas.width,poseCanvas.height);pc.save();pc.scale(density,density);actor(pc,{...p,dx:direction===8?0:Math.cos(direction*Math.PI/4),dy:direction===8?0:Math.sin(direction*Math.PI/4)},44,86,pose.time,1);pc.restore();
        ac.clearRect(sx,sy,88,96);ac.imageSmoothingEnabled=true;ac.imageSmoothingQuality='low';ac.drawImage(poseCanvas,0,0,poseCanvas.width,poseCanvas.height,sx,sy,88,96);
      }
      if(prepareOnly)return;
      ctx.drawImage(atlas,slot%columns*88,Math.floor(slot/columns)*96,88,96,Math.round(x-44),Math.round(y-86),88,96);
    }
    const motionPreference=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const ctx=scene.getContext('2d'),ground=document.createElement('canvas');ground.width=W*2;ground.height=H*2;const g=ground.getContext('2d');g.scale(2,2);
    const buildingKinds=new Set(['cafe','shop','house']);
    // Static textures and architecture are rasterized once, not reconstructed at frame rate.
    const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,T.sky);bg.addColorStop(1,tint(T.sky,-12));g.fillStyle=bg;g.fillRect(0,0,W,H);
    paintedWorld.backdrop(g,T,W,H);
    const realm=root.QoriPaintedWorld.style(T.biome),jailRect=M.prison,puddles=[];
    // All visual surfaces use the authoritative map coordinates. Roads are
    // continuous planar polygons, not thousands of pixel-sized checkers.
    const lane=(x,y)=>M.roads?M.roads.some(r=>{const dx=r.b.x-r.a.x,dy=r.b.y-r.a.y,t=Math.max(0,Math.min(1,((x-r.a.x)*dx+(y-r.a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-r.a.x-t*dx,y-r.a.y-t*dy)<r.width/2;})||(M.plazas||[]).some(p=>Math.hypot(x-p.x,y-p.y)<p.radius):Math.abs(x-M.width/2)<2||Math.abs(y-M.height/2)<2;
    const front=iso(M.width/2,M.height/2),shadow=g.createRadialGradient(front.x,front.y+45,10,front.x,front.y+45,W*.45);shadow.addColorStop(0,'#07172266');shadow.addColorStop(1,'#07172200');g.fillStyle=shadow;g.fillRect(0,100,W,H-100);
    prism(g,-.3,-.3,M.width+.6,M.height+.6,0,T.ground,tint(T.stone,-44),tint(T.stone,-62),-27);
    for(const side of [false,true]){const len=side?M.height:M.width,at=(u,v)=>side?iso(M.width+.3,u,-27+v*24):iso(u,M.height+.3,-27+v*24);paintedWorld.surface(g,'wall',at,len,27/24,5,.7);}
    paintedWorld.surface(g,realm.ground,(x,y)=>iso(x,y),M.width,M.height,10,1);
    // A consistent street hierarchy: broad avenues, narrow alleys and door aprons.
    const naturalRoad=['forest','swamp','autumn','garden'].includes(T.biome),curbs=M.layout_revision>=4;
    const roadPolygon=(road,pad=0)=>{const dx=road.b.x-road.a.x,dy=road.b.y-road.a.y,n=Math.hypot(dx,dy);if(n<.01)return [];const px=-dy/n*(road.width/2+pad),py=dx/n*(road.width/2+pad);return [iso(road.a.x+px,road.a.y+py),iso(road.b.x+px,road.b.y+py),iso(road.b.x-px,road.b.y-py),iso(road.a.x-px,road.a.y-py)];};
    if(curbs){g.save();g.beginPath();for(const road of M.roads){if(road.kind==='door'||road.kind==='approach')continue;const points=roadPolygon(road,naturalRoad?.2:road.kind==='lane'?.35:.5);points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();}g.clip();paintedWorld.surface(g,naturalRoad?'sand':'wall',(x,y)=>iso(x,y),M.width,M.height,5,naturalRoad?.35:.85);g.restore();}
    g.save();g.beginPath();const contour=points=>{points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();};
    if(M.roads){for(const road of M.roads)contour(roadPolygon(road));for(const p of M.plazas||[])contour(Array.from({length:40},(_,i)=>iso(p.x+Math.cos(i*Math.PI/20)*p.radius,p.y+Math.sin(i*Math.PI/20)*p.radius)));}
    else{for(let x=0;x<M.width;x+=.5)for(let y=0;y<M.height;y+=.5)if(lane(x,y))contour([iso(x,y),iso(x+.51,y),iso(x+.51,y+.51),iso(x,y+.51)]);}
    g.clip();paintedWorld.surface(g,naturalRoad?'sand':'cobble',(x,y)=>iso(x,y),M.width,M.height,curbs?5.5:8,realm.ground==='snow'?.72:naturalRoad?.78:.96);g.restore();
    if(curbs){for(const p of M.plazas){for(const radius of [p.radius-.1,p.radius-.38]){const points=Array.from({length:48},(_,i)=>iso(p.x+Math.cos(i*Math.PI/24)*radius,p.y+Math.sin(i*Math.PI/24)*radius));poly(g,points,null,T.accent+'70');}}
      for(const d of M.districts.filter(d=>d.style==='neighborhood'||d.style==='grove')){for(const o of M.obstacles.filter(o=>o.district===d.id&&!o.detail&&o.kind==='house')){const at=(x,y)=>iso(o.x-.25+x,o.y+o.h+y);paintedWorld.surface(g,'cobble',at,o.w+.5,.8,4,.7);}}
    }
    // Directional light is broad and quiet. Shadows remain on the feet plane.
    g.save();poly(g,[iso(0,0),iso(M.width,0),iso(M.width,M.height),iso(0,M.height)]);g.clip();
    const sun=g.createLinearGradient(0,150,W,H);sun.addColorStop(0,'#ffefbd24');sun.addColorStop(.55,'#ffffff00');sun.addColorStop(1,'#152b4c38');g.fillStyle=sun;g.fillRect(0,0,W,H);g.restore();
    for(const [i,p]of (M.plazas||[]).entries()){if(C.elevation(p.x,p.y,M)!==0||C.blocked(p.x,p.y,1.2,M))continue;const q=iso(p.x,p.y),r=Math.min(p.radius*13,28);g.save();g.globalAlpha=.35;knot(g,q.x,q.y,r,T.accent,.5);g.restore();}
    for(let i=0;i<14;i++){const x=2+noise(i,101)*(M.width-4),y=2+noise(i,102)*(M.height-4);if(!lane(x,y)||C.blocked(x,y,.8,M)||C.elevation(x,y,M)>0)continue;const p=iso(x,y);if(['victorian','harbor','canal','ice'].includes(T.biome)){puddles.push(p);g.save();g.fillStyle='#70999c30';g.beginPath();g.ellipse(p.x,p.y,11+noise(i,16)*8,3, -.1,0,Math.PI*2);g.fill();g.restore();}}
    // Continuous coping and a readable, open prison threshold.
    for(const points of [[iso(0,0),iso(M.width,0)],[iso(0,0),iso(0,M.height)],[iso(M.width,0),iso(M.width,M.height)],[iso(0,M.height),iso(M.width,M.height)]]){line(g,points[0],points[1],'#eee2b975',2);}
    paintedWorld.surface(g,'cobble',(x,y)=>iso(jailRect.x+x,jailRect.y+y),jailRect.w,jailRect.h,5,1);
    tile(g,jailRect.x+1.25,jailRect.y,2.5,.25,.1,'#c9b48688');
    function masonry(c,at,lo,hi,z,side){
      paintedWorld.surface(c,'wall',(u,v)=>at(lo+u,v*24),hi-lo,z/24,4.5,1);
      const a=at(lo,z),b=at(hi,0),shade=c.createLinearGradient(a.x,a.y,b.x,b.y);shade.addColorStop(0,'#fff2cf20');shade.addColorStop(1,side?'#14213c66':'#20304730');
      poly(c,[at(lo,0),at(hi,0),at(hi,z),at(lo,z)],shade);
      for(const v of [3,z-4])line(c,at(lo,v),at(hi,v),v===3?'#19293648':'#f2dfb754',1.1);
      if(z>45)for(let u=lo+.8;u<hi-.5;u+=2.6){const a=at(u,5),b=at(u,z-7);line(c,a,b,'#31424c30',3.5);line(c,{x:a.x-.8,y:a.y},{x:b.x-.8,y:b.y},'#f5e3bd45',1);}
    }

    // Ramps are solid wedges, with the same continuous slope as server movement.
    // Rear approaches are painted before their terrace; front approaches after it.
    // This is essential when a steep rear slope projects behind the upper floor.
    const rampFaces=[];
    function rampPoint(r,t,u,ground=false){
      const z=ground?0:(r.from+(r.to-r.from)*t)*24;
      return r.axis==='x'?iso(r.x+t*r.w,r.y+u*r.h,z):iso(r.x+u*r.w,r.y+t*r.h,z);
    }
    function drawRamp(r){
      const at=(t,u,ground)=>rampPoint(r,t,u,ground);
      const side=[at(0,1,true),at(1,1,true),at(1,1),at(0,1)];
      poly(g,side,tint(T.stone,r.axis==='x'?-36:-55),INK);
      // Clip masonry to the triangular retaining wall, never into the walking lane.
      g.save();poly(g,side);g.clip();
      const len=r.axis==='x'?r.w:r.h,height=Math.max(r.from,r.to)*24;
      const wall=(u,z)=>r.axis==='x'?iso(r.x+u,r.y+r.h,z):iso(r.x+r.w,r.y+u,z);
      masonry(g,wall,0,len,height,r.axis==='y');g.restore();
      // Back-facing steep slopes are hidden by the upper landing, not painted
      // upside-down through it. The side of the wedge still shows its height.
      const rise=(r.to-r.from)*24,run=(r.axis==='x'?r.w:r.h)*20;
      if(rise<run){
        paintedWorld.surface(g,'cobble',(t,u)=>at(t,u),1,1,.45,1);
      }
      // Rail on the far edge belongs behind the avatar. The near edge is cached
      // with its retaining face and participates in world depth sorting below.
      const rail=(c,t,u)=>{const q=at(t,u);line(c,q,{x:q.x,y:q.y-9},tint(T.stone,-30),2);rect(c,q.x-1,q.y-10,3,2,T.accent);};
      const farA=at(0,0),farB=at(1,0);line(g,{x:farA.x,y:farA.y-8},{x:farB.x,y:farB.y-8},tint(T.stone,-34),1);
      for(let k=0;k<=4;k++)rail(g,k/4,0);
      for(let k=0;k<8;k++){
        const lo=k/8,hi=(k+1)/8,points=[at(lo,1,true),at(hi,1,true),at(hi,1),at(lo,1)];
        rampFaces.push({r,lo,hi,points,wall,len,height});
      }
    }
    for(const p of M.platforms){
      const ramps=M.ramps.filter(r=>r.platform===p.id);
      ramps.filter(r=>r.from===0).forEach(drawRamp);
      const z=p.z*24;
      prism(g,p.x,p.y,p.w,p.h,z,T.stone,tint(T.stone,-36),tint(T.stone,-60));
      paintedWorld.surface(g,'cobble',(x,y)=>iso(p.x+x,p.y+y,z),p.w,p.h,7,1);
      for(const side of [false,true]){const len=side?p.h:p.w,at=(u,v)=>side?iso(p.x+p.w,p.y+u,v):iso(p.x+u,p.y+p.h,v);
        masonry(g,at,0,len,z,side);line(g,at(0,z),at(len,z),T.accent,2);
      }
      
      ramps.filter(r=>r.from!==0).forEach(drawRamp);
    }
    for(const cell of M.cells){const p=iso(cell.x,cell.y);ellipse(g,p.x,p.y,13,6,'#9fb9a140');}
    // Contact shadows stay grounded and do not disappear with an occluded building.
    for(const o of M.obstacles){const z=(o.z||0)*24,a=iso(o.x,o.y,z),b=iso(o.x+o.w,o.y,z),c=iso(o.x+o.w,o.y+o.h,z),d=iso(o.x,o.y+o.h,z),length=buildingKinds.has(o.kind)?40:12;
      poly(g,[a,b,{x:b.x+length,y:b.y+length*.42},{x:c.x+length,y:c.y+length*.42},{x:d.x+length,y:d.y+length*.42},d],'#29382a45');
      tile(g,o.x-.08,o.y-.08,o.w+.16,o.h+.16,z,'#303b2c55');
    }
    const lampPositions=M.lamps||[...M.obstacles.filter(o=>buildingKinds.has(o.kind)).map(o=>[o.x+.15,o.y+o.h-.05,42]),[jailRect.x+.15,jailRect.y+.15,42],[jailRect.x+4.85,jailRect.y+.15,42]];
    for(const [x,y]of lampPositions){const p=iso(x,y);g.save();g.translate(p.x,p.y);g.scale(1,.48);glow(g,0,0,76,'#f5cc6e3a');g.restore();}
    g.font='bold 9px Georgia';g.textAlign='center';g.fillStyle='#c4c7ad';g.fillText('Q O R I   /   G U A R D I A S   Y   R U F I A N E S',W/2,17);
    g.font='bold 20px Georgia';g.fillStyle=T.accent;g.fillText(T.name,W/2,40);
    line(g,{x:338,y:33},{x:421,y:33},'#c9b57a55');line(g,{x:660,y:33},{x:743,y:33},'#c9b57a55');

    function face(c,o,side,u,z,w,h,color,stroke){
      const at=(u,z)=>side?iso(o.x+o.w,o.y+u,z):iso(o.x+u,o.y+o.h,z);
      poly(c,[at(u,z),at(u+w,z),at(u+w,z+h),at(u,z+h)],color,stroke);
    }
    function facadeWindow(c,o,side,u,z,w=.65,h=21){
      face(c,o,side,u-.09,z-3,w+.18,h+6,'#ddd1ad',INK);
      face(c,o,side,u,z,w,h,'#253c4a');face(c,o,side,u+.07,z+2,w-.14,h-4,'#e4b568');
      face(c,o,side,u+.12,z+4,(w-.24)*.48,h-8,'#ffdfa0');face(c,o,side,u+.12,z+h-7,w-.24,3,'#f5ca83');
      face(c,o,side,u+w*.46,z,.06,h,'#537275');face(c,o,side,u,z+h*.5,w,2,'#537275');
      // Diamond leadwork, a pointed crown and a deep Victorian stone sill.
      const at=(v,k)=>side?iso(o.x+o.w,o.y+v,k):iso(o.x+v,o.y+o.h,k);
      poly(c,[at(u-.06,z+h),at(u+w*.5,z+h+7),at(u+w+.06,z+h)],'#dec69b',INK);
      poly(c,[at(u+.06,z+h),at(u+w*.5,z+h+4),at(u+w-.06,z+h)],'#f4d087');
      for(let j=0;j<3;j++){const k=z+3+j*6;line(c,at(u+.08,k),at(u+w-.08,k+6),'#746a5d');line(c,at(u+w-.08,k),at(u+.08,k+6),'#746a5d');}
      face(c,o,side,u-.22,z-.5,.15,h+1,'#456d6e',INK);face(c,o,side,u+w+.07,z-.5,.15,h+1,'#36585e',INK);
      for(let k=0;k<4;k++){face(c,o,side,u-.21,z+3+k*4,.13,1,'#86a394');face(c,o,side,u+w+.08,z+3+k*4,.13,1,'#6e8b83');}
      face(c,o,side,u-.14,z-4,w+.28,3,'#e4d2ab',INK);
    }
    function lantern(c,x,y,z){const p=iso(x,y,z);rect(c,p.x-1,p.y-5,3,16,'#142d3b');rect(c,p.x-6,p.y-6,12,2,'#203c46');rect(c,p.x-4,p.y-3,8,11,'#dba35d');rect(c,p.x-2,p.y-2,4,9,'#ffe8a1');rect(c,p.x-5,p.y+8,10,2,INK);rect(c,p.x-4,p.y-3,1,10,'#355059');rect(c,p.x+3,p.y-3,1,10,'#355059');poly(c,[{x:p.x-7,y:p.y-5},{x:p.x,y:p.y-11},{x:p.x+7,y:p.y-5}],'#34515a',INK);}
    function paintedBuilding(c,o,index){
      if(!atlasReady)return false;
      // Fit each visible facade separately. A shared vertical scale keeps walls
      // upright, while the three surveyed base corners land on the collider exactly.
      const footprints=[[[74,438],[302,490],[462,407]],[[103,459],[248,499],[410,430]],[[53,441],[294,494],[470,421]],null,[[108,445],[231,492],[389,421]]];
      const [left,front,right]=footprints[index],L=iso(o.x,o.y+o.h),F=iso(o.x+o.w,o.y+o.h),R=iso(o.x+o.w,o.y);
      const vertical=(o.hz+(index===4?115:95))/460;
      for(const [point,target,from,to]of [[left,L,0,front[0]],[right,R,front[0],512]]){
        const a=(target.x-F.x)/(point[0]-front[0]),b=((target.y-F.y)-vertical*(point[1]-front[1]))/(point[0]-front[0]);
        c.save();c.transform(a,b,0,vertical,F.x-a*front[0],F.y-b*front[0]-vertical*front[1]);
        c.beginPath();c.rect(from,0,to-from,512);c.clip();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
        c.drawImage(paintedAtlas,(index%3)*512,Math.floor(index/3)*512,512,512,0,0,512,512);c.restore();
      }
      return true;
    }
    function paintedTree(c,o,index=3,grove=false){
      if(!atlasReady)return false;
      const p=iso(o.x+o.w*.5,o.y+o.h*.5,10),width=Math.max(60,(o.w+o.h)*20*(grove?1.3:.87)),height=width*1.05;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(paintedAtlas,(index%3)*512,512,512,512,p.x-width*.5,p.y-height*.97,width,height);c.restore();return true;
    }
    function building(c,o){
      if(paintedBuilding(c,o,o.kind==='cafe'?0:o.kind==='shop'?1:2))return;
      const schemes={cafe:{front:'#dfc9a3',side:'#ab9676',roof:['#a2694c','#85543f','#b67e56']},shop:{front:'#d0c5a5',side:'#9a9479',roof:['#596a67','#435450','#71817a']},house:{front:'#d9c7a5',side:'#a3967d',roof:['#586263','#414f50','#75807b']}};
      const s=T.biome==='borough'?schemes[o.kind]:{front:T.stone,side:tint(T.stone,-36),roof:[T.roof,tint(T.roof,-20),tint(T.roof,20)]},z=o.hz+10,vernacular=o.kind==='house',variant=Math.floor(noise(o.x,o.y)*3);
      prism(c,o.x,o.y,o.w,o.h,z,'#a7957e',s.front,s.side);
      // Stone plinth, plaster variation and exposed brickwork.
      for(const side of [false,true]){const length=side?o.h:o.w;
        face(c,o,side,0,0,length,10,side?'#4a626c':'#667572');face(c,o,side,0,11,length,2,'#cbb998');
        for(let row=0;row<3;row++)for(let u=row%2*.2;u<length;u+=.45){face(c,o,side,u,row*3,Math.min(.42,length-u),2,side?'#60767a':'#819087');}
        for(let i=0;i<28;i++){const u=noise(i,o.x)*(length-.2),v=15+noise(i,o.y)*(z-22);face(c,o,side,u,v,.025+noise(i,3)*.13,.5+noise(i,4)*1.5,i%3?'#fff2cb32':'#51463428');}
        for(let h=14;h<z-5;h+=9){face(c,o,side,0,h,.22,5,'#dcc6a5');face(c,o,side,length-.22,h,.22,5,'#9caa9b');}
        face(c,o,side,0,z-6,length,3,'#e2cbaa');face(c,o,side,0,z-10,length,2,'#736e68');
        // Red-brick ground floor below oak-framed plaster: the two eras share a facade.
        for(let k=12;k<32;k+=5)for(let u=0;u<length;u+=.38){const v=u+(k%2)*.16;if(v>=length)continue;face(c,o,side,v,k,Math.min(.34,length-v),4,side?'#70514c':(Math.floor(u*9)%2?'#a67459':'#98654f'));}
        for(const level of [33,z-17,z-4])face(c,o,side,0,level,length,3,'#543d37',INK);
        const at=(u,k)=>side?iso(o.x+o.w,o.y+u,k):iso(o.x+u,o.y+o.h,k);
        for(let u=.08;u<length;u+=vernacular?1.35:.92){face(c,o,side,u,32,.11,z-34,'#5a4138');if(!vernacular)line(c,at(u+.06,z-15),at(Math.min(length-.08,u+.85),z-5),'#674b3c',3);}
        if(T.biome==='victorian')for(let k=32;k<z-7;k+=5)for(let u=0;u<length;u+=.38){const v=u+(k%2)*.16;if(v<length)face(c,o,side,v,k,Math.min(.34,length-v),4,side?'#785d59':'#b1806b');}
        if(T.biome==='canal'){face(c,o,side,0,32,length,z-39,s.front);for(let u=.2;u<length;u+=.7)face(c,o,side,u,32,.1,z-39,'#ebd8b7');}
      }
      for(const side of [false,true]){
        const length=side?o.h:o.w,at=(u,k)=>side?iso(o.x+o.w,o.y+u,k):iso(o.x+u,o.y+o.h,k);
        for(let u=.08;u<length;u+=.92){line(c,at(u+.015,34),at(u+.015,z-6),'#c1a07865');line(c,at(u+.075,36),at(u+.075,z-7),'#2e322b70');}
        for(let i=0;i<20;i++){
          const u=noise(i,o.x+18)*(length-.15),k=13+noise(i,o.y+37)*15;
          face(c,o,side,u,k,.07+noise(i,3)*.14,1.3,'#c3ac8766');
        }
        // A washed pigment band and small patches of exposed rubble beneath the lime.
        if(o.kind==='cafe'){face(c,o,side,0,31,length,2,'#b18e5d');for(let i=0;i<10;i++)face(c,o,side,noise(i,8)*(length-.12),33,.1,1,'#bca47a');}
      }
      if(vernacular){
        for(const side of [false,true]){
          const len=side?o.h:o.w,paint=variant===0?'#6f8985':variant===1?'#b19570':'#a79f7b';
          face(c,o,side,.14,14,len-.28,16,paint);
          for(let i=0;i<44;i++){const u=.16+noise(i,o.x)*(len-.4),k=15+noise(i,o.y)*14;face(c,o,side,u,k,.04+noise(i,6)*.1,1.5,i%3?'#e0c9a470':'#67574040');}
        }
      }
      const door=o.w/2-.36;
      face(c,o,false,door-.12,1,.96,34,'#e1c7a0',INK);face(c,o,false,door,1,.72,31,'#253847');
      face(c,o,false,door+.06,3,.6,27,'#5a6b65');face(c,o,false,door+.13,17,.46,10,'#c1b583');face(c,o,false,door+.13,5,.46,9,'#344c51');
      const handle=iso(o.x+door+.58,o.y+o.h,14);rect(c,handle.x,handle.y,2,3,'#f3cf7f');
      facadeWindow(c,o,false,.45,23,.6,22);facadeWindow(c,o,false,o.w-1.05,23,.6,22);facadeWindow(c,o,true,.55,27,.7,26);
      if(o.h>2.5)facadeWindow(c,o,true,o.h-1.2,27,.7,26);
      // Tiny wrought-iron balconies and flower boxes read on both visible faces.
      for(const u of [.45,o.w-1.05]){
        face(c,o,false,u-.12,19,.84,5,'#816e5d',INK);
        const p=iso(o.x+u+.3,o.y+o.h,24);for(let i=0;i<6;i++){rect(c,p.x-8+i*3,p.y+(i%2)*2,4,4,i%2?'#668f64':'#95ac72');if(i%3===0)rect(c,p.x-6+i*3,p.y-1,2,2,'#edb082');}
      }
      if(o.kind==='house'){
        face(c,o,false,.32,45,o.w-.64,2,'#dee1c0');
        for(let u=.4;u<o.w-.3;u+=.2)face(c,o,false,u,44,.035,10,'#354e5b');
        face(c,o,false,.32,54,o.w-.64,2,'#4b6670');
      }
      // Eaves, gable and individually patterned sloping roof tiles.
      const x=o.x-.18,y=o.y-.18,w=o.w+.36,h=o.h+.36,ridge=y+h/2,rise=39+noise(o.x,o.y)*18;
      prism(c,x,y,w,h,z+4,'#807c6c','#4e5155','#384f58',z-1);
      poly(c,[iso(x+w,y,z+4),iso(x+w,y+h,z+4),iso(x+w,ridge,z+4+rise)],s.front,INK);
      line(c,iso(x+w,ridge,z+5),iso(x+w,ridge,z+rise+4),'#563e38',4);
      line(c,iso(x+w,y+.15,z+7),iso(x+w,ridge,z+rise),'#684c40',3);line(c,iso(x+w,y+h-.15,z+7),iso(x+w,ridge,z+rise),'#684c40',3);
      const rose=iso(x+w,ridge,z+20);ellipse(c,rose.x,rose.y,7,9,'#3d424c');ellipse(c,rose.x,rose.y,4,6,'#e7bc7c');line(c,{x:rose.x,y:rose.y-6},{x:rose.x,y:rose.y+6},'#72543f');
      const roofZ=v=>z+5+rise*(1-Math.abs(v-h/2)/(h/2));
      // Overlapping, staggered courses; curved terracotta and split slate share
      // real roof slopes. Highlights sit on the lip, shadows underneath each course.
      const clay=T.id==='burgo'&&o.kind==='cafe',courses=clay?16:22,step=h/courses,tw=clay?.18:.22;
      for(let half=0;half<2;half++)for(let row=0;row<courses/2;row++){
        const v=half===0?row*step:h-(row+1)*step;
        for(let col=-1;col<Math.ceil(w/tw);col++){
          const u=Math.max(0,col*tw+(row%2)*tw*.5),right=Math.min(w,col*tw+(row%2)*tw*.5+tw-.012);if(right<=u)continue;
          const z1=roofZ(v)+1,z2=roofZ(v+step)+1,variation=Math.round(noise(col+o.x,row+o.y)*26-13);
          const fill=tint(s.roof[half?0:1],variation);
          poly(c,[iso(x+u,y+v,z1),iso(x+right,y+v,z1),iso(x+right,y+v+step,z2),iso(x+u,y+v+step,z2)],fill);
          const edge=half?v+step:v,ez=roofZ(edge)+1;
          line(c,iso(x+u,y+edge,ez),iso(x+right,y+edge,ez),clay?'#dfad7866':'#bec3ab55');
          line(c,iso(x+right,y+v,z1),iso(x+right,y+v+step,z2),'#252f2c55');
          if(clay)line(c,iso(x+(u+right)/2,y+v,z1+.8),iso(x+(u+right)/2,y+v+step,z2+.8),'#d39b6760');
          else if(noise(col,row)>.81)line(c,iso(x+u+.04,y+v+.02,z1),iso(x+u+.07,y+v+step*.5,roofZ(v+step*.5)+1),'#293a3438');
          if(noise(col+13,row+o.x)>.91){const moss=iso(x+u,y+edge,ez+1);ellipse(c,moss.x,moss.y,2,1,'#84905366');}
        }
      }
      line(c,iso(x,ridge,z+rise+6),iso(x+w,ridge,z+rise+6),'#c5b59a',3);
      for(const end of [x,x+w]){const p=iso(end,ridge,z+rise+6);line(c,p,{x:p.x,y:p.y-13},'#b9b08d',2);poly(c,[{x:p.x,y:p.y-17},{x:p.x+3,y:p.y-13},{x:p.x,y:p.y-9},{x:p.x-3,y:p.y-13}],'#d8bc7e');}
      line(c,iso(x,y+h,z+5),iso(x+w,y+h,z+5),'#e1bb91',2);
      // Slate dormer, leaded attic glazing and a copper rain hood.
      const attic=iso(o.x+o.w*(variant===0?.35:.62),o.y+o.h*.76,z+26);
      poly(c,[{x:attic.x-12,y:attic.y+9},{x:attic.x-12,y:attic.y-10},{x:attic.x,y:attic.y-23},{x:attic.x+14,y:attic.y-9},{x:attic.x+14,y:attic.y+9}],'#d1b593',INK);
      poly(c,[{x:attic.x-15,y:attic.y-9},{x:attic.x,y:attic.y-25},{x:attic.x+18,y:attic.y-9},{x:attic.x+14,y:attic.y-6},{x:attic.x,y:attic.y-19},{x:attic.x-11,y:attic.y-6}],s.roof[1],INK);
      rect(c,attic.x-6,attic.y-9,12,15,'#3d4a54');rect(c,attic.x-4,attic.y-7,8,11,'#f2cb82');line(c,{x:attic.x,y:attic.y-8},{x:attic.x,y:attic.y+5},'#6f6555',2);line(c,{x:attic.x-5,y:attic.y-2},{x:attic.x+5,y:attic.y-2},'#6f6555');rect(c,attic.x-10,attic.y+7,21,3,'#d6c49a');
      if(variant===1){rect(c,attic.x-10,attic.y-7,3,12,'#6e7e6c');rect(c,attic.x+7,attic.y-7,3,12,'#4c6154');for(let k=0;k<4;k++)rect(c,attic.x-10,attic.y-6+k*3,3,1,'#a1a17e');}
      if(variant===2){const q=iso(o.x+o.w*.18,o.y+o.h*.77,z+18);poly(c,[{x:q.x-7,y:q.y+8},{x:q.x-7,y:q.y-6},{x:q.x,y:q.y-14},{x:q.x+8,y:q.y-6},{x:q.x+8,y:q.y+8}],s.front,'#574b37');line(c,{x:q.x-9,y:q.y-6},{x:q.x,y:q.y-16},s.roof[1],3);line(c,{x:q.x,y:q.y-16},{x:q.x+10,y:q.y-6},s.roof[1],3);rect(c,q.x-3,q.y-4,6,9,'#4b5347');rect(c,q.x-2,q.y-3,2,7,'#cebc87');}
      const chimneyZ=z+rise-4;prism(c,o.x+.6,o.y+o.h/2-.3,.5,.55,chimneyZ+19,'#c09d7a','#9a6554','#704e4b',chimneyZ-6);prism(c,o.x+.53,o.y+o.h/2-.37,.64,.69,chimneyZ+21,'#413d4d','#c0a282','#927a6c',chimneyZ+17);
      for(const u of [.62,.94])prism(c,o.x+u,o.y+o.h/2-.15,.19,.24,chimneyZ+28,'#443741','#c58d69','#8f614f',chimneyZ+21);
      if(o.kind!=='house'){
        for(let i=0;i<10;i++){const u=o.x+.1+i*(o.w-.2)/10,color=i%2?'#e9d6a7':o.kind==='cafe'?'#aa5e57':'#38696d';
          poly(c,[iso(u,o.y+o.h,44),iso(u+(o.w-.2)/10,o.y+o.h,44),iso(u+(o.w-.2)/10,o.y+o.h+.64,35),iso(u,o.y+o.h+.64,35)],color,INK);
          const a=iso(u,o.y+o.h+.64,35),b=iso(u+(o.w-.2)/10,o.y+o.h+.64,35);poly(c,[a,b,{x:b.x,y:b.y+5},{x:a.x,y:a.y+5}],color);
        }
        const p=iso(o.x+o.w/2,o.y+o.h,57);
        rect(c,p.x-25,p.y-9,50,12,'#584631');rect(c,p.x-24,p.y-8,48,1,'#ad8b57');rect(c,p.x-24,p.y+1,48,1,'#302d24');
        c.font='7px Georgia';c.textAlign='center';c.fillStyle='#dfc596';c.fillText(o.kind==='cafe'?'EL GRIFO':'BOTICA',p.x,p.y);
        // Hanging guild sign: a crescent for the apothecary, a tankard for the inn.
        const sign=iso(o.x+o.w-.18,o.y+o.h+.14,67);line(c,{x:sign.x-2,y:sign.y-8},{x:sign.x+20,y:sign.y-8},'#302d38',3);line(c,{x:sign.x+14,y:sign.y-8},{x:sign.x+14,y:sign.y+3},'#c6a365');
        rect(c,sign.x+5,sign.y+1,19,20,'#332b34');rect(c,sign.x+6,sign.y+2,17,18,'#b18c57');rect(c,sign.x+8,sign.y+4,13,14,'#34535a');
        if(o.kind==='shop'){ellipse(c,sign.x+14,sign.y+10,5,5,'#f3dba0');ellipse(c,sign.x+17,sign.y+8,4,4,'#34535a');}else{rect(c,sign.x+11,sign.y+8,6,7,'#edce89');rect(c,sign.x+17,sign.y+9,3,5,'#d5ae67');rect(c,sign.x+10,sign.y+6,8,3,'#fff1c5');}
      }
      lantern(c,o.x+.15,o.y+o.h,z-30);
      // Rain pipe hugs the collision footprint.
      line(c,iso(o.x+o.w-.08,o.y+o.h,z-3),iso(o.x+o.w-.08,o.y+o.h,4),'#3b5862',3);line(c,iso(o.x+o.w-.12,o.y+o.h,z-3),iso(o.x+o.w-.12,o.y+o.h,4),'#92a89c');
    }
    function shrub(c,x,y,z,seed,large=false){
      const p=iso(x,y,z),r=large?19:8;
      // Irregular overlapping foliage lobes, translucent edges and fine individual
      // leaves create a canopy; no polygonal toy-tree silhouette.
      for(let i=0;i<12;i++){
        const angle=i*2.399+seed,rad=r*(.25+noise(i,seed)*.5),xx=p.x+Math.cos(angle)*rad,yy=p.y+Math.sin(angle)*rad*.6;
        const sz=r*(.35+noise(i,seed+4)*.22);
        ellipse(c,xx+1,yy+2,sz,sz*.72,tint(T.foliage,-38));
        ellipse(c,xx-1,yy-2,sz*.88,sz*.64,tint(T.foliage,Math.round(noise(i,seed)*22-13)));
      }
      for(let i=0;i<(large?150:40);i++){
        const angle=noise(i,seed+22)*Math.PI*2,rad=Math.sqrt(noise(i,seed+31))*r,xx=p.x+Math.cos(angle)*rad,yy=p.y+Math.sin(angle)*rad*.64;
        const lit=yy<p.y?15:0,color=tint(T.foliage,Math.round(noise(i,seed+44)*52-30+lit));
        ellipse(c,xx,yy,1+noise(i,77)*1.5,.65+noise(i,52)*.7,color);
        if(i%7===0)rect(c,xx-1,yy-1,1,1,tint(T.foliage,36));
      }
      if(!large)for(let i=0;i<4;i++){const q={x:p.x-5+i*3,y:p.y-3+(i%2)*3};ellipse(c,q.x,q.y,1.5,1.2,['#bc8077','#dfc27f','#c4c6a0','#dbad8e'][i]);}
    }
    function crystal(c,x,y,z,size,color){
      const p=iso(x,y,z);poly(c,[{x:p.x,y:p.y-size},{x:p.x+size*.35,y:p.y-size*.55},{x:p.x+size*.23,y:p.y},{x:p.x-size*.23,y:p.y},{x:p.x-size*.35,y:p.y-size*.55}],color,INK);
      c.save();c.clip();for(let i=0;i<28;i++){const xx=p.x+(noise(i,x)-.5)*size*.7,yy=p.y-noise(i,y)*size;rect(c,xx,yy,2+i%3,1,i%3?tint(color,25):tint(color,-25));}c.restore();
      poly(c,[{x:p.x,y:p.y-size},{x:p.x+size*.35,y:p.y-size*.55},{x:p.x+size*.23,y:p.y},{x:p.x,y:p.y-4}],tint(color,-30));
      line(c,{x:p.x,y:p.y-size+3},{x:p.x-size*.23,y:p.y-size*.52},tint(color,55),2);
      line(c,{x:p.x-size*.18,y:p.y-size*.46},{x:p.x-size*.04,y:p.y-size*.27},tint(color,40));line(c,{x:p.x-size*.04,y:p.y-size*.27},{x:p.x-size*.12,y:p.y-size*.15},tint(color,40));
      rect(c,p.x-2,p.y-size*.55,3,5,CREAM);rect(c,p.x-4,p.y-size*.55+2,7,1,CREAM);
    }
    function ancientTree(c,o,willow=false){
      if(!willow&&atlasReady){prism(c,o.x,o.y,o.w,o.h,7,tint(T.foliage,-21),'#686d4f','#4c5440');paintedTree(c,o,T.biome==='autumn'?5:3,true);return;}
      prism(c,o.x,o.y,o.w,o.h,8,tint(T.foliage,-23),'#60684e','#424b41');
      const x=o.x+o.w/2,y=o.y+o.h/2,p=iso(x,y);
      prism(c,x-.28,y-.28,.56,.56,67,'#c4a87f','#75624d','#4a4b43',8);
      for(let i=0;i<5;i++){const r=iso(x+(noise(i,3)-.5)*o.w*.8,y+(noise(i,6)-.5)*o.h*.8,9);line(c,iso(x,y,15),r,'#927c59',4);line(c,{x:r.x,y:r.y-1},{x:r.x+4,y:r.y-3},'#bb9e6b');}
      for(let i=0;i<5;i++){rect(c,p.x-3+i*2,p.y-57+noise(i,4)*12,1,25,'#4a443c');}
      for(const dir of [-1,1])line(c,iso(x,y,44),{x:p.x+dir*26,y:p.y-66},'#6c624c',6);
      for(let k=0;k<9;k++){const u=x+(noise(k,4)-.5)*o.w*.8,v=y+(noise(k,8)-.5)*o.h*.8;shrub(c,u,v,62+noise(k,2)*23,k+o.x,true);}
      if(willow)for(let k=0;k<12;k++){const a=iso(x+(noise(k,6)-.5)*o.w,y+(noise(k,7)-.5)*o.h,65);line(c,a,{x:a.x+4,y:a.y+26},T.foliage,2);}
      for(let i=0;i<3;i++){const q=iso(o.x+.45+i*.65,o.y+o.h-.2,10);rect(c,q.x-1,q.y-12,3,12,T.stone);ellipse(c,q.x,q.y-13,7,4,T.biome==='autumn'?'#e6b366':'#bd87ad');rect(c,q.x-3,q.y-15,2,2,CREAM);}
    }
    function column(c,x,y,height,width=.5){prism(c,x-.08,y-.08,width+.16,width+.16,6,T.stone,tint(T.stone,-20),tint(T.stone,-40));prism(c,x,y,width,width,height,T.stone,tint(T.stone,-16),tint(T.stone,-38),6);prism(c,x-.08,y-.08,width+.16,width+.16,height+4,T.stone,tint(T.stone,-25),tint(T.stone,-45),height);}
    function patina(c,o){
      if(atlasReady&&buildingKinds.has(o.kind)&&(classic||['castle','forest','autumn'].includes(T.biome)))return;
      // Relief, moss and chipped edges stay on the existing physical footprint.
      if(['volcano','ice','crystal'].includes(T.biome)||['bars','lava'].includes(o.kind))return;
      for(let i=0;i<13;i++){const u=noise(i,o.x)*(o.w-.15),z=3+noise(i,o.y)*17;face(c,o,false,u,z,.07+noise(i,22)*.14,2,i%3?tint(T.foliage,-25):T.accent+'80');}
      if(['borough','victorian','canal','castle','graveyard','ruins','library'].includes(T.biome)&&buildingKinds.has(o.kind)){
        const u=o.w-.18;for(let k=0;k<8;k++){const z=12+k*6,p=iso(o.x+u+Math.sin(k)*.07,o.y+o.h,z);line(c,p,{x:p.x+2,y:p.y-6},'#536c54',2);for(const d of [-1,1])poly(c,[{x:p.x,y:p.y},{x:p.x+d*5,y:p.y-5},{x:p.x+d*7,y:p.y-2},{x:p.x+d*2,y:p.y+1}],tint(T.foliage,k%3*12-18));}
        for(let u=.2;u<o.w;u+=.55)face(c,o,false,u,7,.08,3,'#e3d0ad');
      }
    }
    function gear(c,x,y,r,rotation=0){ellipse(c,x,y,r+3,r+3,INK);ellipse(c,x,y,r,r,T.accent);ellipse(c,x,y,r-5,r-5,T.roof);for(let i=0;i<12;i++){const a=i*Math.PI/6+rotation;poly(c,[{x:x+Math.cos(a-.1)*(r-2),y:y+Math.sin(a-.1)*(r-2)},{x:x+Math.cos(a-.1)*(r+3),y:y+Math.sin(a-.1)*(r+3)},{x:x+Math.cos(a+.1)*(r+3),y:y+Math.sin(a+.1)*(r+3)},{x:x+Math.cos(a+.1)*(r-2),y:y+Math.sin(a+.1)*(r-2)}],T.accent);}ellipse(c,x,y,5,5,T.accent);for(let i=0;i<6;i++){const a=i*Math.PI/3+rotation;line(c,{x,y},{x:x+Math.cos(a)*(r-3),y:y+Math.sin(a)*(r-3)},T.accent,2);}ellipse(c,x,y,2,2,'#f8e4b5');}
    function monument(c,o){
      const b=T.biome,x=o.x,y=o.y,w=o.w,h=o.h,z=o.hz+10;
      if(b==='castle'&&paintedBuilding(c,o,4))return;
      if(['forest','swamp','autumn'].includes(b)){ancientTree(c,o,b==='swamp');
        if(b==='autumn'&&o.kind==='shop'){const p=iso(x+w*.5,y+h*.5,76);rect(c,p.x-10,p.y-3,20,22,T.stone);poly(c,[{x:p.x-15,y:p.y-3},{x:p.x,y:p.y-19},{x:p.x+15,y:p.y-3}],T.roof,INK);}
        return;
      }
      if(['volcano','ice','crystal'].includes(b)){
        prism(c,x,y,w,h,12,T.ground,tint(T.ground,-26),tint(T.ground,-45));
        if(b==='volcano'){
          const p=iso(x+w*.5,y+h*.5,0),a=iso(x,y+h,10),d=iso(x+w,y,10),e=iso(x+w,y+h,10);
          poly(c,[a,{x:p.x-17,y:p.y-z}, {x:p.x+18,y:p.y-z},d,e],T.roof,INK);
          poly(c,[{x:p.x+18,y:p.y-z},d,e,{x:p.x+8,y:p.y-8}],tint(T.roof,-25));
          poly(c,[a,{x:p.x-17,y:p.y-z},{x:p.x-8,y:p.y-z+8},{x:p.x-24,y:p.y-12}],tint(T.roof,13));
          poly(c,[{x:p.x-8,y:p.y-z+8},{x:p.x+7,y:p.y-z+5},e,{x:p.x-12,y:p.y-8}],tint(T.roof,-10));
          c.save();poly(c,[a,{x:p.x-17,y:p.y-z},{x:p.x+18,y:p.y-z},d,e]);c.clip();
          for(let i=0;i<100;i++){const xx=p.x+(noise(i,o.x)-.5)*(w+h)*20,yy=p.y-noise(i,o.y)*z,ww=3+noise(i,7)*7;poly(c,[{x:xx,y:yy},{x:xx+ww,y:yy-2},{x:xx+ww+2,y:yy+2},{x:xx+1,y:yy+3}],i%3?'#845457':'#48313c');if(i%4===0)line(c,{x:xx,y:yy-1},{x:xx+ww,y:yy-3},'#b17b67');}
          c.restore();
          ellipse(c,p.x,p.y-z,20,8,'#2b1e2a');ellipse(c,p.x,p.y-z+1,14,4,'#ffad64');
          for(let i=0;i<3;i++){let from={x:p.x-10+i*9,y:p.y-z+5};for(let k=1;k<=5;k++){const next={x:p.x-10+i*9+(i-1)*k*2+Math.sin(k*2+i)*3,y:p.y-z+5+(z-18)*k/5};line(c,from,next,'#a84838',5);line(c,from,next,i%2?'#f6b66c':'#e88e52',2);from=next;}}
        }else for(let i=0;i<5;i++)crystal(c,x+.5+noise(i,2)*(w-1),y+.5+noise(i,5)*(h-1),12,35+noise(i,3)*45,i%2?T.accent:T.roof);
        return;
      }
      if(b==='market'){
        prism(c,x,y,w,h,23,T.stone,tint(T.stone,-25),tint(T.stone,-40));
        for(const u of [0,w-.15])for(const v of [0,h-.15])column(c,x+u,y+v,49,.12);
        for(let i=0;i<10;i++){const u=x+i*w/10;poly(c,[iso(u,y,48),iso(u+w/10,y,48),iso(u+w/10,y+h*.5,76),iso(u,y+h*.5,76)],i%2?T.accent:T.roof,INK);poly(c,[iso(u,y+h*.5,76),iso(u+w/10,y+h*.5,76),iso(u+w/10,y+h,48),iso(u,y+h,48)],i%2?T.stone:T.roof,INK);}
        for(let i=0;i<6;i++){const p=iso(x+.3+i*.5,y+h,28);ellipse(c,p.x,p.y,4,4,['#b98282','#8fb67d','#d5af69'][i%3]);}return;
      }
      if(b==='ruins'){
        prism(c,x,y,w,h,15,T.stone,tint(T.stone,-22),tint(T.stone,-40));
        for(let i=0;i<3;i++)column(c,x+.2+i*(w-.8)/2,y+h-.7,35+i%2*25,.55);
        prism(c,x+.05,y+h-.8,w-.1,.75,66,T.stone,tint(T.stone,-20),tint(T.stone,-40),59);
        for(let i=0;i<4;i++)shrub(c,x+.4+i*.6,y+.4,18,i);return;
      }
      if(b==='library'){
        prism(c,x,y,w,h,10,T.stone,tint(T.stone,-25),T.roof);
        for(let i=0;i<7;i++){const inset=i%2*.12,color=[T.roof,'#697d81','#9e6b7d'][i%3];prism(c,x+inset,y+inset,w-inset*2,h-inset*2,19+i*8,color,tint(color,-20),tint(color,-32),12+i*8);face(c,o,false,.2,14+i*8,w-.4,3,'#cfbe95');face(c,o,false,.3,15+i*8,w-.6,1,'#897866');for(const v of [.35,h-.5])face(c,o,true,v,12+i*8,.12,7,T.accent);const q=iso(x+w,y+h*.5,16+i*8);rect(c,q.x-2,q.y-2,4,2,T.accent);}
        const p=iso(x+w*.5,y+h*.5,80);ellipse(c,p.x,p.y,15,12,T.accent);ellipse(c,p.x,p.y,11,9,T.sky);line(c,{x:p.x-14,y:p.y},{x:p.x+14,y:p.y},T.accent,2);return;
      }
      if(b==='garden'){
        if(o.kind==='house'){
          prism(c,x,y,w,h,8,T.stone,tint(T.stone,-20),tint(T.stone,-40));
          const p=iso(x+w*.5,y+h*.5);ellipse(c,p.x,p.y-8,w*10,h*5,'#465b63');ellipse(c,p.x,p.y-11,w*10,h*5,T.stone);ellipse(c,p.x,p.y-11,w*10-5,h*5-3,'#80b7b0');
          column(c,x+w*.5-.17,y+h*.5-.17,35,.34);ellipse(c,p.x,p.y-35,19,8,T.accent);ellipse(c,p.x,p.y-37,17,6,'#89c5bd');column(c,x+w*.5-.1,y+h*.5-.1,55,.2);ellipse(c,p.x,p.y-54,9,4,T.stone);return;
        }
        prism(c,x,y,w,h,12,T.stone,tint(T.stone,-20),T.roof);
        prism(c,x+.1,y+.1,w-.2,h-.2,54,'#b4d3c1','#78a9a0','#5d8989',12);
        for(let u=.15;u<w;u+=.5){face(c,o,false,u,13,.06,41,T.accent);line(c,iso(x+u,y,54),iso(x+u,y+h,54),T.accent);}
        for(let v=.15;v<h;v+=.5)face(c,o,true,v,13,.06,41,T.accent);
        for(let i=0;i<4;i++)shrub(c,x+.4+i*.6,y+h-.25,24,i);return;
      }
      // Fortresses, mausoleums and celestial sanctuaries share masonry, not silhouettes.
      const height=b==='harbor'?38:z;
      prism(c,x,y,w,h,height,T.stone,tint(T.stone,-23),tint(T.stone,-45));
      for(let k=9;k<height;k+=9)for(let u=0;u<w;u+=.6)face(c,o,false,u,k,Math.min(.56,w-u),1,tint(T.stone,-42));
      for(let k=10;k<height;k+=9){for(let v=0;v<h;v+=.6){face(c,o,true,v,k,Math.min(.55,h-v),1,tint(T.stone,-50));face(c,o,true,v,k,.025,8,tint(T.stone,-42));}for(let u=(k%2)*.25;u<w;u+=.6)face(c,o,false,u,k,.025,8,tint(T.stone,-40));}
      for(let i=0;i<24;i++)face(c,o,false,.15+noise(i,x)*(w-.4),5+noise(i,y)*(height-12),.08,2,tint(T.stone,i%3?-12:18));
      facadeWindow(c,o,false,.45,18,.6,25);if(w>3)facadeWindow(c,o,false,w-1.1,18,.6,25);
      facadeWindow(c,o,true,h*.5-.3,15,.55,22);
      if(b==='castle'){
        face(c,o,false,w*.5-.42,3,.84,29,'#333442',INK);face(c,o,false,w*.5-.48,31,.96,6,T.stone,INK);
        for(let i=0;i<5;i++)face(c,o,false,w*.5-.38+i*.17,4,.045,27,'#b4a77e');for(const z of [10,21])face(c,o,false,w*.5-.4,z,.8,2,'#a39474');
        for(const u of [0,w-.6])for(const v of [0,h-.6]){prism(c,x+u,y+v,.6,.6,height+15,T.stone,tint(T.stone,-15),T.roof,height-10);for(const n of [0,.4])prism(c,x+u+n,y+v,.2,.6,height+20,T.accent,T.stone,T.roof,height+15);}
        for(let u=.2;u<w;u+=.65)prism(c,x+u,y+h-.22,.3,.22,height+6,T.stone,tint(T.stone,-25),T.roof,height);
        face(c,o,false,w*.5-.25,30,.5,27,T.roof,INK);const p=iso(x+w*.5,y+h,47);poly(c,[{x:p.x,y:p.y-4},{x:p.x+4,y:p.y},{x:p.x,y:p.y+4},{x:p.x-4,y:p.y}],T.accent);
      }else if(['desert','moon','cloud'].includes(b)){
        const p=iso(x+w*.5,y+h*.5,height);ellipse(c,p.x,p.y,Math.min(w,h)*13,20,T.roof);poly(c,[{x:p.x-20,y:p.y},{x:p.x,y:p.y-34},{x:p.x+20,y:p.y}],T.roof,INK);crystal(c,x+w*.5,y+h*.5,height+28,16,T.accent);
        for(const u of [.1,w-.5])column(c,x+u,y+h-.5,height+10,.4);
      }else if(b==='clockwork'){
        prism(c,x-.08,y-.08,w+.16,h+.16,height+5,T.roof,T.stone,T.roof,height);
        const p=iso(x+w*.5,y+h,height-20);ellipse(c,p.x,p.y,18,18,T.accent);ellipse(c,p.x,p.y,14,14,T.sky);line(c,p,{x:p.x,y:p.y-10},CREAM,2);line(c,p,{x:p.x+9,y:p.y+4},CREAM,2);gear(c,p.x+26,p.y+13,10);
        for(let i=0;i<12;i++){const a=i*Math.PI/6;rect(c,p.x+Math.cos(a)*11,p.y+Math.sin(a)*11,1,2,T.accent);}for(const v of [.3,h-.3])line(c,iso(x+w,y+v,4),iso(x+w,y+v,height+8),'#bc8d61',4);
      }else if(b==='graveyard'){
        poly(c,[iso(x,y,height),iso(x+w,y,height),iso(x+w*.5,y,height+30)],T.roof,INK);prism(c,x,y,w,h,height+3,T.roof,T.roof,tint(T.roof,-22),height);
        const p=iso(x+w*.5,y+h,height+8);line(c,{x:p.x,y:p.y-20},{x:p.x,y:p.y+3},T.accent,4);line(c,{x:p.x-7,y:p.y-13},{x:p.x+7,y:p.y-13},T.accent,3);
      }else{prism(c,x-.1,y-.1,w+.2,h+.2,height+5,T.roof,tint(T.roof,15),tint(T.roof,-20),height);for(let i=0;i<3;i++)column(c,x+.3+i*.8,y+.2,height+15,.22);}
    }
    function enchantedArt(asset,art,kind){
      if(enchantedSprites.has(asset))return enchantedSprites.get(asset);
      const sprite=document.createElement('canvas');sprite.width=art.width;sprite.height=art.height;
      const c=sprite.getContext('2d');c.drawImage(art,0,0);const frame=c.getImageData(0,0,sprite.width,sprite.height),d=frame.data;
      let seed=0;for(const ch of asset)seed+=ch.charCodeAt(0);
      const hue=kind==='tree'?(seed%3===0?T.bloom:T.foliage):seed%3===0?T.bloom:T.roof;
      const n=parseInt(hue.slice(1),16),target=[n>>16,n>>8&255,n&255];
      for(let i=0;i<d.length;i+=4){
        if(d[i+3]<16)continue;const r=d[i],green=d[i+1],b=d[i+2],y=Math.floor(i/4/sprite.width),light=(r+green+b)/3;
        const recolor=kind==='tree'?green>r*1.08&&green>b*1.12&&light>30:kind==='building'&&y<sprite.height*.58&&r>green*1.18&&green>b*1.12;
        for(let k=0;k<3;k++){
          const shade=Math.max(.25,Math.min(1.45,light/120));
          d[i+k]=Math.max(0,Math.min(255,recolor?d[i+k]*.22+target[k]*shade*.78:(d[i+k]-light)*1.15+light*1.06+3));
        }
      }
      c.putImageData(frame,0,0);enchantedSprites.set(asset,sprite);return sprite;
    }
    function enchantedBuilding(c,x,base,w,h,index){
      const top=base-h,gold=T.accent,gem=index%2?T.magic:T.bloom;
      // Crown, crescent and inlaid banner give the borrowed medieval silhouettes
      // a consistent fantasy identity. Every piece stays in this obstacle sprite.
      const crest={x:x+(index%2?.16:-.12)*w,y:top+10};
      if(index%3===0){
        line(c,{x:crest.x,y:crest.y+8},{x:crest.x,y:crest.y-24},tint(gold,-50),2);
        ellipse(c,crest.x,crest.y-16,8,8,gold);ellipse(c,crest.x+4,crest.y-19,7,7,T.roof);
        poly(c,[{x:crest.x,y:crest.y-27},{x:crest.x+3,y:crest.y-21},{x:crest.x,y:crest.y-15},{x:crest.x-3,y:crest.y-21}],gem,'#193650');
      }else{
        for(const side of [-1,1]){const px=crest.x+side*8;poly(c,[{x:px-4,y:crest.y+5},{x:px,y:crest.y-18},{x:px+4,y:crest.y+5}],T.roof,gold);ellipse(c,px,crest.y-19,2,2,gem);}
        knot(c,crest.x,crest.y-3,6,gold,1);
      }
      for(const side of [-1,1]){
        const bx=x+side*w*.26,by=base-h*.45,bw=Math.min(15,w*.12),bh=Math.min(39,h*.3);
        const pt=(u,v)=>({x:bx+u,y:by+v-side*u*.4});
        line(c,pt(-bw/2-3,-2),pt(bw/2+3,-2),gold,2);
        poly(c,[pt(-bw/2,0),pt(bw/2,0),pt(bw/2,bh-6),pt(0,bh),pt(-bw/2,bh-6)],side<0?T.roof:tint(T.roof,-18),gold);
        c.save();c.translate(bx,by+bh*.42);c.transform(1,-side*.4,0,1,0,0);knot(c,0,0,bw*.31,gold,.95);c.restore();line(c,pt(-bw/2+3,3),pt(-bw/2+3,bh-8),gem+'aa');
      }
      // Jewelled eaves: restrained points, rather than a glow covering the facade.
      for(let j=0;j<5;j++){const px=x-w*.3+j*w*.15,py=base-h*.53+Math.abs(j-2)*2;rect(c,px-1,py,3,3,gold);rect(c,px,py-1,1,1,'#fff4cf');}
      if(index%3===0){const by=base-h*.63;knot(c,x,by,Math.min(12,w*.13),gold,1);ellipse(c,x,by,2,3,gem);}
      for(let j=0;j<3;j++){const q={x:x-w*.33+j*w*.32,y:base-7};ellipse(c,q.x,q.y,8,3,T.roof);line(c,q,{x:q.x-2,y:q.y-9},T.foliage,2);for(const dx of [-4,0,4])ellipse(c,q.x+dx,q.y-8-Math.abs(dx)*.4,3,2,j%2?T.bloom:T.magic);}
    }
    function celticHall(c,o,index){
      const height=66+index%3*7,roof=height+49,stone=T.stone,gold=T.accent;
      prism(c,o.x,o.y,o.w,o.h,8,stone,tint(stone,-25),tint(stone,-45));
      prism(c,o.x+.05,o.y+.05,o.w-.1,o.h-.1,height,tint(stone,12),tint(stone,-12),tint(stone,-46),8);
      // Real isometric facade planes, carved stone courses and paired arch windows.
      for(const side of [false,true]){
        const len=side?o.h:o.w,at=(u,z)=>side?iso(o.x+o.w,o.y+u,z):iso(o.x+u,o.y+o.h,z);
        for(let z=12;z<height;z+=9){line(c,at(0,z),at(len,z),T.roof+'77');
          for(let u=(z/9%2)*.22;u<len;u+=.44){line(c,at(u,z),at(u,Math.min(height,z+8)),T.roof+'55');const q=at(u+.12,z+4);rect(c,q.x,q.y,2,1,T.accent+'33');}
        }
        for(const z of [10,height*.53,height-6]){line(c,at(0,z),at(len,z),T.roof,4);line(c,at(0,z+2),at(len,z+2),gold,1);}
        for(let u=.4;u<len-.3;u+=.9){
          const ww=Math.min(.5,len-u-.12),base=height*.55+5,top=base+19;
          poly(c,[at(u,base),at(u+ww,base),at(u+ww,top-5),at(u+ww*.5,top),at(u,top-5)],'#193c50',gold);
          poly(c,[at(u+.06,base+2),at(u+ww-.06,base+2),at(u+ww-.06,top-6),at(u+ww*.5,top-2),at(u+.06,top-6)],index%2?T.magic:T.bloom);
          line(c,at(u+ww/2,base+1),at(u+ww/2,top-2),gold,1);line(c,at(u+.04,base+9),at(u+ww-.04,base+9),gold,1);
        }
        const door=len*.5,dw=Math.min(.7,len*.25);poly(c,[at(door-dw/2,9),at(door+dw/2,9),at(door+dw/2,30),at(door,36),at(door-dw/2,30)],tint(T.roof,-25),gold);
        for(let j=0;j<3;j++)line(c,at(door-dw*.3+j*dw*.3,10),at(door-dw*.3+j*dw*.3,29),T.roof,1);
        const seal=at(door,24);knot(c,seal.x,seal.y,5,gold,1);
      }
      const points=[iso(o.x-.12,o.y-.12,height+2),iso(o.x+o.w+.12,o.y-.12,height+2),iso(o.x+o.w+.12,o.y+o.h+.12,height+2),iso(o.x-.12,o.y+o.h+.12,height+2)];
      const peak=iso(o.x+o.w*.48,o.y+o.h*.45,roof);
      for(const [i,j,tone]of [[0,1,-4],[3,0,12],[1,2,-22],[2,3,7]]){
        const a=points[i],b=points[j];poly(c,[peak,a,b],tint(T.roof,tone),'#173445');
        const at=(u,t)=>({x:peak.x+((a.x+(b.x-a.x)*u)-peak.x)*t,y:peak.y+((a.y+(b.y-a.y)*u)-peak.y)*t});
        for(let row=1;row<=10;row++)for(let col=0;col<row+2;col++){
          const u=col/(row+2),v=(col+1)/(row+2),t=row/10,prev=(row-1)/10;
          poly(c,[at(u,prev),at(v,prev),at(v,t),at(u,t)],tint(T.roof,tone+Math.round(noise(row+index,col)*18-9)),T.sky+'66');
          line(c,at(u+.02,t-.01),at(v-.01,t-.01),tint(T.roof,tone+26),1);
        }
        line(c,peak,a,gold,1);
      }
      // Two rising antler-like roof ribs and a jewel are the guild's silhouette.
      for(const side of [-1,1]){const pts=[{x:peak.x,y:peak.y+9},{x:peak.x+side*9,y:peak.y+2},{x:peak.x+side*13,y:peak.y-12},{x:peak.x+side*8,y:peak.y-22}];for(let j=1;j<pts.length;j++){line(c,pts[j-1],pts[j],tint(gold,-45),4);line(c,pts[j-1],pts[j],gold,2);}}
      poly(c,[{x:peak.x,y:peak.y-21},{x:peak.x+5,y:peak.y-13},{x:peak.x,y:peak.y-5},{x:peak.x-5,y:peak.y-13}],T.magic,gold);
      for(const [x,y]of [[o.x,o.y+o.h],[o.x+o.w,o.y+o.h]]){const q=iso(x,y,height+8);line(c,{x:q.x,y:q.y+height-8},q,gold,2);poly(c,[{x:q.x-5,y:q.y},{x:q.x,y:q.y-16},{x:q.x+5,y:q.y}],T.roof,gold);ellipse(c,q.x,q.y-17,2,3,T.magic);}
      return roof+24;
    }
    function supplied(c,o,index){
      const entry=dressing[index],art=entry?.asset&&sceneryBank?.get(entry.asset);if(!art)return false;
      const spec=scenery.sprites[entry.asset],kind=spec.kind,foot=(o.w+o.h)*20;
      const maxWidth=kind==='tree'?Math.min(110,foot+18):kind==='building'?foot+8:Math.min(foot+4,95);
      const maxHeight=kind==='tree'?145:kind==='building'?190:kind==='statue'?85:64;
      const scale=Math.min(maxWidth/art.width,maxHeight/art.height),w=art.width*scale,h=art.height*scale;
      const anchor=iso(o.x+o.w*.5,o.y+o.h*.5),front=iso(o.x+o.w,o.y+o.h);
      // Existing solid footprint gets a low, legible foundation. Art's ground
      // contact is aligned to its front edge, never its roof or transparent box.
      if(kind==='tree'&&['forest','swamp','autumn'].includes(T.biome)&&!o.z){
        const points=Array.from({length:9},(_,i)=>{const a=i*Math.PI*2/9;return iso(o.x+o.w*.5+Math.cos(a)*o.w*.52,o.y+o.h*.5+Math.sin(a)*o.h*.52);});poly(c,points,tint(T.ground,-12));
      }else prism(c,o.x,o.y,o.w,o.h,3,tint(T.stone,-5),tint(T.stone,-34),tint(T.stone,-47));
      const base=kind==='tree'||kind==='statue'?anchor.y+Math.min(9,foot*.07):front.y-3;
      ellipse(c,anchor.x+3,anchor.y+3,Math.max(8,w*.43),Math.max(3,(o.w+o.h)*3),'#14221c36');
      const hero=kind==='building'&&index%4===0&&o.w>=1.8&&o.h>=1.8;
      const heroHeight=hero?celticHall(c,o,index):0;
      if(!hero){c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(enchantedArt(entry.asset,art,kind),anchor.x-w/2,base-h,w,h);c.restore();}
      if(kind==='building'&&!hero)enchantedBuilding(c,anchor.x,base,w,h,index);
      if(kind==='tree'){
        // Tiny lantern fruits and shelf mushrooms are anchored to the solid tree.
        for(let j=0;j<(index%3===0?5:2);j++){const px=anchor.x+(noise(index,j+30)-.5)*w*.63,py=base-h*(.3+noise(j,index+40)*.5);line(c,{x:px,y:py-4},{x:px,y:py+2},T.accent+'99');ellipse(c,px,py+3,1.7,2.7,j%2?T.magic:T.bloom);rect(c,px,py+1,1,2,'#fff9d4');}
        if(index%2===0)for(let j=0;j<3;j++){const px=anchor.x+(j-1)*9,py=base-2+Math.abs(j-1)*2;line(c,{x:px,y:py},{x:px,y:py-8},T.stone,2);ellipse(c,px,py-8,5,2.5,j%2?T.bloom:T.magic);rect(c,px-1,py-9,2,1,'#fff7d1');}
      }
      // Furnished corners stay inside the same server collider. No new solid
      // object or civilian is placed on a traversable road or a ramp.
      if(kind==='building'){
        const detail=sceneryBank.get(scenery.themes[T.id].props[index%scenery.themes[T.id].props.length]);
        if(detail){const z=Math.min(26/detail.height,28/detail.width),p=iso(o.x+o.w*.78,o.y+o.h*.84);c.drawImage(detail,p.x-detail.width*z/2,p.y-detail.height*z,detail.width*z,detail.height*z);}
        if(entry.figure){const figure=sceneryBank.get(entry.figure);if(figure){const height=24,p=iso(o.x+o.w*.2,o.y+o.h*.82),width=figure.width/figure.height*height;c.drawImage(figure,p.x-width/2,p.y-height,width,height);}}
      }
      const flag=entry.banner&&sceneryBank.get(entry.banner);
      dressed.set(o,{entry,kind,w,h,index,hero,visualHeight:heroHeight||h+(kind==='building'?34:0),anchor,base,flag});return true;
    }

    function legendary(c,o,index){
      const id=legendPlan.get(index),art=legendArt.get(id);if(!art)return false;
      const tree=id==='oak',foot=(o.w+o.h)*20,maxW=tree?Math.min(170,foot+46):foot+5,maxH=tree?172:id==='sanctuary'?182:174;
      const scale=Math.min(maxW/art.width,maxH/art.height),w=art.width*scale,h=art.height*scale,anchor=iso(o.x+o.w*.5,o.y+o.h*.5),front=iso(o.x+o.w,o.y+o.h),base=front.y+1;
      prism(c,o.x,o.y,o.w,o.h,3,tree?tint(T.foliage,-27):tint(T.stone,-24),tint(T.roof,-35),tint(T.roof,-52));
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(art,anchor.x-w/2,base-h,w,h);c.restore();
      dressed.set(o,{entry:{asset:'legend-'+id},kind:tree?'tree':'building',legend:id,hero:true,w,h,index,visualHeight:h,anchor,base});return true;
    }
    function obstacle(c,o,index){
      if(['house','shop','cafe'].includes(o.kind))prism(c,o.x,o.y,o.w,o.h,2,'#c5bca7','#9a9c91','#727e7d');
      const art=paintedWorld.draw(c,T,o,index,iso);if(art){dressed.set(o,art);return;}
      const anchor=iso(o.x+o.w*.5,o.y+o.h*.5),base=iso(o.x+o.w,o.y+o.h).y;
      if(o.kind==='wall'){
        prism(c,o.x,o.y,o.w,o.h,27,T.stone,tint(T.stone,-20),tint(T.stone,-40));
        for(const side of [false,true]){const len=side?o.h:o.w,at=(u,z)=>side?iso(o.x+o.w,o.y+u,z):iso(o.x+u,o.y+o.h,z);masonry(c,at,0,len,27,side);}
        prism(c,o.x-.035,o.y-.035,o.w+.07,o.h+.07,30,tint(T.stone,17),T.stone,tint(T.stone,-20),27);
      }else if(o.kind==='bars'){
        prism(c,o.x,o.y,o.w,o.h,5,'#b7b9b1','#7f9190','#5a727b');const n=Math.max(2,Math.ceil(Math.max(o.w,o.h)/.32)),at=(i,z)=>iso(o.x+o.w*i/n,o.y+o.h*i/n,z);
        for(let i=0;i<=n;i++){const a=at(i,5),b=at(i,37);line(c,a,b,'#233c4b',2.8);line(c,{x:a.x-.5,y:a.y},{x:b.x-.5,y:b.y},'#a9bcb9',.7);c.fillStyle='#dab875';c.beginPath();c.ellipse(b.x,b.y,1.7,2.4,0,0,Math.PI*2);c.fill();}
        for(const z of [10,32]){line(c,at(0,z),at(n,z),'#294352',3);line(c,at(0,z+.5),at(n,z+.5),'#7faaa8',.8);}
        for(const i of [0,n]){const a=at(i,5),b=at(i,39);line(c,a,b,'#314b58',5);line(c,{x:a.x-1,y:a.y},{x:b.x-1,y:b.y},'#b1b6a6',1.1);c.fillStyle='#d9ba81';c.beginPath();c.arc(b.x,b.y,3,0,Math.PI*2);c.fill();}
      }else if(o.kind==='lava'){
        prism(c,o.x,o.y,o.w,o.h,7,'#4f414b','#2d2838','#242837');paintedWorld.surface(c,'basalt',(x,y)=>iso(o.x+x,o.y+y,7),o.w,o.h,4,1);
        const at=(u,v)=>iso(o.x+u*o.w,o.y+v*o.h,8),p=at(.5,.5),gl=c.createRadialGradient(p.x,p.y,1,p.x,p.y,(o.w+o.h)*8);gl.addColorStop(0,'#fff3ac');gl.addColorStop(.25,'#ffb43e');gl.addColorStop(.7,'#d4492e');gl.addColorStop(1,'#6c2e42');
        const outline=[[.12,.24],[.3,.12],[.62,.18],[.84,.1],[.9,.42],[.8,.67],[.88,.83],[.6,.9],[.4,.8],[.2,.9],[.12,.61]].map(([u,v])=>at(u,v));poly(c,outline,gl,'#522c35');c.save();poly(c,outline);c.clip();
        for(let i=0;i<8;i++){const points=Array.from({length:10},(_,j)=>at(j/9,i/8+Math.sin(j*1.2+i)*.08));c.beginPath();points.forEach((q,k)=>k?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.strokeStyle=i%2?'#ffda6866':'#8c343c99';c.lineWidth=i%2?.9:2.8;c.stroke();}
        c.restore();for(const [u,v]of [[.1,.13],[.84,.17],[.2,.85],[.82,.85]]){const q=at(u,v);ellipse(c,q.x,q.y-1,4.5,2.4,'#3b3344');ellipse(c,q.x-1,q.y-2,2.8,1.2,'#7d6572');}
      }
      dressed.set(o,{paintedWorld:true,hero:true,kind:'structure',entry:{asset:o.kind},anchor,base,w:(o.w+o.h)*20,h:45,index,visualHeight:42});
    }

    const cached=M.obstacles.map((o,index)=>{
      const corners=[iso(o.x,o.y),iso(o.x+o.w,o.y),iso(o.x,o.y+o.h),iso(o.x+o.w,o.y+o.h)];
      const layout=paintedWorld.measure(T,o,index,iso),padding=Math.max(o.hz+250,(layout?.h||0)+30),sidePadding=Math.max(30,((layout?.w||0)-(o.w+o.h)*20)/2+10);
      const x=Math.floor(Math.min(...corners.map(p=>p.x))-sidePadding),y=Math.floor(Math.min(...corners.map(p=>p.y))-padding-(o.z||0)*24),w=Math.ceil((o.w+o.h)*20+sidePadding*2),h=Math.ceil((o.w+o.h)*10+padding+40);
      // Bake directly into the prop's small bounds. A world-sized temporary
      // canvas per object made scene changes need hundreds of MB transiently.
      const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const sc=sprite.getContext('2d');sc.translate(-x,-y-(o.z||0)*24);obstacle(sc,o,index);sc.setTransform(1,0,0,1,0,0);
      
      const mask=sprite.getContext('2d').getImageData(0,0,w,h).data;
      sprite.width=w*2;sprite.height=h*2;sprite.artDensity=2;sc.scale(2,2);sc.translate(-x,-y-(o.z||0)*24);obstacle(sc,o,index);
      return {o,sprite,x,y,w,h,mask,bounds:{x0:o.x,x1:o.x+o.w,y0:o.y,y1:o.y+o.h,z0:(o.z||0)*24,z1:(o.z||0)*24+(dressed.get(o)?.visualHeight||o.hz+80)},sort:o.x+o.y+o.w+o.h-.3};
    });
    // Raised walking surfaces must participate in occlusion too. Baking them
    // only into the background makes ground actors appear on top of a terrace.
    const landings=M.platforms.map(p=>{
      const z=p.z*24,points=[iso(p.x,p.y,z),iso(p.x+p.w,p.y,z),iso(p.x+p.w,p.y+p.h,z),iso(p.x,p.y+p.h,z)];
      const x=Math.floor(Math.min(...points.map(q=>q.x)))-1,y=Math.floor(Math.min(...points.map(q=>q.y)))-1,w=Math.ceil((p.w+p.h)*20)+2,h=Math.ceil((p.w+p.h)*10)+2;
      const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const c=sprite.getContext('2d');c.translate(-x,-y);poly(c,points);c.clip();c.drawImage(ground,0,0,W,H);
      return {sprite,x,y,w,h,landing:true,sort:p.x+p.y+p.w+p.h-.5,bounds:{x0:p.x,x1:p.x+p.w,y0:p.y,y1:p.y+p.h,z0:z,z1:z},mask:c.getImageData(0,0,w,h).data};
    });
    const retaining=[];
    for(const p of M.platforms)for(const side of [false,true]){
      const len=side?p.h:p.w,hasRamp=p.axis===(side?'x':'y'),gap=len/2;
      const spans=hasRamp?[[0,gap-1.5],[gap+1.5,len]]:[[0,len]];
      for(const [lo,hi]of spans){
        const z=p.z*24,at=(u,v)=>side?iso(p.x+p.w,p.y+u,v):iso(p.x+u,p.y+p.h,v);
        const points=[at(lo,0),at(hi,0),at(hi,z),at(lo,z)],x=Math.floor(Math.min(...points.map(q=>q.x)))-2,y=Math.floor(Math.min(...points.map(q=>q.y)))-18;
        const w=Math.ceil(Math.max(...points.map(q=>q.x))-x)+4,h=Math.ceil(Math.max(...points.map(q=>q.y))-y)+4;
        const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const c=sprite.getContext('2d');c.translate(-x,-y);
        poly(c,points,tint(T.stone,side?-60:-36),INK);
        masonry(c,at,lo,hi,z,side);
        line(c,at(lo,z),at(hi,z),T.accent,2);
        for(let u=lo+.15;u<hi;u+=.8){line(c,at(u,z),at(u,z+13),'#414753',2);const q=at(u,z+13);ellipse(c,q.x,q.y,2,2,T.accent);}line(c,at(lo,z+10),at(hi,z+10),'#68635e',2);
        // This foreground pass runs after the floor/ramp bake. Its rear wall
        // must not repaint over an approach that is physically in front of it.
        // A scalar x+y sort of a long wall cannot establish this per-pixel order.
        c.save();c.globalCompositeOperation='destination-out';
        for(const r of M.ramps.filter(r=>r.platform===p.id&&r.from>0)){
          poly(c,[rampPoint(r,0,0),rampPoint(r,1,0),rampPoint(r,1,1),rampPoint(r,0,1)],'#000');
        }
        c.restore();
        retaining.push({sprite,x,y,w,h,mask:c.getImageData(0,0,w,h).data,sort:side?p.x+p.w+p.y+hi:p.x+hi+p.y+p.h,bounds:{x0:side?p.x+p.w:p.x+lo,x1:side?p.x+p.w:p.x+hi,y0:side?p.y+lo:p.y+p.h,y1:side?p.y+hi:p.y+p.h,z0:0,z1:z+13},retaining:true});
      }
    }
    for(const {r,lo,hi,points,wall,len,height}of rampFaces){
      const at=(t,u,ground)=>rampPoint(r,t,u,ground);
      const x=Math.floor(Math.min(...points.map(q=>q.x)))-3,y=Math.floor(Math.min(...points.map(q=>q.y)))-13;
      const w=Math.ceil(Math.max(...points.map(q=>q.x))-x)+4,h=Math.ceil(Math.max(...points.map(q=>q.y))-y)+4;
      const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const c=sprite.getContext('2d');c.translate(-x,-y);
      c.save();poly(c,points);c.clip();poly(c,points,tint(T.stone,r.axis==='x'?-36:-55));masonry(c,wall,lo*len,hi*len,height,r.axis==='y');c.restore();
      const a=at(lo,1),b=at(hi,1);line(c,a,b,T.accent,1);
      line(c,{x:a.x,y:a.y-8},{x:b.x,y:b.y-8},tint(T.stone,-34),1);
      if(Math.round(lo*8)%2===0){line(c,a,{x:a.x,y:a.y-9},tint(T.stone,-30),2);rect(c,a.x-1,a.y-10,3,2,T.accent);}
      if(hi===1){line(c,b,{x:b.x,y:b.y-9},tint(T.stone,-30),2);rect(c,b.x-1,b.y-10,3,2,T.accent);}
      const sort=r.axis==='x'?r.x+hi*r.w+r.y+r.h:r.x+r.w+r.y+hi*r.h;
      if(r.from===0){const p=M.platforms.find(p=>p.id===r.platform);c.save();c.globalCompositeOperation='destination-out';prism(c,p.x,p.y,p.w,p.h,p.z*24,'#000','#000','#000');c.restore();}
      retaining.push({sprite,x,y,w,h,mask:c.getImageData(0,0,w,h).data,sort,bounds:{x0:r.axis==='x'?r.x+lo*r.w:r.x+r.w,x1:r.axis==='x'?r.x+hi*r.w:r.x+r.w,y0:r.axis==='y'?r.y+lo*r.h:r.y+r.h,y1:r.axis==='y'?r.y+hi*r.h:r.y+r.h,z0:0,z1:Math.max(r.from,r.to)*24+10},retaining:true,ramp:r});
    }
    // Gas lamps stand on existing solid edges and participate in the depth order.
    const lamps=lampPositions.map(([x,y,z])=>{const p=iso(x,y);return {lamp:{x,y,z},x:p.x-10,y:p.y-z-10,w:20,h:z+20,bounds:{x0:x-.03,x1:x+.03,y0:y-.03,y1:y+.03,z0:0,z1:z},sort:x+y+.01};});
    const nature=['forest','swamp','autumn'].includes(T.biome),green=M.obstacles.filter(o=>o.kind==='garden'||nature&&buildingKinds.has(o.kind)),structures=M.obstacles.filter(o=>buildingKinds.has(o.kind));
    function ornament(o,clock,reduced){
      const b=T.biome;
      if(b==='autumn'&&o.kind==='shop'){
        const p=iso(o.x+o.w*.5,o.y+o.h*.5,76),a=clock/3600+.4;
        for(let i=0;i<4;i++){const t=a+i*Math.PI/2,dx=Math.cos(t),dy=Math.sin(t),at=(r,s)=>({x:p.x+dx*r-dy*s,y:p.y+dy*r+dx*s});poly(ctx,[at(6,-2),at(28,-2),at(28,5),at(10,5)],'#cdb88b',INK);for(let j=10;j<28;j+=5)line(ctx,at(j,-2),at(j,5),'#8b785e');line(ctx,at(0,0),at(30,0),'#745b43',2);}ellipse(ctx,p.x,p.y,4,4,T.accent);
      }
      if(b==='clockwork'&&o.kind==='car'){const p=iso(o.x+o.w*.5,o.y+o.h,26);gear(ctx,p.x,p.y,18,clock/2500);}
      if(b==='garden'&&o.kind==='house'){
        const p=iso(o.x+o.w*.5,o.y+o.h*.5);
        for(const side of [-1,1]){let previous={x:p.x,y:p.y-55};for(let j=1;j<=12;j++){const t=j/12,q={x:p.x+side*t*25,y:p.y-55-t*15+t*t*59};line(ctx,previous,q,j%3?'#c9eee1b0':'#ffffffc0',1);previous=q;}for(let i=0;i<6;i++){const t=(clock/900+i/6)%1;rect(ctx,p.x+side*t*25,p.y-55-t*15+t*t*59,2,3,'#e4ffed');}const ripple=(clock/900)%1;ctx.strokeStyle='#d4f8df88';ctx.beginPath();ctx.ellipse(p.x+side*25,p.y-11,3+ripple*8,1+ripple*3,0,0,Math.PI*2);ctx.stroke();}
      }
      if(b==='library'&&buildingKinds.has(o.kind)){
        const p=iso(o.x+o.w*.5,o.y+o.h*.5,92),lift=Math.sin(clock/1200+o.x)*3,turn=Math.sin(clock/750+o.y)*4;
        poly(ctx,[{x:p.x-12,y:p.y-4+lift},{x:p.x,y:p.y+lift},{x:p.x,y:p.y+8+lift},{x:p.x-12,y:p.y+4+lift}],'#e6d7b5',INK);poly(ctx,[{x:p.x,y:p.y+lift},{x:p.x+12,y:p.y-4+lift},{x:p.x+12,y:p.y+4+lift},{x:p.x,y:p.y+8+lift}],'#c8bcaa',INK);line(ctx,{x:p.x,y:p.y+lift},{x:p.x+turn,y:p.y-8+lift},'#f8e7be',2);for(let j=0;j<3;j++)line(ctx,{x:p.x-10,y:p.y-1+lift+j*2},{x:p.x-3,y:p.y+1+lift+j*2},'#887b81');
      }
      if(b==='castle'&&buildingKinds.has(o.kind))for(const side of [.12,.88]){
        const p=iso(o.x+o.w*side,o.y+o.h,32),f=Math.sin(clock/120+o.x+side)*2;
        line(ctx,{x:p.x-2,y:p.y+8},{x:p.x,y:p.y-3},'#665357',3);poly(ctx,[{x:p.x-4,y:p.y-3},{x:p.x-2+f,y:p.y-14},{x:p.x+1,y:p.y-8},{x:p.x+4,y:p.y-3},{x:p.x+1,y:p.y+1}],'#f7a45c');poly(ctx,[{x:p.x-2,y:p.y-3},{x:p.x+f*.5,y:p.y-9},{x:p.x+2,y:p.y-2}],'#ffedb8');
      }
      if((classic||['castle','market','harbor','desert'].includes(b))&&buildingKinds.has(o.kind)){
        const z=classic?o.hz+58:b==='market'?78:o.hz+14,p=iso(o.x+o.w*.55,o.y+o.h*.5,z),wave=reduced?0:Math.sin(clock/380+o.x)*3;
        line(ctx,{x:p.x,y:p.y+1},{x:p.x,y:p.y-30},'#403a3b',2);rect(ctx,p.x-1,p.y-31,3,3,T.accent);
        poly(ctx,[{x:p.x+1,y:p.y-28},{x:p.x+11,y:p.y-26+wave},{x:p.x+23,y:p.y-28+wave},{x:p.x+19,y:p.y-20+wave},{x:p.x+24,y:p.y-13+wave},{x:p.x+10,y:p.y-14+wave},{x:p.x+1,y:p.y-17}],T.roof,INK);
        line(ctx,{x:p.x+3,y:p.y-26},{x:p.x+11,y:p.y-24+wave},T.accent,2);line(ctx,{x:p.x+3,y:p.y-18},{x:p.x+19,y:p.y-15+wave},T.accent);rect(ctx,p.x+8,p.y-22+wave,3,4,T.accent);
      }
      if(b==='clockwork'&&buildingKinds.has(o.kind)){
        const p=iso(o.x+o.w*.5,o.y+o.h,o.hz-10);ellipse(ctx,p.x,p.y,10,10,T.sky);
        const a=clock/2400;line(ctx,p,{x:p.x+Math.sin(a)*9,y:p.y-Math.cos(a)*9},CREAM,2);line(ctx,p,{x:p.x+Math.sin(a*.19+1)*6,y:p.y-Math.cos(a*.19+1)*6},T.accent,2);ellipse(ctx,p.x,p.y,2,2,T.accent);
        const q=iso(o.x+o.w,o.y+o.h*.45,22);line(ctx,q,{x:q.x+Math.sin(a)*5,y:q.y+15},'#ceb47b',2);ellipse(ctx,q.x+Math.sin(a)*5,q.y+15,4,4,'#d2b77d');
        const axle=iso(o.x+o.w*.5,o.y+o.h,o.hz-10);gear(ctx,axle.x+26,axle.y+3,10,-clock/1900);
      }
      if(['ice','crystal','moon'].includes(b)&&(buildingKinds.has(o.kind)||o.kind==='garden'))for(let i=0;i<3;i++){
        const p=iso(o.x+.4+noise(i,o.x)*(o.w-.8),o.y+.4+noise(i,o.y)*(o.h-.8),30+i*13),shine=Math.max(0,Math.sin(clock/650+i*2+o.x));
        ctx.save();ctx.globalAlpha*=.25+shine*.6;line(ctx,{x:p.x-3-shine*2,y:p.y},{x:p.x+3+shine*2,y:p.y},T.accent);line(ctx,{x:p.x,y:p.y-5-shine*2},{x:p.x,y:p.y+5+shine*2},T.accent);rect(ctx,p.x-1,p.y-1,2,2,'#fff6d9');ctx.restore();
      }
      if(b==='volcano'&&(o.kind==='lava'||buildingKinds.has(o.kind))){
        const p=iso(o.x+o.w*.5,o.y+o.h*.5,o.kind==='lava'?9:o.hz+10),pulse=(Math.sin(clock/510+o.x)+1)/2;
        ctx.save();ctx.globalAlpha*=.4+pulse*.25;ellipse(ctx,p.x,p.y,10+pulse*2,3,'#ffdd8a');glow(ctx,p.x,p.y,30,'#ff9c4c34');ctx.restore();
        for(let i=0;i<4;i++){const t=(clock/1200+i*.23)%1;rect(ctx,p.x+Math.sin(i*2.4+t)*11,p.y-t*31,2,2,'#ffc476');}
      }
    }
    function terrainMotion(clock){
      // Reflections live on the ground, below every character and solid object.
      for(let i=0;i<puddles.length;i++){const p=puddles[i],phase=(clock/1700+i*.17)%1,shine=.12+(Math.sin(clock/900+i)+1)*.08;ctx.save();ctx.globalAlpha=shine;line(ctx,{x:p.x-8+phase*4,y:p.y+1},{x:p.x+7+phase*4,y:p.y-2},'#e5eee2',1);if(['victorian','canal','harbor'].includes(T.biome)){ctx.strokeStyle=T.accent;ctx.beginPath();ctx.ellipse(p.x+4,p.y,2+phase*9,1+phase*3,0,0,Math.PI*2);ctx.stroke();}ctx.restore();}
      if(T.biome==='ice')for(let i=0;i<3;i++){ctx.save();ctx.globalAlpha=.05+Math.sin(clock/2400+i)*.02;poly(ctx,[{x:90+i*210,y:5},{x:180+i*190,y:5},{x:330+i*190+Math.sin(clock/2600)*25,y:125},{x:160+i*220,y:95}],i%2?'#aafbe0':'#b4bafb');ctx.restore();}
      if(['cloud','harbor','borough','castle'].includes(T.biome))for(let i=0;i<3;i++){const x=(clock*.009+i*271+50)%(W+60)-30,y=75+Math.sin(clock/2600+i)*8+i*7,flap=Math.sin(clock/130+i)*3;line(ctx,{x:x-5,y:y-flap},{x,y},'#b8c1b65c');line(ctx,{x,y},{x:x+5,y:y-flap},'#b8c1b65c');}
    }
    function weather(clock){
      const b=T.biome;
      if(['victorian','canal','harbor'].includes(b))for(let i=0;i<42;i++){const x=40+noise(i,71)*(W-80),y=90+(noise(i,72)*500+clock*(.055+noise(i,73)*.025))%500;line(ctx,{x,y},{x:x-3,y:y+8},'#c5dadd28');}
      if(b==='ice')for(let i=0;i<34;i++){const x=50+noise(i,74)*980+Math.sin(clock/1800+i)*12,y=70+(noise(i,75)*530+clock*.022)%530,s=i%4===0?2:1;rect(ctx,x,y,s,s,'#efffff99');if(i%5===0){line(ctx,{x:x-2,y},{x:x+2,y},'#efffff66');line(ctx,{x,y:y-2},{x,y:y+2},'#efffff66');}}
      if(['forest','swamp','garden'].includes(b))for(let i=0;i<18;i++){const x=2+noise(i,81)*22,y=2+noise(i,82)*18,p=iso(x,y,18+Math.sin(clock/800+i)*7),a=.2+(Math.sin(clock/500+i)+1)*.25;ctx.globalAlpha=a;rect(ctx,p.x+Math.sin(clock/1200+i)*8,p.y,2,2,'#eff6bb');ctx.globalAlpha=a*.2;ellipse(ctx,p.x+Math.sin(clock/1200+i)*8,p.y,4,4,'#d9efaa');ctx.globalAlpha=1;}
      if(['graveyard','swamp','cloud'].includes(b))for(let i=0;i<4;i++){const x=100+i*290+Math.sin(clock/3500+i)*35,y=610+Math.sin(i)*9;ellipse(ctx,x,y,95,7,'#becfda0b');ellipse(ctx,x+35,y-4,65,5,'#becfda09');}
    }
    const orderScene=createDepthOrder([...cached,...retaining,...lamps,...landings]);
    let camera=null,cameraAt=null,poseRound=null;const headings=new Map();
    function draw(state,ownId,time=0,overview=false){

      const reduced=motionPreference?.matches,clock=reduced?0:time;
      if(poseRound!==state?.round_id){headings.clear();poseRound=state?.round_id;}
      const ids=new Set((state?.players||[]).map(p=>p.id));for(const id of headings.keys())if(!ids.has(id))headings.delete(id);
      const players=(state?.players||[]).map((p,i)=>{const at=Number.isFinite(p.x)&&Number.isFinite(p.y)?p:{...p,...(p.team==='police'?M.police:M.thieves)[Math.floor(i/2)%4]};if(Math.abs(p.dx||0)+Math.abs(p.dy||0)>.01)headings.set(p.id,{dx:p.dx,dy:p.dy});return {...at,...(!p.captured&&Math.abs(p.dx||0)+Math.abs(p.dy||0)<.01?headings.get(p.id):null)};});
      const width=Math.max(1,Math.round(canvas.clientWidth||W)),height=Math.max(1,Math.round(canvas.clientHeight||H)),dpr=Math.min(2,root.devicePixelRatio||1);
      if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}

      const me=players.find(p=>p.id===(state?.spectator?state.camera_target:ownId)),follow=!overview&&me&&['running','countdown'].includes(state?.status);
      let sourceW=W,sourceH=H;
      if(follow){const p=iso(me.x,me.y,25+(me.z??C.elevation(me.x,me.y,M))*24),h=Math.min(H,width<=760?Math.max(480,height*.88):Math.max(560,Math.min(760,height*.72))),w=Math.min(W,h*width/height),target={x:Math.max(0,Math.min(W-w,p.x+((me.dx||0)-(me.dy||0))*22-w/2)),y:Math.max(0,Math.min(H-h,p.y+((me.dx||0)+(me.dy||0))*11-h*.55))};
        const elapsed=cameraAt===null?16:Math.max(0,Math.min(100,time-cameraAt)),followBlend=1-Math.exp(-elapsed/85);cameraAt=time;
        if(!camera||camera.id!==ownId||reduced||Math.hypot(camera.x-target.x,camera.y-target.y)>180)camera={...target,id:ownId};else{camera.x+=(target.x-camera.x)*followBlend;camera.y+=(target.y-camera.y)*followBlend;}
        sourceW=Math.ceil(w);sourceH=Math.ceil(h);
      }else{camera=null;cameraAt=null;}
      const cameraX=camera?camera.x:0,cameraY=camera?camera.y:0;
      const renderDensity=Math.min(2,Math.max(1,canvas.height/sourceH));
      if(scene.width!==Math.ceil(sourceW*renderDensity)||scene.height!==Math.ceil(sourceH*renderDensity)){scene.width=Math.ceil(sourceW*renderDensity);scene.height=Math.ceil(sourceH*renderDensity);}
      ctx.setTransform(renderDensity,0,0,renderDensity,0,0);ctx.clearRect(0,0,sourceW,sourceH);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';ctx.translate(-cameraX,-cameraY);
      ctx.drawImage(ground,cameraX*2,cameraY*2,sourceW*2,sourceH*2,cameraX,cameraY,sourceW,sourceH);
      terrainMotion(clock);
      // Portals are world objects, including their cooldown labels. Keeping the
      // entire visual in the depth queue lets architecture occlude it correctly.
      const portals=(state?.portals||[]).flatMap(pair=>['a','b'].map(end=>{
        const at=pair[end],z=(at.z??C.elevation(at.x,at.y,M))*24,q=iso(at.x,at.y,z);
        return {portal:{pair,q},sort:at.x+at.y-.01,x:q.x-66,y:q.y-38,w:132,h:70,
          bounds:{x0:at.x-.75,x1:at.x+.75,y0:at.y-.75,y1:at.y+.75,z0:z,z1:z+28}};
      }));
      function drawEvent(e){const age=state.server_now-e.at;if(!['capture','rescue','portal'].includes(e.type)||age<0||age>1000)return;const p=iso(e.x,e.y,21+(e.z||0)*24),t=reduced?.4:age/1000,col=e.type==='rescue'?'#9fe6bf':'#ffdc93',person=players.find(q=>q.id===e.player);ctx.globalAlpha=reduced?.75:1-t;
        const ring=(at,r)=>{ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(at.x,at.y,r,r*.45,0,0,Math.PI*2);ctx.stroke();};
        ring({x:p.x,y:p.y+20},12+t*37);
        if(!reduced){for(let i=0;i<12;i++){const a=i*Math.PI/6,r=10+t*38;poly(ctx,[{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r*.6},{x:p.x+Math.cos(a)*(r+5),y:p.y+Math.sin(a)*(r+5)*.6-3},{x:p.x+Math.cos(a)*r+2,y:p.y+Math.sin(a)*r*.6+3}],col);}
          if(e.type==='capture'&&person){ctx.globalAlpha=(1-t)*.23;illustratedActor(ctx,{...person,captured:false,reacting:true,moving:false},p.x,p.y+21-t*9,clock,1.12);ctx.globalAlpha=1-t;const cell=iso(person.x,person.y);ring(cell,9+t*18);for(let i=0;i<6;i++)rect(ctx,cell.x+Math.cos(i)*17,cell.y-t*44-noise(i,1)*12,2,4,person.color);}
          if(e.type==='rescue')for(const d of [-1,1])for(let i=0;i<3;i++)line(ctx,{x:p.x+d*(9+t*20+i*5),y:p.y-i*5-t*12},{x:p.x+d*(13+t*20+i*5),y:p.y-i*5-t*12+4},'#e3eccb',2);
        }
        label(ctx,e.type==='portal'?'¡PORTAL!':e.type==='rescue'?'¡LIBRE!':'¡CAPTURADO!',p.x,p.y-30-t*15,col,10);ctx.globalAlpha=1;
      }
      const portalEvents=(state?.events||[]).filter(e=>e.type==='portal'&&state.server_now-e.at>=0&&state.server_now-e.at<=1000).map(e=>{
        const z=(e.z||0)*24,q=iso(e.x,e.y,z);
        return {portalEvent:e,sort:e.x+e.y-.005,x:q.x-64,y:q.y-80,w:128,h:108,
          bounds:{x0:e.x-.75,x1:e.x+.75,y0:e.y-.75,y1:e.y+.75,z0:z,z1:z+80}};
      });
      const nextCheckpoint=state?.mission?.checkpoints[state.mission.visited];
      const markers=nextCheckpoint?[(()=>{const at=nextCheckpoint,z=at.z*24,q=iso(at.x,at.y,z);return {marker:{at,q},sort:at.x+at.y-.02,x:q.x-50,y:q.y-47,w:100,h:65,bounds:{x0:at.x-.5,x1:at.x+.5,y0:at.y-.5,y1:at.y+.5,z0:z,z1:z+40}};})()]:[];
      const mission=state?.mission,pendingLoot=(mission?.items||[]).filter(g=>g.owner===null);
      const pendingTargets=[...pendingLoot,...(mission?.package&&!mission.packageTaken?[{...mission.package,navKind:'package'}]:[]),...(mission?.packageTaken&&!mission.delivered&&mission.client?[{...mission.client,navKind:'client'}]:[]),...(mission?.rescueTargets||[]).filter(id=>!(mission.rescued||[]).includes(id)).map(id=>players.find(p=>p.id===id&&p.captured)).filter(Boolean).map(p=>({...p,navKind:'rescue'}))];
      const lootEvents=(state?.events||[]).filter(e=>['gem','package','delivery'].includes(e.type)&&e.round_id===state.round_id&&state.server_now-e.at>=0&&state.server_now-e.at<950).map(e=>{const z=(e.z||0)*24,q=iso(e.x,e.y,z);return {lootEvent:e,sort:e.x+e.y-.01,x:q.x-40,y:q.y-78,w:80,h:90,bounds:{x0:e.x-.4,x1:e.x+.4,y0:e.y-.4,y1:e.y+.4,z0:z,z1:z+78}};});
      const treasures=[...(mission?.items||[]).filter(g=>g.owner===null||g.chest).map(g=>({...g,type:g.chest?'chest':'gem'})),...(mission?.package&&!mission.packageTaken?[{...mission.package,type:'package'}]:[]),...(mission?.client?[{...mission.client,type:'client'}]:[]),...(state?.story_jails||[]).filter(j=>j.extra).map(j=>({...j.position,type:'jail',number:j.number}))].map(at=>{
        const z=at.z*24,q=iso(at.x,at.y,z),r=at.type==='jail'?1.15:.4;
        return {treasure:{at,q},sort:at.x+at.y-.025,x:q.x-72,y:q.y-(at.type==='client'?88:68),w:144,h:at.type==='client'?112:96,bounds:{x0:at.x-r,x1:at.x+r,y0:at.y-r,y1:at.y+r,z0:z,z1:z+(at.type==='gem'?40:at.type==='chest'?60:at.type==='client'?79:55)}};
      });
      const objects=orderScene([...portals,...portalEvents,...lootEvents,...markers,...treasures,...players.map(p=>{const z=(p.z??C.elevation(p.x,p.y,M))*24,q=iso(p.x,p.y,z);return {p,sort:p.x+p.y,x:q.x-32,y:q.y-84,w:64,h:96,bounds:{x0:p.x-.28,x1:p.x+.28,y0:p.y-.28,y1:p.y+.28,z0:z,z1:z+79}};})]);
      for(const p of players)cachedActor(p,0,0,clock,true);
      const clientActor=mission?.client?{id:'client',name:mission.client.name,team:'civilian',color:civilianColor(mission.client),moving:false}:null;
      if(clientActor)cachedActor(clientActor,0,0,clock,true);
      const actorOrder=new Map(objects.flatMap((item,i)=>item.p?[[item.p.id,i]]:[])),lootOrder=new Map(objects.flatMap((item,i)=>item.treasure?.at.owner===null?[[item.treasure.at.id,i]]:[]));let drawIndex=-1;
      for(const item of objects){drawIndex++;
        if(item.sprite&&(item.x+item.w<cameraX||item.x>cameraX+sourceW||item.y+item.h<cameraY||item.y>cameraY+sourceH))continue;
        if(item.lootEvent){const e=item.lootEvent,t=reduced?.55:Math.max(0,Math.min(1,(state.server_now-e.at)/950)),q=iso(e.x,e.y,(e.z||0)*24);ctx.save();ctx.globalAlpha=1-t;for(let i=0;i<4;i++){const a=i*Math.PI/2+.6;lootSprite(ctx,'particle',q.x+Math.cos(a)*t*22,q.y-14-t*24+Math.sin(a)*t*8,22,25,.8);}lootSprite(ctx,e.type==='gem'?'gem':'bag',q.x,q.y-12-t*25,18,23);label(ctx,e.type==='gem'?'+'+(e.amount||1)+' GEMAS':e.type==='package'?'ENCARGO':'ENTREGADO',q.x,q.y-42-t*15,e.type==='gem'?'#aaffee':'#ffe2a0',9);ctx.restore();continue;}
        if(item.treasure){const {at,q}=item.treasure;const P=(x,y,z=0)=>iso(at.x+x,at.y+y,at.z*24+z);
          if(at.type==='gem'&&lootBank?.get('gem')){const lift=reduced?0:Math.sin(clock/340+at.x)*3;ellipse(ctx,q.x,q.y,14,6,'#65eef42a');ellipse(ctx,q.x,q.y+1,8,3,'#172f4366');lootSprite(ctx,'gem',q.x,q.y-5-lift,27,35);if(!reduced){line(ctx,{x:q.x+15,y:q.y-23-lift},{x:q.x+15,y:q.y-17-lift},'#d2ffff');line(ctx,{x:q.x+12,y:q.y-20-lift},{x:q.x+18,y:q.y-20-lift},'#d2ffff');}}
          else if(at.type==='chest'&&lootBank?.get(at.opened?'opened':'closed')){ellipse(ctx,q.x,q.y+1,23,10,at.opened?'#14232d44':'#ffce5d38');(()=>{const final=at.value===1000,w=final?76:62,h=final?57:45,age=at.opened_at===undefined?1000:state.server_now-at.opened_at,t=at.opened?(reduced?1:Math.max(0,Math.min(1,age/260))):0;if(!at.opened||t<1)lootSprite(ctx,'closed',q.x,q.y+3,w,h,1-t);if(at.opened)lootSprite(ctx,'opened',q.x,q.y+3-(1-t)*3,w,h,t*.85);})();if(at.opened){line(ctx,{x:q.x-4,y:q.y-13},{x:q.x,y:q.y-9},'#b4ffe5',2);line(ctx,{x:q.x,y:q.y-9},{x:q.x+7,y:q.y-18},'#b4ffe5',2);}else if(!reduced){const lift=Math.sin(clock/400+at.x)*2;line(ctx,{x:q.x-25,y:q.y-22-lift},{x:q.x-25,y:q.y-14-lift},'#ffedb7');line(ctx,{x:q.x-29,y:q.y-18-lift},{x:q.x-21,y:q.y-18-lift},'#ffedb7');}}
          else if(at.type==='package'&&lootBank?.get(at.kind==='document'?'document':'parcel')){ellipse(ctx,q.x,q.y,13,5,'#14232d66');lootSprite(ctx,at.kind==='document'?'document':'parcel',q.x,q.y,31,29);label(ctx,at.kind==='document'?'DOCUMENTO':'ENCARGO',q.x,q.y-37,'#f0d496',8);}
          else if(at.type==='gem'){const lift=reduced?0:Math.sin(clock/340+at.x)*3;ellipse(ctx,q.x,q.y,14,6,'#65eef42a');ellipse(ctx,q.x,q.y+1,8,3,'#172f4366');poly(ctx,[{x:q.x,y:q.y-31-lift},{x:q.x+10,y:q.y-21-lift},{x:q.x+7,y:q.y-11-lift},{x:q.x,y:q.y-6-lift},{x:q.x-7,y:q.y-11-lift},{x:q.x-10,y:q.y-21-lift}],'#37dce8','#123348');poly(ctx,[{x:q.x,y:q.y-30-lift},{x:q.x+1,y:q.y-12-lift},{x:q.x-9,y:q.y-21-lift}],'#e4ffff');poly(ctx,[{x:q.x+1,y:q.y-13-lift},{x:q.x+9,y:q.y-21-lift},{x:q.x+6,y:q.y-12-lift},{x:q.x,y:q.y-7-lift}],'#2698b6');line(ctx,{x:q.x+2,y:q.y-28-lift},{x:q.x+7,y:q.y-22-lift},'#c2ffff',2);if(!reduced){const t=Math.sin(clock/240+at.y);line(ctx,{x:q.x+15,y:q.y-23-t*3},{x:q.x+15,y:q.y-17-t*3},'#d2ffff');line(ctx,{x:q.x+12,y:q.y-20-t*3},{x:q.x+18,y:q.y-20-t*3},'#d2ffff');}}
          else if(at.type==='chest'){
            ellipse(ctx,q.x,q.y+1,23,10,at.opened?'#14232d44':'#ffce5d38');
            poly(ctx,[P(-.55,.45,20),P(.55,.45,20),P(.55,.45),P(-.55,.45)],at.opened?'#655443':'#995625','#30291f');
            poly(ctx,[P(.55,-.45,20),P(.55,.45,20),P(.55,.45),P(.55,-.45)],'#553a28','#30291f');
            poly(ctx,[P(-.55,-.45,20),P(.55,-.45,20),P(.55,.45,20),P(-.55,.45,20)],at.opened?'#202b32':'#d48b34','#f4d67f');
            for(const x of [-.38,.38]){line(ctx,P(x,-.45,21),P(x,.45,21),'#ffe299',3);line(ctx,P(x,.45,20),P(x,.45,2),'#eec56d',3);}
            line(ctx,P(-.55,.45,3),P(.55,.45,3),'#ebbb58',2);
            if(at.opened){poly(ctx,[P(-.55,-.45,21),P(.55,-.45,21),P(.55,-.45,35),P(-.55,-.45,35)],'#957448','#e0bc6d');}
            else{const lock=P(0,.45,13);poly(ctx,[{x:lock.x,y:lock.y-6},{x:lock.x+5,y:lock.y},{x:lock.x,y:lock.y+5},{x:lock.x-5,y:lock.y}],'#a7ffff','#183d4b');if(!reduced){const lift=Math.sin(clock/400+at.x)*2;line(ctx,{x:q.x-21,y:q.y-22-lift},{x:q.x-21,y:q.y-14-lift},'#ffedb7');line(ctx,{x:q.x-25,y:q.y-18-lift},{x:q.x-17,y:q.y-18-lift},'#ffedb7');}}
          }
          else if(at.type==='package'){ellipse(ctx,q.x,q.y,10,4,'#14232d66');rect(ctx,q.x-8,q.y-13,16,11,at.kind==='document'?'#e6d4a4':'#9e7448');rect(ctx,q.x-1,q.y-14,3,13,'#6e4538');rect(ctx,q.x-8,q.y-9,16,2,'#c9ad79');label(ctx,at.kind==='document'?'DOCUMENTO':'ENCARGO',q.x,q.y-25,'#f0d496',8);}
          else if(at.type==='client'){cachedActor(clientActor,q.x,q.y,clock);label(ctx,mission.delivered?'ENTREGADO':String(at.name||'CLIENTE').slice(0,16),q.x,q.y-88,mission.delivered?'#9fe6bf':'#f0d496',9);}
          else {poly(ctx,[P(-1,-1),P(1,-1),P(1,1),P(-1,1)],'#6ca5c244','#b7dce2');for(const [x,y]of [[-1,-1],[1,-1],[-1,1],[1,1]]){line(ctx,P(x,y),P(x,y,29),'#557887',4);rect(ctx,P(x,y,30).x-3,P(x,y,30).y-2,6,4,'#c7e0df');}for(const z of [10,19]){line(ctx,P(-1,-1,z),P(1,-1,z),'#91cad5',2);line(ctx,P(-1,-1,z),P(-1,1,z),'#91cad5',2);}ellipse(ctx,q.x,q.y,14,7,'#9edcfa33');label(ctx,'PRISIÓN '+at.number,q.x,q.y-48,'#b1e4ed',9);}
          continue;
        }
        if(item.marker){const {at,q}=item.marker;ctx.strokeStyle='#ffe197';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(q.x,q.y,16,8,0,0,Math.PI*2);ctx.stroke();line(ctx,q,{x:q.x,y:q.y-24},'#ffe197',2);poly(ctx,[{x:q.x,y:q.y-29},{x:q.x+11,y:q.y-24},{x:q.x,y:q.y-19}],'#ffe197');label(ctx,'BALIZA '+at.number,q.x,q.y-33,'#ffe197',9);continue;}
        if(item.portalEvent){drawEvent(item.portalEvent);continue;}
        if(item.portal){
        const {pair,q}=item.portal,left=Math.max(0,Math.ceil((pair.ready_at-state.server_now)/1000)),color=left?'#778693':'#89f0e5';
        ellipse(ctx,q.x,q.y,24,12,'#132935dd');ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(q.x,q.y,22,11,0,0,Math.PI*2);ctx.stroke();
        knot(ctx,q.x,q.y,18,left?'#708594':T.accent,.5);
        ctx.strokeStyle=left?'#5c6b87':T.magic+'cc';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(q.x,q.y-2,27,13,0,0,Math.PI*2);ctx.stroke();
        for(let j=0;j<6;j++){const a=j*Math.PI/3+(left||reduced?0:clock/2300),px=q.x+Math.cos(a)*26,py=q.y+Math.sin(a)*13;poly(ctx,[{x:px,y:py-3},{x:px+2,y:py},{x:px,y:py+3},{x:px-2,y:py}],left?'#8293a6':T.accent);}
        for(let i=0;i<8;i++){const a=i*Math.PI/4+(left?0:clock/1500);const x=q.x+Math.cos(a)*17,y=q.y+Math.sin(a)*8;rect(ctx,x-1,y-2,3,4,color);if(!left&&!reduced)line(ctx,{x,y},{x,y:y-9-(Math.sin(clock/300+i)+1)*8},'#89f0e544');}
        label(ctx,left?'PORTAL · '+left+' s':'PORTAL · ENTRA',q.x,q.y-20,left?'#a9b4bc':'#89f0e5',9);
        continue;
        }
        if(item.lamp){const {x,y,z}=item.lamp,p=iso(x,y);ellipse(ctx,p.x,p.y,5,3,'#151d29');line(ctx,p,iso(x,y,z),'#222b35',4);line(ctx,{x:p.x+1,y:p.y-3},iso(x+.05,y,z-10),'#8d8b78');lantern(ctx,x,y,z);continue;}
        if(item.p){const p=item.p,pos=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24),own=p.id===ownId;
          if(own){ellipse(ctx,pos.x,pos.y,12,6,'#ffe6a029');ctx.strokeStyle='#ffe4a2';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(pos.x,pos.y,11,5,0,0,Math.PI*2);ctx.stroke();}
          if(p.moving&&!p.captured&&!reduced){const vx=(p.dx||0)-(p.dy||0),vy=((p.dx||0)+(p.dy||0))*.5;for(let i=0;i<5;i++){const d=(clock/180+i*.7)%3;ctx.globalAlpha=(1-d/3)*.3;ellipse(ctx,pos.x-vx*(5+d*5)+(i%2?3:-3),pos.y-vy*(5+d*5)-d,1+d,1+d*.3,T.biome==='ice'?'#e2f6ef':T.stone);}ctx.globalAlpha=1;}
          cachedActor(p,pos.x,pos.y,clock);
          if(p.faction==='rival'&&!p.captured&&(mission?.items||[]).some(g=>g.owner===p.id))lootSprite(ctx,'bag',pos.x+9,pos.y-10,13,17);
          // On a rear approach the landing can cover the avatar's lower body.
          // Reapply that small terrain fragment, retaining a faint silhouette;
          // otherwise feet appear to float on the upper floor halfway up the ramp.
          const rear=M.ramps.find(r=>r.from===0&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h&&(p.z??C.elevation(p.x,p.y,M))<r.to-.01);
          if(rear){const deck=M.platforms.find(d=>d.id===rear.platform),z=deck.z*24;
            ctx.save();ctx.beginPath();ctx.rect(pos.x-32,pos.y-84,64,92);ctx.clip();
            poly(ctx,[iso(deck.x,deck.y,z),iso(deck.x+deck.w,deck.y,z),iso(deck.x+deck.w,deck.y,0),iso(deck.x+deck.w,deck.y+deck.h,0),iso(deck.x,deck.y+deck.h,0),iso(deck.x,deck.y+deck.h,z)]);ctx.clip();
            ctx.globalAlpha=.85;ctx.drawImage(ground,0,0,W,H);ctx.restore();
          }
        }else{
          const {o,sprite,x,y}=item;
          const hidden=!item.landing&&([...players,...pendingLoot.map(g=>({...g,loot:true}))]).some(p=>{
            if((p.loot?lootOrder:actorOrder).get(p.id)>=drawIndex)return false;
            const a=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24);
            return (p.loot?[[0,-24],[0,-12],[-8,-12],[8,-12]]:[[0,-73],[0,-42],[-13,-42],[13,-42]]).some(([dx,dy])=>{
              const mx=Math.round(a.x+dx-x),my=Math.round(a.y+dy-y);
              return mx>=0&&my>=0&&mx<item.w&&my<item.h&&item.mask[(my*item.w+mx)*4+3]>180;
            });
          });
          const targetOpacity=hidden?.27:1;item.opacity=reduced?targetOpacity:(item.opacity??1)+(targetOpacity-(item.opacity??1))*.2;ctx.globalAlpha=item.opacity;
          if(o&&!item.retaining&&((dressed.get(o)?.kind==='tree')||(!dressed.has(o)&&nature&&(buildingKinds.has(o.kind)||o.kind==='garden')))&&!reduced){
            const split=Math.max(0,Math.min(item.h,Math.round(iso(o.x+o.w*.5,o.y+o.h*.5,53).y-y))),sway=Math.sin(clock/1400+o.x)*.65,density=sprite.artDensity||1;
            ctx.drawImage(sprite,0,split*density,item.w*density,(item.h-split)*density,x,y+split,item.w,item.h-split);if(split>0)ctx.drawImage(sprite,0,0,item.w*density,split*density,x+sway,y,item.w,split);
          }else ctx.drawImage(sprite,x,y,item.w,item.h);
          if(o){ctx.save();ctx.translate(0,-(o.z||0)*24);const decor=dressed.get(o);
            if(decor?.paintedWorld)paintedWorld.animate(ctx,decor,T,clock,reduced);
            else if(!decor)ornament(o,clock,reduced);
            else{
              const {anchor,base,w,h,flag,entry,kind,index}=decor;
              if(decor.legend){
                const pulse=reduced?.6:.5+Math.sin(clock/1100+index)*.18;ctx.globalAlpha=(hidden?.34:1)*pulse;
                if(decor.legend==='sanctuary'){const px=anchor.x,py=base-h*.43;ellipse(ctx,px,py,7,11,T.magic+'66');line(ctx,{x:px-4,y:py},{x:px+4,y:py},'#fff1ce',1);}
                else if(decor.legend==='oak'){for(let k=0;k<4;k++){const a=clock/2100+k*1.7+index,px=anchor.x+Math.sin(a)*w*.25,py=base-h*.45+Math.cos(a*.8)*h*.2;ellipse(ctx,px,py,1.6,1.6,T.magic);}}
                else{for(let k=0;k<3;k++){const t=reduced?.3:(clock/4500+k/3)%1,px=anchor.x+w*.12+Math.sin(t*4+index)*6,py=base-h*.9-t*26;ctx.globalAlpha=(hidden?.34:1)*(1-t)*.11;ellipse(ctx,px,py,4+t*6,2+t*3,T.stone);}}
                ctx.globalAlpha=hidden?.34:1;
              }
              if(kind==='building'&&!decor.hero&&index%3===0){
                const cx=anchor.x+(index%2?.16:-.12)*w,cy=base-h-11,pulse=reduced?.65:.55+Math.sin(clock/650+index)*.18;
                ctx.globalAlpha=(hidden?.34:1)*pulse;ellipse(ctx,cx,cy,5,7,T.magic+'66');rect(ctx,cx-1,cy-2,2,4,'#f5ffe9');ctx.globalAlpha=hidden?.34:1;
              }
              if(kind==='tree'&&!reduced&&index%2===0){
                for(let j=0;j<2;j++){const a=clock/1500+index+j*3,px=anchor.x+Math.sin(a)*w*.25,py=base-h*.65+Math.cos(a*1.4)*7;rect(ctx,px-2,py,5,1,T.magic+'bb');rect(ctx,px,py-2,1,5,T.magic+'bb');}
              }
              if(flag&&kind!=='building'){const fh=Math.min(27,h*.28),fw=flag.width/flag.height*fh;
                for(let strip=0;strip<6;strip++){const sy=flag.height*strip/6,sh=flag.height/6,drift=reduced?0:Math.sin(clock/260+strip*.6+o.x)*strip*.23;ctx.drawImage(flag,0,sy,flag.width,sh,anchor.x+w*.17+drift,base-h*.48+fh*strip/6,fw,fh/6+.3);}
              }
              if(entry.asset==='fountain'){const a=iso(o.x+o.w*.5,o.y+o.h*.5,32);for(let k=0;k<4;k++){const t=(clock/850+k/4)%1;ctx.globalAlpha=(hidden?.34:1)*(.6-t*.35);ellipse(ctx,a.x+Math.sin(k*2.5)*t*8,a.y+t*19,1,2,'#b6f0e8');}}
              if(['furnace','brazier'].includes(entry.asset)){const a=iso(o.x+o.w*.5,o.y+o.h*.5,25);glow(ctx,a.x,a.y,18+Math.sin(clock/160)*2,'#ff9d4040');}
            }ctx.restore();}ctx.globalAlpha=1;
        }
      }
      // Light halos are restrained so the player palette stays readable.
      for(const [x,y,z]of lampPositions){const p=iso(x,y,z);glow(ctx,p.x,p.y,27+Math.sin(clock/700+x)*2,T.accent+'29');rect(ctx,p.x-1,p.y,2,4+Math.sin(clock/120+x),'#fff0bb');}
      if(['ice','volcano','cloud','crystal','moon','autumn'].includes(T.biome))for(let i=0;i<22;i++){
        const px=100+noise(i,4)*880,py=100+(noise(i,6)*430+clock*(T.biome==='volcano'?-.012:.009)+900)%430;
        ellipse(ctx,px+Math.sin(clock/1700+i)*5,py,T.biome==='autumn'?2:1.3,1.2,T.accent+'77');
      }
      // Blue moths gather only over the planters, a small enchanted detail away from routes.
      for(const o of green)for(let i=0;i<3;i++){
        const p=iso(o.x+.6+i*.7,o.y+.5,36+i*8),a=clock/1400+i*2;
        ellipse(ctx,p.x+Math.sin(a)*8,p.y+Math.cos(a)*4,1.2,1.2,'#c4edd0');
        if(!reduced)rect(ctx,p.x+Math.sin(a)*8-2,p.y+Math.cos(a)*4+1,1,1,'#84bbb580');
      }
      if(['harbor','canal','swamp'].includes(T.biome)){
        ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);[iso(-.4,-.4),iso(M.width+.4,-.4),iso(M.width+.4,M.height+.4),iso(-.4,M.height+.4)].forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip('evenodd');
        for(let i=0;i<17;i++){const y=260+i*15,edge=100+Math.abs(y-360)*.28,w=12+noise(i,6)*35;line(ctx,{x:edge+Math.sin(clock/1400+i)*8,y},{x:edge+w+Math.sin(clock/1400+i)*8,y},T.accent+'26');line(ctx,{x:W-edge-w,y:y+6},{x:W-edge,y:y+6},T.accent+'22');}ctx.restore();
      }
      weather(clock);
      // Prison gateway sign is high enough to leave the opening unobstructed.
      for(const x of [jailRect.x+1.1,jailRect.x+3.9]){const p=iso(x,jailRect.y,0);line(ctx,p,iso(x,jailRect.y,47),'#355161',3);lantern(ctx,x,jailRect.y,43);}
      const jail=iso(jailRect.x+2.5,jailRect.y,55);label(ctx,'PRISIÓN · RESCATE',jail.x,jail.y,T.accent,9);
      for(const e of state?.events||[])if(e.type!=='portal')drawEvent(e);
      // Labels are a final pass: architecture never hides a player's identity.
      // Reserve the prison sign before positioning names; the captive's name
      // must not overwrite the rescue label when the camera follows them.
      const nameplates=[{x:jail.x,y:jail.y,w:124}];
      for(const p of players){const pos=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24),own=p.id===ownId,text=(own?'TÚ · ':p.faction==='rival'?'RIVAL · ':'')+String(p.name||'').slice(0,12)+(p.faction==='rival'?' · '+(mission?.items||[]).filter(g=>g.owner===p.id).length+' ◆':'')+((p.z||0)>.18?' ↑':'');ctx.font='bold 10px Georgia';const width=ctx.measureText(text).width+12;
        let y=pos.y-91;
        for(let attempt=0;attempt<8&&nameplates.some(n=>Math.abs(n.x-pos.x)<(n.w+width)/2+3&&Math.abs(n.y-y)<18);attempt++)y-=18;
        nameplates.push({x:pos.x,y,w:width});if(y<pos.y-91)line(ctx,{x:pos.x,y:y+5},{x:pos.x,y:pos.y-82},'#bdc5af66');
        label(ctx,text,pos.x,y,p.color,10);
        if(own){const lift=Math.sin(clock/220)*2;poly(ctx,[{x:pos.x-5,y:y-21+lift},{x:pos.x+5,y:y-21+lift},{x:pos.x,y:y-14+lift}],'#ffe2a1',INK);}
        if(p.captured)label(ctx,'PRESO',pos.x,pos.y+15,'#d9c8a4',8);
      }
      ctx.textAlign='left';ctx.font='9px Georgia';ctx.fillStyle='#c0baa9';ctx.fillText('CASCO · GUARDIA     ANTIFAZ · RUFIÁN',35,H-24);ctx.textAlign='right';ctx.fillStyle=T.accent;ctx.fillText(T.name.toUpperCase()+' / QORI',W-35,H-24);
      // Fine filtering happens once when baking the painted props. Keep the frame
      // blit sharp and inexpensive; high-quality resampling here penalizes every frame.
      output.imageSmoothingEnabled=true;output.imageSmoothingQuality='low';output.fillStyle='#142c3e';output.fillRect(0,0,canvas.width,canvas.height);
      if(follow){const w=sourceW,h=sourceH;
        output.drawImage(scene,0,0,scene.width,scene.height,0,0,canvas.width,canvas.height);
        wayfinder.draw(output,{width,height,dpr,players,me,state,camera:{x:cameraX,y:cameraY},sourceW,sourceH,time,reduced});
      }else{camera=null;cameraAt=null;const scale=Math.min(canvas.width/W,canvas.height/H),w=W*scale,h=H*scale;output.drawImage(scene,(canvas.width-w)/2,(canvas.height-h)/2,w,h);}
      if(follow&&M.layout_revision>=4){const district=M.districts.find(d=>me.x>=d.x&&me.x<=d.x+d.w&&me.y>=d.y&&me.y<=d.y+d.h),title=district?.name||(T.biome==='forest'?'Senderos del bosque':'Calles de '+T.name);output.save();output.scale(dpr,dpr);output.font='bold 13px Georgia';const box=Math.min(width-36,output.measureText(title).width+32),x=18,y=height-(width<=760?194:54);output.fillStyle='#152b37df';output.beginPath();output.roundRect(x,y,box,36,7);output.fill();output.strokeStyle=T.accent+'77';output.stroke();output.fillStyle=T.accent;output.textAlign='left';output.fillText(title,x+16,y+23);output.restore();}
      // These are navigation pins in screen space, not physical world sprites.
      // Their size stays legible in overview; props themselves retain depth ordering.
      if(pendingTargets.length&&['running','countdown'].includes(state?.status)){
        const scale=Math.min(width/W,height/H),screenPoint=p=>follow?{x:(p.x-cameraX)*width/sourceW,y:(p.y-cameraY)*height/sourceH}:{x:(width-W*scale)/2+p.x*scale,y:(height-H*scale)/2+p.y*scale},project=g=>screenPoint(iso(g.x,g.y,g.z*24));
        output.save();output.scale(dpr,dpr);output.font='bold 11px Georgia';output.textAlign='center';output.textBaseline='middle';const used=nameplates.map(n=>({...screenPoint(n),w:n.w*(follow?width/sourceW:scale)}));
        const title=g=>g.navKind?(g.navKind==='package'?'ENCARGO':(g.navKind==='rescue'?'RESCATAR · ':'ENTREGA · ')+String(g.name||'').slice(0,12))+(g.z>.18?' ↑':''):(g.chest?'COFRE ':'GEMA ')+(g.value===1000?'1000':Number(g.id.replace('gem-',''))+1)+(g.z>.18?' ↑':'');
        for(const g of pendingTargets){const p=project(g);if(p.x<55||p.x>width-55||p.y<150||p.y>height-85)continue;
          const text=title(g),w=output.measureText(text).width+18;let y=p.y-51;
          while(used.some(n=>Math.abs(n.x-p.x)<(n.w+w)/2+4&&Math.abs(n.y-y)<24))y-=24;
          if(y<110)y=p.y+25;used.push({x:p.x,y,w});const color=g.chest?'#ffe09a':'#8df8ff';line(output,{x:p.x,y:y+10},{x:p.x,y:p.y-25},color+'aa');rect(output,p.x-w/2,y-10,w,20,'#11212ff2');output.strokeStyle=color+'aa';output.strokeRect(p.x-w/2,y-10,w,20);output.fillStyle=color;output.fillText(text,p.x,y);
        }
        if(follow&&me){const route=pendingTargets.some(g=>g.navKind)?pendingTargets.filter(g=>g.navKind):pendingTargets,nearest=route.reduce((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)<=Math.hypot(b.x-me.x,b.y-me.y)?a:b),p=project(nearest);
          if(p.x<55||p.x>width-55||p.y<150||p.y>height-85){const center={x:width/2,y:height/2},dx=p.x-center.x,dy=p.y-center.y,k=Math.min((width/2-85)/Math.max(1,Math.abs(dx)),(height/2-155)/Math.max(1,Math.abs(dy))),x=center.x+dx*k,y=center.y+dy*k,color=nearest.chest?'#ffe09a':'#8df8ff';output.save();output.translate(x,y);output.rotate(Math.atan2(dy,dx));poly(output,[{x:13,y:0},{x:-5,y:-8},{x:-5,y:8}],color,'#102331');output.restore();const text=title(nearest),w=output.measureText(text).width+16;rect(output,x-w/2,y+15,w,22,'#11212ff2');output.fillStyle=color;output.fillText(text,x,y+26);}
        }output.restore();
      }
    }
    return {draw,iso,navigate:(x,y)=>wayfinder.click(x,y),dispose(){wayfinder.dispose();
      for(const surface of [scene,ground,atlas,poseCanvas,...enchantedSprites.values(),...cached.map(p=>p.sprite),...retaining.map(p=>p.sprite),...landings.map(p=>p.sprite)]){surface.width=1;surface.height=1;}
      enchantedSprites.clear();
      for(const item of cached.concat(retaining,landings))item.mask=null;dressed.clear();poses.clear();
    }};
  }
  function create(canvas){
    paintedWorld.prepare();illustratedPlayers.prepare();
    const navigate=e=>{const r=canvas.getBoundingClientRect();if(scene?.navigate(e.clientX-r.left,e.clientY-r.top))e.preventDefault();};canvas.addEventListener?.('pointerdown',navigate);
    let current='burgo',layout=4,mapVariant=0,worldVersion=paintedWorld.version,scene=null;
    function ensure(state){const next=C.world(state?.scenario_id).id,revision=state?.layout_revision??(state?.id||state?.round_id?2:4);const variant=state?.map_variant||0;if(!scene||next!==current||layout!==revision||mapVariant!==variant||worldVersion!==paintedWorld.version){current=next;layout=revision;mapVariant=variant;worldVersion=paintedWorld.version;scene?.dispose();scene=createScene(canvas,next,revision,variant);}return scene;}
    return {iso:(...args)=>ensure({scenario_id:current,layout_revision:layout,map_variant:mapVariant}).iso(...args),
      async prepare(state){await new Promise(resolve=>setTimeout(resolve,0));await Promise.all([illustratedPlayers.prepare(),paintedWorld.prepare(),state?.mode==='story'?lootBank?.prepare():null]);ensure(state);},
      draw(state,own,time,overview){ensure(state).draw(state,own,time,overview);},dispose:()=>{canvas.removeEventListener?.('pointerdown',navigate);scene?.dispose();}};
  }
  function storyPortrait(canvas,p){
    canvas.width=128;canvas.height=160;const c=canvas.getContext('2d');if(!c)return;c.imageSmoothingEnabled=false;c.scale(4,4);let seed=0;for(const x of p.speaker||'Viajero')seed=(seed*31+x.charCodeAt(0))>>>0;
    const name=p.speaker||'',milo=name==='Milo',lua=name==='Lúa',ada=name.startsWith('Ada'),alba=name.startsWith('Alba');
    const skin=milo?'#d9a16d':lua?'#ac795d':ada?'#d8a88b':['#deb494','#b68261','#805641'][seed%3],hair=milo?'#6b3c2b':lua?'#ddd1b5':ada?'#614539':['#302d32','#8a5540','#c0b9aa','#4c3931'][seed%4],coat=p.color||'#b9976a';
    const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    r(0,0,32,40,'#17262c');for(let y=0;y<40;y+=5){r(0,y,32,1,'#26373a');for(let x=(y%2)*4;x<32;x+=8)r(x,y,1,5,'#213236');}r(3,3,26,34,'#101e25');r(4,4,24,31,'#2c3e43');r(5,5,22,25,'#34484a');
    r(6,32,21,8,'#111d25');r(7,31,19,9,coat);r(10,29,13,5,coat);r(13,25,7,8,skin);r(13,26,7,3,'#755542');r(11,30,4,3,'#e0ceb1');r(19,30,4,3,'#e0ceb1');r(15,33,4,7,'#2c3337');r(16,34,1,2,'#d8b46a');
    r(8,10,17,16,hair);r(7,13,19,11,hair);r(10,12,13,13,skin);r(9,16,15,6,skin);r(11,23,11,3,skin);r(12,25,9,2,skin);r(10,13,2,8,'#ffffff16');r(21,14,2,9,'#00000018');
    r(10,10,13,4,hair);r(9,13,3,3,hair);r(21,12,3,6,hair);r(11,16,4,1,hair);r(18,16,4,1,hair);r(12,18,3,2,'#eadac1');r(18,18,3,2,'#eadac1');r(13,18,1,2,'#233238');r(19,18,1,2,'#233238');r(16,19,1,4,'#865a47');r(14,24,5,1,'#6c4139');r(15,25,3,1,'#edc5a0');
    if(lua||ada){r(8,20,2,11,hair);r(23,19,2,12,hair);r(8,10,3,7,hair);r(10,8,13,3,hair);r(24,21,1,2,'#f1d27e');}
    else if(!milo&&seed%3===0){r(11,23,2,3,hair);r(20,23,2,3,hair);r(12,26,9,2,hair);r(14,28,5,1,hair);}
    if(milo){r(8,10,17,2,'#355650');r(10,8,13,2,'#4a8175');r(12,7,8,1,'#74ae99');r(11,22,1,2,'#9c6348');r(21,16,2,1,'#58382c');}
    if(alba||p.team==='police'){r(8,10,17,3,'#8396a5');r(10,7,13,3,'#657c8b');r(13,6,7,2,'#9eb2b9');r(15,8,3,4,'#e8c36b');}
    if(!milo&&!lua&&!ada&&!alba&&seed%5===0){r(10,17,6,4,'#b8b2a0');r(17,17,6,4,'#b8b2a0');r(11,18,4,2,'#374a50');r(18,18,4,2,'#374a50');r(16,18,1,1,'#cbb785');}
    r(2,2,28,1,'#d8b778');r(2,37,28,1,'#8d704b');
  }
  root.QoriChaseView={worldArtStatus:()=>({count:paintedWorld.count,failed:paintedWorld.failed,revision:root.QoriPaintedWorld.revision}),create,portrait,storyPortrait,sprite:illustratedActor,playerPose:root.QoriPlayableArt.pose,PLAYER_ART:{...PLAYER_ART,...root.QoriPlayableArt.CONFIG},preparePlayers:()=>illustratedPlayers.prepare(),playerArtStatus:()=>({ready:illustratedPlayers.ready,errors:illustratedPlayers.errors,tiles:illustratedPlayers.size,variants:illustratedPlayers.variants}),civilianStyle,depthOrder,createDepthOrder};
})(globalThis);

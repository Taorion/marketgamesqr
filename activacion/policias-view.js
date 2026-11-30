/* Guardias y Rufianes: local procedural terrain and owner-supplied scenery catalogs. */
(function(root){
  'use strict';
  const C=root.QoriChaseCore,W=1080,H=700,INK='#39382f',CREAM='#ffe3aa';
  const iso=(x,y,z=0)=>({x:500+(x-y)*20,y:110+(x+y)*10-z});
  const noise=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
  function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function poly(c,points,fill,stroke){c.beginPath();points.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}}
  function line(c,a,b,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(Math.round(a.x),Math.round(a.y));c.lineTo(Math.round(b.x),Math.round(b.y));c.stroke();}
  function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
  function tint(hex,amount){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,v+amount));return `rgb(${f(n>>16)},${f((n>>8)&255)},${f(n&255)})`;}
  function glow(c,x,y,r,color){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffcb7900');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  function grain(canvas,seed=19){
    const c=canvas.getContext('2d'),frame=c.getImageData(0,0,canvas.width,canvas.height),d=frame.data;let n=seed|0;
    for(let i=0;i<d.length;i+=4){n^=n<<13;n^=n>>>17;n^=n<<5;if(d[i+3]<128)continue;const v=(n>>>0)%11-5;d[i]+=v;d[i+1]+=v;d[i+2]+=v;}
    c.putImageData(frame,0,0);
  }
  function label(c,text,x,y,color=CREAM,size=10){c.font=`bold ${size}px monospace`;c.textAlign='center';const w=c.measureText(text).width+12;rect(c,x-w/2,y-11,w,16,'#14202bed');rect(c,x-w/2,y-11,2,16,color);c.fillStyle=color;c.fillText(text,Math.round(x),Math.round(y));}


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

  const scenery=root.QoriChaseScenery;
  const sceneryBank=scenery?.createBank(document,root.QoriChaseSceneryImages,root.Image);
  // One shared decoded atlas; a failed/slow download keeps the procedural renderer playable.
  let atlasReady=!!root.QoriChaseArt;
  let paintedAtlas=root.QoriChaseArt||null;
  function ensureAtlas(){
    if(paintedAtlas||typeof root.Image!=='function')return;
    paintedAtlas=new root.Image();paintedAtlas.onload=()=>{atlasReady=true;};paintedAtlas.src='/activacion/chase-art/medieval-atlas-v1.webp';
  }
  // Slender, eight-direction human rig. The planted feet remain the physical origin.
  // Cloth, knees, heels, shoulders and head have independent gait phases.
  function actor(c,p,x,y,time,scale=1){
    c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
    const seed=Math.max(0,C.COLORS.indexOf(p.color)),run=p.moving&&!p.captured&&!p.abandoned;
    const phase=(Math.floor(time/48)+seed*2)%12,cycle=phase*Math.PI/6,walk=run?Math.sin(cycle):0;
    const sx=(p.dx||0)-(p.dy||0),sy=(p.dx||0)+(p.dy||0),norm=Math.hypot(sx,sy)||1,ux=sx/norm,uy=sy/norm;
    const back=sy<-.15,side=Math.abs(sx)>.15?Math.sign(sx):0,bob=run?Math.abs(Math.cos(cycle))*1.3:Math.sin(time/720+seed)*.35;
    const base=p.color||C.COLORS[0],shade=tint(base,-67),light=tint(base,18),skin=['#ddb18b','#bf8966','#92634b','#d4a07a'][seed%4];
    const r=(a,b,w,h,color)=>rect(c,a,b,w,h,color),limb=(a,b,d,color,width)=>{line(c,a,b,'#302c29',width+1);line(c,b,d,'#302c29',width+1);line(c,a,b,color,width);line(c,b,d,color,width);};
    ellipse(c,2,1,10,3.4,'#18201935');ellipse(c,0,0,6,2,'#19221a70');
    const lean=run?ux*1.4:0,sag=p.captured?1:0,tail=Math.sin(time/151+seed)*(run?2.8:.6)-ux*(run?3:0);
    c.translate(lean,sag);
    // A wool cloak reads as cloth, rather than a large cartoon outline.
    poly(c,[{x:-5,y:-34-bob},{x:5,y:-34-bob},{x:7+tail,y:-15-bob},{x:tail,y:-12-bob},{x:-6+tail,y:-16-bob}],shade);
    line(c,{x:-3,y:-32-bob},{x:-3+tail,y:-17-bob},tint(base,-34));line(c,{x:4,y:-30-bob},{x:5+tail,y:-16-bob},tint(base,-86));
    for(const leg of [back?1:-1,back?-1:1]){
      const swing=walk*leg*5,lift=run?Math.max(0,Math.cos(cycle+(leg<0?Math.PI:0)))*3.5:0;
      const hip={x:leg*2.1,y:-20-bob},knee={x:leg*2.4+ux*swing*.55,y:-10+uy*swing*.35-bob},foot={x:leg*2.7+ux*swing,y:-lift+uy*swing*.58};
      limb(hip,knee,foot,leg<0?'#6a6254':'#49483e',2.8);
      line(c,{x:knee.x,y:knee.y+2},foot,leg<0?'#513d2d':'#3c3028',3.2);
      line(c,foot,{x:foot.x+side*2.7,y:foot.y+.6},'#312b25',3);r(foot.x-1,foot.y-5,2,1,'#ac8b5b');
    }
    const arm=(near)=>{const dir=near?(side||1):-(side||1),swing=walk*dir;
      const a={x:dir*5,y:-33-bob},b={x:dir*6+ux*swing*3,y:-27-bob+uy*swing*2},d={x:dir*6+ux*swing*5,y:-21-bob-Math.abs(swing)*2+uy*swing*3};
      if(p.captured){b.x=dir*5;b.y=-26-bob;d.x=dir;d.y=-23-bob;}
      limb(a,b,d,near?base:shade,2.8);ellipse(c,d.x,d.y,1.6,2,skin);line(c,{x:b.x,y:b.y-1},{x:b.x+1,y:b.y-2},light);
    };
    arm(false);
    poly(c,[{x:-5,y:-35-bob},{x:4,y:-35-bob},{x:5,y:-25-bob},{x:6,y:-18-bob},{x:-6,y:-18-bob},{x:-4,y:-26-bob}],base);
    poly(c,[{x:2,y:-34-bob},{x:4,y:-34-bob},{x:5,y:-25-bob},{x:6,y:-18-bob},{x:2,y:-19-bob}],shade);
    line(c,{x:-3,y:-33-bob},{x:-3,y:-22-bob},light);line(c,{x:0,y:-31-bob},{x:0,y:-19-bob},tint(base,-25));
    r(-5,-25-bob,10,2,'#4a3528');r(0,-25-bob,2,2,'#c5a368');
    if(!back){line(c,{x:-4,y:-33-bob},{x:4,y:-25-bob},'#6b4d32',2);r(3,-23-bob,3,4,'#80613c');for(let i=0;i<3;i++)r(-1,-31-bob+i*3,1,1,'#dcc596');}
    else{line(c,{x:-3,y:-33-bob},{x:2+tail*.3,y:-18-bob},tint(base,-43));r(-3,-32-bob,6,1,light);}
    arm(true);
    r(-1,-38-bob,3,4,skin);
    const head=side*.8;
    ellipse(c,head,-42-bob,4.1,5.3,'#4d3b2d');ellipse(c,head+side*.4,-41.5-bob,3.4,4.7,skin);
    if(back){ellipse(c,head,-43-bob,3.9,4.1,'#58412d');r(-3,-40-bob,6,2,'#6c5035');}
    else{r(head-2,-45-bob,3,1,tint(skin,18));r(head+2,-42-bob,1,4,tint(skin,-26));const blink=(time+seed*437)%4100>3940;r(head-2+side,-42-bob,1,1,'#332c28');if(!side)r(head+2,-42-bob,1,blink?0:1,'#332c28');r(head+side*3,-40-bob,1,2,tint(skin,10));r(head,-38-bob,2,1,'#925f49');}
    if(p.team==='police'){
      // A compact steel sallet, broad brim and personal-color plume identify the guard.
      poly(c,[{x:head-5,y:-45-bob},{x:head-4,y:-49-bob},{x:head-1,y:-51-bob},{x:head+3,y:-50-bob},{x:head+5,y:-45-bob}],'#778786','#3b4441');
      line(c,{x:head-3,y:-48-bob},{x:head,y:-50-bob},'#d1d1b4',2);line(c,{x:head+2,y:-49-bob},{x:head+4,y:-45-bob},'#455858',2);
      poly(c,[{x:head-7,y:-45-bob},{x:head+5,y:-46-bob},{x:head+7,y:-44-bob},{x:head-6,y:-43-bob}],'#a1ada0','#454b43');
      r(head+(side>0?-4:3),-43-bob,2,5,'#6b7d78');
      line(c,{x:head,y:-51-bob},{x:head+3+tail*.3,y:-55-bob},shade,3);line(c,{x:head,y:-52-bob},{x:head+3+tail*.3,y:-55-bob},light);
      line(c,{x:-5,y:-34-bob},{x:-3,y:-35-bob},'#b0b6a3',3);line(c,{x:3,y:-35-bob},{x:5,y:-34-bob},'#738681',3);
      if(!back){r(2,-32-bob,2,3,'#ddbe76');r(2,-31-bob,1,1,'#786740');}
    }else if(p.team==='thief'){
      poly(c,[{x:head-5,y:-44-bob},{x:head-4,y:-49-bob},{x:head+1,y:-52-bob},{x:head+5,y:-48-bob},{x:head+4,y:-45-bob}],shade);
      line(c,{x:head-3,y:-48-bob},{x:head+1,y:-50-bob},base);r(head-4,-44-bob,8,1,tint(base,-90));
      r(head-4,-43-bob,8,3,'#191c1a');if(!back){r(head-2+side,-42-bob,2,1,'#e2ceaa');if(side<1)r(head+2,-42-bob,1,1,'#e2ceaa');}
      line(c,{x:-3,y:-36-bob},{x:3,y:-35-bob},'#c3a67a',2);
      poly(c,[{x:3,y:-35-bob},{x:8+tail,y:-33-bob},{x:12+tail,y:-29-bob+Math.sin(time/107+seed)},{x:6+tail,y:-31-bob},{x:3,y:-33-bob}],'#a48963');
    }
    if(p.captured){line(c,{x:-2,y:-23-bob},{x:2,y:-23-bob},'#a4aaa0',2);r(-1,-24-bob,1,3,'#e0d9be');}
    c.restore();
  }
  function portrait(canvas,p){canvas.width=72;canvas.height=84;const c=canvas.getContext('2d');if(!c)return;c.imageSmoothingEnabled=false;c.clearRect(0,0,72,84);ellipse(c,36,76,25,6,'#091b2a55');actor(c,{...p,dx:0,dy:1,moving:false,captured:false},36,77,0,1.22);}

  function createScene(canvas,id='burgo',revision=4){
    const original=C.world(id),palette={
      burgo:{sky:'#414d45',ground:'#8a8966',stone:'#b9ae8e',roof:'#596361',foliage:'#75804c',accent:'#ebc58a'},
      bosque:{sky:'#263c32',ground:'#68724d',stone:'#a69a77',roof:'#5a674a',foliage:'#71884a',accent:'#ddce90'},
      castillo:{sky:'#3c4b49',ground:'#929078',stone:'#b7ae94',roof:'#596566',foliage:'#74804e',accent:'#e2bc76'},
      victoriano:{sky:'#394544',ground:'#858471',stone:'#bd987a',roof:'#53605e',foliage:'#73824f',accent:'#e5bc7e'},
      mercado:{sky:'#57554a',ground:'#a49a7b',stone:'#d1bd91',roof:'#a66e4f',foliage:'#7e8a51',accent:'#e7c58b'},
      canales:{sky:'#354e50',ground:'#959681',stone:'#c3b294',roof:'#586b6b',foliage:'#778b57',accent:'#e7cc96'},
      jardin:{sky:'#43554a',ground:'#8c9470',stone:'#c7bd98',roof:'#758878',foliage:'#7b914e',accent:'#dfb6a0'}
    }[original.id]||{},T={...original,...palette},M=C.mapFor(T.id,revision),classic=['borough','victorian','canal'].includes(T.biome);
    const dressing=scenery?scenery.plan(T.id,M):[],dressed=new Map();
    const W=(M.width+M.height)*20+180,H=(M.width+M.height)*10+260;
    const iso=(x,y,z=0)=>({x:90+M.height*20+(x-y)*20,y:150+(x+y)*10-z});
  function tile(c,x,y,w,h,z,color,stroke){poly(c,[iso(x,y,z),iso(x+w,y,z),iso(x+w,y+h,z),iso(x,y+h,z)],color,stroke);}
  function prism(c,x,y,w,h,z,top,left,right,base=0){
    poly(c,[iso(x,y+h,base),iso(x+w,y+h,base),iso(x+w,y+h,z),iso(x,y+h,z)],left,INK);
    poly(c,[iso(x+w,y,base),iso(x+w,y+h,base),iso(x+w,y+h,z),iso(x+w,y,z)],right,INK);
    tile(c,x,y,w,h,z,top,INK);
  }

    const output=canvas.getContext('2d'),scene=document.createElement('canvas');scene.width=W;scene.height=H;
    // A fixed 64-pose atlas reuses articulated sprites across display frames.
    // It is bounded (~2.1 MB RGBA), independent of match length, and never holds other worlds.
    const atlas=document.createElement('canvas');atlas.width=8*88;atlas.height=8*96;const ac=atlas.getContext('2d'),poses=new Map(),slots=new Array(64);let cursor=0;
    function cachedActor(p,x,y,time){
      const direction=Math.abs(p.dx||0)+Math.abs(p.dy||0)<.001?8:(Math.round(Math.atan2(p.dy||0,p.dx||0)/(Math.PI/4))+8)%8,tick=Math.floor(time/48);
      const key=[p.color,p.team,direction,!!p.moving,!!p.captured,!!p.abandoned,tick].join('/');let slot=poses.get(key);
      if(slot===undefined){slot=cursor++%64;if(slots[slot])poses.delete(slots[slot]);slots[slot]=key;poses.set(key,slot);const sx=slot%8*88,sy=Math.floor(slot/8)*96;ac.clearRect(sx,sy,88,96);ac.save();ac.beginPath();ac.rect(sx,sy,88,96);ac.clip();actor(ac,{...p,dx:direction===8?0:Math.cos(direction*Math.PI/4),dy:direction===8?0:Math.sin(direction*Math.PI/4)},sx+44,sy+86,tick*48,1);ac.restore();}
      ctx.drawImage(atlas,slot%8*88,Math.floor(slot/8)*96,88,96,Math.round(x-44),Math.round(y-86),Math.round(88),Math.round(96));
    }
    const motionPreference=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const ctx=scene.getContext('2d'),ground=document.createElement('canvas');ground.width=W;ground.height=H;const g=ground.getContext('2d');
    const buildingKinds=new Set(['cafe','shop','house']);
    // Static textures and architecture are rasterized once, not reconstructed at frame rate.
    const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,T.sky);bg.addColorStop(.45,tint(T.sky,18));bg.addColorStop(1,tint(T.sky,-12));g.fillStyle=bg;g.fillRect(0,0,W,H);
    glow(g,810,84,290,T.accent+'26');glow(g,170,230,260,T.foliage+'18');
    // Distant ridges and roofs break up the horizon in three atmospheric layers.
    for(let layer=0;layer<3;layer++){
      const ridge=[{x:0,y:H}];for(let x=0;x<=W;x+=18)ridge.push({x,y:90+layer*28+Math.sin(x/83+layer)*22-noise(x,layer+44)*25});ridge.push({x:W,y:H});poly(g,ridge,tint(T.sky,-8-layer*7));
      if(classic||['castle','clockwork','harbor'].includes(T.biome))for(let i=0;i<17;i++){const x=i*70+layer*11,y=105+layer*24,h=15+noise(i,layer)*34;rect(g,x,y-h,29,h,tint(T.sky,-15-layer*4));poly(g,[{x:x-4,y:y-h},{x:x+14,y:y-h-13},{x:x+32,y:y-h}],tint(T.sky,-15-layer*4));if(i%3===0)rect(g,x+23,y-h-9,4,15,tint(T.sky,-15-layer*4));}
    }
    for(let i=0;i<160;i++){const x=noise(i,1)*W,y=noise(i,2)*H;rect(g,x,y,i%8===0?2:1,1,i%3?'#83b7b11c':'#edcf842b');}
    // Quiet illustrated border keeps the playable quarter distinct from the surrounding city.
    glow(g,879,65,66,T.accent+'24');ellipse(g,879,65,26,26,'#d5d6b480');for(let i=0;i<14;i++)ellipse(g,866+noise(i,22)*26,47+noise(i,23)*34,2+noise(i,24)*4,2,'#708d9340');ellipse(g,889,59,23,23,T.sky);
    for(let i=0;i<(classic?13:0);i++){const x=40+i*81,y=98+(i%3)*9,h=28+noise(i,3)*27;
      poly(g,[{x,y},{x:x+25,y:y-h},{x:x+53,y},{x:x+53,y:y+42},{x,y:y+42}],'#202b3a');
      rect(g,x+36,y-h+8,7,h+13,'#202b3a');rect(g,x+34,y-h+6,11,3,'#24313d');
      for(let j=0;j<3;j++)rect(g,x+8+j*15,y+8,3,7,'#ebbe6920');
      if(i%4===0){rect(g,x-8,y-14,18,55,'#1c2837');poly(g,[{x:x-12,y:y-14},{x:x+1,y:y-49},{x:x+14,y:y-14}],'#1c2837');rect(g,x,y-52,2,11,'#788c8744');}
    }
    // Illustrated horizon is outside the playable island, never an invisible hazard.
    if(!classic)for(let i=0;i<8;i++){
      const x=15+i*145,y=132+(i%3)*12,h=50+noise(i,6)*50;
      if(['forest','swamp','autumn','garden'].includes(T.biome)){
        rect(g,x+35,y-h,7,h+30,tint(T.sky,-18));
        for(let j=0;j<7;j++){const a=x+36+(j-3)*13,k=y-h+18+Math.abs(j-3)*8;line(g,{x:x+38,y:y-8},{x:a,y:k+12},tint(T.sky,-18),3);ellipse(g,a,k,20,23,tint(T.foliage,-67));ellipse(g,a-3,k-7,16,15,tint(T.foliage,-56));for(let v=0;v<5;v++)rect(g,a-13+noise(v,j)*26,k-15+noise(j,v)*20,4,2,tint(T.foliage,-47));}
      }else if(['volcano','ice','crystal','desert','moon','ruins'].includes(T.biome)){
        poly(g,[{x,y},{x:x+54,y:y-h},{x:x+135,y}],tint(T.roof,-23));
        poly(g,[{x:x+54,y:y-h},{x:x+80,y:y-h*.6},{x:x+55,y:y-h*.72},{x:x+34,y:y-h*.6}],T.biome==='volcano'?'#f9b26c':T.accent+'88');
      }else{
        rect(g,x+18,y-h,48,h+20,tint(T.stone,-65));
        poly(g,[{x:x+10,y:y-h},{x:x+42,y:y-h-24},{x:x+74,y:y-h}],tint(T.roof,-17));
        for(let j=0;j<3;j++)rect(g,x+27+j*12,y-h+16,4,11,T.accent+'44');
      }
    }
    if(['harbor','canal','swamp'].includes(T.biome)){
      for(let i=0;i<160;i++){const y=150+i*16;line(g,{x:25+noise(i,7)*70,y},{x:1050-noise(i,9)*80,y},T.accent+'12');}
      for(const x of [82,964]){poly(g,[{x:x-35,y:242},{x:x+40,y:242},{x:x+22,y:256},{x:x-18,y:256}],'#55464a');line(g,{x,y:240},{x,y:164},T.accent,2);poly(g,[{x:x+3,y:170},{x:x+3,y:231},{x:x+40,y:231}],T.stone,INK);}
    }
    if(T.biome==='cloud')for(let i=0;i<16;i++)ellipse(g,noise(i,5)*W,170+noise(i,7)*440,35+noise(i,3)*50,12+noise(i,9)*18,'#e7ece04a');
    if(T.biome==='ice')for(let i=0;i<4;i++){g.globalAlpha=.15;poly(g,[{x:30+i*230,y:10},{x:100+i*220,y:10},{x:250+i*190,y:150},{x:90+i*220,y:100}],i%2?'#a6e5d4':'#98b9f5');g.globalAlpha=1;}
    const haze=g.createLinearGradient(0,150,0,295);haze.addColorStop(0,T.sky+'00');haze.addColorStop(.55,T.sky+'9a');haze.addColorStop(1,T.sky);g.fillStyle=haze;g.fillRect(0,150,W,H-150);
    ellipse(g,540,624,380,48,'#08162533');ellipse(g,540,627,315,30,'#08162555');
    prism(g,-.38,-.38,M.width+.76,M.height+.76,-5,T.ground,tint(T.ground,-38),tint(T.ground,-64),-40);
    for(const side of [0,1])for(let row=0;row<4;row++)for(let u=0;u<(side?M.height:M.width);u+=.8){const z=-9-row*8,at=(v,h)=>side?iso(M.width+.38,v,h):iso(v,M.height+.38,h);poly(g,[at(u,z),at(u+.73,z),at(u+.73,z-6),at(u,z-6)],tint(T.ground,-30-row*5+(noise(u,row)>.5?6:0)),tint(T.ground,-60));if(noise(u,row)>.75)line(g,at(u+.16,z-1),at(u+.3,z-4),T.accent+'35');}
    prism(g,-.35,-.35,M.width+.7,M.height+.7,0,T.ground,tint(T.ground,-10),tint(T.ground,-30),-5);
    // Packed soil, grass verges and individually dressed cobbles. Everything here is
    // flush terrain: decoration cannot create a visual wall without a server collider.
    const pastoral=['borough','forest','autumn','garden','castle','canal'].includes(T.biome);
    const natural=['forest','swamp','autumn','garden'].includes(T.biome);
    const lane=(x,y)=>{
      if(M.roads)return M.roads.some(r=>{const dx=r.b.x-r.a.x,dy=r.b.y-r.a.y,t=Math.max(0,Math.min(1,((x-r.a.x)*dx+(y-r.a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-r.a.x-t*dx,y-r.a.y-t*dy)<r.width/2;})||M.plazas.some(p=>Math.hypot(x-p.x,y-p.y)<p.radius);

      const major=Math.abs(x-M.width/2)<1.65||Math.abs(y-M.height/2)<1.65;
      const oldQuarter=T.id==='burgo'&&x<26&&y<23&&(Math.abs(y-8)<1.1||Math.abs(y-15)<1.1||Math.abs(x-14)<1.1||Math.abs(x-2)<1.1);
      const frontage=M.obstacles.some(o=>buildingKinds.has(o.kind)&&x>o.x-1.1&&x<o.x+o.w+1.1&&y>o.y-1.1&&y<o.y+o.h+1.1);
      const decks=M.platforms.some(p=>x>p.x-1.1&&x<p.x+p.w+1.1&&y>p.y-1.1&&y<p.y+p.h+1.1);
      return natural?Math.abs(y-(M.height/2+3*Math.sin(x/5)))<1.2||Math.abs(x-(M.width/2+3*Math.sin(y/6)))<1.2:major||oldQuarter||frontage||decks;
    };
    for(let x=0;x<M.width;x+=.5)for(let y=0;y<M.height;y+=.5){
      const n=noise(x+1,y+1),path=lane(x,y),grass=pastoral&&!path;
      const earth=grass?'#79805b':natural?'#9b906c':T.ground;
      tile(g,x,y,.51,.51,0,tint(earth,Math.round(n*14-7)));
      for(let j=0;j<5;j++){const q=iso(x+noise(j+x,y)*.5,y+noise(j+y,x+9)*.5);rect(g,q.x,q.y,1+j%2,1,j%2?'#ead6a021':'#333e2d20');}
      if(path&&!natural){
        // Unequal corners, staggered joints and a light worn edge avoid a checkerboard.
        for(let k=0;k<2;k++){
          const u=x+k*.25+.018,v=y+(Math.floor(x*4)%2)*.08,ww=.21+noise(x+k,y)*.025,hh=.39+noise(y,x+k)*.06;
          const stones=[iso(u+.015,v+.02),iso(u+ww,v+.015),iso(u+ww+.01,v+hh-.025),iso(u+ww-.02,v+hh),iso(u,v+hh-.015)];
          poly(g,stones,tint(T.stone,Math.round(noise(x*3+k,y)*32-24)),'#5b60533b');
          line(g,stones[0],stones[1],'#f0dfb54b');line(g,stones[3],stones[4],'#414b3b38');
          if(n>.78)line(g,iso(u+.06,v+.13),iso(u+.12,v+.24),'#60664b44');
        }
      }
      if(grass&&n>.36){const p=iso(x+.2,y+.2);for(let k=0;k<3;k++){const q={x:p.x+k*2-2,y:p.y+(k%2)};line(g,q,{x:q.x-1,y:q.y-2-noise(x+k,y)*2},tint(T.foliage,k*10-16));}if(n>.985)rect(g,p.x,p.y-3,1,1,'#d6cf8e');}
      if(T.biome==='ice'&&n>.91)line(g,iso(x,y),iso(x+.45,y+.35),T.accent,1);
      if(T.biome==='volcano'&&n>.96)line(g,iso(x,y),iso(x+.38,y+.25),'#d4926b',1);
      if(T.biome==='harbor'&&path)line(g,iso(x,y),iso(x+.45,y),tint(T.stone,-35),1);
    }
    // A brass-and-stone medallion marks the central square, flush with the pavement.
    const med=iso(15,14.5);ellipse(g,med.x,med.y,51,25,'#586c6c');ellipse(g,med.x,med.y,47,23,'#d0b98b');ellipse(g,med.x,med.y,43,21,'#737e72');ellipse(g,med.x,med.y,36,17,'#b4ae8a');
    for(let i=0;i<8;i++){const a=i*Math.PI/4;line(g,{x:med.x+Math.cos(a)*14,y:med.y+Math.sin(a)*7},{x:med.x+Math.cos(a)*38,y:med.y+Math.sin(a)*19},'#e0c99b',2);}
    poly(g,[{x:med.x,y:med.y-13},{x:med.x+12,y:med.y},{x:med.x,y:med.y+13},{x:med.x-12,y:med.y}],'#e3c694','#6b7d73');
    // Thick curb, inset gutters, and small boundary studs.
    for(let y=0;y<M.height;y++){tile(g,0,y,.18,.94,3,'#aaa589','#555c47');tile(g,M.width-.18,y,.18,.94,3,'#ccb690','#5a7776');}
    for(let x=0;x<M.width;x++){tile(g,x,0,.94,.18,3,'#aaa589','#555c47');tile(g,x,M.height-.18,.94,.18,3,'#ccb690','#5a7776');}
    for(const [x,y]of [[1.4,13],[8.2,7.4],[18.2,6],[24,5.8],[17,19.8]]){
      tile(g,x,y,.7,.55,1,'#263f4c','#a1a58e');for(let i=0;i<5;i++)tile(g,x+.1+i*.1,y+.08,.025,.38,2,'#728b8d');
    }
    for(let i=0;i<64;i++){const x=noise(i,4)*(M.width-1)+.5,y=noise(i,5)*(M.height-1)+.5;if(C.blocked(x,y,.5,M))continue;const p=iso(x,y);if(i%4===0){tile(g,x,y,.12,.2,1,T.accent+'66');}else rect(g,p.x,p.y,2,1,T.accent+'60');}
    // Flat decals add weather and age without implying new colliders.
    const puddles=[];
    for(let i=0;i<32;i++){
      const x=1+noise(i,101)*(M.width-2),y=1+noise(i,102)*(M.height-2);if(C.blocked(x,y,.7,M))continue;const p=iso(x,y);
      if(classic||['harbor','swamp','ice'].includes(T.biome)){
        puddles.push(p);
        poly(g,[{x:p.x-13,y:p.y},{x:p.x-4,y:p.y-5},{x:p.x+13,y:p.y-2},{x:p.x+16,y:p.y+3},{x:p.x+2,y:p.y+6}],T.biome==='ice'?'#c5e7e355':'#3c626d80');line(g,{x:p.x-8,y:p.y-1},{x:p.x+6,y:p.y-3},T.accent+'65');line(g,{x:p.x+3,y:p.y+3},{x:p.x+10,y:p.y+2},'#d8e9d23a');
      }else if(['forest','autumn','garden','ruins'].includes(T.biome))for(let j=0;j<7;j++){const a=noise(i,j)*6.28;poly(g,[{x:p.x+Math.cos(a)*10,y:p.y+Math.sin(a)*5},{x:p.x+Math.cos(a)*10+3,y:p.y+Math.sin(a)*5-2},{x:p.x+Math.cos(a)*10+5,y:p.y+Math.sin(a)*5+1}],j%2?T.foliage:T.accent+'99');}
      else{line(g,{x:p.x-7,y:p.y},{x:p.x,y:p.y+2},tint(T.ground,-28));line(g,{x:p.x,y:p.y+2},{x:p.x+3,y:p.y+6},tint(T.ground,-28));}
    }
    const jailRect=M.prison;
    tile(g,jailRect.x+.3,jailRect.y+.3,4.4,4.4,0,'#6d8483','#adc0a6');
    for(let x=jailRect.x+.5;x<jailRect.x+4.7;x+=.5)for(let y=jailRect.y+.5;y<jailRect.y+4.7;y+=.5)tile(g,x,y,.45,.45,0,(x+y)%1?'#627b7c':'#758b86','#526f74');
    tile(g,jailRect.x+1.25,jailRect.y,2.5,.32,1,'#c9b486');
    for(let i=0;i<5;i++)tile(g,jailRect.x+1.35+i*.5,jailRect.y,.18,.32,2,'#536b71');
    function masonry(c,at,lo,hi,z,side){
      for(let row=0;row<z;row+=7){const stagger=(Math.floor(row/7)%2)*.29;
        for(let u=lo-.58+stagger;u<hi;u+=.58){const l=Math.max(lo,u),r=Math.min(hi,u+.55);if(r<=l)continue;
          const top=Math.min(z,row+6),tone=-30-(side?18:0)+Math.round(noise(u,row)*18-9);
          poly(c,[at(l,row),at(r,row),at(r,top),at(l,top)],tint(T.stone,tone),'#3d45352b');
          line(c,at(l+.025,top),at(r,top),'#e6d4aa38');
          for(let j=0;j<3;j++){const q=at(l+(r-l)*noise(j,u),row+noise(j,row)*5);rect(c,q.x,q.y,1+j%2,1,j%2?'#e6d6b22b':'#3c42322b');}
          if(noise(u,row+3)>.85){const q=at(l,row+1);ellipse(c,q.x,q.y,2,1,'#65734766');}
        }
      }
      // Low relief supports and blind arches do not suggest an accessible doorway.
      if(z>50)for(let u=lo+.8;u<hi-.5;u+=1.8){
        const bottom=at(u,5),top=at(u,z-12);line(c,bottom,top,tint(T.stone,-46-(side?15:0)),5);line(c,{x:bottom.x-1,y:bottom.y},{x:top.x-1,y:top.y},tint(T.stone,-16),1);
      }
      for(let k=0;k<8;k++){
        const u=lo+noise(k,hi)*(hi-lo),drop=8+noise(k,lo)*z*.48;
        let previous=at(u,z-2);for(let t=0;t<drop;t+=4){const q=at(u+Math.sin(t*.3+k)*.05,z-t);line(c,previous,q,'#556244',1);ellipse(c,q.x-2,q.y,2.5,1.2,tint(T.foliage,-10+k%3*10));previous=q;}
      }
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
        for(let k=0;k<16;k++){const a=k/16,b=(k+1)/16;
          poly(g,[at(a,0),at(b,0),at(b,1),at(a,1)],tint(T.stone,k%2?2:-10),tint(T.stone,-35));
          line(g,at(a,.025),at(a,.975),T.accent+'88');
        }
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
      for(let x=0;x<p.w;x+=.5)for(let y=0;y<p.h;y+=.5)tile(g,p.x+x+.02,p.y+y+.02,.46,.46,z,tint(T.stone,Math.floor(noise(x+p.x,y+p.y)*22)-11),tint(T.stone,-28));
      for(const side of [false,true]){const len=side?p.h:p.w,at=(u,v)=>side?iso(p.x+p.w,p.y+u,v):iso(p.x+u,p.y+p.h,v);
        masonry(g,at,0,len,z,side);line(g,at(0,z),at(len,z),T.accent,2);
      }
      for(let i=0;i<110;i++){const q=iso(p.x+noise(i,p.x)*p.w,p.y+noise(i,p.y+8)*p.h,z+.2);rect(g,q.x,q.y,1+i%3,1,i%3?'#564f3929':'#7c82434f');}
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
    g.font='bold 9px monospace';g.textAlign='center';g.fillStyle='#c4c7ad';g.fillText('Q O R I   /   G U A R D I A S   Y   R U F I A N E S',W/2,17);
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
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(art,anchor.x-w/2,base-h,w,h);c.restore();
      // Furnished corners stay inside the same server collider. No new solid
      // object or civilian is placed on a traversable road or a ramp.
      if(kind==='building'){
        const detail=sceneryBank.get(scenery.themes[T.id].props[index%scenery.themes[T.id].props.length]);
        if(detail){const z=Math.min(26/detail.height,28/detail.width),p=iso(o.x+o.w*.78,o.y+o.h*.84);c.drawImage(detail,p.x-detail.width*z/2,p.y-detail.height*z,detail.width*z,detail.height*z);}
        if(entry.figure){const figure=sceneryBank.get(entry.figure);if(figure){const height=24,p=iso(o.x+o.w*.2,o.y+o.h*.82),width=figure.width/figure.height*height;c.drawImage(figure,p.x-width/2,p.y-height,width,height);}}
      }
      const flag=entry.banner&&sceneryBank.get(entry.banner);
      dressed.set(o,{entry,kind,w,h,anchor,base,flag});return true;
    }
    function obstacle(c,o,index){
      if(supplied(c,o,index))return;
      if(o.kind==='lava'){
        prism(c,o.x,o.y,o.w,o.h,7,'#634c4e','#3a303c','#2c2934');tile(c,o.x+.12,o.y+.12,o.w-.24,o.h-.24,8,'#bb6049');
        for(let i=0;i<30;i++){const x=o.x+.2+noise(i,5)*(o.w-.4),y=o.y+.2+noise(i,7)*(o.h-.4);tile(c,x,y,.12+noise(i,3)*.2,.13,9,i%3?'#f6b064':'#f6d98c');}return;
      }
      if(['forest','swamp','autumn'].includes(T.biome)&&o.kind==='garden'){ancientTree(c,o,T.biome==='swamp');return;}
      if(!classic&&buildingKinds.has(o.kind)){monument(c,o);return;}
      if(!classic&&o.kind==='garden'&&['ice','crystal','moon','volcano'].includes(T.biome)){monument(c,{...o,kind:'house',hz:25});return;}
      if(!classic&&o.kind==='car'){
        if(T.biome==='clockwork'){prism(c,o.x,o.y,o.w,o.h,20,T.roof,T.stone,tint(T.stone,-25));const p=iso(o.x+o.w*.5,o.y+o.h,26);gear(c,p.x,p.y,18);return;}
        if(['forest','swamp','autumn','garden'].includes(T.biome)){ancientTree(c,{...o,hz:30});return;}
        monument(c,{...o,kind:'house',hz:25});return;
      }
      if(buildingKinds.has(o.kind)){building(c,o);return;}
      if(o.kind==='garden'){
        prism(c,o.x,o.y,o.w,o.h,13,'#aaac87','#829483','#506d70');tile(c,o.x+.12,o.y+.12,o.w-.24,o.h-.24,14,'#384f4b');
        for(let i=0;i<o.w/.35;i++){const a=iso(o.x+i*.35,o.y+o.h),b=iso(o.x+i*.35,o.y+o.h,12);line(c,a,b,'#617c77');}
        for(let i=0;i<11;i++)shrub(c,o.x+.3+noise(i,o.x)*(o.w-.6),o.y+.25+noise(i,o.y)*(o.h-.5),18,i);
        if(paintedTree(c,o,Math.floor(o.x)%2?3:5))return;
        // A sculpted ornamental tree grows inside the existing solid planter.
        const tx=o.x+o.w*.54,ty=o.y+o.h*.43,p=iso(tx,ty);rect(c,p.x-3,p.y-54,6,40,'#3b4c46');rect(c,p.x-2,p.y-52,2,35,'#a6a07a');
        for(let k=0;k<5;k++){const dx=(noise(k,o.x)-.5)*o.w*.7,dy=(noise(k,o.y)-.5)*o.h*.8,top=52+noise(k,44)*27,q=iso(tx+dx,ty+dy,top);line(c,{x:p.x,y:p.y-33},q,'#625b3f',3);line(c,{x:p.x-1,y:p.y-33},{x:q.x-1,y:q.y},'#9c9063',1);shrub(c,tx+dx,ty+dy,top,k+o.x,true);}return;
      }
      if(o.kind==='bars'){
        prism(c,o.x,o.y,o.w,o.h,6,'#a2b4a2','#708d88','#4a6a75');
        const n=Math.ceil(Math.max(o.w,o.h)/.23),end=(i,z)=>iso(o.x+o.w*i/n,o.y+o.h*i/n,z);
        for(let i=0;i<=n;i++){const a=end(i,6),b=end(i,36);line(c,a,b,INK,3);line(c,{x:a.x+1,y:a.y},{x:b.x+1,y:b.y},'#90b6b6');poly(c,[{x:b.x-2,y:b.y+1},{x:b.x,y:b.y-4},{x:b.x+2,y:b.y+1}],'#bed0bc');}
        for(const z of [12,32]){line(c,end(0,z),end(n,z),'#203b4b',4);line(c,end(0,z+1),end(n,z+1),'#789a9f');}
        for(const t of [0,1]){const x=o.x+o.w*t,y=o.y+o.h*t;prism(c,x-.07,y-.07,.2,.2,39,'#c5c4a3','#607f83','#425e70');}
        return;
      }
      if(o.kind==='car'){
        // Parked Victorian carriage, exactly the former obstacle's footprint.
        prism(c,o.x,o.y,o.w,o.h,14,'#8a6d52','#4d3737','#342d37',8);
        prism(c,o.x+.35,o.y+.12,1.95,o.h-.24,43,'#6f5b62','#643e50','#402f43',15);
        prism(c,o.x+.26,o.y+.04,2.13,o.h-.08,47,'#464457','#a48c6d','#655266',43);
        const side={...o};face(c,side,false,.6,25,.65,13,'#e3c184',INK);face(c,side,false,1.39,25,.65,13,'#e3c184',INK);
        for(const u of [.6,1.39]){face(c,side,false,u+.07,27,.51,9,'#6c9c9f');face(c,side,false,u+.1,28,.08,8,'#d1d9b8');face(c,side,false,u,24,.65,2,'#efcf87');}
        face(c,side,false,1.32,16,.045,25,'#cfb17a');face(c,side,false,1.2,22,.1,2,'#ffe0a0');
        for(const u of [.45,2.5]){const p=iso(o.x+u,o.y+o.h,6);ellipse(c,p.x,p.y,11,13,INK);ellipse(c,p.x,p.y,9,11,'#bf9868');ellipse(c,p.x,p.y,7,9,'#493c40');
          for(let i=0;i<8;i++){const a=i*Math.PI/4;line(c,p,{x:p.x+Math.cos(a)*8,y:p.y+Math.sin(a)*10},'#c7a378');}ellipse(c,p.x,p.y,2,3,'#f1ce8b');}
        prism(c,o.x+2.4,o.y+.24,.45,o.h-.48,27,'#a5825a','#574040','#342f3b',24);
        lantern(c,o.x+2.35,o.y+o.h-.1,35);return;
      }
      if(o.kind==='bench'){
        for(const u of [.4,o.w-.5])prism(c,o.x+u,o.y,.15,o.h,13,'#576e71','#263d4b','#213546');
        for(let i=0;i<4;i++)prism(c,o.x,o.y+i*.24,o.w,.19,15,'#ceaa76','#a47958','#735e50',12);
        for(let z=23;z<=32;z+=5)prism(c,o.x,o.y+.04,o.w,.12,z,'#d5b183','#b28a62','#7e6954',z-3);return;
      }
      if(o.kind==='wall'){
        prism(c,o.x,o.y,o.w,o.h,23,'#a6b29b','#87968a','#5d787d');
        for(let z=1;z<22;z+=5)for(let x=0;x<o.w;x+=.55)face(c,o,false,x+(z%2)*.1,z,Math.min(.49,o.w-x),4,z%2?'#9ba78e':'#748a82');
        prism(c,o.x-.06,o.y-.06,o.w+.12,o.h+.12,26,'#c9c3a3','#a1ab93','#81988f',23);
        for(let u=0;u<o.w;u+=.75)prism(c,o.x+u,o.y,Math.min(.38,o.w-u),o.h,33,'#c8bd9f','#8c9182','#687b79',26);
        for(let i=0;i<4;i++)shrub(c,o.x+.25+i*.9,o.y+.45,28,i+20);return;
      }
      const crate=(x,y,w,h,z,base=0)=>{prism(c,x,y,w,h,z,'#c7a16b','#a58157','#755e4a',base);for(let u=.2;u<w;u+=.25){line(c,iso(x+u,y+h,base+1),iso(x+u,y+h,z),'#675641');tile(c,x+u,y,.025,h,z+1,'#e1bc7d');}for(const v of [base+3,z-3])line(c,iso(x,y+h,v),iso(x+w,y+h,v),'#e1b87b',2);line(c,iso(x+.08,y+h,base+4),iso(x+w-.08,y+h,z-4),'#d6b17c',3);};
      crate(o.x,o.y,o.w,o.h,18);crate(o.x+.15,o.y+.1,1.05,.9,35,18);crate(o.x+1.15,o.y+.6,.7,.8,29,18);
      const barrel=iso(o.x+.4,o.y+o.h-.2,21);ellipse(c,barrel.x,barrel.y+6,10,6,'#503d36');rect(c,barrel.x-10,barrel.y-10,20,16,'#986e49');ellipse(c,barrel.x,barrel.y-10,10,5,'#c59a62');for(const h of [-6,2]){rect(c,barrel.x-10,barrel.y+h,20,2,'#41454a');rect(c,barrel.x-8,barrel.y+h,6,1,'#aeb0a0');}line(c,{x:barrel.x-2,y:barrel.y-8},{x:barrel.x-2,y:barrel.y+5},'#654a38');
      const p=iso(o.x+.6,o.y+o.h,11);rect(c,p.x-4,p.y-5,9,7,'#e1cca0');rect(c,p.x-2,p.y-3,5,1,'#6a7565');
    }
    const cached=M.obstacles.map((o,index)=>{
      const corners=[iso(o.x,o.y),iso(o.x+o.w,o.y),iso(o.x,o.y+o.h),iso(o.x+o.w,o.y+o.h)];
      const x=Math.floor(Math.min(...corners.map(p=>p.x))-30),y=Math.floor(Math.min(...corners.map(p=>p.y))-o.hz-250-(o.z||0)*24),w=Math.ceil((o.w+o.h)*20+60),h=Math.ceil((o.w+o.h)*10+o.hz+290);
      // Bake directly into the prop's small bounds. A world-sized temporary
      // canvas per object made scene changes need hundreds of MB transiently.
      const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const sc=sprite.getContext('2d');sc.translate(-x,-y-(o.z||0)*24);obstacle(sc,o,index);if(!dressed.has(o))patina(sc,o);sc.setTransform(1,0,0,1,0,0);
      if(!dressed.has(o))grain(sprite,Math.floor(o.x*137+o.y*733)+1);
      const mask=sprite.getContext('2d').getImageData(0,0,w,h).data;
      return {o,sprite,x,y,w,h,mask,bounds:{x0:o.x,x1:o.x+o.w,y0:o.y,y1:o.y+o.h,z0:(o.z||0)*24,z1:(o.z||0)*24+(dressed.get(o)?.h||o.hz+80)},sort:o.x+o.y+o.w+o.h-.3};
    });
    // Frame-efficient set dressing: flat mosaics, crop beds and fallen petals
    // cannot obstruct movement. Never paint them across raised routes or prison.
    const theme=scenery?.themes[T.id];
    if(theme&&sceneryBank?.version){
      for(const [index,o] of M.obstacles.entries()){
        if(['bars','lava'].includes(o.kind)||(o.z||0)>0)continue;
        const p=iso(o.x+o.w*.5,o.y+o.h*.5);
        // Moss, gravel and leaf litter connect foundations to the terrain.
        for(let k=0;k<14;k++){
          const a=k*Math.PI*2/14,wx=o.x+o.w*.5+Math.cos(a)*(o.w*.5+.28),wy=o.y+o.h*.5+Math.sin(a)*(o.h*.5+.28);
          if(C.elevation(wx,wy,M)!==0||M.ramps.some(r=>wx>=r.x&&wx<=r.x+r.w&&wy>=r.y&&wy<=r.y+r.h))continue;
          const q=iso(wx,wy);ellipse(g,q.x,q.y,2+noise(index,k)*3,1,T.biome==='ice'?'#e5f1ef99':T.foliage+'65');
          if(['garden','autumn','forest'].includes(T.biome)){rect(g,q.x,q.y-1,2,1,k%3?T.accent:T.foliage);}
        }
      }
      const floorId=['desert','market','cloud','moon'].includes(T.biome)?'mosaic':T.biome==='autumn'?'crops':null;
      const floorArt=floorId&&sceneryBank.get(floorId);
      if(floorArt)for(const p of M.platforms){const q=iso(p.x+p.w/2,p.y+p.h/2,p.z*24);g.save();g.globalAlpha=.5;g.drawImage(floorArt,q.x-45,q.y-22,90,45);g.restore();}
    }
    // Raised walking surfaces must participate in occlusion too. Baking them
    // only into the background makes ground actors appear on top of a terrace.
    const landings=M.platforms.map(p=>{
      const z=p.z*24,points=[iso(p.x,p.y,z),iso(p.x+p.w,p.y,z),iso(p.x+p.w,p.y+p.h,z),iso(p.x,p.y+p.h,z)];
      const x=Math.floor(Math.min(...points.map(q=>q.x)))-1,y=Math.floor(Math.min(...points.map(q=>q.y)))-1,w=Math.ceil((p.w+p.h)*20)+2,h=Math.ceil((p.w+p.h)*10)+2;
      const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;const c=sprite.getContext('2d');c.translate(-x,-y);poly(c,points);c.clip();c.drawImage(ground,0,0);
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
      if(follow){const p=iso(me.x,me.y,25+(me.z??C.elevation(me.x,me.y,M))*24),h=Math.min(H,root.innerWidth<=760?Math.max(560,height*1.2):Math.max(680,height*1.05)),w=Math.min(W,h*width/height),target={x:Math.max(0,Math.min(W-w,p.x-w/2)),y:Math.max(0,Math.min(H-h,p.y-h/2))};
        const elapsed=cameraAt===null?16:Math.max(0,Math.min(100,time-cameraAt)),followBlend=1-Math.exp(-elapsed/85);cameraAt=time;
        if(!camera||camera.id!==ownId||reduced||Math.hypot(camera.x-target.x,camera.y-target.y)>180)camera={...target,id:ownId};else{camera.x+=(target.x-camera.x)*followBlend;camera.y+=(target.y-camera.y)*followBlend;}
        sourceW=Math.ceil(w);sourceH=Math.ceil(h);
      }else{camera=null;cameraAt=null;}
      const cameraX=camera?Math.round(camera.x):0,cameraY=camera?Math.round(camera.y):0;
      if(scene.width!==sourceW||scene.height!==sourceH){scene.width=sourceW;scene.height=sourceH;}
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,sourceW,sourceH);ctx.imageSmoothingEnabled=false;ctx.translate(-cameraX,-cameraY);
      ctx.drawImage(ground,cameraX,cameraY,sourceW,sourceH,cameraX,cameraY,sourceW,sourceH);
      terrainMotion(clock);
      for(const pair of state?.portals||[])for(const end of ['a','b']){
        const at=pair[end],q=iso(at.x,at.y,(at.z||0)*24),left=Math.max(0,Math.ceil((pair.ready_at-state.server_now)/1000)),color=left?'#778693':'#89f0e5';
        ellipse(ctx,q.x,q.y,24,12,'#132935dd');ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(q.x,q.y,22,11,0,0,Math.PI*2);ctx.stroke();
        for(let i=0;i<8;i++){const a=i*Math.PI/4+(left?0:clock/1500);const x=q.x+Math.cos(a)*17,y=q.y+Math.sin(a)*8;rect(ctx,x-1,y-2,3,4,color);if(!left&&!reduced)line(ctx,{x,y},{x,y:y-9-(Math.sin(clock/300+i)+1)*8},'#89f0e544');}

      }
      const objects=depthOrder([...cached,...retaining,...lamps,...landings,...players.map(p=>{const z=(p.z??C.elevation(p.x,p.y,M))*24,q=iso(p.x,p.y,z);return {p,sort:p.x+p.y,x:q.x-18,y:q.y-58,w:36,h:70,bounds:{x0:p.x-.28,x1:p.x+.28,y0:p.y-.28,y1:p.y+.28,z0:z,z1:z+50}};})]);
      const actorOrder=new Map(objects.flatMap((item,i)=>item.p?[[item.p.id,i]]:[]));let drawIndex=-1;
      for(const item of objects){drawIndex++;
        if(item.sprite&&(item.x+item.w<cameraX||item.x>cameraX+sourceW||item.y+item.h<cameraY||item.y>cameraY+sourceH))continue;
        if(item.lamp){const {x,y,z}=item.lamp,p=iso(x,y);ellipse(ctx,p.x,p.y,5,3,'#151d29');line(ctx,p,iso(x,y,z),'#222b35',4);line(ctx,{x:p.x+1,y:p.y-3},iso(x+.05,y,z-10),'#8d8b78');lantern(ctx,x,y,z);continue;}
        if(item.p){const p=item.p,pos=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24),own=p.id===ownId;
          if(own){ellipse(ctx,pos.x,pos.y,12,6,'#ffe6a029');ctx.strokeStyle='#ffe4a2';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(pos.x,pos.y,11,5,0,0,Math.PI*2);ctx.stroke();}
          if(p.moving&&!p.captured&&!reduced){const vx=(p.dx||0)-(p.dy||0),vy=((p.dx||0)+(p.dy||0))*.5;for(let i=0;i<5;i++){const d=(clock/180+i*.7)%3;ctx.globalAlpha=(1-d/3)*.3;ellipse(ctx,pos.x-vx*(5+d*5)+(i%2?3:-3),pos.y-vy*(5+d*5)-d,1+d,1+d*.3,T.biome==='ice'?'#e2f6ef':T.stone);}ctx.globalAlpha=1;}
          cachedActor(p,pos.x,pos.y,clock);
          // On a rear approach the landing can cover the avatar's lower body.
          // Reapply that small terrain fragment, retaining a faint silhouette;
          // otherwise feet appear to float on the upper floor halfway up the ramp.
          const rear=M.ramps.find(r=>r.from===0&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h&&(p.z??C.elevation(p.x,p.y,M))<r.to-.01);
          if(rear){const deck=M.platforms.find(d=>d.id===rear.platform),z=deck.z*24;
            ctx.save();ctx.beginPath();ctx.rect(pos.x-17,pos.y-59,34,65);ctx.clip();
            poly(ctx,[iso(deck.x,deck.y,z),iso(deck.x+deck.w,deck.y,z),iso(deck.x+deck.w,deck.y,0),iso(deck.x+deck.w,deck.y+deck.h,0),iso(deck.x,deck.y+deck.h,0),iso(deck.x,deck.y+deck.h,z)]);ctx.clip();
            ctx.globalAlpha=.85;ctx.drawImage(ground,0,0);ctx.restore();
          }
        }else{
          const {o,sprite,x,y}=item;
          const hidden=!item.landing&&players.some(p=>{
            if(actorOrder.get(p.id)>=drawIndex)return false;
            const a=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24);
            return [[0,-44],[0,-25],[-7,-25],[7,-25]].some(([dx,dy])=>{
              const mx=Math.round(a.x+dx-x),my=Math.round(a.y+dy-y);
              return mx>=0&&my>=0&&mx<item.w&&my<item.h&&item.mask[(my*item.w+mx)*4+3]>180;
            });
          });
          ctx.globalAlpha=hidden?.34:1;
          if(o&&!item.retaining&&((dressed.get(o)?.kind==='tree')||(!dressed.has(o)&&nature&&(buildingKinds.has(o.kind)||o.kind==='garden')))&&!reduced){
            const split=Math.max(0,Math.min(item.h,Math.round(iso(o.x+o.w*.5,o.y+o.h*.5,53).y-y))),sway=Math.round(Math.sin(clock/1050+o.x)*1.5);
            ctx.drawImage(sprite,0,split,item.w,item.h-split,x,y+split,item.w,item.h-split);if(split>0)ctx.drawImage(sprite,0,0,item.w,split,x+sway,y,item.w,split);
          }else ctx.drawImage(sprite,x,y);
          if(o){ctx.save();ctx.translate(0,-(o.z||0)*24);const decor=dressed.get(o);
            if(!decor)ornament(o,clock,reduced);
            else{
              const {anchor,base,w,h,flag,entry}=decor;
              if(flag){const fh=Math.min(27,h*.28),fw=flag.width/flag.height*fh;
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
        rect(ctx,px+Math.sin(clock/1700+i)*5,py,T.biome==='autumn'?3:2,2,T.accent+'77');
      }
      // Blue moths gather only over the planters, a small enchanted detail away from routes.
      for(const o of green)for(let i=0;i<3;i++){
        const p=iso(o.x+.6+i*.7,o.y+.5,36+i*8),a=clock/1400+i*2;
        rect(ctx,p.x+Math.sin(a)*8,p.y+Math.cos(a)*4,2,2,'#c4edd0');
        if(!reduced)rect(ctx,p.x+Math.sin(a)*8-2,p.y+Math.cos(a)*4+1,1,1,'#84bbb580');
      }
      for(const o of structures.filter(()=>classic||['volcano','harbor','clockwork'].includes(T.biome))){const p=T.biome==='volcano'?iso(o.x+o.w*.5,o.y+o.h*.5,o.hz+10):iso(o.x+.85,o.y+o.h/2,o.hz+82);
        for(let i=0;i<5;i++){const phase=(clock/1300+i*.5)%2.5;ellipse(ctx,p.x+phase*5+Math.sin(phase*2+o.x)*3,p.y-phase*13,3+phase*4,2+phase*2,T.biome==='volcano'?'#d9927029':'#c8d7d51a');}
      }
      if(['harbor','canal','swamp'].includes(T.biome)){
        ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);[iso(-.4,-.4),iso(M.width+.4,-.4),iso(M.width+.4,M.height+.4),iso(-.4,M.height+.4)].forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip('evenodd');
        for(let i=0;i<17;i++){const y=260+i*15,edge=100+Math.abs(y-360)*.28,w=12+noise(i,6)*35;line(ctx,{x:edge+Math.sin(clock/1400+i)*8,y},{x:edge+w+Math.sin(clock/1400+i)*8,y},T.accent+'26');line(ctx,{x:W-edge-w,y:y+6},{x:W-edge,y:y+6},T.accent+'22');}ctx.restore();
      }
      weather(clock);
      // Prison gateway sign is high enough to leave the opening unobstructed.
      for(const x of [jailRect.x+1.1,jailRect.x+3.9]){const p=iso(x,jailRect.y,0);line(ctx,p,iso(x,jailRect.y,47),'#355161',3);lantern(ctx,x,jailRect.y,43);}
      const jail=iso(jailRect.x+2.5,jailRect.y,55);label(ctx,'PRISIÓN · RESCATE',jail.x,jail.y,T.accent,9);
      for(const e of state?.events||[]){const age=state.server_now-e.at;if(!['capture','rescue','portal'].includes(e.type)||age<0||age>1000)continue;const p=iso(e.x,e.y,21+(e.z||0)*24),t=reduced?.4:age/1000,col=e.type==='rescue'?'#9fe6bf':'#ffdc93',person=players.find(q=>q.id===e.player);ctx.globalAlpha=reduced?.75:1-t;
        const ring=(at,r)=>{ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(at.x,at.y,r,r*.45,0,0,Math.PI*2);ctx.stroke();};
        ring({x:p.x,y:p.y+20},12+t*37);
        if(!reduced){for(let i=0;i<12;i++){const a=i*Math.PI/6,r=10+t*38;poly(ctx,[{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r*.6},{x:p.x+Math.cos(a)*(r+5),y:p.y+Math.sin(a)*(r+5)*.6-3},{x:p.x+Math.cos(a)*r+2,y:p.y+Math.sin(a)*r*.6+3}],col);}
          if(e.type==='capture'&&person){ctx.globalAlpha=(1-t)*.23;actor(ctx,{...person,captured:true,moving:false},p.x,p.y+21-t*9,clock,1.12);ctx.globalAlpha=1-t;const cell=iso(person.x,person.y);ring(cell,9+t*18);for(let i=0;i<6;i++)rect(ctx,cell.x+Math.cos(i)*17,cell.y-t*44-noise(i,1)*12,2,4,person.color);}
          if(e.type==='rescue')for(const d of [-1,1])for(let i=0;i<3;i++)line(ctx,{x:p.x+d*(9+t*20+i*5),y:p.y-i*5-t*12},{x:p.x+d*(13+t*20+i*5),y:p.y-i*5-t*12+4},'#e3eccb',2);
        }
        label(ctx,e.type==='portal'?'¡PORTAL!':e.type==='rescue'?'¡LIBRE!':'¡CAPTURADO!',p.x,p.y-30-t*15,col,10);ctx.globalAlpha=1;
      }
      for(const pair of state?.portals||[])for(const end of ['a','b']){const at=pair[end],q=iso(at.x,at.y,(at.z||0)*24),left=Math.max(0,Math.ceil((pair.ready_at-state.server_now)/1000));label(ctx,left?'PORTAL · '+left+' s':'PORTAL · ENTRA',q.x,q.y+26,left?'#a9b4bc':'#89f0e5',9);}
      // Labels are a final pass: architecture never hides a player's identity.
      const nameplates=[];
      for(const p of players){const pos=iso(p.x,p.y,(p.z??C.elevation(p.x,p.y,M))*24),own=p.id===ownId,text=(own?'TÚ · ':'')+String(p.name||'').slice(0,12)+((p.z||0)>.18?' ↑':'');ctx.font='bold 10px monospace';const width=ctx.measureText(text).width+12;
        let y=pos.y-66;
        for(let attempt=0;attempt<8&&nameplates.some(n=>Math.abs(n.x-pos.x)<(n.w+width)/2+3&&Math.abs(n.y-y)<18);attempt++)y-=18;
        nameplates.push({x:pos.x,y,w:width});if(y<pos.y-66)line(ctx,{x:pos.x,y:y+5},{x:pos.x,y:pos.y-58},'#bdc5af66');
        label(ctx,text,pos.x,y,p.color,10);
        if(own){const lift=Math.sin(clock/220)*2;poly(ctx,[{x:pos.x-5,y:y-21+lift},{x:pos.x+5,y:y-21+lift},{x:pos.x,y:y-14+lift}],'#ffe2a1',INK);}
        if(p.captured)label(ctx,'PRESO',pos.x,pos.y+15,'#d9c8a4',8);
      }
      ctx.textAlign='left';ctx.font='9px monospace';ctx.fillStyle='#c0baa9';ctx.fillText('CASCO · GUARDIA     ANTIFAZ · RUFIÁN',35,H-24);ctx.textAlign='right';ctx.fillStyle=T.accent;ctx.fillText(T.name.toUpperCase()+' / QORI',W-35,H-24);
      // Fine filtering happens once when baking the painted props. Keep the frame
      // blit sharp and inexpensive; high-quality resampling here penalizes every frame.
      output.imageSmoothingEnabled=false;output.fillStyle='#142c3e';output.fillRect(0,0,canvas.width,canvas.height);
      if(follow){const w=sourceW,h=sourceH;
        output.drawImage(scene,0,0,sourceW,sourceH,0,0,canvas.width,canvas.height);
        // Compact navigation overlay, with the current camera rectangle and team colors.
        const mw=width<=760?116:180,mh=mw*M.height/M.width,mx=width-mw-14,my=height-mh-20;
        output.save();output.scale(dpr,dpr);rect(output,mx-6,my-20,mw+12,mh+27,'#101b29ed');
        output.strokeStyle=T.accent+'77';output.strokeRect(mx-6,my-20,mw+12,mh+27);
        const mini=(x,y)=>({x:mx+x/M.width*mw,y:my+y/M.height*mh});
        for(const p of M.platforms){const q=mini(p.x,p.y);rect(output,q.x,q.y,p.w/M.width*mw,p.h/M.height*mh,T.roof);}
        for(const r of M.ramps){const q=mini(r.x,r.y);rect(output,q.x,q.y,r.w/M.width*mw,r.h/M.height*mh,T.accent+'aa');}
        for(const o of M.obstacles){const q=mini(o.x,o.y);rect(output,q.x,q.y,Math.max(1,o.w/M.width*mw),Math.max(1,o.h/M.height*mh),T.stone+'80');}
        const jailPoint=mini(jailRect.x,jailRect.y);output.strokeStyle='#e5c586';output.strokeRect(jailPoint.x,jailPoint.y,5/M.width*mw,5/M.height*mh);
        for(const p of players){const q=mini(p.x,p.y);ellipse(output,q.x,q.y,p.id===ownId?3:2,p.id===ownId?3:2,p.color);if(p.id===ownId){output.strokeStyle='#ffffff';output.beginPath();output.arc(q.x,q.y,5,0,Math.PI*2);output.stroke();}}
        const unproject=(px,py)=>{const u=(px-90-M.height*20)/20,v=(py-150)/10;return mini((u+v)/2,(v-u)/2);};
        output.save();output.beginPath();output.rect(mx,my,mw,mh);output.clip();poly(output,[unproject(camera.x,camera.y),unproject(camera.x+w,camera.y),unproject(camera.x+w,camera.y+h),unproject(camera.x,camera.y+h)],null,'#f5dfb77f');output.restore();
        output.textAlign='left';output.font='bold 9px monospace';output.fillStyle=T.accent;output.fillText((state?.spectator?'SIGUES · ':'TÚ · ')+(me.captured?'PRISIÓN':(me.z||0)>.1?'PISO ALTO':'CALLE'),mx,my-7);output.restore();
      }else{camera=null;cameraAt=null;const scale=Math.min(canvas.width/W,canvas.height/H),w=W*scale,h=H*scale;output.drawImage(scene,(canvas.width-w)/2,(canvas.height-h)/2,w,h);}
    }
    return {draw,iso,dispose(){
      for(const surface of [scene,ground,atlas,...cached.map(p=>p.sprite),...retaining.map(p=>p.sprite),...landings.map(p=>p.sprite)]){surface.width=1;surface.height=1;}
      for(const item of cached.concat(retaining,landings))item.mask=null;dressed.clear();poses.clear();
    }};
  }
  function create(canvas){
    ensureAtlas();
    let current='burgo',layout=4,painted=atlasReady,sceneryVersion=sceneryBank?.version||0,scene=createScene(canvas,current);
    return {iso:(...args)=>scene.iso(...args),draw(state,own,time,overview){const next=C.world(state?.scenario_id).id,revision=state?.layout_revision??(state?.id||state?.round_id?2:4);if(next!==current||layout!==revision||painted!==atlasReady||sceneryVersion!==(sceneryBank?.version||0)){current=next;layout=revision;painted=atlasReady;sceneryVersion=sceneryBank?.version||0;scene.dispose();scene=createScene(canvas,next,revision);}scene.draw(state,own,time,overview);},dispose:()=>scene.dispose()};
  }
  root.QoriChaseView={create,portrait,sprite:actor,depthOrder};
})(globalThis);

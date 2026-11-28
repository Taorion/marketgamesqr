/* Qori · Barrio del Farol. Original simulation; world units never depend on pixels. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object') module.exports = api; else root.QoriChaseCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = 2;
  const COLORS = ['#ffcb52','#56c9ff','#f276a6','#9fe078','#bb9bff','#ff9257','#52dfca','#f0eef9'];
  const CONFIG = Object.freeze({ duration_seconds: 180, countdown_ms: 3000, radius: .28,
    police_speed: 3.25, thief_speed: 3.05, step_ms: 25, input_lease_ms: 650,
    disconnected_ms: 10000, abandon_ms: 30000, lobby_ms: 1800000, finished_ms: 300000 });
  const OLD_MAP = { width: 26, height: 22, name: 'Barrio del Farol',
    obstacles: [
      {x:4,y:4,w:4,h:3,hz:64,kind:'cafe'}, {x:12,y:3,w:4,h:3,hz:72,kind:'shop'},
      {x:20,y:3,w:3,h:2,hz:24,kind:'car'}, {x:3,y:11,w:3,h:2,hz:22,kind:'garden'},
      {x:9,y:9,w:3,h:4,hz:60,kind:'house'}, {x:16,y:9,w:4,h:1,hz:24,kind:'wall'},
      {x:17,y:12,w:2,h:2,hz:22,kind:'crates'}, {x:5,y:17,w:4,h:1,hz:16,kind:'bench'},
      {x:12,y:17,w:3,h:2,hz:24,kind:'garden'},
      {x:20,y:16,w:.3,h:5,hz:34,kind:'bars'}, {x:20,y:20.7,w:5,h:.3,hz:34,kind:'bars'},
      {x:24.7,y:16,w:.3,h:5,hz:34,kind:'bars'},
      {x:20,y:16,w:1.2,h:.3,hz:34,kind:'bars'}, {x:23.8,y:16,w:1.2,h:.3,hz:34,kind:'bars'}],
    prison: {x:20,y:16,w:5,h:5},
    cells: [{x:21.2,y:18},{x:23.5,y:18},{x:21.2,y:19.8},{x:23.5,y:19.8},{x:22.35,y:17.2},{x:22.35,y:18.5},{x:22.35,y:20}],
    police: [{x:2,y:3},{x:2,y:5},{x:2,y:7},{x:2,y:9},{x:1,y:11},{x:1,y:13},{x:1,y:15}],
    thieves: [{x:23,y:8},{x:24,y:10},{x:23,y:12},{x:24,y:14},{x:24.2,y:6},{x:24.2,y:8},{x:24.2,y:12}]
  };
  // A room stores only a catalog ID. Geometry is shared verbatim by server and renderer.
  const WORLDS = [
    ['burgo','Burgo del Farol','borough','Callejones Tudor, carruajes y luz de gas.','#282c40','#68757b','#d3b99e','#685b79','#63856b','#e8c888'],
    ['volcan','Caldera del Dragón','volcano','Basalto, cráteres y ríos de lava fuera de las rutas.','#361d2e','#665459','#a16c59','#773f46','#78504b','#ffad62'],
    ['bosque','Bosque de las Luciérnagas','forest','Árboles gigantes, hongos y senderos encantados.','#122e32','#698074','#aa9973','#42685b','#6baf88','#b7f0b3'],
    ['hielo','Puerto de Escarcha','ice','Glaciares, cristales y auroras sobre la nieve.','#26365d','#b9d5df','#e2e8df','#6b9cac','#a2ccdb','#a8f0f4'],
    ['castillo','Castillo de la Corona','castle','Torres almenadas, patios y estandartes reales.','#2e293f','#8c8e94','#b2ad9f','#675a7a','#778d72','#edce83'],
    ['victoriano','Calle de la Bruma','victorian','Ladrillo inglés, ventanales y chimeneas en la niebla.','#303640','#7d8180','#bc8c77','#52616b','#839781','#e8c38e'],
    ['puerto','Muelles del Corsario','harbor','Almacenes, velas y madera junto al mar.','#183d4d','#969582','#c1a17b','#557c88','#7fa897','#edd593'],
    ['desierto','Oasis de los Astrónomos','desert','Cúpulas, obeliscos y arenisca bajo las estrellas.','#493546','#cfaf7d','#e3c295','#537e84','#8fa876','#ffd999'],
    ['pantano','Pantano de los Susurros','swamp','Sauces, raíces y refugios sobre aguas verdes.','#1e3438','#6c8072','#a39372','#52675c','#769770','#c1e598'],
    ['cementerio','Jardín de las Ánimas','graveyard','Mausoleos góticos, cipreses y faroles violetas.','#28243e','#7b7d8d','#a4a0b1','#635772','#6d7e86','#cdb4ef'],
    ['nubes','Ciudad sobre las Nubes','cloud','Torres celestes sobre una isla suspendida.','#5d7b9c','#c5cfcb','#e9dbba','#718aa0','#9cb8b0','#fff0b5'],
    ['cristal','Gruta de Amatista','crystal','Geodas gigantes y vetas de luz en la roca.','#302240','#7c6e8e','#b5a0ce','#795ba5','#a780b8','#e4b9fb'],
    ['reloj','Distrito del Relojero','clockwork','Engranajes de latón, talleres y relojes enormes.','#302d39','#938678','#b3946d','#5b6d72','#88967b','#ffda87'],
    ['mercado','Bazar de las Mil Lunas','market','Pabellones, alfombras y puestos de colores.','#35324d','#b4a28d','#d8ba98','#9e607d','#7da08b','#f1d08d'],
    ['biblioteca','Archivo de los Arcanos','library','Torres de libros, atriles y ventanas de observatorio.','#292942','#8a8394','#c3ac92','#655a87','#858da0','#dfc6ff'],
    ['ruinas','Ruinas del Primer Reino','ruins','Columnas partidas, arcos antiguos y musgo.','#233a40','#939b87','#bcbd9a','#6e8a80','#86a379','#e7d4a0'],
    ['otono','Aldea del Otoño Eterno','autumn','Molinos, robles cobrizos y hojas doradas.','#43323b','#aa967a','#d8ba91','#8b675c','#c48c55','#ffe0a0'],
    ['canales','Canales de Medianoche','canal','Palacios estrechos, canales y góndolas.','#203445','#879ba0','#c7b299','#5e7d8a','#7aa39a','#edd8a2'],
    ['jardin','Jardines de la Reina','garden','Invernaderos, fuentes y rosales monumentales.','#263a3d','#aaa994','#dbcfac','#618d87','#80a278','#f5c2ce'],
    ['luna','Santuario de la Luna','moon','Santuarios de jade, menhires y constelaciones.','#1e2541','#8995ac','#c6cfcd','#678c99','#8baeb0','#cde5ff']
  ].map(([id,name,biome,description,sky,ground,stone,roof,foliage,accent])=>({id,name,biome,description,sky,ground,stone,roof,foliage,accent}));

  // Authored districts: different circulation patterns, dimensions and elevated routes.
  // Coordinates are simulation metres; z is height in metres (24 px in the renderer).
  const BLUEPRINTS = [
    ['burgo',58,46,[[32,7,11,7,'x',3],[7,31,12,6,'y',2],[35,30,10,8,'x',4]],[[31,19],[46,9],[25,31],[17,25]]],
    ['volcan',60,48,[[8,8,12,8,'y',4],[31,18,14,7,'x',3],[12,34,10,7,'x',2]],[[27,4],[44,5],[5,22],[26,34],[46,32]]],
    ['bosque',56,50,[[8,9,9,10,'x',2],[30,9,12,6,'y',3],[25,32,14,8,'x',4]],[[20,5],[5,29],[17,23],[39,24],[44,35]]],
    ['hielo',64,44,[[11,7,15,6,'x',2],[38,8,9,10,'y',4],[23,28,16,7,'x',3]],[[5,20],[27,17],[47,25],[8,33]]],
    ['castillo',58,50,[[7,10,10,12,'y',3],[35,9,12,8,'y',4],[20,33,15,7,'x',3]],[[22,5],[22,17],[7,29],[39,31]]],
    ['victoriano',64,46,[[9,8,16,6,'x',3],[39,8,10,10,'y',2],[29,30,15,7,'x',4]],[[5,23],[24,19],[47,25],[10,33]]],
    ['puerto',64,48,[[7,9,20,6,'y',2],[38,9,10,15,'x',3],[17,33,23,5,'y',2]],[[29,4],[5,23],[27,22],[44,33]]],
    ['desierto',60,50,[[9,10,12,9,'x',3],[34,8,11,7,'y',4],[26,33,15,8,'x',2]],[[25,5],[5,28],[23,23],[44,25],[11,38]]],
    ['pantano',56,52,[[8,8,8,16,'x',2],[30,8,13,6,'y',2],[27,32,9,12,'x',3]],[[20,4],[22,20],[5,32],[40,23],[15,42]]],
    ['cementerio',60,48,[[8,10,12,6,'y',2],[33,8,12,10,'x',3],[18,31,18,7,'y',4]],[[23,5],[5,23],[22,20],[42,29]]],
    ['nubes',64,50,[[9,8,14,9,'x',4],[36,8,14,8,'y',3],[26,32,15,9,'x',4]],[[25,4],[5,27],[25,21],[47,25],[11,37]]],
    ['cristal',58,48,[[8,8,10,13,'y',3],[32,10,13,6,'x',4],[24,31,12,8,'y',2]],[[22,4],[20,23],[4,31],[41,29]]],
    ['reloj',64,48,[[9,8,13,9,'y',3],[37,10,12,8,'x',4],[23,32,16,7,'x',2]],[[25,5],[6,25],[26,22],[46,29],[11,37]]],
    ['mercado',60,46,[[7,8,15,6,'x',2],[35,8,11,10,'y',3],[25,29,15,8,'x',2]],[[25,4],[5,22],[22,18],[44,26],[10,34]]],
    ['biblioteca',64,50,[[10,9,10,11,'y',4],[34,8,16,6,'x',3],[25,33,16,8,'y',4]],[[24,4],[5,30],[25,22],[45,25],[12,40]]],
    ['ruinas',58,50,[[8,8,11,8,'x',2],[33,9,10,13,'y',4],[21,33,16,7,'x',3]],[[22,5],[5,25],[21,21],[40,32],[10,39]]],
    ['otono',62,48,[[9,9,12,7,'y',2],[35,10,14,7,'x',3],[23,31,14,8,'y',2]],[[24,4],[5,24],[24,21],[44,28],[10,36]]],
    ['canales',64,50,[[7,9,19,5,'y',2],[38,8,8,16,'x',3],[20,34,23,5,'y',2]],[[28,4],[6,23],[25,23],[48,30],[10,39]]],
    ['jardin',60,50,[[8,9,12,8,'x',2],[34,9,12,8,'x',2],[20,32,20,8,'y',3]],[[24,4],[5,26],[24,21],[43,27],[10,39]]],
    ['luna',64,52,[[10,8,12,10,'y',4],[38,9,12,8,'x',3],[26,34,16,8,'x',4]],[[25,5],[6,26],[26,23],[46,28],[12,40]]]
  ];
  const overlap=(a,b,pad=0)=>a.x+a.w>b.x-pad&&a.x<b.x+b.w+pad&&a.y+a.h>b.y-pad&&a.y<b.y+b.h+pad;
  const inside=(x,y,o)=>x>=o.x&&y>=o.y&&x<=o.x+o.w&&y<=o.y+o.h;
  const TERRACE_NAMES={burgo:['Azotea de los Faroles','Paseo de los Tejedores','Mirador Real'],volcan:['Balcón del Cráter','Dique de Obsidiana','Altar de Ceniza'],bosque:['Raíces del Gigante','Jardín de Luciérnagas','Mirador del Roble'],hielo:['Cornisa Azul','Bastión de Hielo','Paso de la Aurora'],castillo:['Muralla Oeste','Torre de la Corona','Patio de Armas'],biblioteca:['Galería del Saber','Archivo Alto','Observatorio'],canales:['Dársena del Alba','Paseo de las Góndolas','Balcón de Medianoche']};
  function buildMap(spec,index){
    const [id,width,height,decks,districts]=spec,world=WORLDS[index];
    const platforms=decks.map(([x,y,w,h,axis,z],i)=>({x,y,w,h,axis,z,id:'terrace-'+i,name:(TERRACE_NAMES[id]||['Terraza del Alba','Paseo Alto','Mirador de las Estrellas'])[i]}));
    const ramps=platforms.flatMap(p=>[-1,1].map(sign=>p.axis==='x'
      ?{x:sign<0?p.x-4:p.x+p.w,y:p.y+p.h/2-1.5,w:4,h:3,axis:'x',from:sign<0?0:p.z,to:sign<0?p.z:0,platform:p.id}
      :{x:p.x+p.w/2-1.5,y:sign<0?p.y-4:p.y+p.h,w:3,h:4,axis:'y',from:sign<0?0:p.z,to:sign<0?p.z:0,platform:p.id}));
    const prison=id==='burgo'?{...OLD_MAP.prison}:{x:width-8,y:height-8,w:5,h:5};
    const shift=p=>({x:p.x-20+prison.x,y:p.y-16+prison.y});
    const cells=OLD_MAP.cells.map(shift),police=OLD_MAP.police.map(p=>({...p})),thieves=Array.from({length:7},(_,i)=>({x:width-3-(i%2)*1.5,y:height/2-6+i*1.5}));
    const obstacles=id==='burgo'?OLD_MAP.obstacles.slice(0,9).map(o=>({...o})):[];
    const bars=OLD_MAP.obstacles.slice(9).map(o=>({...o,...shift(o)}));
    const reserved=[...platforms,...ramps,{x:prison.x-1,y:prison.y-2,w:7,h:8},...police.concat(thieves).map(p=>({x:p.x-.7,y:p.y-.7,w:1.4,h:1.4}))];
    const add=o=>{if(o.x<3||o.y<2||o.x+o.w>width-3||o.y+o.h>height-3||reserved.some(a=>overlap(o,a,1.2))||obstacles.some(a=>overlap(o,a,1.8)))return;obstacles.push(o);};
    const shape=(kind,x,y,w,h,hz=48)=>({kind,x,y,w,h,hz});
    // The block shapes are intentional: avenues, circular groves, cloisters, stalls,
    // staggered shelves and broken bastions produce different interception routes.
    for(const [x,y] of districts){
      if(['forest','swamp','autumn'].includes(world.biome))for(const [a,b]of [[0,0],[4,-1],[7,2],[1,5],[6,6]])add(shape('garden',x+a,y+b,1.8,1.8,55));
      else if(['castle','ruins','graveyard'].includes(world.biome))for(const [kind,a,b,w,h]of [['house',0,0,2,2],['wall',4,0,4,1],['house',0,5,2,2],['wall',6,4,1,4]])add(shape(kind,x+a,y+b,w,h,kind==='house'?68:24));
      else if(['market','library'].includes(world.biome))for(let k=0;k<3;k++){add(shape(k%2?'shop':'cafe',x+k*4,y+(k%2)*3,2.6,2,52));add(shape('crates',x+k*4,y+6,1.5,1.4,22));}
      else if(['volcano','ice','crystal','moon'].includes(world.biome))for(const [a,b,w,h]of [[0,0,3,3],[6,1,2,4],[2,7,4,2]])add(shape(world.biome==='volcano'&&b===7?'lava':'house',x+a,y+b,w,h,50));
      else for(const [kind,a,b,w,h]of [['cafe',0,0,3.5,3],['shop',6,0,3,3],['house',1,6,3,3],['garden',7,6,2,2]])add(shape(kind,x+a,y+b,w,h,kind==='garden'?28:62));
    }
    // Objects on the elevated floors keep the same physical height as their surface.
    for(const p of platforms)for(const [a,b]of [[1.2,1.1],[p.w-2.8,p.h-2.8]])obstacles.push({...shape(world.biome==='forest'?'garden':'crates',p.x+a,p.y+b,1.3,1.3,22),z:p.z});
    obstacles.push(...bars);
    return {width,height,name:world.name,obstacles,prison,cells,police,thieves,platforms,ramps};
  }
  const MAPS=Object.fromEntries(BLUEPRINTS.map((spec,i)=>[spec[0],buildMap(spec,i)])),MAP=MAPS.burgo;
  const world=id=>WORLDS.find(w=>w.id===id)||WORLDS[0];
  const mapFor=id=>Object.prototype.hasOwnProperty.call(MAPS,id)?MAPS[id]:MAP;
  function elevation(x,y,map=MAP){
    const ramp=(map.ramps||[]).find(r=>inside(x,y,r));
    if(ramp){const t=ramp.axis==='x'?(x-ramp.x)/ramp.w:(y-ramp.y)/ramp.h;return ramp.from+(ramp.to-ramp.from)*t;}
    return (map.platforms||[]).find(p=>inside(x,y,p))?.z||0;
  }
  // Footprint samples keep bodies away from cliff sides. Only continuous ramps
  // connect floors; there is no jump, drop, hidden teleport or walkable underside.
  function safeSurface(x,y,r,map){
    const z=elevation(x,y,map);
    return [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]].every(([dx,dy])=>Math.abs(elevation(x+dx,y+dy,map)-z)<=r*1.05+.001);
  }
  function traversable(a,b,map=MAP,r=CONFIG.radius){
    const distance=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.max(1,Math.ceil(distance/.08));let prior=elevation(a.x,a.y,map);
    for(let i=1;i<=steps;i++){const x=a.x+(b.x-a.x)*i/steps,y=a.y+(b.y-a.y)*i/steps,z=elevation(x,y,map);if(blocked(x,y,r,map)||Math.abs(z-prior)>distance/steps*1.05+.001)return false;prior=z;}
    return true;
  }
  function normalize(config={}) { return {...CONFIG, duration_seconds: Math.max(45, Math.min(300, Math.round(Number(config.duration_seconds) || 180)))}; }
  function blocked(x,y,r=CONFIG.radius,map=MAP) {
    if (x<r || y<r || x>map.width-r || y>map.height-r) return true;
    if(!safeSurface(x,y,r,map))return true;
    const z=elevation(x,y,map);
    return map.obstacles.some(o => {
      if(Math.abs((o.z||0)-z)>.3)return false;
      const dx=x-Math.max(o.x,Math.min(x,o.x+o.w)), dy=y-Math.max(o.y,Math.min(y,o.y+o.h));
      return dx*dx+dy*dy < r*r;
    });
  }

  function clearLine(a,b,map=MAP){return !blocked(a.x,a.y,.01,map)&&traversable(a,b,map,.01);}
  function touching(a,b,map=MAP){return Math.hypot(a.x-b.x,a.y-b.y)<=CONFIG.radius*2&&Math.abs(elevation(a.x,a.y,map)-elevation(b.x,b.y,map))<=CONFIG.radius*2&&clearLine(a,b,map);}
  function move(p,x,y,dt,config=CONFIG,map=MAP){
    const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
    const speed=p.team==='police'?config.police_speed:config.thief_speed,dx=x*speed*dt/1000,dy=y*speed*dt/1000;
    const before={x:p.x,y:p.y},steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.08));
    for(let i=0;i<steps;i++){
      if(traversable(p,{x:p.x+dx/steps,y:p.y},map,config.radius))p.x+=dx/steps;
      if(traversable(p,{x:p.x,y:p.y+dy/steps},map,config.radius))p.y+=dy/steps;
    }
    p.z=elevation(p.x,p.y,map);p.moving=Math.hypot(p.x-before.x,p.y-before.y)>.0001;if(length){p.dx=x;p.dy=y;}
  }
  // Screen directions -> world directions, with equal diagonal and axial speed.
  function screenInput(x,y) { const a=x+y,b=y-x,n=Math.max(1,Math.hypot(a,b)); return {x:a/n,y:b/n}; }
  function balance(players) { players.forEach((p,i)=>{p.team=i%2===0?'thief':'police';}); }
  const capacity=s=>Number.isInteger(s.player_limit)&&s.player_limit>=2&&s.player_limit<=8?s.player_limit:8;
  function canChoose(s,p,team){return ['police','thief'].includes(team)&&s.players.filter(q=>q.id!==p.id&&q.team===team).length<capacity(s)-1;}
  function forceTeams(s){
    if(!s.team_selection)return;
    for(const team of ['police','thief'])if(s.players.filter(p=>p.team===team).length===capacity(s)-1)
      for(const p of s.players.filter(p=>!p.team)){p.team=team==='police'?'thief':'police';p.team_forced=true;}
  }
  function teamsReady(s){return s.players.length===capacity(s)&&s.players.every(p=>['police','thief'].includes(p.team))&&['police','thief'].every(t=>s.players.some(p=>p.team===t));}
  function lobby(now) {return {version:VERSION,scenario_id:'burgo',status:'waiting',round_id:null,round:0,players:[],events:[],event_seq:0,updated:now,expires:now+CONFIG.lobby_ms};}
  function place(s){const map=mapFor(s.scenario_id);let pi=0,ti=0,ui=0;for(const p of s.players)Object.assign(p,{z:0},p.team==='police'?map.police[pi++]:p.team==='thief'?map.thieves[ti++]:{x:25.5,y:2+ui++*1.5});}
  function event(s,type,p,actor,now) {s.events.push({id:++s.event_seq,type,player:p?.id,actor:actor?.id,x:p?.x,y:p?.y,z:p?.z||0,at:now,round_id:s.round_id});s.events=s.events.slice(-24);}
  function start(s,now,roundId,config) {
    s.config=normalize(config);s.round++;s.round_id=roundId;s.status='countdown';s.starts=now+s.config.countdown_ms;
    s.ends=s.starts+s.config.duration_seconds*1000;s.updated=now;s.winner=null;s.reason=null;s.events=[];
    place(s);
    for(const p of s.players){Object.assign(p,{captured:false,cell:null,input:{x:0,y:0,until:0},seq:-1,moving:false,abandoned:false,ready:false});}
  }
  function finish(s,winner,reason,now){s.status='finished';s.winner=winner;s.reason=reason;s.finished=now;s.expires=now+CONFIG.finished_ms;s.players.forEach(p=>{p.moving=false;p.input={x:0,y:0,until:0};});event(s,'finish',null,null,now);}
  function capture(s,p,actor,now,reason='capture'){
    if(p.captured)return;
    event(s,reason,p,actor,now);
    const used=new Set(s.players.filter(q=>q.captured).map(q=>q.cell));
    const map=mapFor(s.scenario_id);p.cell=map.cells.findIndex((_,i)=>!used.has(i));p.captured=true;p.moving=false;
    Object.assign(p,map.cells[p.cell],{z:0});p.input={x:0,y:0,until:0};
  }
  function contacts(s,now){
    if(!['running','countdown'].includes(s.status))return;
    const map=mapFor(s.scenario_id);
    const police=s.players.filter(p=>p.team==='police'&&!p.abandoned),thieves=s.players.filter(p=>p.team==='thief');
    // Capture batch precedes rescue batch. Only thieves free before AND after it can rescue.
    const free=thieves.filter(p=>!p.captured&&!p.abandoned);
    for(const p of free){const cop=police.find(q=>touching(p,q,map));if(cop)capture(s,p,cop,now);}
    if(thieves.every(p=>p.captured)){finish(s,'police','all_captured',now);return;}
    for(const p of thieves.filter(q=>q.captured&&!q.abandoned)){
      const rescuer=free.find(q=>!q.captured&&q.id!==p.id&&touching(q,p,map));
      // A police body at the prisoner prevents a release/recapture flicker in the same step.
      if(rescuer&&!police.some(q=>touching(q,p,map))){p.captured=false;p.cell=null;event(s,'rescue',p,rescuer,now);}
    }
  }
  function advance(s,now){
    if(s.version!==VERSION){s.status='closed';s.updated=now;return s;}
    if(s.status==='waiting' || s.status==='finished'){if(now>=s.expires)s.status='closed';s.updated=now;return s;}
    if(!['countdown','running'].includes(s.status))return s;
    if(now<s.starts){s.updated=now;return s;}
    s.status='running';
    let t=Math.max(s.updated,s.starts);
    // No replay of stale movement after outages: inputs have a short server-time lease.
    while(t<Math.min(now,s.ends)&&s.status==='running'){
      const next=Math.min(t+CONFIG.step_ms,now,s.ends);
      // At the exact deadline time wins; a capture must have occurred strictly before it.
      if(next>=s.ends){finish(s,'thief','time',s.ends);break;}
      for(const p of s.players){
        if(next-p.seen>=CONFIG.abandon_ms && !p.abandoned){p.abandoned=true;if(p.team==='thief')capture(s,p,null,next,'abandon');}
        if(p.captured||p.abandoned){p.moving=false;continue;}
        const input=p.input||{},valid=input.until>t;
        move(p,valid?input.x:0,valid?input.y:0,next-t,s.config,mapFor(s.scenario_id));
      }
      contacts(s,next);
      t=next;
      // Empty/offline rooms still finish; only movement leases need fine stepping.
      if(s.status==='running' && next-s.updated>1000 && s.players.every(p=>(p.input?.until||0)<=next)){
        const boundary=Math.min(now,s.ends-1,...s.players.filter(p=>!p.abandoned).map(p=>p.seen+CONFIG.abandon_ms));
        if(boundary>t)t=boundary;
      }
    }
    s.updated=now;return s;
  }
  function input(s,p,body,now){
    if(body.round_id!==s.round_id || s.status!=='running'||p.captured||p.abandoned)return false;
    if(!Number.isSafeInteger(body.seq)||body.seq<=p.seq||!Number.isFinite(body.x)||!Number.isFinite(body.y)||Math.abs(body.x)>1||Math.abs(body.y)>1)return false;
    p.seq=body.seq;p.input={x:body.x,y:body.y,until:now+CONFIG.input_lease_ms};return true;
  }
  return {VERSION,COLORS,CONFIG,MAP,WORLDS,world,mapFor,place,capacity,canChoose,forceTeams,teamsReady,normalize,elevation,traversable,blocked,clearLine,touching,move,screenInput,balance,lobby,start,finish,capture,contacts,advance,input};
});

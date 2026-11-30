/* Qori · Barrio del Farol. Original simulation; world units never depend on pixels. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object') module.exports = api; else root.QoriChaseCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = 2;
  const COLORS = ['#ffcb52','#56c9ff','#f276a6','#9fe078','#bb9bff','#ff9257','#52dfca','#f0eef9'];
  const CONFIG = Object.freeze({ duration_seconds: 180, countdown_ms: 3000, radius: .28,
    police_speed: 3.25, thief_speed: 3.05, step_ms: 25, input_lease_ms: 650, portal_cooldown_ms: 15000,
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
  const LEGACY_MAPS=Object.fromEntries(BLUEPRINTS.map((spec,i)=>[spec[0],buildMap(spec,i)]));
  // Revision 3: authored interior districts, physical set dressing and route loops.
  // Pure deterministic data: the same catalog runs on server, bots and renderer.
  const INTERIORS={
    burgo:['town','Plaza del Farol','well',.48,.48,0],
    volcan:['forge','Patio de las Brasas','furnace',.45,.56,2],
    bosque:['grove','Claro de los Antiguos','spirittree',.48,.48,1],
    hielo:['town','Plaza de los Exploradores','obelisk',.47,.52,3],
    castillo:['cloister','Patio de la Corona','goldking',.51,.50,0],
    victoriano:['town','Plaza de los Gremios','coveredwagon',.51,.52,2],
    puerto:['harbor','Lonja del Corsario','handcart',.48,.55,1],
    desierto:['market','Patio del Agua','fountain',.48,.48,3],
    pantano:['grove','Claro del Sauco','weepingwillow',.46,.54,2],
    cementerio:['cloister','Atrio de las Ánimas','angel',.49,.50,1],
    nubes:['cloister','Patio del Firmamento','justice',.48,.51,3],
    cristal:['ruin','Plaza de los Talladores','pillar',.48,.49,0],
    reloj:['forge','Patio de los Artesanos','furnace',.49,.51,1],
    mercado:['market','Plaza del Azafrán','fruitstall',.49,.50,0],
    biblioteca:['cloister','Atrio de los Sabios','scholar',.48,.52,2],
    ruinas:['ruin','Plaza del Primer Rey','wingedlion',.48,.52,3],
    otono:['farm','Plaza de la Cosecha','sackcart',.49,.50,1],
    canales:['harbor','Plaza de los Navegantes','fountain',.49,.52,2],
    jardin:['grove','Rosaleda de la Reina','fountain',.48,.51,0],
    luna:['cloister','Patio de los Astros','queenstatue',.49,.52,1]
  };
  const BLOCKS={
    town:[['house',0,0,3.2,2.8],['shop',5.2,.4,2.8,3.4],['cafe',.2,5.3,3,2.6],['garden',5.6,6,1.4,1.4],['crates',3.6,3.6,1.1,1.1]],
    market:[['shop',0,0,2.4,1.8],['cafe',4.8,0,2.4,1.8],['cafe',0,4.5,2.4,1.8],['shop',4.8,4.5,2.4,1.8],['crates',2.5,7.4,1.2,1.2]],
    grove:[['garden',0,0,1.8,1.8],['garden',4.5,.6,1.5,1.5],['garden',7,3.8,1.7,1.7],['garden',1.4,5,1.8,1.8],['house',5,7,2.4,2],['crates',-1.2,8,1.1,1.1]],
    cloister:[['house',0,0,2.4,2.4],['wall',4.2,0,3.4,.65],['wall',0,4.2,.65,3.4],['house',5.2,5.2,2.4,2.4],['crates',3.3,3.3,1,1]],
    ruin:[['wall',0,0,3.4,.8],['house',5,1,2.4,2.2],['wall',1,5,.8,3],['garden',6,6,1.8,1.8],['crates',3.3,3.5,1.2,1.2]],
    forge:[['house',0,0,3,3],['shop',5.2,0,2.8,2.8],['crates',0,5,1.8,1.5],['car',4.5,5,2.4,1.5],['garden',8,7,1.3,1.3]],
    harbor:[['house',0,0,4,2.4],['shop',6,0,3.2,2.4],['car',1,4.8,2.4,1.5],['crates',6,5,1.5,1.5],['garden',3.5,8,1.5,1.5]],
    farm:[['house',0,0,3.5,3],['garden',5.5,0,1.5,1.5],['crates',.6,5.4,1.7,1.4],['garden',5.5,5,1.8,1.8],['car',8,2,2.2,1.5]]
  };
  function designInterior(base,index){
    const m={...base,layout_revision:3,obstacles:base.obstacles.map(o=>({...o})),roads:[],plazas:[],districts:[]};
    const [style,title,landmark,px,py,rotation]=INTERIORS[WORLDS[index].id];
    const spawnClear=[...m.police,...m.thieves,...m.cells].map(p=>({x:p.x-.9,y:p.y-.9,w:1.8,h:1.8}));
    const reserved=[...m.platforms.map(p=>({...p,x:p.x-1,y:p.y-1,w:p.w+2,h:p.h+2})),...m.ramps.map(r=>({...r,x:r.x-1.4,y:r.y-1.4,w:r.w+2.8,h:r.h+2.8})),{x:m.prison.x-1.3,y:m.prison.y-2,w:m.prison.w+2.6,h:m.prison.h+3.3},...spawnClear];
    const free=(o,gap=1.2)=>o.x>=3&&o.y>=2&&o.x+o.w<=m.width-3&&o.y+o.h<=m.height-2&&!reserved.some(r=>overlap(o,r,.05))&&!m.obstacles.some(b=>overlap(o,b,gap));
    // The plaza is a playable interior landmark with a ring around it, not a
    // decorative peripheral row. Find a clear interior footprint, deterministically.
    const candidates=[[px,py],[.35,.55],[.55,.35],[.38,.3],[.65,.58],[.5,.72]];
    const alternatives=[];for(let y=.22;y<.79;y+=.07)for(let x=.22;x<.79;x+=.07)alternatives.push([x,y]);alternatives.sort((a,b)=>Math.hypot(a[0]-px,a[1]-py)-Math.hypot(b[0]-px,b[1]-py));candidates.push(...alternatives);
    let plaza;for(const [u,v]of candidates){const p={x:Math.round(m.width*u),y:Math.round(m.height*v),radius:3.1,name:title};if(free({x:p.x-2.9,y:p.y-2.9,w:5.8,h:5.8},.4)){plaza=p;break;}}
    if(!plaza)for(const [u,v]of candidates){const p={x:Math.round(m.width*u),y:Math.round(m.height*v),radius:2.4,name:title};if(free({x:p.x-2.3,y:p.y-2.3,w:4.6,h:4.6},.2)){plaza=p;break;}}
    if(plaza){m.plazas.push(plaza);m.obstacles.push({kind:'crates',art:landmark,x:plaza.x-.65,y:plaza.y-.65,w:1.3,h:1.3,hz:45});reserved.push({x:plaza.x-plaza.radius,y:plaza.y-plaza.radius,w:plaza.radius*2,h:plaza.radius*2});}
    // Distinct staggered blocks, rotated by territory. A cluster is admitted
    // only where the existing raised paths, rescue entrance and spawns stay clear.
    const centers=[[.10,.10],[.30,.08],[.52,.08],[.74,.12],[.10,.33],[.30,.31],[.51,.32],[.73,.35],[.10,.57],[.31,.55],[.52,.57],[.74,.58],[.11,.79],[.32,.80],[.54,.80],[.76,.79]];
    for(const [n,[u,v]]of centers.entries()){
      const x=Math.round(u*m.width),y=Math.round(v*m.height),turn=(n+rotation)%4,start=m.obstacles.length;
      for(const [kind,a,b,w,h]of BLOCKS[style]){
        const dx=turn===0?a:turn===1?8-b-h:turn===2?8-a-w:b,dy=turn===0?b:turn===1?a:turn===2?8-b-h:8-a-w;
        const o={kind,x:x+dx,y:y+dy,w:turn%2?h:w,h:turn%2?w:h,hz:kind==='garden'?55:['house','shop','cafe'].includes(kind)?65:24,district:n};
        if(free(o,1.15))m.obstacles.push(o);
      }
      if(m.obstacles.length>start)m.districts.push({x:x+4,y:y+4,name:title+' · '+(n+1),style});
    }
    // Small furnishings articulate *interior* courtyards, rather than collecting
    // on the boundary. Sparse paired placements preserve several ways around them.
    const details=style==='grove'?['garden','garden','crates']:style==='market'?['crates','garden','crates']:['garden','crates','bench'];
    for(let y=6;y<m.height-5;y+=5.5)for(let x=6;x<m.width-5;x+=6){
      const k=Math.round(x+y+index),kind=details[k%details.length],o={kind,x:x+(k%3)*.35,y:y+((k+index)%3)*.4,w:kind==='bench'?1.8:1.15,h:1.15,hz:kind==='garden'?46:22};
      if(free(o,1.8))m.obstacles.push(o);
    }
    // Terraces gain furniture at their sides, leaving a two-metre through lane
    // between both ramps plus a loop around the central monument or garden.
    for(const p of m.platforms){
      const points=p.axis==='x'?[[p.x+p.w*.36,p.y+.7],[p.x+p.w*.68,p.y+.7],[p.x+p.w*.38,p.y+p.h-1.9],[p.x+p.w*.7,p.y+p.h-1.9]]:[[p.x+.7,p.y+p.h*.36],[p.x+.7,p.y+p.h*.68],[p.x+p.w-1.9,p.y+p.h*.38],[p.x+p.w-1.9,p.y+p.h*.7]];
      if(p.axis==='y'&&p.w>p.h*2)points.push([p.x+p.w*.28,p.y+.7],[p.x+p.w*.7,p.y+.7]);
      if(p.axis==='x'&&p.h>p.w*2)points.push([p.x+.7,p.y+p.h*.28],[p.x+.7,p.y+p.h*.7]);
      for(const [i,[x,y]]of points.entries()){const o={kind:i%2?'crates':'garden',x,y,w:1.1,h:1.1,hz:35,z:p.z};if(!m.obstacles.some(b=>overlap(o,b,1.1)))m.obstacles.push(o);}
    }
    // The street network links authored districts and both ends of every ramp.
    const nodes=[...(plaza?[plaza]:[]),...m.districts,...m.ramps.map(r=>({x:r.x+r.w/2,y:r.y+r.h/2})),{x:m.prison.x+2.5,y:m.prison.y-1}];
    const road=(a,b,width)=>m.roads.push({a:{x:a.x,y:a.y},b:{x:b.x,y:b.y},width});
    for(let i=1;i<nodes.length;i++){const a=nodes[i],neighbors=nodes.slice(0,i).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y)).slice(0,2);for(const b of neighbors){const elbow=(i+rotation)%2?{x:a.x,y:b.y}:{x:b.x,y:a.y};road(a,elbow,2.2);road(elbow,b,2.2);}}
    return m;
  }
  // Revision 4. Streets are reserved first; every prop belongs to a parcel.
  // Pure shared geometry: the renderer never relocates a physical obstacle.
  function buildNeighborhood(world,index){
    const half=v=>Math.round(v*2)/2,width=58+(index%3)*2,height=46+(Math.floor(index/3)%3)*2;
    const xLines=[3,half(width*.32),half(width*.68),width-3],yLines=[3,half(height*.32),half(height*.68),height-3];
    const m={width,height,name:world.name,layout_revision:4,obstacles:[],roads:[],plazas:[],districts:[],platforms:[],ramps:[],lamps:[],streetNames:[]};
    const nature=['forest','swamp','autumn','garden'].includes(world.biome),cold=['ice','moon'].includes(world.biome),arcane=['crystal','moon','cloud'].includes(world.biome);
    const districts={borough:['Los Tejedores','Los Artesanos','El Mercado','El Robledal'],victorian:['Las Chimeneas','Los Gremios','La Lonja','Los Jardines'],forest:['El Roble Antiguo','Los Sauces','Las Luciérnagas','El Refugio'],ice:['Los Exploradores','La Aurora','Los Cristaleros','Las Nieves'],volcano:['La Forja','Los Caldereros','Las Brasas','La Obsidiana'],crystal:['Los Talladores','El Prisma','Los Alquimistas','La Amatista'],harbor:['Los Veleros','La Lonja','Los Carpinteros','El Faro'],canal:['Los Navegantes','Los Puentes','La Lonja','Los Sauces'],library:['Los Copistas','Los Astrónomos','Los Libreros','Los Sabios'],market:['Las Especias','Los Tejedores','Las Mil Lunas','El Azafrán']}[world.biome]||['Los Artesanos','Los Faroles','El Mercado','Los Jardines'];
    const road=(a,b,width=3.2,kind='avenue',name)=>{const r={a:{...a},b:{...b},width,kind};m.roads.push(r);if(name)m.streetNames.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,name,axis:a.x===b.x?'y':'x'});return r;};
    for(let i=0;i<4;i++){road({x:xLines[i],y:3},{x:xLines[i],y:height-3},i===0||i===3?2.4:2.8,i===0||i===3?'promenade':'avenue');road({x:3,y:yLines[i]},{x:width-3,y:yLines[i]},i===0||i===3?2.4:2.8,i===0||i===3?'promenade':'avenue');}
    const corridor=r=>({x:Math.min(r.a.x,r.b.x)-r.width/2,y:Math.min(r.a.y,r.b.y)-r.width/2,w:Math.abs(r.a.x-r.b.x)+r.width,h:Math.abs(r.a.y-r.b.y)+r.width});
    const plots=[];for(let row=0;row<3;row++)for(let col=0;col<3;col++){const x=xLines[col]+1.95,y=yLines[row]+1.95;plots.push({id:row*3+col,x,y,w:xLines[col+1]-1.95-x,h:yLines[row+1]-1.95-y,row,col});}
    const styles={borough:['townhouse','smithy','clockshop','pavilion'],victorian:['townhouse','clockshop','archive','clockshop'],castle:['watchtower','archive','townhouse','watchtower'],forest:['oak','willow','chapel','oak'],autumn:['maple','townhouse','maple','smithy'],garden:['willow','pavilion','oak','pavilion'],swamp:['willow','chapel','willow','oak'],ice:['snowhall','snowhall','watchtower','snowhall'],volcano:['foundry','smithy','foundry','smithy'],crystal:['sanctum','geode','observatory','sanctum'],desert:['caravanserai','pavilion','caravanserai','caravanserai'],market:['pavilion','caravanserai','pavilion','pavilion'],clockwork:['clockshop','smithy','foundry','clockshop'],library:['archive','observatory','archive','watchtower'],ruins:['chapel','watchtower','chapel','chapel'],graveyard:['chapel','archive','chapel','watchtower'],moon:['observatory','sanctum','watchtower','observatory'],cloud:['watchtower','observatory','sanctum','observatory'],harbor:['clockshop','townhouse','smithy','pavilion'],canal:['townhouse','archive','pavilion','townhouse']};
    const trees=new Set(['oak','willow','maple','fir','palm']),palette=styles[world.biome]||styles.borough;
    const put=(asset,x,y,w,h,extra={})=>{const o={kind:trees.has(asset)?'garden':asset==='cart'||asset==='brazier'?'car':['planter','crystal-planter'].includes(asset)?'garden':asset==='bench'?'bench':['crates','pots','fountain','statue','lectern','boulder','geode','mechanism'].includes(asset)?'crates':'house',x:half(x),y:half(y),w,h,hz:trees.has(asset)?72:60,visual_asset:asset,...extra};
      if(o.x<.5||o.y<.5||o.x+w>width-.5||o.y+h>height-.5)return null;
      if(m.obstacles.some(b=>Math.abs((b.z||0)-(o.z||0))<.2&&overlap(o,b,.35)))return null;
      if(!extra.landmark&&!extra.prisonPart&&!(o.z>0)&&m.roads.some(r=>overlap(o,corridor(r),.12)))return null;
      if(!(o.z>0)&&m.platforms.concat(m.ramps).some(p=>overlap(o,p,.45)))return null;
      m.obstacles.push(o);return o;
    };
    // Three compact terraces fit inside their own blocks, with both approaches
    // feeding adjacent streets. No street is ever painted under a raised floor.
    for(const [i,pid]of [1,3,7].entries()){const plot=plots[pid],axis=pid===3?'y':'x',w=axis==='x'?7:5,h=axis==='x'?5:6,z=i===2?3:2;
      const p={id:'terrace-'+i,name:['Paseo de los Faroles','Jardín Elevado','Mirador del Reino'][i],x:half(plot.x+(plot.w-w)/2),y:half(plot.y+(plot.h-h)/2),w,h,z,axis};m.platforms.push(p);m.districts.push({...plot,name:p.name,style:'terrace'});
      for(const sign of [-1,1]){const r=axis==='x'?{x:sign<0?p.x-3:p.x+w,y:p.y+h/2-1.5,w:3,h:3}:{x:p.x+w/2-1.5,y:sign<0?p.y-3:p.y+h,w:3,h:3};Object.assign(r,{axis,from:sign<0?0:z,to:sign<0?z:0,platform:p.id});m.ramps.push(r);
        const end=axis==='x'?{x:sign<0?r.x:r.x+r.w,y:r.y+1.5}:{x:r.x+1.5,y:sign<0?r.y:r.y+r.h},street=axis==='x'?{x:xLines[plot.col+(sign>0?1:0)],y:end.y}:{x:end.x,y:yLines[plot.row+(sign>0?1:0)]};road(street,end,2.4,'approach');}
      const corners=axis==='x'?[[p.x+1,p.y+.5],[p.x+w-2,p.y+h-1.5]]:[[p.x+.5,p.y+1],[p.x+w-1.5,p.y+h-2]];
      for(const [j,[x,y]]of corners.entries())put(arcane?'crystal-planter':'planter',x,y,1,1,{z,district:pid,detail:true});
    }
    const center=plots[4],cx=half(center.x+center.w/2),cy=half(center.y+center.h/2),title=INTERIORS[world.id][1],radius=Math.min(4.4,center.w/2-1,center.h/2-1);
    m.plazas.push({x:cx,y:cy,radius,name:title});m.districts.push({...center,name:title,style:'plaza'});
    const marker=nature?(world.biome==='garden'?'fountain':'oak'):arcane?'geode':world.biome==='volcano'?'brazier':['castle','graveyard','ruins'].includes(world.biome)?'statue':'fountain';
    put(marker,cx-1,cy-1,2,2,{district:4,landmark:true});
    for(const [a,b]of [[{x:xLines[1],y:cy},{x:cx-radius+1,y:cy}],[{x:xLines[2],y:cy},{x:cx+radius-1,y:cy}],[{x:cx,y:yLines[1]},{x:cx,y:cy-radius+1}],[{x:cx,y:yLines[2]},{x:cx,y:cy+radius-1}]])road(a,b,2.4,'walk');
    for(const sx of [-1,1])for(const sy of [-1,1]){const x=cx+sx*(radius-.6)-.6,y=cy+sy*(radius-.6)-.6;put(arcane?'geode':cold?'fir':nature?'willow':sy<0?'oak':'planter',x,y,1.2,1.2,{district:4,detail:true});}
    for(const [x,y]of [[cx-1,cy-radius-1.2],[cx-1,cy+radius+.5]])put('bench',x,y,2,.7,{district:4,detail:true});
    // Residential/shop blocks: two facade rows, a continuous alley, and clear
    // door aprons. Furnishings belong to the shops, never the carriageway.
    let quarter=0;
    for(const pid of [0,2,5,6]){const p=plots[pid],name=districts[quarter++],alley=half(p.y+p.h/2);m.districts.push({...p,name,style:nature?'grove':'neighborhood'});road({x:xLines[p.col],y:alley},{x:xLines[p.col+1],y:alley},1.8,'lane');
      for(let row=0;row<2;row++)for(let col=0;col<3;col++){const asset=palette[(quarter+row*3+col+index)%palette.length],tree=trees.has(asset),w=tree?1.8:2.7,h=tree?1.8:2.2,x=p.x+.15+col*(p.w-w-.3)/2,y=row?p.y+p.h-h-.15:p.y+.1;
        const building=put(asset,x,row?Math.ceil(y*2)/2:y,w,h,{district:pid,facing:'south',lot:row*3+col});if(!building)continue;
        // A short apron connects the visible front door to the alley or street.
        const end=row?yLines[p.row+1]:alley;road({x:building.x+w*.5,y:building.y+h+.05},{x:building.x+w*.5,y:end},1.35,'door');
        const prop=nature?'boulder':world.biome==='library'?'lectern':world.biome==='volcano'?'brazier':quarter%2?'pots':'crates';put(prop,building.x+w+.5,building.y+.3,.8,.8,{district:pid,detail:true});
      }
      // Two matching planters flank each block's internal pedestrian passage.
      for(const x of [p.x+.2,p.x+p.w-1.2])put(nature?'planter':arcane?'crystal-planter':'planter',x,alley+1.5,1,1,{district:pid,detail:true});
    }
    const jailPlot=plots[8],prison={x:half(jailPlot.x+.8),y:half(jailPlot.y+1),w:5,h:5};m.prison=prison;
    const shift=p=>({x:p.x-20+prison.x,y:p.y-16+prison.y});m.cells=OLD_MAP.cells.map(shift);
    for(const o of OLD_MAP.obstacles.slice(9))m.obstacles.push({...o,...shift(o),district:8});
    m.districts.push({...jailPlot,name:'Patio de la Guardia',style:'prison'});road({x:prison.x+2.5,y:yLines[2]},{x:prison.x+2.5,y:prison.y+.15},2.4,'walk');
    put('watchtower',prison.x+6.4,prison.y+.4,2.4,2.4,{district:8});put('bench',prison.x+6.4,prison.y+4,2,.7,{district:8,detail:true});
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){if(i===0&&j===0||i===3&&j===3)continue;m.lamps.push([xLines[i]+1.6,yLines[j]+1.6,38]);}
    m.streetNames=[{x:(xLines[0]+xLines[1])/2,y:yLines[1],name:nature?'Sendero de los Faroles':'Calle de los Faroles',axis:'x'},{x:(xLines[2]+xLines[3])/2,y:yLines[2],name:nature?'Paseo del Claro':'Paseo de los Gremios',axis:'x'}];
    m.police=Array.from({length:7},(_,i)=>({x:3,y:6+i*1.5}));m.thieves=Array.from({length:7},(_,i)=>({x:width-3,y:height-6-i*1.5}));return m;
  }

 // Revision 5: staggered street networks and authored parcel roles, not a reskin grid.
 const EXPEDITION_PATTERNS=[[3,2,4],[2,3,3,2],[4,2,3],[2,4,2],[3,3,2,2],[2,2,3],[3,4,2],[2,3,4],[4,3,3],[3,2,2,3],[2,4,3],[3,3,4],[2,3,2,3],[4,2,2],[3,4,3],[2,2,4],[3,2,3,2],[4,3,2],[2,4,2,2],[3,3,3,2]];
 const expeditionCache=new Map();
 function buildExpedition(world,index,variant=0,revision=5){
  let seed=((index+1)*7919+variant*104729)>>>0;const originalSeed=seed,rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},half=n=>Math.round(n*2)/2;
  const pattern=EXPEDITION_PATTERNS[(index+variant*3)%20].slice();if(variant%2)pattern.reverse();
  const width=74+(index%3)*4+(variant%3)*2,height=(pattern.length===4?72:62)+(index%2)*4;
  const m={width,height,name:world.name,layout_revision:revision,map_variant:variant,seed:originalSeed,topology:pattern.join('-'),obstacles:[],roads:[],plazas:[],districts:[],platforms:[],ramps:[],lamps:[],streetNames:[]};
  const road=(a,b,width=3,kind='avenue')=>m.roads.push({a:{...a},b:{...b},width,kind});
  const corridor=r=>({x:Math.min(r.a.x,r.b.x)-r.width/2,y:Math.min(r.a.y,r.b.y)-r.width/2,w:Math.abs(r.a.x-r.b.x)+r.width,h:Math.abs(r.a.y-r.b.y)+r.width});
  const xs=[3,width-3],ys=[3],rowWeights=pattern.map(()=>.94+rand()*.12),rowTotal=rowWeights.reduce((a,b)=>a+b,0);let y=3;
  for(const w of rowWeights){y+=(height-6)*w/rowTotal;ys.push(half(y));}ys[ys.length-1]=height-3;
  for(const x of xs)road({x,y:3},{x,y:height-3},2.6,'promenade');for(const y of ys)road({x:3,y},{x:width-3,y},3,'avenue');
  const plots=[];
  for(let row=0;row<pattern.length;row++){
   const count=pattern[row],weights=Array.from({length:count},()=>.88+rand()*.24),total=weights.reduce((a,b)=>a+b,0),lines=[3];let x=3;
   for(const w of weights){x+=(width-6)*w/total;lines.push(half(x));}lines[count]=width-3;
   for(let col=1;col<count;col++)road({x:lines[col],y:ys[row]},{x:lines[col],y:ys[row+1]},2.8,'lane');
   for(let col=0;col<count;col++)plots.push({id:plots.length,x:lines[col]+1.9,y:ys[row]+1.9,w:lines[col+1]-lines[col]-3.8,h:ys[row+1]-ys[row]-3.8,row,col,left:lines[col],right:lines[col+1],top:ys[row],bottom:ys[row+1]});
  }
  const nature=['forest','swamp','autumn','garden'].includes(world.biome),arcane=['crystal','moon','cloud'].includes(world.biome);
  const palettes={forest:['oak','willow','chapel'],swamp:['willow','oak','chapel'],autumn:['maple','townhouse','smithy'],garden:['pavilion','willow','oak'],volcano:['foundry','smithy','boulder'],ice:['snowhall','fir','watchtower'],crystal:['geode','sanctum','observatory'],moon:['observatory','sanctum','watchtower'],cloud:['watchtower','observatory','sanctum'],library:['archive','observatory','watchtower'],desert:['caravanserai','palm','pavilion'],market:['pavilion','caravanserai','townhouse'],harbor:['clockshop','townhouse','smithy'],canal:['townhouse','archive','pavilion'],ruins:['chapel','boulder','watchtower'],graveyard:['chapel','archive','fir'],castle:['watchtower','archive','townhouse'],clockwork:['clockshop','smithy','foundry']},palette=palettes[world.biome]||['townhouse','smithy','clockshop','pavilion'];
  const trees=new Set(['oak','willow','maple','fir','palm']);
  const put=(asset,x,y,w=2.6,h=2.3,extra={})=>{const o={kind:trees.has(asset)?'garden':['bench'].includes(asset)?'bench':['crates','pots','fountain','statue','lectern','boulder','geode','mechanism','planter','crystal-planter'].includes(asset)?'crates':'house',x:half(x),y:half(y),w,h,hz:60,visual_asset:asset,...extra};if(o.x<1||o.y<1||o.x+w>width-1||o.y+h>height-1||m.obstacles.some(b=>Math.abs((b.z||0)-(o.z||0))<.2&&overlap(o,b,.65))||(!(o.z>0)&&m.roads.some(r=>overlap(o,corridor(r),.2)))||(!(o.z>0)&&m.platforms.concat(m.ramps).some(r=>overlap(o,r,.5))))return null;m.obstacles.push(o);return o;};
  const ranked=plots.map(p=>({p,v:rand()})).sort((a,b)=>a.v-b.v).map(a=>a.p),jail=ranked.shift(),terraces=ranked.filter(p=>Math.max(p.w,p.h)>=13).slice(0,3),remaining=ranked.filter(p=>!terraces.includes(p)),plazaPlots=remaining.slice(0,variant%3===2?2:1),buildingPlots=remaining.filter(p=>!plazaPlots.includes(p));
  for(const [i,p]of terraces.entries()){
   const axis=p.w>=p.h?'x':'y',w=axis==='x'?Math.min(10,Math.floor(p.w-7)):Math.min(8,Math.floor(p.w-2)),h=axis==='y'?Math.min(9,Math.floor(p.h-7)):Math.min(7,Math.floor(p.h-2)),z=i===2?3:2;
   const t={id:'terrace-'+i,x:half(p.x+(p.w-w)/2),y:half(p.y+(p.h-h)/2),w,h,z,axis,name:(TERRACE_NAMES[world.id]||['Paseo de los Faroles','Jardín Elevado','Mirador del Reino'])[i]};m.platforms.push(t);m.districts.push({...p,name:t.name,style:'terrace'});
   for(const sign of [-1,1]){const r=axis==='x'?{x:sign<0?t.x-3:t.x+w,y:t.y+h/2-1.5,w:3,h:3}:{x:t.x+w/2-1.5,y:sign<0?t.y-3:t.y+h,w:3,h:3};Object.assign(r,{axis,from:sign<0?0:z,to:sign<0?z:0,platform:t.id});m.ramps.push(r);const end=axis==='x'?{x:sign<0?r.x:r.x+3,y:r.y+1.5}:{x:r.x+1.5,y:sign<0?r.y:r.y+3};road(axis==='x'?{x:sign<0?p.left:p.right,y:end.y}:{x:end.x,y:sign<0?p.top:p.bottom},end,2.4,'approach');}
   put(arcane?'crystal-planter':'planter',t.x+.5,t.y+.5,1,1,{z,district:p.id,detail:true});put('crates',t.x+w-1.5,t.y+h-1.5,1,1,{z,district:p.id,detail:true});
  }
  for(const [i,p]of plazaPlots.entries()){const cx=half(p.x+p.w/2),cy=half(p.y+p.h/2),name=i?'Plaza del Encuentro':INTERIORS[world.id][1],radius=Math.min(5,p.w/2-1,p.h/2-1);m.plazas.push({x:cx,y:cy,radius,name});m.districts.push({...p,name,style:'plaza'});put(nature?'oak':arcane?'geode':world.biome==='volcano'?'brazier':'fountain',cx-1,cy-1,2,2,{landmark:true,district:p.id});for(const sy of [-1,1]){put('bench',cx-1,cy+sy*(radius+.5),2,.7,{detail:true,district:p.id});}road({x:p.left,y:cy},{x:cx-radius,y:cy},2.4,'walk');road({x:cx+radius,y:cy},{x:p.right,y:cy},2.4,'walk');}
  const quarterNames=['Barrio de los Tejedores','Patio de los Gremios','Mercado de las Sendas','Jardín del Encuentro','Pasaje de las Campanas','Patio del Aljibe','Los Talleres','La Antigua Lonja'];
  for(const [n,p]of buildingPlots.entries()){
   const style=(n+variant+index)%4,name=quarterNames[(n+variant)%quarterNames.length],cx=half(p.x+p.w/2),cy=half(p.y+p.h/2);m.districts.push({...p,name,style:['courtyard','passage','grove','market'][style]});
   // Alternating cross passages, courtyards, staggered stalls and diagonal groves.
   if(style===0||style===3)road({x:p.left,y:cy},{x:p.right,y:cy},2,'lane');else road({x:cx,y:p.top},{x:cx,y:p.bottom},2,'lane');
   if(style===0){road({x:cx,y:p.top},{x:cx,y:p.bottom},1.8,'walk');}
   const immersive=revision>=6,stepX=immersive?7.6:style===3?4.8:5.5,stepY=immersive?7.4:style===2?5.1:5.8;
   for(let ry=p.y+.2,row=0;ry<p.y+p.h-2.5;ry+=stepY,row++)for(let rx=p.x+.2,col=0;rx<p.x+p.w-2.6;rx+=stepX,col++){
    const shift=style===2?(row%2)*1.4:0,asset=palette[(n+row+col+variant)%palette.length],tree=trees.has(asset),w=tree?1.8:immersive?5.1:style===3?2.2:2.8,h=tree?1.8:immersive?4.8:2.4;
    const o=put(asset,rx+shift,ry,w,h,{district:p.id,lot:row*10+col,facing:'south',...(immersive?{streetScale:true}:{})});if(o&&(row+col)%3===0)put(nature?'boulder':arcane?'crystal-planter':'pots',o.x+w+.8,o.y+.3,.8,.8,{district:p.id,detail:true});
   }
  }
  const prison={x:half(jail.x+(jail.w-5)/2),y:half(jail.y+(jail.h-5)/2),w:5,h:5};m.prison=prison;const shift=p=>({x:p.x-20+prison.x,y:p.y-16+prison.y});m.cells=OLD_MAP.cells.map(shift);for(const o of OLD_MAP.obstacles.slice(9))m.obstacles.push({...o,...shift(o),district:jail.id});m.districts.push({...jail,name:'Patio de la Guardia',style:'prison'});road({x:prison.x+2.5,y:jail.top},{x:prison.x+2.5,y:prison.y},2.6,'walk');put('watchtower',jail.x+.2,jail.y+.2,2.4,2.4,{district:jail.id});
  const corner=(index+variant)%4,spawn=(side,i)=>side===0?{x:3,y:6+i*1.5}:side===1?{x:width-6-i*1.5,y:3}:side===2?{x:width-3,y:height-6-i*1.5}:{x:6+i*1.5,y:height-3};m.police=Array.from({length:7},(_,i)=>spawn(corner,i));m.thieves=Array.from({length:7},(_,i)=>spawn((corner+2)%4,i));
  for(const r of m.roads.filter(r=>r.kind==='avenue'||r.kind==='promenade')){m.lamps.push([r.a.x+1.65,r.a.y+1.65,revision>=6?68:38]);}
  m.streetNames=m.roads.filter(r=>r.kind==='avenue').map((r,i)=>({x:(r.a.x+r.b.x)/2,y:r.a.y,name:['Camino de los Faroles','Paseo de los Umbrales','Calle de las Campanas','Ruta del Encuentro','Paseo del Alba'][i%5],axis:'x'}));
  return m;
 }
 function expeditionMap(id,variant=0,revision=5){const w=WORLDS.find(w=>w.id===id)||WORLDS[0],v=Number.isInteger(variant)&&variant>=0&&variant<=10?variant:0,key=w.id+':'+v+':'+revision;if(!expeditionCache.has(key))expeditionCache.set(key,buildExpedition(w,WORLDS.indexOf(w),v,revision));return expeditionCache.get(key);}

  const INTERIOR_MAPS=Object.fromEntries(WORLDS.map((w,i)=>[w.id,designInterior(LEGACY_MAPS[w.id],i)]));
  const MAPS=Object.fromEntries(WORLDS.map((w,i)=>[w.id,buildNeighborhood(w,i)])),MAP=MAPS.burgo;
  const world=id=>WORLDS.find(w=>w.id===id)||WORLDS[0];
  const mapFor=(id,revision=4,variant=0)=>{if(revision>=5)return expeditionMap(id,variant,revision>=6?6:5);const maps=revision>=4?MAPS:revision>=3?INTERIOR_MAPS:LEGACY_MAPS;return Object.prototype.hasOwnProperty.call(maps,id)?maps[id]:maps.burgo;};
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
  function touching(a,b,map=MAP){
    // Contact uses feet on the authoritative surface, never projected sprites.
    const za=elevation(a.x,a.y,map),zb=elevation(b.x,b.y,map);
    if(Math.abs(za-zb)>.18)return false;
    // A stale elevation must not make a visually raised actor capturable below.
    if([a,b].some((p,i)=>Number.isFinite(p.z)&&Math.abs(p.z-(i?zb:za))>.18))return false;
    return Math.hypot(a.x-b.x,a.y-b.y)<=CONFIG.radius*2&&clearLine(a,b,map);
  }
  function transit(s,now){
    if(s.mode!=='story'||s.status!=='running')return;
    const map=mapFor(s.scenario_id,s.layout_revision||2,s.map_variant),pairs=s.portals||[];
    for(const p of s.players){
      if(p.captured||p.abandoned)continue;
      const hit=pairs.flatMap(pair=>['a','b'].map(end=>({pair,end,at:pair[end]}))).find(({at})=>Math.hypot(p.x-at.x,p.y-at.y)<=.75&&Math.abs(elevation(p.x,p.y,map)-(at.z||0))<.1);
      if(!hit){p.portal_latch=null;continue;}
      const {pair,end}=hit;if(p.portal_latch||pair.ready_at>now)continue;
      const dest=pair[end==='a'?'b':'a'];if(blocked(dest.x,dest.y,CONFIG.radius,map))continue;
      event(s,'portal',p,null,now);Object.assign(s.events.at(-1),{to_x:dest.x,to_y:dest.y,to_z:dest.z||0});
      Object.assign(p,dest,{moving:false,portal_latch:pair.id});pair.ready_at=now+CONFIG.portal_cooldown_ms;
    }
  }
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
  function lobby(now) {return {version:VERSION,layout_revision:4,scenario_id:'burgo',status:'waiting',round_id:null,round:0,players:[],events:[],event_seq:0,updated:now,expires:now+CONFIG.lobby_ms};}
  function place(s){const map=mapFor(s.scenario_id,s.layout_revision||2,s.map_variant);let pi=0,ti=0,ui=0;for(const p of s.players)Object.assign(p,{z:0},p.team==='police'?map.police[pi++]:p.team==='thief'?map.thieves[ti++]:{x:25.5,y:2+ui++*1.5});}
  function event(s,type,p,actor,now) {s.events.push({id:++s.event_seq,type,player:p?.id,actor:actor?.id,x:p?.x,y:p?.y,z:p?.z||0,at:now,round_id:s.round_id});s.events=s.events.slice(-24);}
  function start(s,now,roundId,config) {
    s.config=normalize(config);s.round++;s.round_id=roundId;s.status='countdown';s.starts=now+s.config.countdown_ms;
    s.ends=s.starts+s.config.duration_seconds*1000;s.updated=now;s.winner=null;s.reason=null;s.events=[];
    place(s);
    for(const pair of s.portals||[])pair.ready_at=now;
    for(const p of s.players){Object.assign(p,{captured:false,cell:null,portal_latch:null,input:{x:0,y:0,until:0},seq:-1,moving:false,abandoned:false,ready:false});}
  }
  function finish(s,winner,reason,now){s.status='finished';s.winner=winner;s.reason=reason;s.finished=now;s.expires=now+CONFIG.finished_ms;s.players.forEach(p=>{p.moving=false;p.input={x:0,y:0,until:0};});event(s,'finish',null,null,now);}
  function capture(s,p,actor,now,reason='capture'){
    if(p.captured)return;
    event(s,reason,p,actor,now);
    const used=new Set(s.players.filter(q=>q.captured).map(q=>q.cell));
    const map=mapFor(s.scenario_id,s.layout_revision||2,s.map_variant);p.cell=map.cells.findIndex((_,i)=>!used.has(i));p.captured=true;p.moving=false;
    Object.assign(p,map.cells[p.cell],{z:0});p.input={x:0,y:0,until:0};
    if(s.mode==='story'){const jail=s.story_jails?.find(j=>j.prisoner===p.id);if(jail)Object.assign(p,jail.position);}
  }
  function contacts(s,now){
    if(!['running','countdown'].includes(s.status))return;
    const map=mapFor(s.scenario_id,s.layout_revision||2,s.map_variant);
    const police=s.players.filter(p=>p.team==='police'&&!p.abandoned),thieves=s.players.filter(p=>p.team==='thief');
    // Capture batch precedes rescue batch. Only thieves free before AND after it can rescue.
    const free=thieves.filter(p=>!p.captured&&!p.abandoned);
    for(const p of free){const cop=police.find(q=>touching(p,q,map));if(cop)capture(s,p,cop,now);}
    const ownCrew=s.mode==='story'&&s.story_campaign==='thief'?thieves.filter(p=>p.faction!=='rival'):thieves;
    if(ownCrew.length&&ownCrew.every(p=>p.captured)){finish(s,'police','all_captured',now);return;}
    for(const p of thieves.filter(q=>q.captured&&!q.abandoned)){
      const personalRescue=s.mode==='story'&&s.mission?.rescueTargets?.includes(p.id)&&!s.mission.rescued.includes(p.id);
      const rescuer=free.find(q=>!q.captured&&q.id!==p.id&&(!personalRescue||q.id===s.players[0]?.id)&&(!(s.mode==='story'&&s.story_campaign==='thief')||(q.faction==='rival')===(p.faction==='rival'))&&touching(q,p,map));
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
        move(p,valid?input.x:0,valid?input.y:0,next-t,s.config,mapFor(s.scenario_id,s.layout_revision||2,s.map_variant));
      }
      contacts(s,next);
      transit(s,next);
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
  return {VERSION,COLORS,CONFIG,MAP,WORLDS,world,mapFor,place,capacity,canChoose,forceTeams,teamsReady,normalize,elevation,traversable,blocked,clearLine,touching,transit,move,screenInput,balance,lobby,start,finish,capture,contacts,advance,input};
});

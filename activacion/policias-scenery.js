/* User-supplied art catalog. Original PNGs are preserved byte-for-byte.
 * Cropping and background keying happen once in Canvas, never during a frame.
 * This module is presentation-only: it cannot change network simulation geometry. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.QoriChaseScenery=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const sources=['Village2','Abandoned','Choose Character','Choose Character2','ClassicalEmpire','ClassicalEmpire2','Desert','Desert2','Dessert3','Dwarves','Jungle','Objects','Orcs','SnowVillage','Statues','Trees','Trees2','Trees3','Trees4','Viking','Village'];
 const sprites={};
 // Bounds exclude row rules, selection highlights and editor badges. Each entry
 // deliberately chooses a bright, unselected variant, not the dim group header.
 function row(sheet,y,h,step,entries,offset=0){for(const [id,col,kind='building',inset=5]of entries)sprites[id]={sheet,x:Math.round(offset+col*step+inset),y:y+3,w:Math.round(step-inset*2),h:h-9,kind};}
 row('Village',0,146,200,[['cottage',0],['thatch',1],['roundhouse',3],['farmhouse',5]]);
 row('Village',147,146,200,[['timber',1],['cabin',2],['barn',3],['baker',6]]);
 row('Village',441,146,200,[['hall',1],['longhouse',2],['tavern',4]]);
 row('Village2',5,147,200,[['redhall',3],['slatehall',4],['weaver',5]],16);
 row('Village2',153,146,200,[['gable',1],['chapel',2],['manor',4]],16);
 row('Village2',300,146,200,[['bluehouse',2],['blueinn',3],['blueguild',4]],16);
 row('Village2',447,146,200,[['bluecottage',0],['bluehall',1],['courtyard',3]],16);
 row('Abandoned',0,142,200,[['hauntedhall',2],['hauntedchapel',3]]);
 row('Abandoned',145,143,200,[['watchruin',2],['leaningtower',3]]);
 row('Abandoned',291,144,200,[['hauntedinn',3],['ruincottage',4],['witchhouse',5],['ruinhome',6]],5);
 row('ClassicalEmpire',0,147,200,[['forum',2],['basilica',3]],-22);
 row('ClassicalEmpire',149,143,200,[['temple',0],['amphitheatre',1],['arena',4]] ,-22);
 row('ClassicalEmpire',296,142,200,[['villa',1],['bathhouse',6]],-22);
 row('ClassicalEmpire',443,142,200,[['imperialstatue',1,'statue'],['palace',3]],-22);
 row('ClassicalEmpire2',2,144,200,[['ivyhouse',2],['ivyvilla',3],['ivytower',6]]);
 row('ClassicalEmpire2',150,143,200,[['whitehouse',2],['whitetower',4]]);
 row('ClassicalEmpire2',296,143,200,[['bluevilla',0],['bluetemple',5]]);
 row('ClassicalEmpire2',444,141,200,[['brokenvilla',3],['brokentower',5]]);
 row('Desert',13,141,200,[['sandhouse',1],['sandhall',3]],5);
 row('Desert',309,143,200,[['sandinn',0],['sandtower',2],['domedhouse',4],['sandmerchant',5]],5);
 row('Desert',455,141,200,[['desertpalace',3],['blueobservatory',5],['blueminaret',6]],5);
 row('Desert2',0,140,200,[['mosaic',0,'ground'],['cypress',1,'tree'],['spearstatue',6,'statue']]);
 row('Desert2',148,141,200,[['palm',0,'tree'],['column',1,'statue'],['fern',2,'tree'],['queenstatue',3,'statue'],['flowerbed',6,'prop']]);
 row('Desert2',294,139,200,[['wingedlion',0,'statue'],['bluetower',1]]);
 row('Dessert3',0,140,200,[['souk',0],['desertmanor',1],['sandworkshop',2],['adobehouse',4]],9);
 row('Dessert3',145,140,200,[['sandmarket',0],['sandbaker',1],['redcanopy',6]],9);
 row('Dwarves',5,143,200,[['forge',1],['stoneguild',2],['stonehall',3]],0);
 row('Dwarves',153,142,200,[['dwarftower',2],['dwarfmill',3],['furnace',5,'prop']],0);
 row('Dwarves',300,144,200,[['dwarfmarket',1],['mine',2],['dwarftemple',3],['basalttower',4]],0);
 row('Jungle',11,144,200,[['totemtent',2],['roundtent',3],['tipi',4]],10);
 row('Jungle',159,143,200,[['canopytent',0],['paintedtent',1],['shaman',4]],10);
 row('Jungle',307,142,200,[['junglemarket',1],['palisade',3],['bamboohut',5]],10);
 row('Jungle',453,149,200,[['jungletower',0],['jungletemple',1],['mossaltar',2],['suntemple',5]],10);
 row('Objects',1,139,200,[['sackcart',0,'prop'],['crops',1,'ground'],['wheat',2,'ground'],['vines',4,'ground'],['pergola',5,'prop'],['hay',6,'prop']]);
 row('Objects',150,138,200,[['logs',1,'prop'],['potpine',2,'prop'],['topiary',3,'tree'],['flowers',5,'prop']]);
 row('Objects',301,139,200,[['purplebanner',3,'banner'],['redbanner',4,'banner'],['barrels',6,'prop']]);
 row('Objects',446,140,200,[['foodstall',0,'prop'],['pottery',1,'prop'],['chest',2,'prop'],['supplies',3,'prop'],['stonebench',5,'prop'],['well',6,'prop']]);
 row('Objects',594,122,200,[['bricks',0,'prop'],['jars',1,'prop'],['jug',2,'prop'],['fruitstall',5,'prop']]);
 row('Orcs',0,144,200,[['orcround',0],['orcsmith',1],['orchall',2],['orctower',5]]);
 row('Orcs',151,145,200,[['orcwatch',0],['orcquarter',1],['orcmarket',2]]);
 row('SnowVillage',1,144,200,[['snowcottage',3],['snowhall',4],['snowguild',5]] ,-9);
 row('SnowVillage',151,140,200,[['snowtavern',0],['snowmanor',2],['snowinn',4]],-9);
 row('SnowVillage',443,140,200,[['snowcastle',0],['abbey',3],['greathall',4]],-9);
 row('SnowVillage',592,136,200,[['cathedral',0],['moonbasilica',3],['redabbey',4],['keep',6]],-9);
 row('Statues',0,139,200,[['obelisk',0,'statue'],['goldking',1,'statue'],['goldqueen',2,'statue'],['justice',3,'statue'],['scholar',6,'statue']],-47);
 row('Statues',150,139,200,[['knightstatue',0,'statue'],['angel',5,'statue']],-47);
 row('Statues',299,140,200,[['lion',4,'statue'],['fountain',5,'prop'],['torch',6,'lamp']],-47);
 row('Statues',449,138,200,[['brazier',1,'lamp'],['pillar',2,'statue'],['coveredwagon',3,'prop'],['handcart',4,'prop']],-47);
 row('Trees',14,140,200,[['goldoak',0,'tree'],['tallcypress',3,'tree']],15);
 row('Trees',160,141,200,[['limecypress',0,'tree'],['bonsai',6,'tree']],15);
 row('Trees',307,142,200,[['oldoak',0,'tree'],['willow',3,'tree'],['weepingtree',5,'tree']],15);
 row('Trees',455,140,200,[['olive',0,'tree'],['reeds',2,'tree'],['sage',3,'tree']],15);
 row('Trees2',1,142,200,[['amberbirch',1,'tree'],['autumnoak',2,'tree'],['maple',3,'tree']],-8);
 row('Trees2',148,142,200,[['snowpine',2,'tree'],['snowfir',4,'tree']],-8);
 row('Trees2',296,140,200,[['deadwood',2,'tree'],['stump',4,'prop']],-8);
 row('Trees2',444,142,200,[['swamptree',2,'tree'],['weepingwillow',3,'tree'],['twistedtree',5,'tree']],-8);
 row('Trees3',10,142,200,[['bamboocluster',2,'tree'],['bamboo',3,'tree']],-8);
 row('Trees3',305,140,200,[['palmcluster',0,'tree'],['datepalm',2,'tree'],['leaningpalm',3,'tree']],-8);
 row('Trees3',451,141,200,[['goldpine',1,'tree'],['redpine',3,'tree']],-8);
 row('Trees3',599,137,200,[['copperelm',2,'tree'],['goldelm',4,'tree']],-8);
 row('Trees4',0,140,200,[['redmaple',4,'tree'],['redbonsai',5,'tree']],5);
 row('Trees4',147,141,200,[['redtree',0,'tree'],['cherrytree',5,'tree'],['cherry',6,'tree']],5);
 row('Trees4',294,141,200,[['sakura',1,'tree'],['sakurabough',3,'tree'],['bonsaipine',6,'tree']],5);
 row('Trees4',443,104,200,[['spirittree',0,'tree'],['hollowtree',1,'tree']],5);
 row('Viking',8,142,200,[['vikinghut',1],['stavehouse',2],['meadhall',3],['stavetower',5]],1);
 row('Viking',157,140,200,[['nordichall',1],['nordiclonghouse',2],['snowhut',5]],1);
 row('Viking',305,140,200,[['winterlodge',2],['nordicfort',4],['longhall',6]],1);
 row('Viking',451,140,200,[['nordiccastle',2],['nordicinn',3]],1);
 row('Choose Character',10,136,200,[['ranger',1,'figure'],['traveller',3,'figure'],['sentry',5,'figure']],-3);
 row('Choose Character',453,134,200,[['herbalist',0,'figure'],['merchant',2,'figure'],['dwarf',4,'figure']],13);
 row('Choose Character2',3,140,200,[['royalguard',0,'figure'],['captain',3,'figure']],4);
 row('Choose Character2',298,140,200,[['innkeeper',0,'figure'],['orcchief',4,'figure']],4);
 row('Choose Character2',592,143,200,[['porter',1,'figure'],['villager',3,'figure']],4);

 const themes={
  burgo:{build:['cottage','timber','redhall','blueinn','weaver','tavern'],trees:['oldoak','limecypress','goldoak'],props:['sackcart','well','flowers','barrels','foodstall','supplies'],figures:['innkeeper','porter'],banner:'redbanner'},
  volcan:{build:['orcsmith','forge','orcround','orchall','stoneguild'],trees:['deadwood','redmaple'],props:['furnace','basalttower','brazier','bricks'],figures:['orcchief','dwarf'],banner:'redbanner'},
  bosque:{build:['bamboohut','totemtent','jungletemple','paintedtent'],trees:['oldoak','willow','spirittree','hollowtree','bamboocluster'],props:['stump','mossaltar','logs','fern'],figures:['herbalist','ranger'],banner:'purplebanner'},
  hielo:{build:['snowcottage','snowhall','snowinn','snowtavern','nordichall','winterlodge'],trees:['snowpine','snowfir'],props:['coveredwagon','hay','obelisk','nordicfort'],figures:['sentry','porter'],banner:'purplebanner'},
  castillo:{build:['keep','greathall','abbey','stonehall','nordiccastle'],trees:['tallcypress','limecypress'],props:['knightstatue','goldking','lion','sackcart','supplies'],figures:['royalguard','captain'],banner:'redbanner'},
  victoriano:{build:['blueguild','bluehall','slatehall','manor','chapel','gable'],trees:['tallcypress','olive','goldoak'],props:['coveredwagon','well','jars','topiary','flowers'],figures:['traveller','innkeeper'],banner:'purplebanner'},
  puerto:{build:['meadhall','stavehouse','vikinghut','longhouse','barn'],trees:['datepalm','palmcluster'],props:['handcart','logs','barrels','sackcart','supplies'],figures:['porter','merchant'],banner:'redbanner'},
  desierto:{build:['sandinn','sandtower','domedhouse','blueobservatory','sandmerchant','desertpalace'],trees:['palm','datepalm','cypress'],props:['wingedlion','jars','queenstatue','bluetower','jug'],figures:['merchant','traveller'],banner:'purplebanner'},
  pantano:{build:['witchhouse','hauntedinn','bamboohut','ruincottage'],trees:['swamptree','weepingwillow','twistedtree','willow','reeds'],props:['logs','stump','fern','mossaltar'],figures:['herbalist','ranger'],banner:'purplebanner'},
  cementerio:{build:['hauntedchapel','watchruin','leaningtower','cathedral','hauntedhall'],trees:['deadwood','tallcypress','twistedtree'],props:['angel','pillar','scholar','obelisk'],figures:['royalguard','herbalist'],banner:'purplebanner'},
  nubes:{build:['palace','basilica','bluetemple','whitetower','bathhouse'],trees:['cherry','sakura','cypress'],props:['goldqueen','fountain','justice','imperialstatue'],figures:['captain','traveller'],banner:'purplebanner'},
  cristal:{build:['dwarftemple','mine','dwarftower','stonehall','basalttower'],trees:['redbonsai','bonsaipine','spirittree'],props:['pillar','justice','furnace','bricks'],figures:['dwarf','royalguard'],banner:'purplebanner'},
  reloj:{build:['dwarfmill','forge','stoneguild','blueguild','dwarftower'],trees:['amberbirch','tallcypress'],props:['furnace','bricks','barrels','coveredwagon'],figures:['dwarf','porter'],banner:'redbanner'},
  mercado:{build:['souk','sandmarket','sandbaker','redcanopy','adobehouse','junglemarket'],trees:['palm','cypress','topiary'],props:['foodstall','fruitstall','pottery','jars','flowers','hay'],figures:['merchant','innkeeper'],banner:'purplebanner'},
  biblioteca:{build:['moonbasilica','redabbey','ivytower','blueguild','whitetower'],trees:['tallcypress','bonsaipine','cherrytree'],props:['scholar','justice','imperialstatue','pillar'],figures:['traveller','herbalist'],banner:'purplebanner'},
  ruinas:{build:['brokenvilla','brokentower','jungletemple','jungletower','ruinhome'],trees:['hollowtree','oldoak','bamboo','weepingtree'],props:['mossaltar','pillar','wingedlion','obelisk'],figures:['ranger','traveller'],banner:'redbanner'},
  otono:{build:['farmhouse','roundhouse','cottage','thatch','dwarfmill'],trees:['autumnoak','maple','goldpine','redpine','copperelm','goldelm'],props:['hay','sackcart','logs','well'],figures:['villager','innkeeper'],banner:'redbanner'},
  canales:{build:['bluevilla','ivyvilla','bluehouse','bluecottage','whitehouse'],trees:['limecypress','olive','weepingtree'],props:['fountain','topiary','flowers','stonebench','handcart'],figures:['merchant','villager'],banner:'purplebanner'},
  jardin:{build:['villa','ivyhouse','bathhouse','bluetemple','forum'],trees:['cherrytree','sakura','goldoak','bonsai'],props:['fountain','goldqueen','flowerbed','pergola','stonebench'],figures:['herbalist','innkeeper'],banner:'purplebanner'},
  luna:{build:['suntemple','moonbasilica','temple','bluetemple','arena'],trees:['bonsaipine','redbonsai','sakurabough','bamboo'],props:['angel','obelisk','wingedlion','queenstatue'],figures:['ranger','captain'],banner:'purplebanner'}
 };
 function choose(list,i){return list[((i%list.length)+list.length)%list.length];}
 function plan(id,map){
  const t=themes[id]||themes.burgo;let buildings=0,trees=0,props=0;
  return map.obstacles.map((o,index)=>{
   let asset=o.art||null;if(asset){}else if(['house','cafe','shop'].includes(o.kind))asset=choose(t.build,buildings++);
   else if(o.kind==='garden')asset=choose(t.trees,trees++);
   else if(o.kind==='crates')asset=choose(t.props,props++);
   else if(o.kind==='car')asset='coveredwagon';else if(o.kind==='bench')asset='stonebench';
   return {index,asset,figure:asset&&sprites[asset].kind==='building'&&buildings%3===1?choose(t.figures,buildings):null,banner:asset&&sprites[asset].kind==='building'?t.banner:null};
  });
 }
 function createBank(document,preloaded,ImageClass){
  const images=new Map(),cache=new Map(),failed=[];let version=0;
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  function get(id){
   if(cache.has(id))return cache.get(id);const spec=sprites[id],image=spec&&images.get(spec.sheet);if(!image)return null;
   const c=canvas(spec.w,spec.h),ctx=c.getContext('2d');ctx.drawImage(image,spec.x,spec.y,spec.w,spec.h,0,0,spec.w,spec.h);
   const frame=ctx.getImageData(0,0,c.width,c.height),d=frame.data;
   // These catalog backgrounds are exact neutral greys (17/31). Keep colored
   // ink, white snow, masonry and internal grey materials. Black cast shadows
   // are replaced by a local, properly oriented contact shadow in the scene.
   for(let i=0;i<d.length;i+=4){const hi=Math.max(d[i],d[i+1],d[i+2]),lo=Math.min(d[i],d[i+1],d[i+2]),x=i/4%c.width,y=Math.floor(i/4/c.width);
    if((hi<=40&&hi-lo<=2)||(x>c.width-65&&(y>c.height-24||y<2)))d[i+3]=0;
    // The tiny neutral editor rules are not part of a subject.
    if((x<2||y<2)&&hi-lo<3)d[i+3]=0;
    if(spec.kind==='lamp'&&y<c.height*.5){const alpha=Math.max(0,Math.min(1,(hi-24)/115));d[i+3]*=alpha;}
   }
   ctx.putImageData(frame,0,0);
   let left=c.width,top=c.height,right=0,bottom=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>30){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
   if(right<=left||bottom<=top){cache.set(id,null);return null;}
   const result=canvas(right-left+1,bottom-top+1);result.getContext('2d').drawImage(c,left,top,result.width,result.height,0,0,result.width,result.height);cache.set(id,result);return result;
  }
  if(preloaded){for(const name of sources)if(preloaded[name])images.set(name,preloaded[name]);version=1;}
  const ready=preloaded||!ImageClass?Promise.resolve():Promise.all(sources.map(name=>new Promise(resolve=>{const im=new ImageClass();im.onload=()=>{images.set(name,im);resolve();};im.onerror=()=>{failed.push(name);resolve();};im.src='/activacion/scenery/'+encodeURIComponent(name)+'.png';}))).then(()=>{version++;});
  return {get,ready,get version(){return version;},get failures(){return failed.slice();},get cached(){return cache.size;}};
 }
 return {sources,sprites,themes,plan,createBank};
});

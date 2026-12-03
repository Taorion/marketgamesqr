/* Shared, versioned design document. Only explicit visual properties are accepted. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QoriDesignModel = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  const screens = ['welcome', 'capture', 'game', 'result'];
  const fonts = { Inter:'Inter, Arial, sans-serif', Montserrat:'Montserrat, Arial, sans-serif', Poppins:'Poppins, Arial, sans-serif', Lato:'Lato, Arial, sans-serif', 'Playfair Display':'"Playfair Display", Georgia, serif', Merriweather:'Merriweather, Georgia, serif', Arial:'Arial, sans-serif', Georgia:'Georgia, serif', Verdana:'Verdana, sans-serif', 'Trebuchet MS':'"Trebuchet MS", sans-serif' };
  const clamp = (n,min,max,fallback=min) => Math.min(max,Math.max(min,Number.isFinite(Number(n)) ? Number(n) : fallback));
  const color = (value,fallback='#183653') => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  function image(value) {
    if (typeof value !== 'string' || value.length > 800000) return '';
    if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (/^\/(?!\/)[^\\\s<>]*$/.test(value)) return value;
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
  }
  function layer(raw={},index=0) {
    if (!raw || typeof raw !== 'object') raw={};
    const type=['text','image','shape','logo'].includes(raw.type) ? raw.type : 'text';
    const w=clamp(raw.w,5,100,80),h=clamp(raw.h,5,100,20);
    return { id:/^[\w-]{1,70}$/.test(raw.id || '') ? raw.id : `layer-${index}`, type,
      text:String(raw.text ?? '').slice(0,1000), binding:['title','description','business','reward'].includes(raw.binding) ? raw.binding : '',
      src:image(raw.src), x:clamp(raw.x,0,100-w,7), y:clamp(raw.y,0,100-h,10), w,h,
      font:Object.hasOwn(fonts,raw.font) ? raw.font : 'Inter', size:clamp(raw.size,12,72,24),
      weight:[400,500,600,700,800].includes(Number(raw.weight)) ? Number(raw.weight) : 600,
      color:color(raw.color), fill:raw.fill === 'transparent' ? 'transparent' : color(raw.fill,'#eaf1ff'),
      align:['left','center','right'].includes(raw.align) ? raw.align : 'left',
      radius:clamp(raw.radius,0,100,0), opacity:clamp(raw.opacity,10,100,100),
      fit:raw.fit === 'cover' ? 'cover' : 'contain', hidden:raw.hidden === true, locked:raw.locked === true };
  }
  const templates = [
    {id:'essential',name:'Esencial',description:'Claro, directo y con tu marca.',background:'#f0f5ff',accent:'#0759d6',ink:'#173653',font:'Inter'},
    {id:'editorial',name:'Editorial',description:'Elegancia y tipografía con carácter.',background:'#faf3e8',accent:'#704c36',ink:'#32271f',font:'Playfair Display'},
    {id:'vibrant',name:'Vibrante',description:'Color y energía para jugar.',background:'#30206c',accent:'#f5ca68',ink:'#ffffff',font:'Poppins'},
    {id:'botanical',name:'Natural',description:'Tonos suaves y cálidos.',background:'#eaf3e9',accent:'#28604d',ink:'#183b30',font:'Lato'},
    {id:'noir',name:'Noche',description:'Una presentación sobria y premium.',background:'#141d2e',accent:'#d8b56a',ink:'#f7f1e4',font:'Montserrat'},
    {id:'pop',name:'Coral',description:'Cercanía, contraste y personalidad.',background:'#fff0eb',accent:'#b74238',ink:'#562b35',font:'Poppins'}
  ];
  function scene(template='essential',screen='welcome') {
    const t=templates.find(item=>item.id===template) || templates[0];
    const result={height:360,background:t.background,layers:[
      layer({id:'accent',type:'shape',x:83,y:5,w:14,h:18,fill:t.accent,radius:100,opacity:20}),
      layer({id:'logo',type:'logo',x:7,y:7,w:19,h:20,fill:'transparent'}),
      layer({id:'business',type:'text',binding:'business',x:30,y:11,w:62,h:12,size:14,color:t.ink,font:t.font}),
      layer({id:'title',type:'text',binding:screen==='result'?'reward':'title',x:7,y:34,w:86,h:33,size:32,weight:700,color:t.ink,font:t.font}),
      layer({id:'description',type:'text',binding:screen==='result'?'':'description',text:screen==='result'?'Tu experiencia, con un toque especial.':'',x:7,y:72,w:86,h:23,size:16,weight:400,color:t.ink,font:'Inter'})
    ]};
    const get=id=>result.layers.find(item=>item.id===id);
    if(template==='editorial') {
      Object.assign(get('logo'),{x:39,y:5,w:22,h:20});Object.assign(get('business'),{x:15,y:28,w:70,h:10,align:'center'});
      Object.assign(get('title'),{x:8,y:43,w:84,h:30,align:'center',size:30});Object.assign(get('description'),{x:10,y:79,w:80,h:18,align:'center',size:14});
      Object.assign(get('accent'),{x:10,y:39,w:80,h:35,radius:4,opacity:8});
    } else if(template==='vibrant') {
      Object.assign(get('accent'),{x:66,y:50,w:34,h:42,radius:100,opacity:28});Object.assign(get('title'),{size:34,w:82});
      result.layers.unshift(layer({id:'color-band',type:'shape',x:0,y:0,w:100,h:5,fill:t.accent}));
    } else if(template==='botanical') {
      Object.assign(get('accent'),{x:72,y:62,w:28,h:38,radius:100,opacity:14});Object.assign(get('logo'),{x:8,y:8,w:22,h:22});
      Object.assign(get('business'),{x:35,y:15,w:58,h:10});Object.assign(get('title'),{x:10,y:40,w:80,h:30,size:30});Object.assign(get('description'),{x:10,y:77,w:75,h:20});
    } else if(template==='noir') {
      Object.assign(get('business'),{x:30,y:13,w:62,h:12,align:'right'});Object.assign(get('title'),{x:10,y:42,w:80,h:30,align:'center',size:30});
      Object.assign(get('description'),{x:10,y:79,w:80,h:18,align:'center',size:14});Object.assign(get('accent'),{x:38,y:31,w:24,h:5,radius:2,opacity:85});
    } else if(template==='pop') {
      Object.assign(get('accent'),{x:70,y:0,w:30,h:100,radius:0,opacity:12});Object.assign(get('logo'),{x:7,y:7,w:24,h:23});
      Object.assign(get('business'),{x:35,y:12,w:57,h:12});Object.assign(get('title'),{size:34,y:37,h:32});
      result.layers.unshift(layer({id:'bottom-band',type:'shape',x:0,y:95,w:100,h:5,fill:t.accent,opacity:75}));
    }
    return result;
  }
  function normalize(raw={}) {
    if (!raw || typeof raw !== 'object') raw={};
    const result={version:1,enabled:raw.enabled===true,template:templates.some(t=>t.id===raw.template)?raw.template:'essential',logo:image(raw.logo),
      theme:{primary:color(raw.theme?.primary,'#0759d6'),background:color(raw.theme?.background,'#eef4fb'),headingFont:Object.hasOwn(fonts,raw.theme?.headingFont)?raw.theme.headingFont:'Inter',bodyFont:Object.hasOwn(fonts,raw.theme?.bodyFont)?raw.theme.bodyFont:'Inter',radius:clamp(raw.theme?.radius,0,32,16),buttonRadius:clamp(raw.theme?.buttonRadius,0,40,12),bodySize:clamp(raw.theme?.bodySize,14,20,16)},pages:{}};
    for(const screen of screens) {
      const page=raw.pages?.[screen] || scene(result.template,screen), ids=new Set();
      result.pages[screen]={height:clamp(page.height,200,640,360),background:color(page.background,'#f0f5ff'),layers:(Array.isArray(page.layers)?page.layers:[]).slice(0,24).map(layer).filter(item=>{if(ids.has(item.id))return false;ids.add(item.id);return true;})};
    }
    return result;
  }
  function create(template='essential') { const t=templates.find(t=>t.id===template)||templates[0];return normalize({enabled:true,template,theme:{primary:t.accent,background:t.background,headingFont:t.font},pages:Object.fromEntries(screens.map(screen=>[screen,scene(template,screen)]))}); }
  return {screens,fonts,templates,normalize,create,layer,image,clamp,color};
});

(() => {
  let activation, design, currentScreen='welcome', editable=false, selected='';
  const model=window.QoriDesignModel;
  function bind(layer) {
    return {title:activation?.title,description:activation?.description,business:activation?.business?.name,reward:activation?.reward_config?.reward_label || 'Tu beneficio'}[layer.binding] || layer.text || '';
  }
  function loadFonts(names) {
    const remote=[...new Set(names)].filter(name=>['Montserrat','Poppins','Lato','Playfair Display','Merriweather'].includes(name));
    if(!remote.length)return;
    const href='https://fonts.googleapis.com/css2?'+remote.map(name=>'family='+encodeURIComponent(name).replace(/%20/g,'+')+(name==='Lato'||name==='Merriweather'?':wght@400;700':':wght@400;500;600;700;800')).join('&')+'&display=swap';
    let link=document.getElementById('qoriDesignFonts');if(!link){link=document.createElement('link');link.id='qoriDesignFonts';link.rel='stylesheet';document.head.append(link);}if(link.href!==href)link.href=href;
  }
  function render() {
    document.getElementById('activationDesignSurface')?.remove();
    const active=Boolean(design?.enabled);document.body.classList.toggle('has-activation-design',active);
    if(!active)return;
    const page=design.pages[currentScreen] || design.pages.welcome;
    const surface=document.createElement('section');surface.id='activationDesignSurface';surface.className='activation-design-surface';surface.setAttribute('aria-label','Diseño de la activación');
    surface.style.height=page.height+'px';surface.style.background=page.background;
    surface.dataset.editable=String(editable);
    loadFonts([design.theme.headingFont,design.theme.bodyFont,...page.layers.map(l=>l.font)]);
    const style=document.documentElement.style;
    style.setProperty('--activation-primary',design.theme.primary);style.setProperty('--activation-background',design.theme.background);
    const rgb=design.theme.primary.slice(1).match(/../g).map(part=>parseInt(part,16));style.setProperty('--activation-on-primary',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>155?'#12223d':'#ffffff');
    style.setProperty('--design-heading-font',model.fonts[design.theme.headingFont]);style.setProperty('--design-body-font',model.fonts[design.theme.bodyFont]);
    style.setProperty('--design-radius',design.theme.radius+'px');style.setProperty('--design-button-radius',design.theme.buttonRadius+'px');style.setProperty('--design-body-size',design.theme.bodySize+'px');
    for(const item of page.layers) {
      if(item.hidden)continue;
      const node=document.createElement(item.binding==='title'?'h1':'div');node.className='qori-design-layer';node.dataset.designLayer=item.id;node.dataset.layerType=item.type;
      Object.assign(node.style,{left:item.x+'%',top:item.y+'%',width:item.w+'%',height:item.h+'%',opacity:item.opacity/100,borderRadius:item.radius+'px',textAlign:item.align});
      if(item.type==='text') {
        const text=document.createElement('span');text.textContent=bind(item);node.append(text);
        Object.assign(node.style,{fontFamily:model.fonts[item.font],fontSize:`clamp(${Math.round(item.size*.82)}px, ${item.size/4}cqw, ${item.size}px)`,fontWeight:item.weight,color:item.color});
      } else if(item.type==='shape') {node.style.background=item.fill;node.setAttribute('aria-hidden','true');}
      else {
        const img=document.createElement('img');img.src=model.image(item.type==='logo'?(item.src || design.logo || activation?.business?.logo_url || '/img/qori-logo.png'):item.src) || '/img/qori-logo.png';
        img.alt=item.type==='logo'?`Logo de ${activation?.business?.name || 'tu negocio'}`:item.text || 'Imagen de la activación';img.draggable=false;img.style.objectFit=item.fit;node.append(img);
      }
      if(editable) {
        node.tabIndex=0;node.setAttribute('role','button');node.removeAttribute('aria-hidden');node.setAttribute('aria-label',`${item.type==='text' ? bind(item) : item.type==='logo'?'Logo':item.type==='image'?'Imagen':'Forma'}. ${item.locked?'Bloqueado':'Seleccionar y mover'}`);
        node.classList.toggle('is-selected',item.id===selected);node.classList.toggle('is-locked',item.locked);
        if(item.id===selected&&!item.locked){const handle=document.createElement('button');handle.type='button';handle.className='design-resize-handle';handle.setAttribute('aria-label','Cambiar tamaño');node.append(handle);}
      }
      surface.append(node);
    }
    document.querySelector('.activation-head')?.after(surface);
    if(editable) attach(surface);
  }
  const send=data=>parent.postMessage({source:'qori-design-change',screen:currentScreen,...data},location.origin);
  function select(id){selected=id;send({action:'select',id});render();}
  function attach(surface) {
    surface.addEventListener('pointerdown',event=>{
      const node=event.target.closest('[data-design-layer]');if(!node)return;
      const item=design.pages[currentScreen].layers.find(l=>l.id===node.dataset.designLayer);if(!item)return;
      event.preventDefault();node.focus({preventScroll:true});const resizing=event.target.closest('.design-resize-handle');selected=item.id;
      surface.querySelectorAll('.qori-design-layer').forEach(n=>n.classList.toggle('is-selected',n===node));send({action:'select',id:item.id});
      if(item.locked)return;
      const rect=surface.getBoundingClientRect(),origin={x:item.x,y:item.y,w:item.w,h:item.h},sx=event.clientX,sy=event.clientY;
      node.setPointerCapture(event.pointerId);
      const move=e=>{
        const dx=(e.clientX-sx)/rect.width*100,dy=(e.clientY-sy)/rect.height*100;
        if(resizing){item.w=model.clamp(origin.w+dx,5,100-item.x);item.h=model.clamp(origin.h+dy,5,100-item.y);}
        else {item.x=Math.round(model.clamp(origin.x+dx,0,100-item.w)*2)/2;item.y=Math.round(model.clamp(origin.y+dy,0,100-item.h)*2)/2;}
        Object.assign(node.style,{left:item.x+'%',top:item.y+'%',width:item.w+'%',height:item.h+'%'});
      };
      const finish=e=>{node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',finish);node.removeEventListener('pointercancel',cancel);if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);send({action:'patch',id:item.id,patch:{x:item.x,y:item.y,w:item.w,h:item.h}});render();document.querySelector(`[data-design-layer="${item.id}"]`)?.focus({preventScroll:true});};
      const cancel=e=>{Object.assign(item,origin);node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',finish);node.removeEventListener('pointercancel',cancel);render();};
      node.addEventListener('pointermove',move);node.addEventListener('pointerup',finish);node.addEventListener('pointercancel',cancel);
    });
    surface.addEventListener('dblclick',event=>{const node=event.target.closest('[data-design-layer]');if(node)send({action:'editText',id:node.dataset.designLayer});});
    surface.addEventListener('keydown',event=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();send({action:'history',kind:event.shiftKey?'redo':'undo'});return;}
      const node=event.target.closest('[data-design-layer]'),item=design.pages[currentScreen].layers.find(l=>l.id===node?.dataset.designLayer);if(!item)return;
      if(event.key==='Enter'){event.preventDefault();select(item.id);return;}
      if(item.locked)return;
      const step=event.shiftKey?5:1,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
      if(delta){event.preventDefault();item.x=model.clamp(item.x+delta[0],0,100-item.w);item.y=model.clamp(item.y+delta[1],0,100-item.h);send({action:'patch',id:item.id,patch:{x:item.x,y:item.y}});render();document.querySelector(`[data-design-layer="${item.id}"]`)?.focus({preventScroll:true});}
      if(event.key==='Delete'){event.preventDefault();send({action:'delete',id:item.id});}
    });
  }
  window.QoriActivationDesign={
    apply(data){activation=data;design=model.normalize(data?.visual_config?.design);render();},
    screen(value){currentScreen=model.screens.includes(value)?value:'welcome';render();},
    editor(options={}){editable=options.editing===true && location.search.includes('studio=preview');selected=String(options.selected || '');render();},
    loadFonts
  };
})();

/* Visual tools for the existing activation studio. The real form owns publishing. */
(() => {
  const M=window.QoriDesignModel, $=id=>document.getElementById(id), esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let root, doc=M.normalize(), screen='welcome', selected='', editing=true, undo=[],redo=[], zoom=100, pendingHistory;
  const page=()=>doc.pages[screen], item=()=>page().layers.find(l=>l.id===selected), serialize=()=>JSON.stringify(doc);
  const fonts=()=>Object.keys(M.fonts).map(font=>`<option value="${esc(font)}">${esc(font)}</option>`).join('');
  function status(message){if($('studioPreviewStatus'))$('studioPreviewStatus').textContent=message;}
  function remember(){const value=serialize();if(undo.at(-1)!==value){undo.push(value);if(undo.length>30)undo.shift();}redo=[];}
  function changed(redraw=true){doc=M.normalize(doc);if(redraw)render();window.QoriActivationStudio?.refresh();}
  function transact(action){remember();action();changed();}
  function actionButton(action,label){return `<button type="button" data-design-action="${action}">${label}</button>`;}
  function mount(modal) {
    root=modal;if($('studioDesignInspector'))return;
    root.dataset.inspector='design';
    const toolbar=document.createElement('div');toolbar.className='studio-design-toolbar';
    toolbar.innerHTML=`<div class="design-mode-switch">${actionButton('design','Diseñar')}${actionButton('play','Probar')}</div><div>${actionButton('undo','↶ Deshacer')}${actionButton('redo','↷ Rehacer')}</div><label>Zoom <select id="designZoom"><option value="75">75%</option><option value="100" selected>100%</option><option value="125">125%</option></select></label>${actionButton('save','Guardar diseño')}`;
    root.querySelector('.studio-canvas-toolbar').after(toolbar);
    const catalog=root.querySelector('.studio-catalog');
    catalog.insertAdjacentHTML('afterbegin',`<nav class="design-library-tabs" aria-label="Biblioteca del editor"><button type="button" data-design-library="designs" aria-pressed="true">Diseños</button><button type="button" data-design-library="elements">Elementos</button><button type="button" data-design-library="games">Juegos</button></nav><div class="design-library" id="studioDesignLibrary"></div>`);
    root.dataset.library='designs';
    const settings=root.querySelector('.studio-settings');
    settings.insertAdjacentHTML('afterbegin',`<nav class="design-inspector-tabs"><button type="button" data-design-inspector="design" aria-pressed="true">Diseño</button><button type="button" data-design-inspector="settings">Configuración</button></nav><section id="studioDesignInspector" class="studio-design-inspector" aria-label="Propiedades del diseño"></section>`);
    const oldFont=$('studioFont');if(oldFont){const previous=oldFont.value;oldFont.innerHTML=fonts();oldFont.value=previous;}
    root.addEventListener('click',onClick);
    root.addEventListener('input',onInput);
    root.addEventListener('change',onChange);
    root.addEventListener('keydown',event=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) {event.preventDefault();history(event.shiftKey?'redo':'undo');}
    });
    window.addEventListener('message',event=>{
      if(event.origin!==location.origin||event.source!==$('studioFrame')?.contentWindow||event.data?.source!=='qori-design-change')return;
      const data=event.data;if(data.screen!==screen)return;
      window.QoriActivationStudio?.cancelRefresh();
      if(data.action==='history'){history(data.kind==='redo'?'redo':'undo');return;}
      selected=data.id;root.dataset.inspector='design';syncTabs();
      if(data.action==='patch'&&item()&&!item().locked){if(Object.entries(data.patch||{}).some(([key,value])=>item()[key]!==value)){remember();Object.assign(item(),data.patch);doc=M.normalize(doc);}renderInspector();renderToolbar();}
      else if(data.action==='delete')remove();
      else {renderInspector();root.querySelector('.studio-settings').scrollTop=0;if(data.action==='editText')($('designText')||$('designBoundText'))?.focus();}
    });
    render();
  }
  function renderLibrary(){
    if(!$('studioDesignLibrary'))return;
    if(root.dataset.library==='elements'){
      $('studioDesignLibrary').innerHTML=`<h4>Añade al lienzo</h4><p>Selecciona un elemento para editarlo y arrástralo a su lugar.</p><div class="design-element-grid">${actionButton('add-text','T Texto')}${actionButton('upload-logo','◎ Tu logo')}${actionButton('upload-image','▧ Imagen')}${actionButton('add-shape','◼ Forma')}</div><p class="design-tip">Mueve con las flechas. Mayús + flechas mueve más rápido. Arrastra la esquina para cambiar el tamaño.</p>`;
    } else {
      $('studioDesignLibrary').innerHTML=`<h4>Un punto de partida</h4><p>Aplica un diseño a esta pantalla. Puedes deshacer el cambio.</p><div class="design-template-list">${M.templates.map(t=>`<button type="button" class="design-template" data-design-template="${t.id}" style="--template-bg:${t.background};--template-ink:${t.ink};--template-accent:${t.accent}" aria-label="Aplicar diseño ${t.name}"><span class="design-template-art"><i></i><b style="font-family:${esc(M.fonts[t.font])}">Aa</b><em>Tu marca. Tu experiencia.</em></span><strong>${t.name}</strong><small>${t.description}</small></button>`).join('')}</div>`;
    }
  }
  function field(key,label,type='number',attrs='') {return `<label><span>${label}</span><input data-design-prop="${key}" type="${type}" ${attrs} value="${esc(item()?.[key]??'')}"></label>`;}
  function renderInspector(){
    if(!$('studioDesignInspector'))return;
    const openSections=new Map([...$('studioDesignInspector').querySelectorAll('details')].map(section=>[section.querySelector('summary')?.textContent,section.open]));
    const layer=item();
    $('studioDesignInspector').innerHTML=`<div class="design-inspector-heading"><small>${{welcome:'Bienvenida',capture:'Datos',game:'Juego',result:'Entrega'}[screen]}</small><h4>${layer?'Editar elemento':'Diseña esta pantalla'}</h4><p>${layer?'Cambia sus propiedades aquí o muévelo en el lienzo.':'Tu logo, tus textos y tu estilo en la activación.'}</p></div>
      <label class="design-enabled"><input id="designEnabled" type="checkbox" ${doc.enabled?'checked':''}> Usar diseño personalizado</label>
      ${layer?`<div class="design-element-actions">${actionButton('duplicate','Duplicar')}${actionButton('lock',layer.locked?'Desbloquear':'Bloquear')}${actionButton('delete','Eliminar')}</div><fieldset ${layer.locked?'disabled':''} class="design-properties">
      ${layer.type==='text'?`<label><span>Contenido</span><select data-design-prop="binding"><option value="">Texto libre</option><option value="title">Título de la activación</option><option value="description">Descripción de la activación</option><option value="business">Nombre del negocio</option><option value="reward">Nombre del beneficio</option></select></label>${!layer.binding?`<label><span>Texto</span><textarea id="designText" data-design-prop="text" maxlength="1000" rows="3">${esc(layer.text)}</textarea></label>`:'<p class="design-tip">Este texto usa el dato de Configuración. El diseño se conserva cuando cambias el contenido.</p>'}<label><span>Tipografía</span><select data-design-prop="font">${fonts()}</select></label><div class="design-two">${field('size','Tamaño','number','min="12" max="72"')}${field('color','Color','color')}</div><div class="design-two"><label><span>Peso</span><select data-design-prop="weight"><option value="400">Regular</option><option value="500">Medio</option><option value="600">Seminegrita</option><option value="700">Negrita</option><option value="800">Extra negrita</option></select></label><label><span>Alineación</span><select data-design-prop="align"><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option></select></label></div>`:''}
      ${['image','logo'].includes(layer.type)?`${actionButton(layer.type==='logo'?'upload-logo':'replace-image','Cambiar imagen')}<label><span>Descripción de la imagen</span><input data-design-prop="text" value="${esc(layer.text)}" maxlength="160"></label><label><span>Ajuste</span><select data-design-prop="fit"><option value="contain">Mostrar completa</option><option value="cover">Rellenar y recortar</option></select></label>`:''}
      ${layer.type==='shape'?field('fill','Color de la forma','color'):''}
      <div class="design-two">${field('x','Posición X (%)','number','min="0" max="100" step="0.5"')}${field('y','Posición Y (%)','number','min="0" max="100" step="0.5"')}${field('w','Ancho (%)','number','min="5" max="100"')}${field('h','Alto (%)','number','min="5" max="100"')}${field('radius','Esquinas','number','min="0" max="100"')}${field('opacity','Opacidad (%)','number','min="10" max="100"')}</div>
      <div class="design-element-actions">${actionButton('align-left','← Izquierda')}${actionButton('align-center','↔ Centrar')}${actionButton('align-right','Derecha →')}</div></fieldset>`:''}
      <details class="design-section" ${layer?'':'open'}><summary>Pantalla y estilo general</summary><div class="design-two"><label><span>Fondo de esta pantalla</span><input type="color" data-design-page="background" value="${page().background}"></label><label><span>Alto del diseño (px)</span><input type="number" data-design-page="height" min="200" max="640" value="${page().height}"></label></div><div class="design-two"><label><span>Color de botones</span><input type="color" data-design-theme="primary" value="${doc.theme.primary}"></label><label><span>Fondo de la activación</span><input type="color" data-design-theme="background" value="${doc.theme.background}"></label></div><label><span>Letra de títulos y preguntas</span><select data-design-theme="headingFont">${fonts()}</select></label><label><span>Letra de respuestas y botones</span><select data-design-theme="bodyFont">${fonts()}</select></label><div class="design-two"><label><span>Tamaño de lectura</span><input type="number" min="14" max="20" data-design-theme="bodySize" value="${doc.theme.bodySize}"></label><label><span>Esquinas de tarjetas</span><input type="number" min="0" max="32" data-design-theme="radius" value="${doc.theme.radius}"></label><label><span>Esquinas de botones</span><input type="number" min="0" max="40" data-design-theme="buttonRadius" value="${doc.theme.buttonRadius}"></label></div>${actionButton('upload-logo',doc.logo?'Cambiar logo de la activación':'Subir logo de la activación')}${actionButton('copy-all','Aplicar esta composición a las 4 pantallas')}<p class="design-tip">Cada pantalla conserva sus funciones. El logo se comparte en toda la activación. PNG, JPG o WebP, hasta 8 MB; se optimiza al subirlo.</p></details>
      <details class="design-section" open><summary>Capas <small>De adelante hacia atrás</small></summary><div class="design-layer-list">${[...page().layers].reverse().map(l=>`<div class="design-layer-row ${selected===l.id?'selected':''}"><button type="button" data-design-select="${l.id}">${l.type==='logo'?'◎':l.type==='image'?'▧':l.type==='shape'?'◼':'T'} ${esc(({title:'Título',description:'Descripción',business:'Negocio',reward:'Beneficio'}[l.binding]) || l.text?.slice(0,24) || {logo:'Logo',image:'Imagen',shape:'Forma'}[l.type] || 'Texto')}${l.locked?' 🔒':''}</button><button type="button" data-design-visible="${l.id}" aria-label="${l.hidden?'Mostrar':'Ocultar'} capa">${l.hidden?'○':'●'}</button></div>`).join('')}</div>${layer?`<div class="design-element-actions">${actionButton('forward','Traer adelante')}${actionButton('backward','Enviar atrás')}</div>`:''}</details><p class="design-tip">Guardar o publicar se hace desde Configuración. Deshacer y rehacer aplican a los cambios de diseño.</p>`;
    $('studioDesignInspector').querySelectorAll('[data-design-prop]').forEach(el=>{if(layer)el.value=layer[el.dataset.designProp]??'';});
    $('studioDesignInspector').querySelectorAll('[data-design-theme]').forEach(el=>el.value=doc.theme[el.dataset.designTheme]);
    $('studioDesignInspector').querySelectorAll('details').forEach(section=>{const key=section.querySelector('summary')?.textContent;if(openSections.has(key))section.open=openSections.get(key);});
    const boundId={title:'triviaTitleInput',description:'triviaDescriptionInput'}[layer?.binding];
    if(boundId&&$(boundId)){
      const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement(layer.binding==='description'?'textarea':'input');
      span.textContent=layer.binding==='title'?'Título de la activación':'Descripción de la activación';input.id='designBoundText';input.dataset.designBound=boundId;input.value=$(boundId).value;input.maxLength=layer.binding==='title'?180:1000;
      label.append(span,input);$('studioDesignInspector').querySelector('[data-design-prop=binding]').closest('label').after(label);
    }
    syncTabs();
  }
  function syncTabs(){root?.querySelectorAll('[data-design-inspector]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.designInspector===root.dataset.inspector)));}
  function render(){renderLibrary();renderInspector();root?.querySelectorAll('[data-design-action=undo]').forEach(b=>b.disabled=!undo.length);root?.querySelectorAll('[data-design-action=redo]').forEach(b=>b.disabled=!redo.length);root?.querySelectorAll('[data-design-action=design],[data-design-action=play]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.designAction==='design')===editing)));}
  function onInput(event){
    const el=event.target,prop=el.dataset.designProp,theme=el.dataset.designTheme,p=el.dataset.designPage;
    if(el.dataset.designBound){const bound=$(el.dataset.designBound);if(bound){bound.value=el.value;bound.dispatchEvent(new Event('input',{bubbles:true}));}return;}
    if(!prop&&!theme&&!p)return;
    if(prop&&(!item()||item().locked))return;
    if(!pendingHistory){remember();pendingHistory=true;}
    const val=el.type==='number'?Number(el.value):el.value;
    if(prop)item()[prop]=val;else if(theme)doc.theme[theme]=val;else page()[p]=val;
    doc.enabled=true;changed(false);
  }
  function onChange(event){
    const el=event.target;
    if(el.matches('[data-design-prop],[data-design-theme],[data-design-page]')){pendingHistory=false;renderInspector();renderToolbar();}
    if(el.id==='designEnabled')transact(()=>{doc.enabled=el.checked;});
    if(el.id==='designZoom'){zoom=Number(el.value);const device=root.querySelector('.studio-device');device.style.zoom=zoom/100;}
  }
  function renderToolbar(){root?.querySelectorAll('[data-design-action=undo]').forEach(b=>b.disabled=!undo.length);root?.querySelectorAll('[data-design-action=redo]').forEach(b=>b.disabled=!redo.length);}
  function history(kind){const from=kind==='undo'?undo:redo,to=kind==='undo'?redo:undo;if(!from.length)return;to.push(serialize());doc=M.normalize(JSON.parse(from.pop()));selected='';pendingHistory=false;changed();}
  function remove(){if(!item()||item().locked)return;transact(()=>{page().layers=page().layers.filter(l=>l.id!==selected);selected='';});}
  function add(type,src=''){
    if(page().layers.length>=24){status('Esta pantalla admite hasta 24 elementos. Elimina uno para añadir otro.');return;}
    transact(()=>{
      doc.enabled=true;selected='layer-'+crypto.randomUUID();
      const originalHeight=page().height,newHeight=Math.min(640,originalHeight+(type==='image'?180:120));
      let y=40,h=22;
      if(type!=='shape'&&newHeight>originalHeight+60){page().layers.forEach(layer=>{layer.y*=originalHeight/newHeight;layer.h*=originalHeight/newHeight;});page().height=newHeight;y=(originalHeight+12)/newHeight*100;h=(newHeight-originalHeight-36)/newHeight*100;}
      const layer=M.layer({id:selected,type,text:type==='text'?'Tu texto aquí':'',src,x:type==='shape'?72:12,y:type==='shape'?10:y,w:type==='text'?76:24,h:type==='shape'?18:h,size:24,fill:'#dbe9ff',color:'#183653'});
      if(type==='shape')page().layers.unshift(layer);else page().layers.push(layer);
    });
  }
  function onClick(event){
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.designLibrary){root.dataset.library=target.dataset.designLibrary;root.querySelectorAll('[data-design-library]').forEach(b=>b.setAttribute('aria-pressed',String(b===target)));renderLibrary();}
    if(target.dataset.designInspector){root.dataset.inspector=target.dataset.designInspector;syncTabs();}
    if(target.dataset.designSelect){selected=target.dataset.designSelect;editing=true;render();window.QoriActivationStudio?.refresh();}
    if(target.dataset.designVisible){transact(()=>{const layer=page().layers.find(l=>l.id===target.dataset.designVisible);if(layer)layer.hidden=!layer.hidden;});}
    if(target.dataset.designTemplate){
      const template=target.dataset.designTemplate,t=M.templates.find(t=>t.id===template);
      transact(()=>{doc.enabled=true;doc.template=template;doc.pages[screen]=M.create(template).pages[screen];doc.theme.headingFont=t.font;doc.theme.primary=t.accent;doc.theme.background=t.background;selected='';});
    }
    const action=target.dataset.designAction;if(!action)return;
    if(action==='save'){if(!new URLSearchParams(location.search).has('studio')){root.dataset.inspector='settings';root.dataset.studioPanel='settings';syncTabs();}saveGamingActivationDraft().catch(error=>status(error.message));}
    if(action==='design'||action==='play'){editing=action==='design';render();window.QoriActivationStudio?.refresh();}
    if(action==='undo'||action==='redo')history(action);
    if(action==='add-text')add('text');if(action==='add-shape')add('shape');
    if(['upload-logo','upload-image','replace-image'].includes(action))upload(action);
    if(action==='delete')remove();
    if(action==='duplicate'&&item()&&page().layers.length<24)transact(()=>{const copy={...item(),id:'layer-'+crypto.randomUUID(),locked:false,x:Math.min(100-item().w,item().x+3),y:Math.min(100-item().h,item().y+3)};page().layers.push(copy);selected=copy.id;});
    if(action==='lock'&&item())transact(()=>{item().locked=!item().locked;});
    if(action.startsWith('align-')&&item()&&!item().locked)transact(()=>{item().x=action==='align-left'?0:action==='align-right'?100-item().w:(100-item().w)/2;});
    if(['forward','backward'].includes(action)&&item()&&!item().locked)transact(()=>{const index=page().layers.indexOf(item()),next=M.clamp(index+(action==='forward'?1:-1),0,page().layers.length-1);[page().layers[index],page().layers[next]]=[page().layers[next],page().layers[index]];});
    if(action==='copy-all')transact(()=>{const current=JSON.parse(JSON.stringify(page()));for(const key of M.screens)doc.pages[key]=JSON.parse(JSON.stringify(current));});
  }
  async function upload(action){
    const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';
    const targetScreen=screen,targetId=selected;
    input.onchange=async()=>{
      const file=input.files?.[0];if(!file)return;
      try {
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('Elige una imagen PNG, JPG o WebP de hasta 8 MB.');
        const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas'),ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        let src=canvas.toDataURL('image/webp',.85);if(src.length>500000)src=canvas.toDataURL('image/webp',.6);if(src.length>650000)throw new Error('La imagen tiene demasiado detalle. Elige una versión más pequeña.');
        if(serialize().length+src.length>2200000)throw new Error('El diseño ya contiene muchas imágenes. Elimina una antes de subir otra.');
        screen=targetScreen;selected=targetId;
        if(action==='upload-logo')transact(()=>{doc.enabled=true;doc.logo=src;for(const key of M.screens){doc.pages[key].layers.filter(l=>l.type==='logo').forEach(l=>{l.src='';l.hidden=false;});if(!doc.pages[key].layers.some(l=>l.type==='logo')&&doc.pages[key].layers.length<24)doc.pages[key].layers.push(M.layer({id:'logo-'+crypto.randomUUID(),type:'logo',x:7,y:7,w:19,h:20}));}});
        else if(action==='replace-image'&&item())transact(()=>{item().src=src;});else add('image',src);
        status('Imagen añadida. Guarda el diseño para conservarla.');
      }catch(error){status(error.message);const notice=$('designUploadError')||document.createElement('p');notice.id='designUploadError';notice.role='alert';notice.textContent=error.message;$('studioDesignInspector').prepend(notice);}
    };input.click();
  }
  window.QoriDesignEditor={mount,get:()=>M.normalize(doc),restore(value){doc=M.normalize(value);selected='';undo=[];redo=[];render();window.QoriActivationStudio?.refresh();},screen(value){if(M.screens.includes(value)&&screen!==value){screen=value;selected='';pendingHistory=false;renderInspector();if(root)root.querySelector('.studio-settings').scrollTop=0;}},options:()=>({editing,selected}),reset(){this.restore({});},showDesign(){root.dataset.inspector='design';syncTabs();}};
})();

/* Qori Mail Studio. Advanced source never enters the portal DOM or bypasses server sanitation. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),studio=$('qoriMailStudio');if(!studio)return;
 let editor,mode='visual',activeTab='visual',savedRange={index:0,length:0},insertKind='link',templates=[],selectedTemplate=null,sequence=0,previewSequence=0,busy=false;
 const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const request=(route,options={})=>api('/api/business/communications/'+route,{...options,headers:authHeaders(),...(options.body?{body:JSON.stringify(options.body)}:{})});
 function status(text,error=false){$('mailStudioStatus').textContent=text;$('mailStudioStatus').classList.toggle('is-error',error);}
 function url(value,image=false){let raw=value.trim();if(/^www\./i.test(raw))raw='https://'+raw;try{const parsed=new URL(raw);if(!(image?['https:','http:']:['https:','http:','mailto:','tel:']).includes(parsed.protocol)||parsed.username||parsed.password)return '';return parsed.href;}catch{return '';}}
 function ensureEditor(){
  if(editor)return editor;
  if(!window.Quill)throw Error('No se pudo cargar el editor. Actualiza la página para volver a intentarlo.');
  editor=new Quill('#mailVisualEditor',{theme:'snow',placeholder:'Hola {{nombre}}, escribe aquí tu mensaje…',modules:{toolbar:'#mailToolbar',history:{delay:800,maxStack:100,userOnly:true}}});
  editor.root.setAttribute('role','textbox');editor.root.setAttribute('aria-label','Mensaje del correo con formato');editor.root.setAttribute('aria-multiline','true');
  editor.on('selection-change',range=>{if(range)savedRange=range;});
  editor.on('text-change',()=>{if(mode==='visual')syncText();});
  // The library toolbar provides icons; every control also has an accessible Spanish name.
  studio.querySelectorAll('.ql-picker').forEach(picker=>{const select=picker.previousElementSibling;const name=select?.getAttribute('aria-label')||'Formato';picker.querySelector('.ql-picker-label')?.setAttribute('aria-label',name);});
  return editor;
 }
 function getContent(){
  ensureEditor();
  return {version:1,mode,html:mode==='html'?$('mailHtmlSource').value:editor.getSemanticHTML(),css:mode==='html'?$('mailCssSource').value:'',preheader:$('mailPreheader').value,action_label:$('mailActionLabel').value.trim()||'Ver información'};
 }
 function syncText(){
  if(!editor)return;
  const text=mode==='visual'?editor.getText().trim():new DOMParser().parseFromString($('mailHtmlSource').value,'text/html').body.textContent.trim();
  $('communicationEmailBodyInput').value=text;
 }
 function payload(){syncText();return {subject:$('communicationSubjectInput').value.trim(),email_content:getContent(),action_url:$('communicationActionUrlInput').value.trim()};}
 function showTab(tab){
  activeTab=tab;studio.querySelectorAll('[data-mail-tab]').forEach(button=>{const active=button.dataset.mailTab===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;$(button.getAttribute('aria-controls')).hidden=!active;});
 }
 function putVisual(html){const q=ensureEditor();q.setContents(q.clipboard.convert({html}),'silent');q.history.clear();savedRange={index:0,length:0};}
 function load(item={}){
  sequence++;previewSequence++;mode=item.metadata?.email_content?.mode || 'visual';templates=[];selectedTemplate=null;
  const content=item.metadata?.email_content;
  const html=content?.html || (item.email_body?`<p>${esc(item.email_body).replace(/\r?\n/g,'<br>')}</p>`:'<p><br></p>');
  if(mode==='visual')putVisual(html);else ensureEditor().setText('','silent');
  $('mailHtmlSource').value=html;$('mailCssSource').value=content?.css||'';$('mailPreheader').value=content?.preheader||'';$('mailActionLabel').value=content?.action_label||'Ver información';$('mailTemplateName').value='';
  $('mailInsertPanel').hidden=true;studio.querySelector('[data-mail-action="update-template"]').hidden=true;$('mailPreviewFrame').removeAttribute('srcdoc');$('mailSavedTemplates').replaceChildren();
  status('');showTab(mode==='html'?'advanced':'visual');syncText();
 }
 async function preview(){
  const id=++previewSequence,session=sequence;status('Preparando la vista del correo…');
  try{const result=await request('email-preview',{method:'POST',body:payload()});if(id!==previewSequence||session!==sequence)return;
   const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src https: http: cid:; style-src 'unsafe-inline'; font-src 'none'; form-action 'none'; base-uri 'none'\">";
   $('mailPreviewFrame').srcdoc=result.html.replace('<head>','<head>'+policy);status(result.note);
  }catch(error){if(id===previewSequence&&session===sequence){$('mailPreviewFrame').removeAttribute('srcdoc');status(error.message||'No pudimos preparar la vista previa.',true);}}
 }
 async function tab(next){
  try{
   if(next==='advanced'&&mode==='visual'){$('mailHtmlSource').value=ensureEditor().getSemanticHTML();$('mailCssSource').value='';mode='html';}
   if(next==='visual'&&mode==='html'){
    if(!confirm('El editor visual adapta el HTML a sus formatos y puede simplificar tablas o diseños avanzados. Puedes seguir en HTML + CSS para conservarlos. ¿Convertir al editor visual?'))return;
    const session=sequence,result=await request('email-preview',{method:'POST',body:payload()});if(session!==sequence)return;putVisual(result.body_html);mode='visual';syncText();
   }
   showTab(next);if(next==='preview')await preview();if(next==='templates')await fetchTemplates();
  }catch(error){status(error.message,true);}
 }
 function insertPanel(kind){
  const q=ensureEditor();insertKind=kind;savedRange=q.getSelection()||savedRange;
  $('mailInsertTitle').textContent=kind==='image'?'Inserta una imagen':'Inserta o edita un enlace';$('mailInsertTextLabel').textContent=kind==='image'?'Descripción de la imagen':'Texto que verá el contacto';
  $('mailInsertText').value=kind==='image'?'':q.getText(savedRange.index,savedRange.length);$('mailInsertUrl').value=kind==='image'?'':q.getFormat(savedRange).link||'';$('mailInsertError').textContent='';$('mailInsertPanel').hidden=false;$('mailInsertText').focus();
 }
 function insert(){
  const href=url($('mailInsertUrl').value,insertKind==='image'),label=$('mailInsertText').value.trim();
  if(!href||!label){$('mailInsertError').textContent='Escribe el texto y una dirección completa válida. Ejemplo: https://tuempresa.com/catalogo';return;}
  const q=ensureEditor();q.focus();q.setSelection(savedRange.index,savedRange.length,'silent');q.history.cutoff();
  if(insertKind==='image'){
   q.deleteText(savedRange.index,savedRange.length,'user');q.insertEmbed(savedRange.index,'image',href,'user');q.formatText(savedRange.index,1,'alt',label,'user');q.setSelection(savedRange.index+1,0,'silent');
  }else{
   const format=q.getFormat(savedRange);delete format.link;q.deleteText(savedRange.index,savedRange.length,'user');q.insertText(savedRange.index,label,{...format,link:href},'user');q.setSelection(savedRange.index+label.length,0,'silent');q.format('link',false,'silent');
  }
  q.history.cutoff();$('mailInsertPanel').hidden=true;syncText();status('Enlace o imagen añadido. Compruébalo en Vista previa.');
 }
 const starters=[
  {name:'Bienvenida',subject:'Hola {{nombre}}, qué bueno tenerte aquí',html:'<h2>¡Bienvenido, {{nombre}}!</h2><p>Gracias por acercarte a nuestro negocio.</p><p><strong>[Presenta aquí lo que puedes hacer por tu cliente.]</strong></p><p>Queremos ayudarte a encontrar lo que necesitas. Responde a este correo y conversemos.</p>',label:'Conocer nuestra oferta'},
  {name:'Promoción',subject:'{{nombre}}, tenemos una novedad para ti',html:'<h2>Una oportunidad para ti</h2><p>Hola {{nombre}},</p><p><strong>[Describe aquí tu oferta y su beneficio.]</strong></p><ul><li>Qué incluye: [detalle]</li><li>Disponible hasta: [fecha]</li><li>Condiciones: [condiciones]</li></ul><p>Conoce los detalles y elige lo que mejor se adapta a ti.</p>',label:'Ver la promoción'},
  {name:'Boletín',subject:'Novedades que queremos compartir contigo',html:'<h2>Lo nuevo en nuestro negocio</h2><p>Hola {{nombre}}, estas son las novedades que preparamos para ti.</p><h3>[Primera novedad]</h3><p>[Explica aquí lo que cambia y por qué puede interesarle al cliente.]</p><h3>[Segunda novedad]</h3><p>[Agrega los detalles y el siguiente paso.]</p><p><em>Gracias por ser parte de nuestra comunidad.</em></p>',label:'Conocer las novedades'},
 ];
 function renderTemplates(){
  $('mailSavedTemplates').innerHTML=templates.length?templates.map(t=>`<article class="mail-template-card"><strong>${esc(t.name)}</strong><small>${esc(t.subject||'Sin asunto')}</small><div><button type="button" data-mail-template="${esc(t.id)}">Usar plantilla</button><button type="button" data-mail-delete="${esc(t.id)}" aria-label="Eliminar ${esc(t.name)}">Eliminar</button></div></article>`).join(''):'<p class="mail-empty">Todavía no hay plantillas guardadas. Diseña tu mensaje y guárdalo con un nombre.</p>';
  $('mailStarterTemplates').innerHTML=starters.map((t,i)=>`<article class="mail-template-card"><span class="mail-starter-number">0${i+1}</span><strong>${esc(t.name)}</strong><small>${esc(t.subject)}</small><button type="button" data-mail-starter="${i}">Empezar con este diseño</button></article>`).join('');
 }
 async function fetchTemplates(){const session=sequence;status('Cargando plantillas de tu empresa…');try{const result=await request('email-templates');if(session!==sequence)return;templates=result.templates||[];renderTemplates();status('Elige una plantilla o guarda el diseño actual.');}catch(error){if(session===sequence){templates=[];renderTemplates();status(error.message,true);}}}
 function applyTemplate(t){
  if(!confirm('Se reemplazarán el asunto, el diseño y el botón del mensaje actual. La audiencia se conserva. ¿Usar esta plantilla?'))return;
  const c=t.email_content||{version:1,mode:'visual',html:t.html,css:'',preheader:'',action_label:t.label};
  mode=c.mode;$('communicationSubjectInput').value=t.subject||'';$('mailHtmlSource').value=c.html;$('mailCssSource').value=c.css||'';$('mailPreheader').value=c.preheader||'';$('mailActionLabel').value=c.action_label||'Ver información';$('communicationActionUrlInput').value=t.action_url||'';
  if(mode==='visual')putVisual(c.html);selectedTemplate=t.id?t:null;$('mailTemplateName').value=t.name;studio.querySelector('[data-mail-action="update-template"]').hidden=!selectedTemplate;
  syncText();showTab(mode==='html'?'advanced':'visual');status('Plantilla aplicada. Personaliza el mensaje y revisa su enlace antes de enviarlo.');
 }
 async function saveTemplate(update){
  const name=$('mailTemplateName').value.trim();if(name.length<2){status('Escribe un nombre de al menos 2 caracteres para tu plantilla.',true);return;}
  if(update&&!selectedTemplate)return;const session=sequence;
  const result=await request('email-templates'+(update?'/'+selectedTemplate.id:''),{method:update?'PUT':'POST',body:{...payload(),name,...(update?{revision:selectedTemplate.revision}:{})}});
  if(session!==sequence)return;await fetchTemplates();selectedTemplate=result.template;studio.querySelector('[data-mail-action="update-template"]').hidden=false;status(update?'Plantilla actualizada.':'Plantilla guardada para tu empresa.');
 }
 studio.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.mailTab){await tab(button.dataset.mailTab);return;}
  if(button.dataset.mailWidth){$('mailPreviewStage').classList.toggle('is-mobile',button.dataset.mailWidth==='mobile');studio.querySelectorAll('[data-mail-width]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));return;}
  if(button.dataset.mailStarter){applyTemplate(starters[Number(button.dataset.mailStarter)]);return;}
  if(button.dataset.mailTemplate){applyTemplate(templates.find(t=>t.id===button.dataset.mailTemplate));return;}
  if(busy)return;
  try{
   if(button.dataset.mailDelete){if(!confirm('¿Eliminar esta plantilla? Los correos ya guardados se conservan.'))return;busy=true;button.disabled=true;await request('email-templates/'+button.dataset.mailDelete,{method:'DELETE'});if(selectedTemplate?.id===button.dataset.mailDelete){selectedTemplate=null;studio.querySelector('[data-mail-action="update-template"]').hidden=true;}await fetchTemplates();return;}
   switch(button.dataset.mailAction){
    case 'link':case 'image':insertPanel(button.dataset.mailAction);break;
    case 'insert':insert();break;
    case 'cancel-insert':$('mailInsertPanel').hidden=true;ensureEditor().focus();break;
    case 'unlink':ensureEditor().formatText(savedRange.index,savedRange.length||1,'link',false,'user');break;
    case 'name':ensureEditor().insertText(savedRange.index,'{{nombre}}','user');break;
    case 'undo':ensureEditor().history.undo();break;
    case 'redo':ensureEditor().history.redo();break;
    case 'refresh-preview':await preview();break;
    case 'reload-templates':await fetchTemplates();break;
    case 'save-template':case 'update-template':busy=true;button.disabled=true;await saveTemplate(button.dataset.mailAction==='update-template');break;
   }
  }catch(error){status(error.message||'No pudimos completar esta acción.',true);}finally{busy=false;button.disabled=false;}
 });
 studio.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!$('mailInsertPanel').hidden){event.preventDefault();event.stopPropagation();$('mailInsertPanel').hidden=true;ensureEditor().focus();return;}
  if(event.key==='Enter'&&event.target.closest('#mailInsertPanel')){event.preventDefault();insert();return;}
  const current=event.target.closest('[data-mail-tab]');if(!current||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();const tabs=[...studio.querySelectorAll('[data-mail-tab]')];let i=tabs.indexOf(current);i=event.key==='Home'?0:event.key==='End'?3:(i+(event.key==='ArrowLeft'?-1:1)+4)%4;tabs[i].focus();tabs[i].click();
 });
 $('mailHtmlSource').addEventListener('input',syncText);
 document.addEventListener('click',event=>{
  const shortcut=event.target.closest('[data-mail-jump]');if(!shortcut)return;
  const sections={message:'.communication-email-fields:not(.hidden),.communication-whatsapp-fields:not(.hidden),.communication-social-fields:not(.hidden)',audience:'#communicationComposerAudience',settings:'.communication-composer-foundation',attachments:'.communication-email-attachments-section:not(.hidden),.communication-media-section'};
  const target=document.querySelector(sections[shortcut.dataset.mailJump]);if(target&&!target.classList.contains('hidden'))target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
 window.QoriMailEditor={load,getContent,sync:syncText,close:()=>{sequence++;previewSequence++;$('mailPreviewFrame').removeAttribute('srcdoc');},validate:()=>{syncText();if(!$('communicationEmailBodyInput').value.trim())throw Error('Escribe el mensaje del correo.');return getContent();}};
})();

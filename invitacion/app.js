(() => {'use strict';
 const $=id=>document.getElementById(id);let invitation;
 const publicUrl=value=>{if(typeof value!=='string'||!value.trim())return null;try{const url=new URL(value,location.origin);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url:null;}catch{return null;}};
 const personalUrl=value=>{const url=publicUrl(value);return url?.origin===location.origin&&/^\/invitacion\/[A-Za-z0-9_-]{43}$/.test(url.pathname)?url.href:null;};
 function setLink(id,value,label){const node=$(id),url=publicUrl(value);node.hidden=!url;if(url)node.href=url.href;else node.removeAttribute('href');if(label)node.textContent=label;}
 function downloadBlob(content,type,filename){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function render(data){
  invitation=data;const active=data.status==='ACTIVE',event=data.event||{},url=personalUrl(data.personal_invitation_url);
  $('status').textContent=data.message;$('status').classList.toggle('error',!active);$('title').textContent=data.title;$('attendee').textContent=data.attendee_name;$('business').textContent=data.business?.name||'Qori';document.title=data.title+' · Tu invitación';
  if(/^#[0-9a-f]{6}$/i.test(data.business?.primary_color||''))document.documentElement.style.setProperty('--brand',data.business.primary_color);
  const logo=data.business?.logo_url;if(logo&&(/^data:image\/(png|jpeg|webp);base64,/i.test(logo)||publicUrl(logo))){$('logo').src=logo;$('logo').alt=data.business.name;$('logo').hidden=false;}
  $('modality').textContent=({VIRTUAL:'Encuentro virtual',HYBRID:'Encuentro presencial y virtual',IN_PERSON:'Encuentro presencial'})[event.modality]||'Tu invitación';
  const date=/^\d{4}-\d{2}-\d{2}$/.test(event.date||'')?new Date(event.date+'T12:00:00Z'):null;
  $('date').textContent=date&&!Number.isNaN(date.getTime())?new Intl.DateTimeFormat('es-CO',{dateStyle:'full',timeZone:'UTC'}).format(date):'Consulta la fecha con el organizador';
  $('timeRow').hidden=!event.time;$('time').textContent=event.time?event.time+' · '+(event.timezone||'America/Bogota'):'';
  $('placeRow').hidden=!event.location;$('place').textContent=event.location||'';
  setLink('meeting',active?event.meeting_url:null);setLink('page',active?event.page_url:null,event.page_label||'Ver página del evento ↗');
  $('eventHint').textContent=!active?'Los accesos de esta invitación no están disponibles.':event.meeting_url||event.page_url?'Abre la reunión el día del evento. Tus accesos están aquí.':'Sigue las indicaciones del organizador para asistir.';
  $('qr').hidden=!active||!data.qr_image_data_url;$('download').hidden=$('qr').hidden;
  if(!$('qr').hidden){$('qr').src=data.qr_image_data_url;$('download').href=data.qr_image_data_url;}else{$('qr').removeAttribute('src');$('download').removeAttribute('href');}
  setLink('another',data.registration_url);$('calendar').hidden=!active||!date;
  $('copy').disabled=!url;$('share').disabled=!url;
  if(url){try{localStorage.setItem('qori-personal-invitation:'+data.activation_slug,new URL(url).pathname);$('saveHint').textContent='Tu acceso quedó guardado en este navegador. Para conservarlo también en otro equipo, copia el enlace o descarga tu invitación.';}catch{$('saveHint').textContent='Copia el enlace o descarga tu invitación antes de cerrar. Este navegador no permite guardar el acceso automáticamente.';}}
  $('content').hidden=false;$('invitation').setAttribute('aria-busy','false');
 }
 async function copy(){const url=personalUrl(invitation?.personal_invitation_url);if(!url)return;try{await navigator.clipboard.writeText(url);$('actionStatus').textContent='Enlace copiado. Guárdalo en tus notas o envíatelo para volver cuando quieras.';}catch{$('copyFallback').value=url;$('copyFallback').hidden=false;$('copyFallback').select();$('actionStatus').textContent='Copia este enlace y consérvalo para el evento.';}}
 $('copy').addEventListener('click',copy);
 $('share').addEventListener('click',async()=>{const url=personalUrl(invitation?.personal_invitation_url);if(!url)return;if(!navigator.share){await copy();return;}try{await navigator.share({title:invitation.title,text:'Mi invitación personal al evento',url});$('actionStatus').textContent='Invitación compartida.';}catch(error){if(error.name!=='AbortError')await copy();}});
 const icsText=value=>String(value||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 $('calendar').addEventListener('click',()=>{
  const event=invitation?.event,url=personalUrl(invitation?.personal_invitation_url);if(!event?.date||!url)return;
  const day=event.date.replaceAll('-',''),zone=/^[A-Za-z_]+(?:\/[A-Za-z_]+)*$/.test(event.timezone||'')?event.timezone:'America/Bogota';
  const start=event.time?'DTSTART;TZID='+zone+':'+day+'T'+event.time.replace(':','')+'00':'DTSTART;VALUE=DATE:'+day;
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Qori//Invitaciones//ES','BEGIN:VEVENT','UID:'+location.pathname.split('/').pop()+'@gosqori.com','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),start,'SUMMARY:'+icsText(invitation.title),'DESCRIPTION:'+icsText('Abre tu invitación personal para ver el QR y entrar al evento: '+url),'URL:'+url,...(event.location?['LOCATION:'+icsText(event.location)]:[]),'END:VEVENT','END:VCALENDAR'];
  downloadBlob(lines.join('\r\n')+'\r\n','text/calendar;charset=utf-8','mi-invitacion.ics');$('actionStatus').textContent='Archivo de calendario descargado. Ábrelo para guardar el evento.';
 });
 async function load(){try{const token=location.pathname.split('/').filter(Boolean)[1];if(!/^[A-Za-z0-9_-]{43}$/.test(token||''))throw Error('El enlace de esta invitación está incompleto.');const response=await fetch('/api/public/invitations/'+encodeURIComponent(token),{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error(data.error?.message||'No pudimos abrir tu invitación. Revisa el enlace.');render(data);}catch(error){$('status').textContent=error.message;$('status').classList.add('error');$('invitation').setAttribute('aria-busy','false');}}
 load();
})();

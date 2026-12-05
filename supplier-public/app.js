(async()=>{
 const {esc,profile}=SupplierUI,token=location.hash.slice(1),message=document.getElementById('spPublicMessage'),body=document.getElementById('spPublicBody');
 async function call(method,data){const r=await fetch(`/api/public/suppliers/${encodeURIComponent(token)}`,{method,headers:{'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});const result=await r.json();if(!r.ok)throw new Error(result.error?.message||result.message||'No pudimos completar la solicitud.');return result;}
 function validatePortfolio(file){
  if(!/\.pdf$/i.test(file.name)||(file.type&&file.type!=='application/pdf'))throw new Error('Elige un archivo PDF para tu portafolio.');
  if(!file.size||file.size>5*1024*1024)throw new Error('El portafolio debe pesar entre 1 byte y 5 MB. Reduce el tamaño del PDF y vuelve a seleccionarlo.');
  if(file.name.length>180)throw new Error('Acorta el nombre del archivo a máximo 180 caracteres.');
 }
 async function portfolioData(file){
  validatePortfolio(file);
  const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('No pudimos leer el PDF. Vuelve a seleccionarlo.'));reader.readAsDataURL(file);});
  return {name:file.name,mime:'application/pdf',base64};
 }
 try{
  if(!/^[a-f0-9]{48}$/.test(token))throw new Error('Abre el enlace o escanea el QR que te compartió la empresa.');
  const ctx=await call('GET');document.getElementById('spBusiness').textContent=`Conviértete en proveedor de ${ctx.name}`;
  body.innerHTML=`<h2>Presenta tu empresa</h2><p>${esc(ctx.introduction)}</p><p class="sp-muted">Los campos con * son obligatorios. Puedes describir tu portafolio y las condiciones que ofreces.</p><form><div class="sp-grid">${profile()}<section class="sp-panel sp-full" aria-labelledby="spPortfolioTitle"><h3 id="spPortfolioTitle">Tu portafolio de productos y servicios</h3><p>Adjunta tu catálogo o presentación comercial para que la empresa conozca lo que ofreces.</p><label>Portafolio PDF (opcional)<input name="portfolio_file" type="file" accept="application/pdf,.pdf" aria-describedby="spPortfolioHelp spPortfolioStatus"></label><p class="sp-muted" id="spPortfolioHelp">Un archivo PDF sin contraseña, de máximo 5 MB. Solo la empresa receptora podrá descargarlo desde tu expediente.</p><p id="spPortfolioStatus" role="status"></p><button type="button" id="spRemovePortfolio" hidden>Quitar archivo</button></section></div><div class="sp-trap" aria-hidden="true"><label>No completar<input name="website_trap" tabindex="-1" autocomplete="off"></label></div><label class="sp-check"><input type="checkbox" name="consent" required>Autorizo a ${esc(ctx.name)} a usar estos datos y el portafolio adjunto para evaluar mi inscripción y contactarme sobre su relación con proveedores.</label><p class="sp-muted">La inscripción no garantiza aprobación ni genera una compra. Para actualizar o retirar tus datos, contacta a la empresa receptora.</p><button class="sp-primary" type="submit">Enviar inscripción →</button></form>`;
  const form=body.querySelector('form'),request_id=crypto.randomUUID(),fileInput=form.elements.portfolio_file,fileStatus=document.getElementById('spPortfolioStatus'),remove=document.getElementById('spRemovePortfolio');
  fileInput.onchange=()=>{fileInput.setCustomValidity('');const file=fileInput.files[0];remove.hidden=!file;if(!file){fileStatus.textContent='';return;}try{validatePortfolio(file);fileStatus.textContent=`Listo para enviar: ${file.name} · ${file.size<1048576?Math.max(1,Math.ceil(file.size/1024))+' KB':(file.size/1048576).toLocaleString('es-CO',{maximumFractionDigits:2})+' MB'}`;}catch(e){fileStatus.textContent=e.message;fileInput.setCustomValidity(e.message);}};
  remove.onclick=()=>{fileInput.value='';fileInput.setCustomValidity('');fileStatus.textContent='Archivo retirado. Puedes seleccionar otro PDF.';remove.hidden=true;};
  form.onsubmit=async e=>{
   e.preventDefault();const btn=form.querySelector('button[type=submit]');if(btn.disabled)return;btn.disabled=true;fileInput.disabled=true;remove.disabled=true;
   const file=fileInput.files[0];message.textContent=file?'Enviando inscripción y portafolio PDF…':'Enviando inscripción…';
   try{
    const data=Object.fromEntries(new FormData(form));delete data.portfolio_file;data.consent=form.elements.consent.checked;data.request_id=request_id;
    if(file)data.portfolio=await portfolioData(file);
    const result=await call('POST',data);
    body.innerHTML=`<div class="sp-success"><span aria-hidden="true">✓</span><h2>Inscripción recibida</h2><p>${esc(result.message)}</p><p>Gracias por presentar tu empresa${file?' y compartir tu portafolio':''}. No necesitas crear una cuenta ni volver a enviar el formulario.</p></div>`;message.textContent='';
   }catch(e){message.textContent=e.message;message.scrollIntoView({behavior:'smooth',block:'center'});btn.disabled=false;fileInput.disabled=false;remove.disabled=false;}
  };
 }catch(e){message.textContent=e.message;document.getElementById('spBusiness').textContent='Inscripción de proveedores';}
})();

(() => {
  'use strict';
  const $=selector=>document.querySelector(selector);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=value=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(value);
  const veterinary=location.pathname.includes('/veterinario/');
  const menu=$('#menuToggle'),nav=$('#invitationNav');
  function closeMenu(){menu.setAttribute('aria-expanded','false');nav.classList.remove('is-open');}
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);});
  nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus();}});
  function bindTabs(selector,onSelect){
    const tabs=[...document.querySelectorAll(selector)];
    function choose(index,focus=false){
      tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;});
      onSelect(tabs[index],index);
      if(focus)tabs[index].focus({preventScroll:true});
    }
    tabs.forEach((tab,i)=>{
      tab.addEventListener('click',()=>choose(i));
      tab.addEventListener('keydown',event=>{
        let next;
        if(['ArrowDown','ArrowRight'].includes(event.key))next=(i+1)%tabs.length;
        else if(['ArrowUp','ArrowLeft'].includes(event.key))next=(i+tabs.length-1)%tabs.length;
        else if(event.key==='Home')next=0;
        else if(event.key==='End')next=tabs.length-1;
        else return;
        event.preventDefault();choose(next,true);
      });
    });
    return choose;
  }
  const products={
    empresa:{label:'EL ESPACIO DEL NEGOCIO',title:'Organizar, atraer y dar continuidad.',body:'El negocio reúne clientes, ventas, campañas y proveedores; crea activaciones y beneficios para sus clientes.',features:['Clientes, agenda y seguimiento comercial.','Campañas, comunicaciones y gamificación.','Catálogos, compras, proveedores y resultados.'],href:'/',link:'Conocer Qori Empresa'},
    customer:{label:'LA EXPERIENCIA DE SUS CLIENTES',title:'Los beneficios siguen con el cliente.',body:'Qori Customer reúne los regalos, tarjetas y beneficios que recibe una persona de los negocios, y le muestra cómo utilizarlos.',features:['Consultar regalos y beneficios recibidos.','Seguir tarjetas de sellos y sus condiciones.','Acceder al recorrido para utilizar cada beneficio.'],href:'/qori-customer/',link:'Conocer Qori Customer'},
    seller:{label:'TU ESPACIO COMO EMBAJADOR',title:'Una recomendación con seguimiento.',body:'Tu portal reúne la actividad comercial: contactos, demostraciones, enlaces personales, negocios atribuidos y resultados.',features:['Organiza contactos y próximas acciones en Mi CRM.','Prepara demostraciones y consulta Qori Academy.','Revisa enlaces, comisiones y comprobantes de pago.'],href:'/seller/',link:'Conocer el Portal de embajadores'}
  };
  const chooseProduct=bindTabs('[data-product]',tab=>{
    const p=products[tab.dataset.product],panel=$('#productPanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.innerHTML=`<span class="panel-label">${p.label}</span><h3>${p.title}</h3><p>${p.body}</p><ul class="feature-list">${p.features.map(feature=>'<li>'+feature+'</li>').join('')}</ul><a class="text-link" href="${p.href}">${p.link} ↗</a>`;
  });
  chooseProduct(0);
  const cases={
    retail:{question:'¿Qué haces hoy para que alguien que te compra por primera vez vuelva a tu negocio?',cards:[['LA NECESIDAD','Una razón para regresar.','El comercio quiere dar continuidad a la relación después de una primera compra.'],['UNA HERRAMIENTA POSIBLE','Un programa de sellos.','El negocio define las condiciones y el beneficio que puede respaldar.'],['TU SIGUIENTE PASO','Una demostración concreta.','Presenta el recorrido, revisa el programa o plan y acuerda una próxima conversación.']]},
    food:{question:'¿Cómo invitas a volver a una persona que disfrutó su primera visita?',cards:[['LA NECESIDAD','Que la visita tenga continuidad.','El café o restaurante quiere seguir presente después de atender a un nuevo cliente.'],['UNA HERRAMIENTA POSIBLE','Un regalo o un beneficio.','Puede presentar un producto con Pensé en ti o usar sellos para reconocer compras recurrentes.'],['TU SIGUIENTE PASO','Muestra un caso sencillo.','Pregunta qué producto puede ofrecer y explica las condiciones, la validación y los tickets cuando correspondan.']]},
    services:{question:'Cuando alguien pregunta por tus servicios, ¿cómo registras lo que necesita y cuándo volverás a contactarlo?',cards:[['LA NECESIDAD','Dar seguimiento a cada interesado.','El profesional o equipo quiere conservar el contexto de las consultas que recibe.'],['UNA HERRAMIENTA POSIBLE','Contactos, agenda y cotizaciones.','Qori Empresa permite organizar la relación comercial y las próximas acciones, según el plan.'],['TU SIGUIENTE PASO','Conecta la herramienta con su trabajo.','Presenta un ejemplo de contacto y seguimiento; revisa qué capacidades necesita el negocio.']]},
    pets:{question:'¿Cómo das a tus clientes una razón para volver al pet shop o al servicio de peluquería?',cards:[['LA NECESIDAD','Una relación que se cuida.','Pet shops y servicios para mascotas pueden buscar continuidad en sus visitas y compras.'],['UNA HERRAMIENTA POSIBLE','Sellos, regalos o activaciones.','El establecimiento define los productos, beneficios y condiciones que puede respaldar.'],['TU SIGUIENTE PASO','Parte de una necesidad comercial.','Presenta un recorrido de compra o fidelización y respeta los compromisos profesionales de cada contacto.']]}
  };
  const chooseCase=bindTabs('[data-case]',tab=>{
    const data=cases[tab.dataset.case];$('#casePanel').setAttribute('aria-labelledby',tab.id);
    $('#scenarios').innerHTML=data.cards.map(([label,title,body])=>`<article><span>${label}</span><h3>${title}</h3><p>${body}</p></article>`).join('');
    $('#conversationQuote').textContent=data.question;
  });
  chooseCase(veterinary?3:0);
  document.querySelectorAll('[data-sector]').forEach(link=>{if(link.dataset.sector===(veterinary?'veterinario':'general'))link.setAttribute('aria-current','page');});
  const steps=[
    {title:'Todo empieza con tu solicitud.',body:'Registra tus datos, revisa las condiciones y completa tu expediente. El acceso comercial requiere aprobación de Qori.',flow:['Solicitud','Documentación','Revisión de Qori','Acceso habilitado'],tip:'Si Qori crea tu cuenta, recibirás un enlace personal para activar tu contraseña.'},
    {title:'Conoce la experiencia antes de recomendarla.',body:'Después de la aprobación, entra a Demo Qori desde tu portal. Explora una herramienta y prepara una demostración que responda a una necesidad concreta.',mock:['DEMO QORI · EJEMPLO ILUSTRATIVO','Prepara una primera demostración','Producto','Beneficio','Validación'],tip:'En Qori Academy puedes consultar videos, materiales y práctica de objeciones. Verifica siempre el alcance del plan.'},
    {title:'Una conversación, un siguiente paso.',body:'En Mi CRM registra al contacto autorizado: negocio, nombre, correo y próximo seguimiento. Anota la necesidad y conserva sus datos actualizados.',mock:['MI CRM · EJEMPLO ILUSTRATIVO',veterinary?'Pet shop · Contacto por conversar':'Comercio · Contacto por conversar','Necesidad identificada','Próximo seguimiento'],tip:'El correo del contacto debe coincidir con el que use al registrarse desde el enlace de CRM.'},
    {title:'El negocio decide y contrata directamente.',body:'Desde el contacto de Mi CRM, usa Compartir suscripción. El titular recibe su enlace, elige un plan, registra sus propios datos y paga directamente a Qori cuando corresponde.',flow:['Tu enlace','Registro del titular','Pago confirmado','Negocio atribuido'],tip:'Si el negocio ya tiene cuenta, acompaña su renovación o cambio de plan desde esa cuenta y verifica la atribución. Evita duplicar registros.'},
    {title:'Distingue cada resultado.',body:'En Mis negocios revisa las cuentas atribuidas. En Mis comisiones consulta lo causado y pendiente; en Mis pagos, los comprobantes disponibles.',flow:['Negocio registrado','Compra confirmada','Comisión causada','Pago realizado'],tip:'El registro no equivale a una compra pagada. La comisión y su desembolso dependen de las condiciones del programa y la verificación correspondiente.'}
  ];
  let currentStep=0;
  const chooseStep=bindTabs('[data-step]',(tab,index)=>{
    currentStep=index;const step=steps[index];$('#portalPanel').setAttribute('aria-labelledby',tab.id);
    $('#stepContent').innerHTML=`<h3>${step.title}</h3><p>${step.body}</p>`+(step.flow?`<div class="process-card">${step.flow.map((text,i)=>i===step.flow.length-1?'<strong>'+text+'</strong>':'<span>'+text+'</span>').join('')}</div>`:`<div class="portal-mock"><small>${step.mock[0]}</small><strong>${step.mock[1]}</strong>${step.mock.slice(2).map(text=>'<span>'+text+'</span>').join('')}</div>`)+`<p class="panel-tip">${step.tip}</p>`;
    $('#previousStep').disabled=index===0;$('#nextStep').disabled=index===steps.length-1;$('#stepPosition').textContent=(index+1)+' de '+steps.length;
  });
  chooseStep(0);
  $('#previousStep').onclick=()=>{if(currentStep>0)chooseStep(currentStep-1,true);};
  $('#nextStep').onclick=()=>{if(currentStep<steps.length-1)chooseStep(currentStep+1,true);};

  let plans=[],loading=false;
  const select=$('#commissionPlan'),count=$('#commissionCount'),result=$('#commissionMonths'),status=$('#commissionStatus'),retry=$('#commissionRetry');
  function drawCommission(){
    const number=Number(count.value),plan=plans.find(item=>item.code===select.value);
    if(!plan||!Number.isInteger(number)||number<1||number>100){result.replaceChildren();count.setAttribute('aria-invalid','true');status.textContent='Indica entre 1 y 100 negocios y selecciona un plan para ver el ejemplo.';return;}
    count.removeAttribute('aria-invalid');
    const maximum=Math.max(...plan.months.map(month=>month.reference_commission_cop*number),1);
    result.innerHTML=plan.months.map(month=>`<article><div class="bar-track" aria-hidden="true"><i class="bar-fill" style="--bar:${Math.max(2,month.reference_commission_cop*number/maximum*100)}%"></i></div><span>Mes ${month.month}</span><strong>${money(month.reference_commission_cop*number)}</strong><small>${Math.round(month.rate*100)}% de la base</small></article>`).join('');
    status.innerHTML=`Total bruto de referencia de seis meses<strong>${money(plan.reference_total_cop*number)}</strong><span>${number} ${number===1?'negocio nuevo':'negocios nuevos'} · ${esc(plan.name)} · Tabla consultada el ${new Date().toLocaleDateString('es-CO')}.</span>`;
  }
  async function loadCommissions(){
    if(loading)return;loading=true;select.disabled=true;count.disabled=true;retry.hidden=true;result.replaceChildren();status.textContent='Consultando condiciones vigentes…';
    try{
      const response=await fetch('/api/seller/terms',{cache:'no-store'});if(!response.ok)throw Error('No disponible');
      const data=await response.json(),policy=data.commission_policy;
      if(!Array.isArray(policy?.plans)||!policy.plans.length||!Number.isFinite(policy.tickets_rate)||policy.tickets_rate<0||policy.tickets_rate>1)throw Error('Tabla incompleta');
      if(policy.plans.some(plan=>typeof plan.code!=='string'||!Number.isFinite(plan.monthly_price_cop)||!Number.isFinite(plan.reference_total_cop)||plan.reference_total_cop<0||!Array.isArray(plan.months)||plan.months.length!==6||plan.months.some((month,i)=>month.month!==i+1||!Number.isFinite(month.reference_commission_cop)||month.reference_commission_cop<0||!Number.isFinite(month.rate)||month.rate<0||month.rate>1)))throw Error('Tabla incompleta');
      plans=policy.plans;select.innerHTML=plans.map(plan=>`<option value="${esc(plan.code)}">${esc(plan.name)} · base ${money(plan.monthly_price_cop)}</option>`).join('');select.disabled=false;count.disabled=false;$('#ticketsRate').textContent=Math.round(policy.tickets_rate*100)+'%';drawCommission();
    }catch{plans=[];select.innerHTML='<option>Tabla no disponible</option>';status.textContent='No pudimos consultar la tabla vigente. Reintenta o abre las condiciones completas; no mostramos importes sin confirmarlos.';retry.hidden=false;}
    finally{loading=false;}
  }
  select.addEventListener('change',drawCommission);count.addEventListener('input',drawCommission);retry.addEventListener('click',loadCommissions);loadCommissions();
  const shareUrl='https://gosqori.com/embajadores/'+(veterinary?'veterinario/':'');
  $('#shareInvitation').onclick=async()=>{
    const button=$('#shareInvitation');if(button.disabled)return;button.disabled=true;$('#shareStatus').textContent='';$('#copyFallback').hidden=true;
    try{
      if(navigator.share){await navigator.share({title:'Gana con Qori · Programa de embajadores',text:'Conoce qué recomiendas, cómo empiezas y cuándo se generan tus comisiones como embajador independiente.',url:shareUrl});}
      else{await navigator.clipboard.writeText(shareUrl);$('#shareStatus').textContent='Enlace copiado. Puedes compartirlo con tu contacto.';}
    }catch(error){if(error.name!=='AbortError'){$('#copyFallback').hidden=false;$('#invitationLink').value=shareUrl;$('#invitationLink').focus();$('#invitationLink').select();$('#shareStatus').textContent='Copia este enlace para compartir la invitación.';}}
    finally{button.disabled=false;}
  };
})();

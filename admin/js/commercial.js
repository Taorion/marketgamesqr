(() => {
  const root = document.getElementById("commercialWorkspace");
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = value => new Intl.NumberFormat("es-CO", {style:"currency",currency:"COP",maximumFractionDigits:0}).format(Number(value||0));
  const date = value => value ? new Date(value).toLocaleDateString("es-CO") : "—";
  const remaining = value => value===null?'Sin límite':new Intl.NumberFormat('es-CO').format(Number(value));
  const remainingBalances = b => !b ? '<span>Saldos no disponibles</span>' : `<div class="commercial-remaining" aria-label="Saldo restante"><strong>Le quedan ${remaining(b.tickets.available)} tickets</strong><small class="commercial-block">${remaining(b.tickets.used_total)} tickets consumidos</small><strong>Le quedan ${remaining(b.giftcards.available)} giftcards para emitir</strong><small class="commercial-block">${remaining(b.giftcards.issued_count)} giftcards emitidas · ${remaining(b.giftcards.issued_month)} este mes</small><small class="commercial-block">Consultado: ${esc(new Date(b.as_of).toLocaleString('es-CO'))}</small>${b.access_allowed?'':'<small class="commercial-block">Acceso restringido; saldos conservados</small>'}</div>`;
  const labels = {NEW:"Nuevo",CONTACTED:"Contactado",NEGOTIATING:"En negociación",WON:"Inscrito · cierre pendiente",CLOSED:"Cierre validado",LOST:"No continúa",PENDING:"Por aprobar",APPROVED:"Autorizada",REJECTED:"Rechazada",APPLIED:"Aplicada",CANCELLED:"Cancelada",DESCUBRE_ACTIVE:"Descubre vigente",DESCUBRE_EXPIRED:"Descubre vencido",SUSPENDED:"Suspendido",ACTIVE:"Activa",PENDING_PAYMENT:"Pendiente de pago",LOCKED:"Vencida",GRACE:"En gracia"};
  let loading=false, loadError="", sessionGeneration=0, refreshGeneration=0, teamSearch="", teamStatus="", sellerFilter="";
  const localDate = value => { if(!value)return "";const d=new Date(value);if(Number.isNaN(d.getTime()))return "";return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  let ctx, data, tab="overview", rows=[], offset=0, hasMore=false, search="", status="", modal, submitHandler, generation=0;
  const superadmin = () => data?.user.role === "QORI_SUPERADMIN";
  const can = permission => Boolean(data?.user.permissions?.includes(permission));
  const actionPermissions = {'enroll-descubre':'enrollments.create','enroll-prospect':'enrollments.create','new-prospect':'prospects.manage','edit-prospect':'prospects.manage','offer-prospect':'offers.manage','offer-customer':'offers.manage','apply-deal':'offers.manage','cancel-deal':'offers.manage','new-seller':'team.create','existing-seller':'team.create','edit-seller':'team.edit','archive-seller':'team.remove','new-policy':'policies.manage','edit-policy':'policies.manage','decide-deal':'offers.approve','manage-customer':'customers.manage'};
  const request = (path,body,method="POST") => ctx.api(`/api/admin/commercial${path}`,{method,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const button = (action,text,id="",secondary=true) => actionPermissions[action]&&!can(actionPermissions[action]) ? "" : `<button type="button" class="${secondary?"secondary-button":"primary-button"} compact" data-action="${action}" data-id="${esc(id)}">${esc(text)}</button>`;
  const badge = value => `<span class="status-chip ${["PENDING","PENDING_PAYMENT","GRACE"].includes(value)?"warning":["REJECTED","CANCELLED","LOCKED","LOST","Suspendido","Archivado","SUSPENDED"].includes(value)?"danger":""}">${esc(labels[value]||value)}</span>`;
  const planName = code => (code==="DESCUBRE"?data.descubre?.name:data.plans.find(p=>p.code===code)?.name) || code;
  const field = (name,label,type="text",value="",extra="") => `<label><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  const select = (name,label,options,value="") => `<label><span>${esc(label)}</span><select name="${name}">${options.map(([id,title])=>`<option value="${esc(id)}" ${String(id)===String(value)?"selected":""}>${esc(title)}</option>`).join("")}</select></label>`;
  const note = (name,label,value="",required=true) => `<label class="full"><span>${esc(label)}</span><textarea name="${name}" ${required?'required minlength="5"':''} maxlength="4000">${esc(value)}</textarea></label>`;
  const check = (name,label,checked=false) => `<label class="checkbox-row"><input type="checkbox" name="${name}" ${checked?"checked":""}><span>${esc(label)}</span></label>`;
  const modules = (selected=[]) => `<fieldset class="full commercial-options"><legend>Módulos adicionales</legend>${Object.entries(data.modules).map(([key,m])=>`<label class="checkbox-row"><input type="checkbox" name="modules" value="${key}" ${selected.includes(key)?"checked":""}><span>${esc(m.name)}</span></label>`).join("")}</fieldset>`;
  const limitFields = (values={}) => `<details class="full commercial-extra"><summary>Cupos adicionales autorizados</summary><p>Déjalos vacíos para conservar el cupo del plan y de los módulos seleccionados.</p><div class="grid-form">${Object.entries(data.limit_labels).map(([k,v])=>field(`limit_${k}`,v,"number",values[k]??"",'min="0" max="100000"')).join("")}</div></details>`;
  const number = (form,key) => Number(form.get(key)||0);
  const limits = form => Object.keys(data.limit_labels).reduce((out,key)=>{if(form.get(`limit_${key}`)!=="")out[key]=number(form,`limit_${key}`);return out;},{});
  const sellerOptions = () => data.sellers.filter(s=>s.is_active).map(s=>[s.id,s.full_name]);
  const notify = (message,error=false) => { const el=root.querySelector("#commercialNotice"); if(el){el.textContent=message;el.classList.toggle("error",error);} };
  function table(headers,body) { return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}"><div class="commercial-empty">Todavía no hay registros para esta vista.</div></td></tr>`}</tbody></table></div>`; }
  function termsText(t) {
    return `${planName(t.plan_code)} · ${t.trial_days} días de prueba · ${t.discount_percent}% por ${t.discount_months} meses · ${t.bonus_tickets} tickets de cortesía`;
  }
  function renderShell() {
    if(!data)return;
    const nav=[["overview","Resumen"],["demonstrations","Demostraciones"],["prospects","Prospectos"],["deals",superadmin()?"Ofertas y aprobaciones":"Mis ofertas"],["customers","Clientes"],["policies","Beneficios autorizados"],...(data.user.can_see_team?[["team","Equipo de ventas"]]:[]),["audit",superadmin()?"Historial":"Mi historial"]];
    root.innerHTML=`<div class="commercial-heading"><div><p class="eyebrow">${superadmin()?"Control comercial":"Tu centro de ventas"}</p><h2>${superadmin()?"Todo lo que necesitas para dirigir las ventas":"Convierte oportunidades en clientes Qori"}</h2><p>${esc(data.user.name)} · ${superadmin()?"Superadministrador":"Vendedor Qori"}</p></div><div class="toolbar">${button("enroll-descubre","Inscribir gratis · Descubre","",false)}${button("paid-signup","Vender suscripción")}${superadmin()?button("legacy","Plan y servicio"):""}</div></div>
      <nav class="commercial-tabs" aria-label="Gestión comercial">${nav.map(([id,title])=>`<button type="button" data-action="tab" data-id="${id}" aria-current="${tab===id?"page":"false"}">${title}</button>`).join("")}</nav>
      <details class="commercial-account-menu"><summary>Mi cuenta</summary><div>${button("seller-detail","Mi ficha",data.user.id)}${button("password","Cambiar mi contraseña")}</div></details>${superadmin()&&!["team","policies","demonstrations"].includes(tab)?`<form id="commercialScope" class="commercial-scope">${select("seller_id","Ver trabajo de",[["","Todo el equipo"],...data.sellers.map(s=>[s.id,`${s.full_name}${s.is_active?"":" · Sin acceso activo"}`])],sellerFilter)}<button type="submit" class="secondary-button">Aplicar vendedor</button>${sellerFilter?button("clear-seller","Ver todo el equipo"):""}</form>`:""}<p id="commercialNotice" class="message" role="status" aria-live="polite"></p><div id="commercialContent"></div>`;
    renderContent();
    window.QoriAdminWorkspace?.commercialChanged(tab);
  }
  function renderContent() {
    const content=root.querySelector("#commercialContent");
    if(!content||!data)return;
    if(tab==="demonstrations"){const currentSession=sessionGeneration;window.QoriDemonstrations.render(content,{request:(path,body)=>ctx.api(path,{method:body?"POST":"GET",...(body?{body:JSON.stringify(body)}:{})}),isCurrent:()=>tab==="demonstrations"&&currentSession===sessionGeneration,openCrm:id=>{tab="prospects";search=id;offset=0;loadRows().then(renderShell).catch(e=>notify(e.message,true));}}).then(()=>{if(tab==='demonstrations'&&currentSession===sessionGeneration&&content.isConnected)content.scrollIntoView({block:'start',behavior:'instant'});});return;}
    if(tab==="overview") {
      content.innerHTML=`<div class="commercial-stats">${[["Prospectos abiertos",data.counts.prospects],["Excepciones por aprobar",data.counts.pending],["Ofertas autorizadas",data.counts.approved],["Clientes habilitados",data.counts.customers]].map(([label,n])=>`<article class="kpi-card"><span class="mono-label">${label}</span><strong>${n}</strong></article>`).join("")}</div>
        <div class="commercial-steps"><article><span>01 / CONTACTOS</span><h3>Prospectar</h3><p>Registra el contacto y programa el siguiente paso.</p>${button("new-prospect","Registrar prospecto")}</article><article><span>02 / SEGUIMIENTO</span><h3>Resolver ofertas</h3><p>Consulta propuestas, aprobaciones y condiciones.</p>${button("tab","Ver ofertas","deals")}</article><article><span>03 / CLIENTES</span><h3>Acompañar</h3><p>Revisa el acceso, los saldos y los beneficios.</p>${button("tab","Ver clientes","customers")}</article></div>
        <details class="admin-disclosure"><summary>Guía de inscripción y condiciones de Descubre</summary><p class="commercial-help">Descubre ofrece una muestra de 30 días: 25 tickets iniciales, hasta 10 afiliados, 10 Gift Cards y 100 MB. Una sola muestra por NIT o cédula, sin tarjeta ni pago. Al terminar, el negocio conserva sus datos y puede elegir un plan para continuar.</p><p class="commercial-help">Para negociar condiciones adicionales, registra el prospecto y prepara una oferta. Las excepciones necesitan aprobación del superadministrador antes de inscribir al cliente.</p><div class="toolbar">${button("tab","Beneficios autorizados","policies")}${data.user.can_see_team?button("tab","Equipo de ventas","team"):""}</div></details>`;
      return;
    }
    if(tab==="policies") {
      content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Beneficios autorizados</h2><p>Máximos que puede ofrecer cada vendedor. Toda oferta que exceda estos límites necesita aprobación.</p></div>${can("policies.manage")?button("new-policy","Nueva autorización","",false):""}</div>${table(["Autorización","Alcance","Límites","Vigencia","Acciones"],data.policies.map(p=>`<tr><td><strong>${esc(p.name)}</strong><small class="commercial-block">${!p.is_active?"Pausada":new Date(p.expires_at)<=new Date()?"Vencida":"Habilitada"} · versión ${p.version}</small></td><td>${esc(p.seller_id?data.sellers.find(s=>s.id===p.seller_id)?.full_name||"Vendedor asignado":"Todos los vendedores")}<small class="commercial-block">${esc(p.plan_codes.map(planName).join(", "))}</small></td><td>${p.max_discount_percent}% / ${p.max_discount_months} meses<br>${p.max_trial_days} días de prueba · ${p.max_bonus_tickets} tickets<small class="commercial-block">${p.allowed_modules.length} módulos · hasta ${p.max_benefit_days} días</small></td><td>${date(p.expires_at)}</td><td>${button("view-policy","Ver condiciones",p.id)}${can("policies.manage")?button("edit-policy","Editar",p.id):""}</td></tr>`).join(""))}</section>`;
      return;
    }
    if(tab==="team") {
      const team=data.sellers.filter(s=>s.id!==data.user.id).filter(s=>`${s.full_name} ${s.email} ${s.phone||""}`.toLocaleLowerCase().includes(teamSearch.toLocaleLowerCase())).filter(s=>!teamStatus || (teamStatus==="ACTIVE"?s.is_active:teamStatus==="ARCHIVED"?s.archived_at:!s.is_active&&!s.archived_at));
      content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Equipo de ventas</h2><p>Gestiona accesos, roles y permisos. La baja conserva el historial y la cuenta del portal empresa.</p></div><div class="toolbar">${button("existing-seller","Habilitar usuario existente","",false)}${button("new-seller","Crear vendedor")}</div></div><form id="commercialTeamSearch" class="commercial-search">${field("search","Buscar vendedor","search",teamSearch,'placeholder="Nombre, correo o teléfono"')}${select("status","Acceso",[["","Todos"],["ACTIVE","Habilitados"],["SUSPENDED","Suspendidos"],["ARCHIVED","Dados de baja"]],teamStatus)}<button class="secondary-button" type="submit">Buscar</button>${button("clear-team-search","Limpiar filtros")}</form><p class="commercial-help">${team.length} ${team.length===1?"usuario encontrado":"usuarios encontrados"}. Tu propia cuenta se administra desde Cambiar mi contraseña.</p>${table(["Usuario","Contacto","Rol y acceso","Acciones"],team.map(s=>`<tr><td><strong>${esc(s.full_name)}</strong></td><td>${esc(s.email)}<small class="commercial-block">${esc(s.phone)}</small></td><td><strong>${s.admin_role==="QORI_SUPERADMIN"?"Superadministrador":s.privileged?"Vendedor con permisos adicionales":"Vendedor Qori"}</strong><small class="commercial-block">${s.admin_role==="QORI_SUPERADMIN"?"Acceso completo":`${(s.admin_permissions||data.default_permissions).length} permisos`}</small>${badge(s.is_active?"ACTIVE":s.archived_at?"Archivado":"Suspendido")}</td><td><div class="inline-actions">${button("seller-detail","Ver ficha e historial",s.id)}${superadmin()?button("admin-access","Roles y permisos",s.id):""}${s.admin_role!=="QORI_SUPERADMIN"&&(superadmin()||!s.privileged)?button("edit-seller","Gestionar",s.id)+(!s.archived_at?button("archive-seller","Dar de baja",s.id):""):""}</div></td></tr>`).join(""))}</section>`;
      return;
    }
    const statuses=tab==="prospects"?["NEW","CONTACTED","NEGOTIATING","WON","LOST"]:tab==="deals"?["PENDING","APPROVED","APPLIED","REJECTED","CANCELLED"]:tab==="customers"?["DESCUBRE_ACTIVE","DESCUBRE_EXPIRED","PENDING_PAYMENT","SUSPENDED"]:[];
    const titles={prospects:"Cartera de prospectos",deals:"Ofertas y aprobaciones",customers:"Negocios suscriptores",audit:"Historial de gestión"};
    let grid;
    if(tab==="prospects") grid=table(["Negocio / contacto","Seguimiento","Responsable","Acciones"],rows.map(p=>`<tr><td><strong>${esc(p.business_name)}</strong><small class="commercial-block">${esc(p.contact_name)} · ${esc(p.email)}<br>${esc(p.phone)}</small></td><td>${badge(p.closed_at?"CLOSED":p.stage)}<small class="commercial-block">Próximo: ${date(p.next_contact_at)}</small></td><td>${esc(p.seller_name)}</td><td><div class="inline-actions">${p.stage!=="WON"?button("enroll-prospect","Inscribir Descubre",p.id)+button("offer-prospect","Preparar oferta",p.id)+button("edit-prospect","Seguimiento",p.id):(p.closed_at?`Cierre validado: ${date(p.closed_at)}`:"Inscrito · cierre pendiente")}${!p.business_id&&!p.closed_at&&["NEW","CONTACTED","NEGOTIATING"].includes(p.stage)?button("prospect-referral","Enlace de suscripción",p.id)+(superadmin()?button("link-prospect","Vincular negocio existente",p.id):""):""}${superadmin()&&p.business_id&&!p.closed_at?button("close-prospect","Validar cierre",p.id):""}</div></td></tr>`).join(""));
    if(tab==="deals") grid=table(["Cliente / oferta","Condiciones","Estado","Acciones"],rows.map(d=>`<tr><td><strong>${esc(d.customer_name)}</strong><small class="commercial-block">${esc(d.seller_name)} · ${date(d.created_at)}</small></td><td>${esc(termsText(d.terms))}<small class="commercial-block">${d.terms.modules.length} módulos por ${d.terms.benefit_days} días</small></td><td>${badge(d.status)}<small class="commercial-block">${d.valid_until?`Vence: ${date(d.valid_until)}`:"Requiere decisión"}</small></td><td><div class="inline-actions">${button("view-deal","Ver oferta",d.id)}${d.status==="APPROVED"&&new Date(d.valid_until)>new Date()?button("apply-deal",d.prospect_id&&!d.business_id?"Inscribir cliente":"Aplicar beneficios",d.id,false):""}${can("offers.approve")&&["PENDING","APPROVED"].includes(d.status)?button("decide-deal","Decidir",d.id):""}${["PENDING","APPROVED"].includes(d.status)?button("cancel-deal","Cancelar",d.id):""}</div></td></tr>`).join(""));
    if(tab==="customers") grid=table(["Negocio","Suscripción","Saldo restante","Beneficios","Responsable","Acciones"],rows.map(b=>`<tr><td><strong>${esc(b.name)}</strong><small class="commercial-block">${esc(b.contact_email||b.slug)}</small></td><td>${esc(planName(b.plan_code))}<br>${badge(b.is_active?b.subscription.access_status:"Suspendido")}<small class="commercial-block">${b.subscription.billing_period==='prepaid'?'Prepago: vigente hasta agotar los tickets':'Vence: '+date(b.subscription_current_period_ends_at)}</small></td><td>${remainingBalances(b.balances)}</td><td>${b.plan_code==="DESCUBRE"?`Muestra gratis de 30 días`:b.commercial?.status==="ACTIVE"?`${b.subscription.commercial?.discount_percent||0}% de descuento<small class="commercial-block">Módulos hasta ${date(b.commercial.benefits_ends_at)}</small>`:"Condiciones del plan"}</td><td>${esc(b.seller_name||"Sin asignar")}</td><td><div class="inline-actions">${button("offer-customer","Nueva oferta",b.id)}${button("view-customer","Ver saldos y acceso",b.id)}${can("customers.manage")?button("manage-customer","Gestionar",b.id):""}</div></td></tr>`).join(""));
    if(tab==="audit") grid=table(["Fecha","Responsable","Acción","Registro"],rows.map(a=>`<tr><td>${new Date(a.created_at).toLocaleString("es-CO")}</td><td>${esc(a.actor_name)}</td><td>${esc(actionLabel(a.action))}</td><td>${button("view-audit","Ver detalle",a.id)}</td></tr>`).join(""));
    content.innerHTML=`<section class="panel"><div class="panel-head"><h2>${titles[tab]}</h2>${tab==="customers"?button("refresh-balances","Actualizar saldos"):""}${tab==="prospects"?button("new-prospect","Nuevo prospecto","",false):""}</div><form id="commercialSearch" class="commercial-search"><label><span>Buscar</span><input name="search" value="${esc(search)}" placeholder="${tab==='customers'?'Negocio, correo, documento o teléfono':tab==='audit'?'Acción o responsable':'Nombre del negocio o correo'}"></label>${statuses.length?select("status","Estado",[["","Todos"],...statuses.map(s=>[s,labels[s]||s])],status):""}<button class="secondary-button" type="submit">Buscar</button>${button("clear-search","Limpiar filtros")}</form>${loading?'<p role="status" class="commercial-empty">Cargando registros…</p>':loadError?'<p role="alert" class="commercial-empty">No se pudieron cargar los registros. Pulsa Buscar para reintentar.</p>':grid}<div class="commercial-pagination">${button("previous","Anterior")}<span>Página ${Math.floor(offset/50)+1} · ${rows.length} registros</span>${button("next","Siguiente")}</div></section>`;
    content.querySelector('[data-action="previous"]').disabled=loading||offset===0;
    content.querySelector('[data-action="next"]').disabled=loading||!hasMore;
  }
  function actionLabel(value){return ({SIGNUP_PROSPECT_LINKED:"Inscripción vinculada al prospecto",SIGNUP_PROSPECT_CREATED:"Contacto creado desde enlace personal",PROSPECT_BUSINESS_LINKED:"Negocio vinculado por Admin",SIGNUP_PROSPECT_RECONCILED:"Contacto automático conciliado",ADMIN_ACCESS_UPDATED:"Roles y permisos actualizados",DESCUBRE_ENROLLED:"Negocio inscrito en Descubre",PAID_SIGNUP_CREATED:"Inscripción con asesor y pago pendiente",SELLER_ACCESS_GRANTED:"Usuario habilitado como vendedor",SELLER_CREATED:"Vendedor creado",SELLER_ARCHIVED:"Vendedor dado de baja",SELLER_UPDATED:"Vendedor actualizado",POLICY_CREATED:"Autorización creada",POLICY_UPDATED:"Autorización actualizada",PROSPECT_CREATED:"Prospecto registrado",PROSPECT_UPDATED:"Seguimiento actualizado",PROSPECT_CLOSURE_VALIDATED:"Cierre validado por Admin",DEAL_AUTHORIZED:"Oferta autorizada",EXCEPTION_REQUESTED:"Excepción solicitada",DEAL_APPROVED:"Oferta aprobada",DEAL_REJECTED:"Oferta rechazada",DEAL_CANCELLED:"Oferta cancelada",DEAL_APPLIED:"Beneficios aplicados",CUSTOMER_UPDATED:"Cliente actualizado"})[value]||value;}
  async function loadRows(){
    const current=++generation;
    rows=[];hasMore=false;loadError="";loading=false;
    if(!["prospects","deals","customers","audit"].includes(tab)) return;
    loading=true;renderShell();
    try {
      const result=await ctx.api(`/api/admin/commercial/${tab}?${new URLSearchParams({offset,search,status,...(superadmin()&&sellerFilter?{seller_id:sellerFilter}:{})})}`);
      if(current!==generation)return;
      rows=result.rows;hasMore=result.has_more;
    } catch(error) { if(current===generation){loadError=error.message;notify(error.message,true);} }
    finally { if(current===generation){loading=false;renderContent();} }
  }
  async function refresh(){
    const current=++refreshGeneration,sessionId=sessionGeneration;
    const result=await ctx.api(`/api/admin/commercial/bootstrap${sellerFilter?`?seller_id=${encodeURIComponent(sellerFilter)}`:""}`);
    if(current!==refreshGeneration||sessionId!==sessionGeneration)return;
    data=result;await loadRows();renderShell();
  }
  function closeModal(force=false){if(modal && (force||modal.dataset.saving!=="true")){modal.close();modal.remove();modal=null;submitHandler=null;}}
  function dialog(title,body,onSubmit=null,submitText="Guardar") {
    if(modal?.dataset.saving==="true")return;
    closeModal();modal=document.createElement("dialog");modal.className="commercial-dialog";modal.setAttribute("aria-labelledby","commercialDialogTitle");
    modal.innerHTML=`<div class="commercial-dialog-head"><h2 id="commercialDialogTitle">${esc(title)}</h2><button type="button" class="secondary-button" data-close aria-label="Cerrar">×</button></div><form class="grid-form">${body}<p class="message full" role="alert" data-error></p>${onSubmit?`<div class="full commercial-dialog-actions"><button class="secondary-button" type="button" data-close>Cancelar</button><button class="primary-button" type="submit">${esc(submitText)}</button></div>`:""}</form>`;
    document.body.append(modal);submitHandler=onSubmit;
    modal.addEventListener("click",event=>{if(event.target.closest("[data-close]"))closeModal();});
    modal.addEventListener("cancel",event=>{event.preventDefault();closeModal();});
    modal.querySelector("form").addEventListener("submit",async event=>{
      event.preventDefault();if(!submitHandler||modal?.dataset.saving==="true")return;
      const currentModal=modal,handler=submitHandler,sessionId=sessionGeneration;
      const btn=currentModal.querySelector('[type="submit"]'),text=btn.textContent;
      currentModal.dataset.saving="true";currentModal.setAttribute("aria-busy","true");
      currentModal.querySelector("[data-error]").textContent="";
      currentModal.querySelectorAll("button").forEach(b=>b.disabled=true);btn.textContent="Guardando…";
      try{
        const result=await handler(new FormData(event.target));
        if(sessionId!==sessionGeneration)return;
        closeModal(true);
        if(result?.existingSellerCandidate){existingSellerGrant(result.existingSellerCandidate);return;}
        if(result?.password_changed){ctx.onPasswordChanged();return;}
        // Deliver one-time credentials immediately, independently of a subsequent list refresh.
        if(result?.enrollment)showEnrollment(result.enrollment);
        else if(result?.credentials)showCredentials(result.credentials);
        try { await refresh(); if(sessionId===sessionGeneration)notify("Cambios guardados correctamente."); }
        catch(error){if(sessionId===sessionGeneration)notify("Los cambios se guardaron, pero no se pudo actualizar la lista. Usa Actualizar; no repitas el registro.",true);}
      }
      catch(error){if(currentModal.isConnected)currentModal.querySelector("[data-error]").textContent=error.message;}
      finally{currentModal.dataset.saving="false";currentModal.removeAttribute("aria-busy");currentModal.querySelectorAll("button").forEach(b=>b.disabled=false);btn.textContent=text;}

    });
    modal.showModal();
    const offerPlan=modal.querySelector('[name="plan_code"]');
    const discount=modal.querySelector('[name="discount_percent"]');
    if(offerPlan && discount){
      const quote=document.createElement("p");quote.className="full commercial-quote";
      offerPlan.closest("label").after(quote);
      const updateQuote=()=>{const plan=data.plans.find(p=>p.code===offerPlan.value);quote.textContent=`${plan?.billing_period==='prepaid'?'Valor prepago de la oferta':'Mensualidad de la oferta'}: ${money(Math.round((plan?.monthly_price_cop||0)*(1-Number(discount.value||0)/100)))}. Precio habitual: ${money(plan?.monthly_price_cop)}.`;};
      modal.querySelector("form").addEventListener("input",updateQuote);
      modal.querySelector('[name="policy_id"]').addEventListener("change",event=>{
        const p=data.policies.find(p=>p.id===event.target.value);if(!p)return;
        if(!p.plan_codes.includes(offerPlan.value))offerPlan.value=p.plan_codes[0];
        for(const key of ["trial_days","bonus_tickets","discount_percent","discount_months","benefit_days"])modal.querySelector(`[name="${key}"]`).value=p[`max_${key}`];
        for(const input of modal.querySelectorAll('[name="modules"]'))input.checked=p.allowed_modules.includes(input.value);
        for(const key of Object.keys(data.limit_labels))modal.querySelector(`[name="limit_${key}"]`).value=p.max_limits?.[key]??"";
        updateQuote();
      });
      updateQuote();
    }
  }
  function showCredentials(credentials){dialog("Acceso listo para entregar",`<p class="full">Copia estas credenciales y entrégalas a su titular. La contraseña se muestra solo en esta respuesta.</p>${field("email","Correo","text",credentials.email,"readonly")}${field("password","Contraseña inicial","text",credentials.password,"readonly")}${credentials.shared_login?'<p class="full"><strong>Esta contraseña sirve para Seller y Portal empresa.</strong> La cuenta conserva su negocio y rol original.</p>':""}<p class="full">Puedes configurar su acceso desde Equipo de ventas → Roles y permisos. El titular puede cambiar su contraseña desde su cuenta. No se ha enviado ningún correo automáticamente.</p>`);}
  function enrollmentEditor(p={}) {
    const requestId=crypto.randomUUID();
    dialog("Inscribir negocio · Descubre",`<div class="full commercial-offer"><h3>30 días gratis para descubrir Qori</h3><p>Todos los módulos · 25 tickets iniciales · 10 afiliados · 10 Gift Cards · 100 MB.</p><p>Hasta 10 programas de sellos, con tarjetas ilimitadas en cada programa. No requiere tarjeta bancaria ni pago.</p><p><strong>Descubre se otorga una sola vez por NIT o cédula.</strong> Al terminar, el negocio debe elegir un plan de pago para continuar.</p></div>
      ${field("company_name","Empresa o nombre comercial","text",p.business_name||"",'maxlength="180" placeholder="Opcional si eres persona natural"')}
      ${field("contact_name","Nombre del usuario","text",p.contact_name||"",'required minlength="2" maxlength="160" autocomplete="name"')}
      ${field("nit","Documento de facturación","text","",'required minlength="5" maxlength="40"')}
      ${field("phone","Teléfono","tel",p.phone||"",'required minlength="7" maxlength="40" autocomplete="tel"')}
      ${field("email","Email de acceso","email",p.email||"",'required maxlength="180" autocomplete="email"')}
      ${field("password","Clave de acceso","password","",'required minlength="8" maxlength="120" autocomplete="new-password"')}
      ${field("password_confirm","Confirmar clave","password","",'required minlength="8" maxlength="120" autocomplete="new-password"')}
      ${field("website","Web o Instagram","text","",'maxlength="220" placeholder="Opcional"')}
      ${field("city","Ciudad","text","",'maxlength="120" placeholder="Opcional"')}
      ${field("address","Dirección","text","",'maxlength="220" autocomplete="street-address" placeholder="Opcional"')}
      <label class="checkbox-row full"><input name="consent" type="checkbox" required><span>El titular autorizó esta inscripción y aceptó los <a href="/terminos/" target="_blank" rel="noopener">términos</a> y la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a>.</span></label>
      <p class="full commercial-help">Acuerda la clave con el titular. Solo él debe utilizar su acceso de negocio; tu cuenta de vendedor conserva la gestión comercial.</p>`,async form=>{
        if(form.get("password")!==form.get("password_confirm"))throw new Error("La confirmación de clave no coincide.");
        const enrollment=await request("/enrollments/descubre",{request_id:requestId,prospect_id:p.id||null,company_name:form.get("company_name")||null,contact_name:form.get("contact_name"),nit:form.get("nit"),phone:form.get("phone"),email:form.get("email"),password:form.get("password"),password_confirm:form.get("password_confirm"),website:form.get("website")||null,city:form.get("city")||null,address:form.get("address")||null,terms_accepted:form.has("consent"),privacy_accepted:form.has("consent"),legal_version:"2026-07-23"});
        return {enrollment};
      },"Inscribir gratis y activar acceso");
  }
  function showEnrollment(result) {
    const portal=new URL(result.portal_url,location.origin).href;
    dialog(result.already_created?"Inscripción existente":"Inscripción completada",`<div class="full commercial-offer"><h3>${esc(result.business_name)}</h3><p>${esc(planName(result.plan.code))} · ${esc(labels[result.plan.access_status]||result.plan.access_status)}. Vigencia: ${date(result.plan.current_period_ends_at)}.</p><p>25 tickets iniciales · 10 afiliados · 10 Gift Cards · 100 MB.</p></div>${field("email","Email de acceso","text",result.email,"readonly")}${field("portal","Portal del negocio","text",portal,"readonly")}<p class="full">La clave es la que definiste durante la inscripción. Entrégale el enlace al titular y guíalo a crear su primera tarjeta de sellos. Puede elegir y pagar una suscripción desde Cuenta cuando esté listo.</p><div class="full"><a class="primary-button" href="${esc(portal)}" target="_blank" rel="noopener">Abrir portal del negocio</a></div>`);
  }
  function paidSignup() {
    dialog("Vender una suscripción",`<p class="full">Si el cliente está listo para comprar, abre el formulario del plan y acompáñalo hasta el checkout de Mercado Pago. El pago aprobado activa la cuenta.</p><div class="full descubre-paid-plans">${data.plans.map(plan=>`<article><strong>${esc(plan.name)}</strong><p>${money(plan.monthly_price_cop)}${plan.billing_period==='prepaid'?' · prepago':' / mes'}</p><a class="primary-button" href="/paquetes/?plan=${encodeURIComponent(plan.code)}&amp;advisor=${encodeURIComponent(data.user.id)}" target="_blank" rel="noopener">Inscribir con ${esc(plan.name)}</a></article>`).join("")}</div><p class="full commercial-help">Si ya tiene una cuenta Descubre, ingresa con ella y elige el plan desde Cuenta para conservar sus datos. Para negociar descuentos o módulos adicionales, utiliza las ofertas y beneficios autorizados.</p>`);
  }
  function prospectEditor(p={}) {
    dialog(p.id?"Seguimiento del prospecto":"Nuevo prospecto",`${field("business_name","Nombre del negocio","text",p.business_name,'required maxlength="160"')}${field("contact_name","Nombre del contacto","text",p.contact_name,'required maxlength="160"')}${field("email","Correo del administrador","email",p.email,'required')}${field("phone","Teléfono","tel",p.phone)}${select("stage","Estado",["NEW","CONTACTED","NEGOTIATING",...(superadmin()?["LOST"]:[])].map(s=>[s,labels[s]]),p.stage||"NEW")}${field("next_contact_at","Próximo seguimiento","date",localDate(p.next_contact_at))}${superadmin()?select("seller_id","Responsable",sellerOptions(),p.seller_id||data.user.id):""}${note("notes","Notas de la conversación",p.notes||"",false)}`,form=>request(`/prospects${p.id?`/${p.id}`:""}`,{business_name:form.get("business_name"),contact_name:form.get("contact_name"),email:form.get("email"),phone:form.get("phone"),stage:form.get("stage"),next_contact_at:form.get("next_contact_at")?new Date(`${form.get("next_contact_at")}T12:00:00`).toISOString():null,notes:form.get("notes"),...(superadmin()?{seller_id:form.get("seller_id")}: {})},p.id?"PATCH":"POST"));
  }
  function existingSellerLookup() {
    dialog("Habilitar usuario existente",`<p class="full">Busca la cuenta por su correo de acceso a Qori. Podrás darle el rol Vendedor Qori sin cambiar su negocio ni su rol en el portal empresa.</p>${field("email","Correo del usuario existente","email","","required autocomplete=\"off\"")}`,async form=>{
      const result=await request("/seller-candidates?"+new URLSearchParams({email:form.get("email")}),undefined,"GET");
      if(!result.eligible) throw new Error(result.reason);
      return {existingSellerCandidate:result.user};
    },"Buscar usuario");
  }
  function existingSellerGrant(account) {
    const roles={BUSINESS_OWNER:"Propietario",BUSINESS_MANAGER:"Gestor",BUSINESS_SELLER:"Vendedor del negocio",VALIDATOR:"Validador"};
    dialog("Dar acceso al admin como vendedor",`<div class="full commercial-offer"><h3>${esc(account.full_name)}</h3><p>${esc(account.email)}</p><p>Negocio: ${esc(account.business_name)} · Rol actual: ${esc(roles[account.role]||account.role)}</p><p>Permiso adicional: <strong>Vendedor Qori</strong>. Solo gestionará su cartera y beneficios autorizados.</p></div>${field("password","Nueva contraseña","password","",'required minlength="10" maxlength="72" autocomplete="new-password"')}${field("password_confirm","Confirmar contraseña","password","",'required minlength="10" maxlength="72" autocomplete="new-password"')}<p class="full commercial-help"><strong>La nueva contraseña servirá para Admin y Portal empresa.</strong> Se cerrarán sus sesiones actuales. Su negocio, datos y rol del portal se conservan.</p>`,form=>{
      if(form.get("password")!==form.get("password_confirm"))throw new Error("La confirmación de contraseña no coincide.");
      return request("/sellers/existing",{user_id:account.id,password:form.get("password"),password_confirm:form.get("password_confirm")});
    },"Habilitar como vendedor");
  }
  function sellerEditor(s={}) {
    const accessFields = s.id ? `<p class="full">${esc(s.email)}${s.business_id?" · Conserva su cuenta y rol en el portal empresa.":""}</p>${field("password","Nueva contraseña (opcional)","password","",'minlength="10" maxlength="72" autocomplete="new-password"')}${field("password_confirm","Confirmar nueva contraseña","password","",'minlength="10" maxlength="72" autocomplete="new-password"')}<p class="full commercial-help">Déjala vacía para conservar la actual.${s.business_id?" Si defines una nueva, cambiará también la del portal empresa.":""}</p>` : `${field("email","Correo de acceso","email","","required autocomplete=\"off\"")}${field("password","Contraseña inicial","password","",'required minlength="10" maxlength="72" autocomplete="new-password"')}${field("password_confirm","Confirmar contraseña","password","",'required minlength="10" maxlength="72" autocomplete="new-password"')}<p class="full commercial-help">Define una contraseña de al menos 10 caracteres. El vendedor podrá cambiarla desde su cuenta.</p>`;
    dialog(s.id?"Gestionar vendedor":"Crear vendedor",`${field("full_name","Nombre","text",s.full_name,'required minlength="2"')}${accessFields}${field("phone","Teléfono","tel",s.phone)}${s.id?(can("team.remove")?check("is_active","Permitir acceso al admin",s.is_active):"")+check("reset_password","Generar una nueva contraseña y cerrar sus sesiones"):""}`,form=>{
      if(form.get("password")!==form.get("password_confirm")) throw new Error("La confirmación de contraseña no coincide.");
      return request(`/sellers${s.id?`/${s.id}`:""}`,{full_name:form.get("full_name"),phone:form.get("phone"),...(s.id?{...(can("team.remove")?{is_active:form.has("is_active")}:{ }),reset_password:form.has("reset_password"),...(form.get("password")?{password:form.get("password"),password_confirm:form.get("password_confirm")}:{})}:{email:form.get("email"),password:form.get("password"),password_confirm:form.get("password_confirm")})},s.id?"PATCH":"POST");
    });
  }
  function accessEditor(s) {
    const selected=s.admin_permissions||data.default_permissions;
    const currentRole=s.is_active?s.admin_role:"NONE";
    dialog(`Roles y permisos · ${s.full_name}`,`<p class="full">${esc(s.email)}. Los embajadores acceden únicamente al Portal Seller. El acceso a Admin está reservado a las dos cuentas autorizadas; su negocio y rol en el portal empresa se conservan.</p>
      ${select("admin_role","Acceso a Qori",[["QORI_SELLER","Embajador · solo Portal Seller"],...(["cbotero@gosqori.com","scasallas@gosqori.com"].includes(String(s.email||"").toLowerCase())?[["QORI_SUPERADMIN","Superadministrador · acceso completo"]]:[]),["NONE","Sin acceso comercial"]],currentRole)}
      <p class="full commercial-help" data-role-description></p>
      <fieldset class="full commercial-options" data-permissions><legend>Acciones permitidas</legend>${Object.entries(data.permission_catalog).filter(([key])=>data.default_permissions.includes(key)).map(([key,label])=>`<label class="checkbox-row"><input type="checkbox" name="permissions" value="${esc(key)}" ${selected.includes(key)?"checked":""}><span>${esc(label)}</span></label>`).join("")}</fieldset>
      <p class="full commercial-help" data-scope-help>El vendedor siempre ve únicamente sus prospectos, ofertas, clientes e historial. La consulta y administración de todo el equipo requiere el rol de superadministrador.</p>
      ${note("reason","Motivo del cambio")}<p class="full">Al guardar se cerrarán las sesiones actuales del usuario. La contraseña se conserva y el cambio queda registrado en el historial.</p>`,form=>request(`/sellers/${s.id}/access`,{role:form.get("admin_role"),permissions:form.get("admin_role")==="QORI_SELLER"?form.getAll("permissions"):[],reason:form.get("reason")},"PATCH"),"Guardar rol y permisos");
    const selector=modal.querySelector('[name="admin_role"]');
    const update=()=>{
      const seller=selector.value==="QORI_SELLER";
      modal.querySelector('[data-permissions]').hidden=!seller;
      modal.querySelector('[data-permissions]').disabled=!seller;
      modal.querySelector('[data-scope-help]').hidden=!seller;
      modal.querySelector('[data-role-description]').textContent=seller?"Marca únicamente las acciones que deseas autorizar. Desmarca una acción para retirarla.":selector.value==="QORI_SUPERADMIN"?"Acceso reservado a cbotero@gosqori.com y scasallas@gosqori.com.":"Se retirará su acceso comercial. Si tiene una cuenta del portal empresa, la conservará.";
    };
    selector.addEventListener('change',update);update();
  }
  function policyEditor(p={}) {
    dialog(p.id?"Editar autorización":"Nueva autorización",`${field("name","Nombre de la autorización","text",p.name,'required minlength="3"')}${select("seller_id","Disponible para",[["","Todos los vendedores"],...sellerOptions()],p.seller_id||"")}<fieldset class="full commercial-options"><legend>Planes permitidos</legend>${data.plans.map(plan=>`<label class="checkbox-row"><input name="plans" type="checkbox" value="${plan.code}" ${(p.plan_codes||[]).includes(plan.code)?"checked":""}><span>${esc(plan.name)} · ${money(plan.monthly_price_cop)}</span></label>`).join("")}</fieldset>${field("max_discount_percent","Descuento máximo (%)","number",p.max_discount_percent||0,'required min="0" max="90" step="0.01"')}${field("max_discount_months","Duración máxima del descuento (meses)","number",p.max_discount_months||0,'required min="0" max="24"')}${field("max_trial_days","Máximo de días de prueba","number",p.max_trial_days||0,'required min="0" max="365"')}${field("max_bonus_tickets","Máximo de tickets de cortesía","number",p.max_bonus_tickets||0,'required min="0" max="100000"')}${field("max_benefit_days","Máximo de días de módulos y cupos extra","number",p.max_benefit_days||0,'required min="0" max="730"')}${field("expires_at","Último día para usar esta autorización","date",localDate(p.expires_at),"required")}${modules(p.allowed_modules)}${limitFields(p.max_limits)}${check("is_active","Autorización habilitada",p.is_active??true)}`,form=>request(`/policies${p.id?`/${p.id}`:""}`,{name:form.get("name"),seller_id:form.get("seller_id")||null,plan_codes:form.getAll("plans"),max_discount_percent:number(form,"max_discount_percent"),max_discount_months:number(form,"max_discount_months"),max_trial_days:number(form,"max_trial_days"),max_bonus_tickets:number(form,"max_bonus_tickets"),max_benefit_days:number(form,"max_benefit_days"),allowed_modules:form.getAll("modules"),max_limits:limits(form),expires_at:new Date(`${form.get("expires_at")}T23:59:59`).toISOString(),is_active:form.has("is_active")},p.id?"PATCH":"POST"));
  }
  function offerEditor(target,kind) {
    dialog(`Preparar oferta · ${target.business_name||target.name}`,`<p class="full">${superadmin()?"Como superadmin, las condiciones que guardes quedarán autorizadas.":"Si la oferta cumple una autorización vigente se aprueba automáticamente. Si la excede, quedará pendiente del superadmin."}</p>${select("policy_id","Autorización comercial",[["","Solicitar excepción / aprobación directa"],...data.policies.filter(p=>p.is_active&&new Date(p.expires_at)>new Date()).map(p=>[p.id,`${p.name} · ${p.max_discount_percent}% · ${p.max_trial_days} días`])])}${select("plan_code","Plan",data.plans.map(p=>[p.code,`${p.name} · ${money(p.monthly_price_cop)}${p.billing_period==='prepaid'?' · prepago':'/mes'}`]),target.plan_code||"STARTER")}${field("trial_days","Días de prueba sin pago","number",0,'required min="0" max="365"')}${field("bonus_tickets","Tickets de cortesía","number",0,'required min="0" max="100000"')}${field("discount_percent","Descuento (%)","number",0,'required min="0" max="90" step="0.01"')}${field("discount_months","Meses con descuento","number",0,'required min="0" max="24"')}${modules()}${field("benefit_days","Días de módulos y cupos adicionales","number",0,'required min="0" max="730"')}${limitFields()}${note("reason","Motivo comercial / acuerdo con el prospecto")}<p class="full commercial-help">Los beneficios no se acumulan con otra oferta comercial. El descuento empieza al terminar la prueba; al vencer, la renovación vuelve al precio del plan. Sin días de prueba, el acceso requiere pago.</p>`,form=>request("/deals",{prospect_id:kind==="prospect"?target.id:null,business_id:kind==="customer"?target.id:null,policy_id:form.get("policy_id")||null,terms:{plan_code:form.get("plan_code"),trial_days:number(form,"trial_days"),bonus_tickets:number(form,"bonus_tickets"),discount_percent:number(form,"discount_percent"),discount_months:number(form,"discount_months"),modules:form.getAll("modules"),benefit_days:number(form,"benefit_days"),limit_overrides:limits(form)},reason:form.get("reason")}),superadmin()?"Autorizar oferta":"Guardar y solicitar autorización");
  }
  function offerDetails(d) {
    const t=d.terms;const plan=data.plans.find(p=>p.code===t.plan_code);const price=plan?.monthly_price_cop||0;const period=plan?.billing_period==='prepaid'?' · prepago':' / mes';
    return `<div class="full commercial-offer"><p class="eyebrow">${esc(d.customer_name)}</p><h3>${esc(planName(t.plan_code))}</h3><strong>${money(Math.round(price*(1-t.discount_percent/100)))}<small>${period}${t.discount_percent?` durante ${t.discount_months} meses`:""}</small></strong><p>Precio habitual: ${money(price)}${period}</p><p>${t.trial_days} días de prueba · ${t.bonus_tickets} tickets de cortesía</p><p>Módulos: ${esc(t.modules.map(k=>data.modules[k]?.name||k).join(", ")||"Los incluidos en el plan")}.</p><p>Cupos adicionales: ${esc(Object.entries(t.limit_overrides||{}).map(([k,v])=>`${data.limit_labels[k]||k}: ${v}`).join(", ")||"Sin cambios")}</p><p>Beneficios adicionales durante ${t.benefit_days} días. Oferta válida hasta ${date(d.valid_until)}.</p><p>${esc(d.reason)}</p>${d.decision_reason?`<p>Decisión: ${esc(d.decision_reason)}</p>`:""}${badge(d.status)}</div>`;
  }
  async function sellerDetails(id) {
    dialog('Ficha del vendedor','<p class="full" role="status">Cargando datos y resultados…</p>');
    const currentModal=modal,sessionId=sessionGeneration;
    try{
      const {seller:s,stats}=await request(`/sellers/${id}`,undefined,'GET');
      if(!currentModal.isConnected||modal!==currentModal||sessionId!==sessionGeneration)return;
      currentModal.querySelector('form').innerHTML=`<section class="full seller-profile"><p class="eyebrow">${s.admin_role==='QORI_SUPERADMIN'?'Superadministrador':'Vendedor Qori'}</p><h3>${esc(s.full_name)}</h3>${badge(s.is_active?'ACTIVE':s.archived_at?'Archivado':'Suspendido')}<dl><div><dt>Correo</dt><dd>${esc(s.email)}</dd></div><div><dt>Teléfono</dt><dd>${esc(s.phone||'Sin registrar')}</dd></div><div><dt>Cuenta creada</dt><dd>${date(s.created_at)}</dd></div><div><dt>En el equipo desde</dt><dd>${date(s.seller_since||s.created_at)}</dd></div><div><dt>Habilitado por</dt><dd>${esc(s.created_by_name||'Sin registro previo')}</dd></div><div><dt>Última gestión registrada</dt><dd>${stats.last_activity_at?new Date(stats.last_activity_at).toLocaleString('es-CO'):'Sin actividad registrada'}</dd></div>${s.business_name?`<div><dt>Negocio de su cuenta</dt><dd>${esc(s.business_name)}</dd></div>`:''}${s.archived_at?`<div><dt>Fecha de baja</dt><dd>${date(s.archived_at)}</dd></div>`:''}</dl></section>
        <div class="full commercial-stats seller-stats">${[['Prospectos registrados',stats.prospects_total],['Prospectos abiertos',stats.prospects_open],['Prospectos inscritos',stats.prospects_won],['No continúan',stats.prospects_lost],['Seguimientos vencidos',stats.overdue],['Ofertas creadas',stats.deals_total],['Ofertas aplicadas',stats.deals_applied],['Clientes asignados',stats.customers_total]].map(([label,n])=>`<article class="kpi-card"><span class="mono-label">${label}</span><strong>${n}</strong></article>`).join('')}</div>
        <div class="full toolbar seller-links">${[['prospects','Ver prospectos'],['deals','Ver ofertas'],['customers','Ver clientes'],['audit','Ver historial completo']].map(([view,label])=>`<button class="secondary-button" type="button" data-seller-view="${view}">${label}</button>`).join('')}</div><p class="full commercial-help">Las listas muestran la cartera asignada. El historial del superadmin conserva también las gestiones y reasignaciones anteriores. Los cambios detallados se registran desde esta actualización; los eventos antiguos muestran la información que ya tenían guardada.</p>`;
      currentModal.querySelectorAll('[data-seller-view]').forEach(button=>button.addEventListener('click',async()=>{
        closeModal();sellerFilter=superadmin()?id:'';tab=button.dataset.sellerView;offset=0;search='';status='';
        try{await refresh();}catch(error){notify(error.message,true);}
      }));
    }catch(error){if(currentModal.isConnected)currentModal.querySelector('[data-error]').textContent=error.message;}
  }
  function auditChanges(changes={}) {
    const names={business_name:'Negocio',contact_name:'Contacto',email:'Correo',phone:'Teléfono',notes:'Notas',stage:'Etapa',next_contact_at:'Próximo seguimiento',seller_id:'Responsable',full_name:'Nombre',is_active:'Cuenta habilitada',platform_role:'Acceso al admin'};
    const value=(key,v)=>v===null||v===''?'Sin dato':key==='seller_id'?(data.sellers.find(s=>s.id===v)?.full_name||'Otro responsable'):key==='next_contact_at'?new Date(v).toLocaleString('es-CO'):typeof v==='boolean'?(v?'Sí':'No'):(labels[v]||String(v));
    const entries=Object.entries(changes);
    return entries.length?`<h3>Cambios registrados</h3><dl class="commercial-changes">${entries.map(([key,v])=>`<div><dt>${esc(names[key]||key)}</dt><dd><span>Antes: ${esc(value(key,v.before))}</span><span>Después: ${esc(value(key,v.after))}</span></dd></div>`).join('')}</dl>`:'';
  }
  async function action(name,id) {
    if(name==='seller-detail')return sellerDetails(id);
    if(name==='clear-seller'){sellerFilter='';offset=0;await refresh();return;}
    if(name==="password")return dialog("Cambiar mi contraseña",`${field("current_password","Contraseña actual","password","",'required autocomplete="current-password"')}${field("password","Nueva contraseña","password","",'required minlength="10" autocomplete="new-password"')}${field("password_confirm","Repetir nueva contraseña","password","",'required minlength="10" autocomplete="new-password"')}`,async form=>{if(form.get("password")!==form.get("password_confirm"))throw new Error("Las contraseñas no coinciden.");await ctx.api("/api/auth/password/change",{method:"POST",body:JSON.stringify(Object.fromEntries(form))});return {password_changed:true};},"Cambiar contraseña");
    if(name==="clear-search"){search="";status="";offset=0;await loadRows();renderContent();return;}
    if(name==="clear-team-search"){teamSearch="";teamStatus="";renderContent();return;}
    if(name==="tab"){window.QoriAdminWorkspace?.revealCommercial(id);if(!window.QoriAdminWorkspace){if(id==='demonstrations')history.replaceState(null,'','#demostraciones');else if(location.hash==='#demostraciones')history.replaceState(null,'',location.pathname+location.search);}tab=id;offset=0;search="";status="";await loadRows();renderShell();return;}
    if(name==="legacy"){await ctx.loadLegacy();return;}
    if(name==="enroll-descubre")return enrollmentEditor();
    if(name==="paid-signup")return paidSignup();
    if(name==="new-prospect")return prospectEditor();
    if(name==="new-seller")return sellerEditor();
    if(name==="existing-seller")return existingSellerLookup();
    if(name==="new-policy")return policyEditor();
    if(name==="previous"||name==="next"){offset=Math.max(0,offset+(name==="next"?50:-50));await loadRows();renderContent();return;}
    if(name==="refresh-balances"){await loadRows();return;}
    const item=rows.find(r=>r.id===id);
    const seller=data.sellers.find(s=>s.id===id);
    const policy=data.policies.find(p=>p.id===id);
    if(name==="enroll-prospect")return enrollmentEditor(item);
    if(name==="prospect-referral"){
      const referralSession=sessionGeneration,referralView=generation;
      const r=await ctx.api('/api/admin/commercial/prospects/'+id+'/referral');
      if(referralSession!==sessionGeneration||referralView!==generation)return;
      dialog('Enlace de suscripción', '<p class="full">Comparte este enlace con el contacto. Debe registrarse con '+esc(r.email)+'. El negocio quedará vinculado a este prospecto. Vence en '+r.expires_in_days+' días.</p><label class="full">Planes pagos<textarea readonly rows="4">'+esc(r.plan_referral_url)+'</textarea></label><label class="full">Pensé en ti gratis<textarea readonly rows="4">'+esc(r.referral_url)+'</textarea></label>');return;
    }
    if(name==="link-prospect"){
      if(!superadmin())throw Error('Solo Admin puede vincular negocios existentes.');
      let candidates=[],requestId=0;
      dialog('Vincular negocio existente', '<p class="full">Selecciona el negocio de este mismo embajador y verifica su identidad con el cliente. Esto vincula el seguimiento; el cierre exige validar el pago por separado.</p>'+field('business_search','Buscar negocio o correo','search',item.email)+select('business_id','Negocio',[['','Busca y selecciona un negocio']])+ '<p class="full" data-link-info role="status"></p>'+note('reason','Motivo y evidencia de la vinculación'),f=>{
        const chosen=candidates.find(b=>b.id===f.get('business_id'));if(!chosen)throw Error('Selecciona un negocio de los resultados.');
        if((chosen.linked_prospects||[]).length>1)throw Error('El negocio tiene varios prospectos vinculados; requiere revisión.');
        return request('/prospects/'+id+'/business-link',{business_id:chosen.id,expected_linked_prospect_id:chosen.linked_prospects?.[0]?.id||null,reason:f.get('reason')});
      },'Confirmar vínculo');
      const currentModal=modal,input=modal.querySelector('[name=business_search]'),selection=modal.querySelector('[name=business_id]'),info=modal.querySelector('[data-link-info]');
      modal.querySelector('[name=reason]').minLength=15;selection.required=true;
      const describe=()=>{const b=candidates.find(b=>b.id===selection.value),previous=b?.linked_prospects?.[0];info.textContent=previous?'Ya vinculado a: '+previous.name+'. Solo se puede sustituir un contacto automático sin cierre ni ofertas; se conserva en el historial.':b?'Sin prospecto vinculado. La cuenta y su atribución permanecerán iguales.':'';};
      const search=async()=>{const mine=++requestId;selection.disabled=true;candidates=[];selection.innerHTML='<option value="">Buscando…</option>';try{const r=await ctx.api('/api/admin/commercial/prospects/'+id+'/linkable-businesses?search='+encodeURIComponent(input.value));if(mine!==requestId||!currentModal.isConnected)return;candidates=r.rows;selection.innerHTML='<option value="">Selecciona el negocio</option>'+candidates.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name+' · '+(b.contact_email||b.id)+' · '+b.plan_code)+'</option>').join('');info.textContent=r.has_more?'Hay más resultados. Escribe un nombre o correo más preciso.':r.rows.length?'Verifica el negocio antes de vincular.':'No hay negocios de este embajador con esa búsqueda.';}catch(e){if(currentModal.isConnected)info.textContent=e.message;}finally{if(mine===requestId)selection.disabled=false;}};
      let timer;input.oninput=()=>{++requestId;candidates=[];selection.disabled=true;selection.innerHTML='<option value="">Buscando…</option>';clearTimeout(timer);timer=setTimeout(search,250);};selection.onchange=describe;await search();return;
    }
    if(name==="close-prospect"){
      if(!superadmin())throw Error("Solo el superadmin puede validar el cierre.");
      const proof=await ctx.api('/api/admin/commercial/prospects/'+id+'/closure');
      const info='<div class="full"><p>Negocio: <strong>'+esc(proof.prospect.business_name)+'</strong></p><p>Suscripción: '+esc(proof.subscription?.plan_name||'Sin suscripción')+' · '+(proof.subscription?.active?'Activa y vigente':'No habilita el cierre')+'</p><p>Vigencia: '+(proof.subscription?.billing_period==='prepaid'?'Hasta agotar los tickets':date(proof.subscription?.current_period_ends_at))+'</p><p>La inscripción gratuita y los paquetes de tickets no acreditan una venta de suscripción.</p></div>';
      if(!proof.can_close)return dialog('Cierre pendiente de validación',info+'<p class="full">No se puede cerrar: se necesita un negocio inscrito, un pago de su suscripción confirmado y aplicado, y una suscripción activa vigente.</p>');
      const d=dialog('Validar cierre del negocio',info+select('payment_order_id','Pago confirmado',proof.payments.map(p=>[p.id,money(p.amount_cop)+' · '+date(p.paid_at)+' · '+p.reference]))+check('payment_verified','Validé el pago de la suscripción',false)+check('subscription_verified','Validé que la suscripción está activa y vigente',false)+note('reason','Motivo y soporte de la validación'),f=>request('/prospects/'+id+'/closure',{payment_order_id:f.get('payment_order_id'),payment_verified:f.has('payment_verified'),subscription_verified:f.has('subscription_verified'),reason:f.get('reason')}),'Confirmar cierre validado');
      modal.querySelector('[name=reason]').minLength=15;
      for(const key of ['payment_verified','subscription_verified'])modal.querySelector('[name='+key+']').required=true;
      return;
    }
    if(name==="edit-prospect")return prospectEditor(item);
    if(name==="offer-prospect")return offerEditor(item,"prospect");
    if(name==="offer-customer")return offerEditor(item,"customer");
    if(name==="admin-access")return accessEditor(seller);
    if(name==="edit-seller")return sellerEditor(seller);
    if(name==="edit-policy")return policyEditor(policy);
    if(name==="view-policy")return dialog(policy.name,`<div class="full"><p>Planes: ${esc(policy.plan_codes.map(planName).join(", "))}</p><p>Descuento hasta ${policy.max_discount_percent}% por ${policy.max_discount_months} meses.</p><p>Prueba hasta ${policy.max_trial_days} días. Tickets hasta ${policy.max_bonus_tickets}.</p><p>Módulos: ${esc(policy.allowed_modules.map(k=>data.modules[k]?.name||k).join(", ")||"Ninguno adicional")} por un máximo de ${policy.max_benefit_days} días.</p><p>Cupos: ${esc(Object.entries(policy.max_limits||{}).map(([k,v])=>`${data.limit_labels[k]}: ${v}`).join(", ")||"Sin cambios")}</p><p>Vence: ${date(policy.expires_at)}</p></div>`);
    if(name==="archive-seller"){
      const generation=sessionGeneration,p=await request(`/sellers/${id}/deletion-preview`,undefined,"GET");
      if(generation!==sessionGeneration)return;
      dialog("Reconfirmar eliminación",`<p class="full">Se eliminará el acceso de ${esc(p.name)} como embajador. Su historial, comisiones y documentos se conservan. El acceso independiente a una empresa se conserva.</p><p class="full">Escribe exactamente el correo: <strong>${esc(p.confirmation)}</strong></p>${field("confirmation","Correo para confirmar","text","",'required autocomplete="off"')}<label class="full"><span>Motivo de la eliminación</span><textarea name="reason" required minlength="10" maxlength="1000"></textarea></label><label class="full checkbox-row"><input type="checkbox" name="confirmed" required><span>Entiendo el efecto y confirmo la eliminación.</span></label>`,f=>{
        if(f.get('confirmation').trim()!==p.confirmation||!f.has('confirmed')||f.get('reason').trim().length<10)throw Error('Completa la confirmación escrita, el motivo y la casilla.');
        return request(`/sellers/${id}`,{token:p.token,confirmation:f.get('confirmation').trim(),confirmed:true,reason:f.get('reason').trim()},"DELETE");
      },"Sí, eliminar embajador");
      const form=modal.querySelector('form'),button=form.querySelector('[type=submit]');
      const ready=()=>{button.disabled=form.elements.confirmation.value.trim()!==p.confirmation||!form.elements.confirmed.checked||form.elements.reason.value.trim().length<10;};form.addEventListener('input',ready);form.addEventListener('change',ready);ready();return;
    }
    if(name==="view-deal")return dialog("Detalle de la oferta",offerDetails(item));
    if(name==="decide-deal")return dialog("Decidir excepción",`${offerDetails(item)}${select("decision","Decisión",[["APPROVED","Aprobar"],["REJECTED","Rechazar"]])}${field("valid_days","Vigencia para aplicar (días)","number",30,'min="1" max="90" required')}${note("reason","Motivo de la decisión")}`,form=>request(`/deals/${id}/decision`,{decision:form.get("decision"),valid_days:number(form,"valid_days"),reason:form.get("reason")}),"Guardar decisión");
    if(name==="cancel-deal")return dialog("Cancelar oferta",note("reason","Motivo de cancelación"),form=>request(`/deals/${id}/cancel`,{reason:form.get("reason")}),"Cancelar oferta");
    if(name==="apply-deal")return dialog(item.prospect_id&&!item.business_id?"Inscribir cliente con esta oferta":"Aplicar condiciones al cliente",`${offerDetails(item)}<p class="full">${item.prospect_id&&!item.business_id?"Se creará el negocio y el acceso de su administrador. Guarda las credenciales que aparecerán a continuación.":"Esta oferta reemplazará los beneficios comerciales anteriores del negocio."}</p>`,()=>request(`/deals/${id}/apply`,{}),"Confirmar y aplicar");
    if(name==="manage-customer")return dialog(`Gestionar ${item.name}`,`${select("seller_id","Vendedor responsable",[["","Sin asignar"],...sellerOptions()],item.seller_id||"")}${check("is_active","Negocio habilitado",item.is_active)}${check("revoke_benefits","Revocar beneficios comerciales adicionales",false)}${note("reason","Motivo de la gestión")}`,form=>request(`/customers/${id}`,{seller_id:form.get("seller_id")||null,is_active:form.has("is_active"),revoke_benefits:form.has("revoke_benefits"),reason:form.get("reason")},"PATCH"));
    if(name==="view-customer")return dialog(item.name,`<div class="full"><h3>Lo que le queda al negocio</h3>${remainingBalances(item.balances)}<p>Plan: ${esc(planName(item.plan_code))}. ${esc(labels[item.subscription.access_status]||item.subscription.access_status)}</p><p>${item.subscription.billing_period==='prepaid'?'Valor prepago':'Mensualidad vigente'}: ${money(item.subscription.monthly_price_cop)}</p><p>Prueba hasta: ${date(item.commercial?.trial_ends_at)}</p><p>Descuento hasta: ${date(item.commercial?.discount_ends_at)}</p><p>Módulos adicionales hasta: ${date(item.commercial?.benefits_ends_at)}</p><h3>Funciones habilitadas</h3><p>${esc(Object.entries(data.modules).filter(([,m])=>m.features.every(f=>item.subscription.features[f])).map(([,m])=>m.name).join(" · "))}</p><h3>Límites del plan (no son saldos restantes)</h3><p>${esc(Object.entries(data.limit_labels).map(([k,label])=>`${label}: ${item.subscription.limits[k]===null?"Sin límite":item.subscription.limits[k]??0}`).join(" · "))}</p></div>`);
    if(name==="view-audit"){
      const d=item.detail||{};
      return dialog(actionLabel(item.action),`<div class="full"><p>${esc(item.actor_name)} · ${new Date(item.created_at).toLocaleString("es-CO")}</p>${d.name?`<h3>${esc(d.name)}</h3>`:""}${d.role?`<p>Rol anterior: ${esc(d.previous_role)}. Nuevo rol: ${esc(d.role)}.</p><p>Permisos: ${esc((d.permissions||[]).map(p=>data.permission_catalog[p]||p).join(", ")|| (d.role==="QORI_SUPERADMIN"?"Acceso completo":"Ninguno"))}.</p>`:""}${d.reason?`<p>Motivo: ${esc(d.reason)}</p>`:""}${d.terms?`<p>${esc(termsText(d.terms))}</p><p>Módulos: ${esc((d.terms.modules||[]).map(k=>data.modules[k]?.name||k).join(", ")||"Sin adicionales")}</p>`:""}${d.plan_codes?`<p>Planes: ${esc(d.plan_codes.map(planName).join(", "))}</p><p>Hasta ${d.max_discount_percent}% por ${d.max_discount_months} meses, ${d.max_trial_days} días de prueba y ${d.max_bonus_tickets} tickets.</p><p>Vigencia: ${date(d.expires_at)}</p>`:""}${d.active!==undefined?`<p>Acceso ${d.active?"habilitado":"retirado"}.</p>`:""}${d.is_active!==undefined?`<p>Estado ${d.is_active?"habilitado":"suspendido"}.</p>`:""}${d.reset_password?"<p>Se renovó la contraseña y se cerraron las sesiones anteriores.</p>":""}${d.revoke_benefits?"<p>Se retiraron los beneficios adicionales del cliente.</p>":""}${auditChanges(d.changes)}${d.stage?`<p>Estado del prospecto: ${esc(labels[d.stage]||d.stage)}.</p>`:""}${d.seller_id?`<p>Responsable: ${esc(data.sellers.find(s=>s.id===d.seller_id)?.full_name||"Vendedor registrado")}.</p>`:""}</div>`);
    }
  }
  root.addEventListener("click",async event=>{const target=event.target.closest("[data-action]");if(!target)return;target.disabled=true;try{await action(target.dataset.action,target.dataset.id);}catch(error){notify(error.message,true);}finally{target.disabled=false;}});
  root.addEventListener("submit",async event=>{if(event.target.id==="commercialScope"){event.preventDefault();sellerFilter=new FormData(event.target).get("seller_id")||"";offset=0;try{await refresh();}catch(error){notify(error.message,true);}return;}if(event.target.id==="commercialTeamSearch"){event.preventDefault();const f=new FormData(event.target);teamSearch=f.get("search")||"";teamStatus=f.get("status")||"";renderContent();return;}if(event.target.id!=="commercialSearch")return;event.preventDefault();const form=new FormData(event.target);search=form.get("search")||"";status=form.get("status")||"";offset=0;try{await loadRows();renderContent();}catch(error){notify(error.message,true);}});
  async function openDemonstrations(){if(!data||!ctx)return;await action('tab','demonstrations');root.querySelector('#commercialContent').scrollIntoView({block:'start',behavior:'instant'});}
  document.addEventListener('click',e=>{if(!e.target.closest('[data-demo-admin-link]')||!data||!ctx)return;e.preventDefault();openDemonstrations().catch(error=>notify(error.message,true));});
  window.addEventListener('hashchange',()=>{if(!window.QoriAdminWorkspace&&location.hash==='#demostraciones')openDemonstrations().catch(error=>notify(error.message,true));});
  window.QoriCommercial={openTab: id=>action("tab",id),openDemonstrations,load:async context=>{ctx=context;document.getElementById('demonstrationsNav')?.classList.remove('hidden');if(location.hash==='#demostraciones')tab='demonstrations';await refresh();},clear:()=>{document.getElementById('demonstrationsNav')?.classList.add('hidden');++sessionGeneration;++refreshGeneration;loading=false;loadError="";teamSearch="";teamStatus="";sellerFilter="";closeModal(true);data=null;rows=[];tab="overview";offset=0;search="";status="";root.innerHTML="";++generation;}};
})();

(() => {
  'use strict';
  const workspace = document.getElementById('workspace');
  const commercialTabs = ['overview', 'prospects', 'customers', 'deals', 'demonstrations', 'team', 'policies', 'audit'];
  const titles = {overview:'Inicio',prospects:'Prospectos',customers:'Clientes',deals:'Ofertas y aprobaciones',demonstrations:'Demostraciones',team:'Equipo de ventas',policies:'Beneficios autorizados',audit:'Historial',accounts:'Cuentas Qori',recharges:'Recargas',newBusiness:'Nuevo cliente o prospecto',agreements:'Convenios',requests:'Solicitudes de paquetes',users:'Usuarios y accesos',balances:'Cartera y saldos',service:'Plan y servicio',reports:'Reportes por cliente',newCampaign:'Crear campaña',campaigns:'Campañas',delivery:'Entrega de campaña'};
  const descriptions = {overview:'Tu operación, a un clic.',newBusiness:'Guarda un prospecto o inscribe un negocio con un paquete.',agreements:'Condiciones especiales para la inscripción de un cliente.',service:'Consulta y administra el plan del negocio seleccionado.',reports:'Resultados del negocio seleccionado.',users:'Crea y administra los accesos de tus clientes.',delivery:'Recursos, revisión y resultados de la campaña seleccionada.'};
  const aliases = {commercialWorkspace:'overview',accountsWorkspace:'accounts',recargas:'recharges',demostraciones:'demonstrations',convenios:'agreements',solicitudes:'requests',clientes:'newBusiness',operacion:'service',reportes:'reports',entrega:'delivery','campanas-globales':'campaigns'};
  const views = new Map();
  let context, active = 'overview', mounted = false, legacyLoaded = false, legacyLoading = null, generation = 0;
  const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isCommercial = () => ['QORI_SUPERADMIN','QORI_SELLER'].includes(context?.user.platform_role || context?.user.role);
  const isSuperadmin = () => (context?.user.platform_role || context?.user.role) === 'QORI_SUPERADMIN';
  function allowed(key) {
    if (!context) return false;
    if (commercialTabs.includes(key)) return isCommercial() && (key !== 'team' || isSuperadmin() || context.user.can_see_team || document.querySelector('[data-action="tab"][data-id="team"]'));
    if (key === 'accounts') return isSuperadmin();
    if (key === 'recharges') return true;
    return isSuperadmin() || !isCommercial();
  }
  function panel(key, nodes) {
    const el = document.createElement('section');
    el.className = 'admin-view'; el.dataset.view = key; el.hidden = true;
    el.setAttribute('aria-label', titles[key]);
    nodes.filter(Boolean).forEach(n=>el.append(n));
    views.set(key, el); document.getElementById('adminViewHost').append(el);
  }
  function mount() {
    if (mounted) return;
    mounted = true; document.body.classList.add('admin-workbench');
    const frame = document.createElement('div'); frame.className = 'admin-frame';
    frame.innerHTML = `<aside class="admin-sidebar" id="adminNavigation"><div class="admin-nav-heading"><span>ESPACIO DE TRABAJO</span><button type="button" id="adminMenuClose" aria-label="Cerrar menú">×</button></div><label class="admin-menu-search"><span class="sr-only">Buscar sección</span><input id="adminMenuSearch" type="search" placeholder="Buscar sección…" autocomplete="off"></label><nav id="adminNavigationItems" aria-label="Navegación principal"></nav><div class="admin-sidebar-footer"><a href="/empresa/" target="_blank" rel="noopener">Abrir Qori Empresa ↗</a><a href="/paquetes/" target="_blank" rel="noopener">Planes y paquetes ↗</a></div></aside><div class="admin-main"><header class="admin-page-header"><div><p class="eyebrow" id="adminBreadcrumb">Administración</p><h2 id="adminViewTitle" tabindex="-1">Inicio</h2><p id="adminViewDescription"></p></div><button type="button" class="primary-button" data-admin-view="newBusiness" id="adminNewBusiness">+ Nuevo cliente</button></header><div id="adminClientContext" class="admin-client-context" hidden></div><p id="adminWorkspaceNotice" role="status" aria-live="polite"></p><div id="adminViewHost"></div></div>`;
    const footer = workspace.querySelector('.workspace-footer');
    workspace.insertBefore(frame, footer);
    panel('overview', [document.getElementById('commercialWorkspace')]);
    panel('accounts', [document.getElementById('accountsWorkspace')]);
    panel('recharges', [document.getElementById('recargas')]);
    const creation = document.getElementById('clientes');
    const userSplit = creation.nextElementSibling;
    panel('newBusiness', [creation.children[0]]); panel('newCampaign', [creation.children[0]]);
    panel('users', [userSplit.children[0]]); panel('balances', [userSplit.children[0]]);
    const credit = document.getElementById('reportes').nextElementSibling;
    panel('service', [document.getElementById('operacion'), credit]);
    for (const [key,id] of Object.entries({agreements:'convenios',requests:'solicitudes',reports:'reportes',delivery:'entrega',campaigns:'campanas-globales'})) panel(key,[document.getElementById(id)]);
    document.getElementById('adminClientContext').append(document.getElementById('businessFilter').closest('label'));
    creation.remove(); userSplit.remove();
    // The old long-page navigation and duplicated portal cards are superseded by the workspace menu.
    workspace.querySelector('.section-nav')?.remove(); workspace.querySelector('.access-grid')?.remove();
    document.getElementById('adminStatsGrid').hidden = true;
    const userForm = document.getElementById('userForm');
    const createAccess = document.createElement('details'); createAccess.className='admin-disclosure';
    createAccess.innerHTML='<summary>Crear un acceso</summary>'; userForm.before(createAccess);createAccess.append(userForm,document.getElementById('userMessage'));
    workspace.addEventListener('click', event=>{
      const target=event.target.closest('[data-admin-view]'); if(!target)return;
      event.preventDefault(); navigate(target.dataset.adminView);
    });
    document.getElementById('adminMenuButton').addEventListener('click',()=>menu(!workspace.classList.contains('menu-open')));
    document.getElementById('adminMenuClose').addEventListener('click',()=>{menu(false);document.getElementById('adminMenuButton').focus();});
    document.getElementById('adminMenuSearch').addEventListener('input',filterMenu);
    document.addEventListener('keydown',event=>{
      if(!workspace.classList.contains('menu-open'))return;
      if(event.key==='Escape'){menu(false);document.getElementById('adminMenuButton').focus();}
      if(event.key==='Tab'){
        const items=[...document.querySelectorAll('#adminNavigation button,#adminNavigation input,#adminNavigation a,#adminNavigation summary')].filter(el=>!el.hidden&&el.getClientRects().length);
        const first=items[0],last=items.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    });
    document.addEventListener('click',event=>{if(workspace.classList.contains('menu-open')&&!event.target.closest('#adminNavigation,#adminMenuButton'))menu(false);});
    window.addEventListener('hashchange',()=>{if(context)navigate(hashView(),{writeHistory:false});});
    window.addEventListener('popstate',()=>{if(context)navigate(hashView(),{writeHistory:false});});
  }
  function menu(open){workspace.classList.toggle('menu-open',open);document.getElementById('adminMenuButton').setAttribute('aria-expanded',String(open));if(open)document.getElementById('adminMenuSearch').focus();}
  function renderMenu() {
    const groups=[['Comercial',['overview','prospects','customers','deals','demonstrations']],['Administración',['accounts','recharges','team','policies','audit']],['Operación',['newBusiness','agreements','requests','balances','service','users','reports','campaigns','newCampaign','delivery']]];
    const operationOpen=document.getElementById('adminOperationMenu')?.open;
    document.getElementById('adminNavigationItems').innerHTML=groups.map(([name,keys])=>{
      keys=keys.filter(allowed);if(!keys.length)return '';
      const links=keys.map(key=>`<button type="button" data-admin-view="${key}" ${key===active?'aria-current="page"':''}><span>${esc(titles[key])}</span><span aria-hidden="true">›</span></button>`).join('');
      if(name==='Operación')return `<details id="adminOperationMenu" class="admin-nav-group" ${operationOpen||keys.includes(active)?'open':''}><summary>Operación <span>10 herramientas</span></summary>${links}</details>`;
      return `<div class="admin-nav-group"><p>${name}</p>${links}</div>`;
    }).join('');
    document.getElementById('adminNewBusiness').hidden=!allowed('newBusiness');filterMenu();
  }
  function filterMenu(){
    const term=document.getElementById('adminMenuSearch').value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    document.querySelectorAll('.admin-nav-group').forEach(group=>{
      group.querySelectorAll('button').forEach(b=>{b.hidden=!b.textContent.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(term);});
      group.hidden=![...group.querySelectorAll('button')].some(b=>!b.hidden);
      if(term&&group.tagName==='DETAILS'&&!group.hidden)group.open=true;
    });
  }
  function select(key) {
    active=key;
    views.forEach((el,id)=>{el.hidden=id!==(commercialTabs.includes(key)?'overview':key);});
    document.getElementById('adminViewTitle').textContent=titles[key];
    document.getElementById('adminViewDescription').textContent=descriptions[key]||'';
    document.getElementById('adminBreadcrumb').textContent=commercialTabs.includes(key)?'Gestión comercial':'Administración / Operación';
    document.getElementById('adminClientContext').hidden=!['service','reports','users','delivery'].includes(key);
    document.querySelectorAll('#adminNavigationItems [data-admin-view]').forEach(b=>{
      if(b.dataset.adminView===key)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
    const operation=document.getElementById('adminOperationMenu');if(operation?.querySelector('[aria-current="page"]'))operation.open=true;
    document.getElementById('adminWorkspaceNotice').textContent='';menu(false);
  }
  function hashView(){let hash=location.hash.slice(1);try{hash=decodeURIComponent(hash);}catch{}return aliases[hash]||hash.replace(/^admin\//,'')|| (isCommercial()?'overview':'balances');}
  async function navigate(key,{writeHistory=true,focus=true}={}) {
    if(!context)return;
    if(!allowed(key))key=isCommercial()?'overview':'balances';
    const marker=++generation;select(key);
    if(writeHistory&&location.hash!==`#admin/${key}`)history.pushState(null,'',`#admin/${key}`);
    try {
      if(commercialTabs.includes(key))await window.QoriCommercial.openTab(key);
      else if(!['accounts','recharges'].includes(key)&&!legacyLoaded){
        document.getElementById('adminWorkspaceNotice').textContent='Cargando información…';
        const capturedContext=context;
        if(!legacyLoading)legacyLoading=Promise.resolve(context.loadLegacy()).then(()=>{if(context===capturedContext)legacyLoaded=true;}).finally(()=>{if(context===capturedContext)legacyLoading=null;});
        await legacyLoading;
      }
      if(marker!==generation)return;
      document.getElementById('adminWorkspaceNotice').textContent='';
      if(focus){document.getElementById('adminViewTitle').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
    } catch(error){if(marker===generation)document.getElementById('adminWorkspaceNotice').textContent=error.message||'No pudimos cargar esta sección. Vuelve a seleccionarla para reintentar.';}
  }
  window.QoriAdminWorkspace={
    configure(options){mount();++generation;legacyLoaded=false;legacyLoading=null;context=options;active=hashView();renderMenu();select(allowed(active)?active:isCommercial()?'overview':'balances');},
    restore(){renderMenu();return navigate(hashView(),{writeHistory:false,focus:false});},
    open:navigate,
    commercialChanged(){if(context)renderMenu();},
    revealCommercial(key){if(context&&allowed(key)){select(key);history.replaceState(null,'',`#admin/${key}`);}},
    clear(){++generation;context=null;legacyLoaded=false;legacyLoading=null;active='overview';if(mounted){menu(false);views.forEach(el=>el.hidden=true);document.getElementById('adminMenuSearch').value='';}}
  };
})();

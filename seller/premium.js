(() => {
  'use strict';
  const menu = document.querySelector('.se-menu');
  const nav = document.getElementById('se-main-nav');
  const closeMenu = () => { menu?.setAttribute('aria-expanded', 'false'); nav?.classList.remove('se-nav-open'); };
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open)); nav?.classList.toggle('se-nav-open', open);
  });
  nav?.querySelectorAll('a,button').forEach(item => item.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); } });
  document.querySelectorAll('[data-se-login]').forEach(button => button.addEventListener('click', () => {
    if (!document.getElementById('landing')?.hidden) document.getElementById('loginOpen')?.click();
  }));
  const tabs = [...document.querySelectorAll('.se-tabs [role="tab"]')];
  const select = (tab, focus = false) => {
    tabs.forEach(item => {
      const active = item === tab;
      item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(item.getAttribute('aria-controls'));
      if (panel) { panel.hidden = !active; panel.classList.toggle('se-enter', active); }
    });
    if (focus) tab.focus({ preventScroll:true });
  };
  tabs.forEach(tab => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      let index = tabs.indexOf(tab);
      if (['ArrowDown','ArrowRight'].includes(event.key)) index = (index+1)%tabs.length;
      else if (['ArrowUp','ArrowLeft'].includes(event.key)) index = (index+tabs.length-1)%tabs.length;
      else if (event.key==='Home') index = 0;
      else if (event.key==='End') index = tabs.length-1;
      else return;
      event.preventDefault(); select(tabs[index], true);
    });
  });
  document.querySelectorAll('#signupForm input[type="password"],#loginForm input[type="password"]').forEach((input,index) => {
    if (!input.id) input.id = 'se-password-'+index;
    const wrap = document.createElement('span'); wrap.className='se-password-wrap'; input.before(wrap); wrap.append(input);
    const button=document.createElement('button'); button.type='button'; button.className='se-password-toggle'; button.textContent='Mostrar';
    button.setAttribute('aria-controls',input.id); button.setAttribute('aria-pressed','false'); button.setAttribute('aria-label','Mostrar '+(input.name==='password_confirm'?'confirmación de contraseña':'contraseña'));
    button.addEventListener('click',()=>{ const show=input.type==='password'; input.type=show?'text':'password'; button.textContent=show?'Ocultar':'Mostrar'; button.setAttribute('aria-pressed',String(show)); button.setAttribute('aria-label',(show?'Ocultar ':'Mostrar ')+(input.name==='password_confirm'?'confirmación de contraseña':'contraseña')); });
    wrap.append(button);
  });
  const form=document.getElementById('signupForm');
  if (form) {
    const fields=[...form.querySelectorAll('input[required]')];
    const progress=document.createElement('div'); progress.className='se-form-progress';
    progress.innerHTML='<div class="se-form-progress-head"><strong>Tu solicitud de acceso</strong><span data-se-progress-text></span></div><progress aria-label="Datos completos de la solicitud" max="'+fields.length+'" value="0"></progress>';
    form.prepend(progress);
    const password=form.elements.password, confirmation=form.elements.password_confirm;
    const help=document.createElement('small'); help.className='se-password-help'; help.id='se-password-help'; help.textContent='Usa al menos 12 caracteres. Ambas contraseñas deben coincidir.';
    confirmation.closest('label').append(help); confirmation.setAttribute('aria-describedby',help.id);
    function update() {
      const mismatch=confirmation.value && confirmation.value!==password.value;
      confirmation.setCustomValidity(mismatch?'Las contraseñas no coinciden. Escríbelas iguales para continuar.':'');
      help.textContent=mismatch?'Las contraseñas no coinciden. Revisa lo que escribiste.':'Usa al menos 12 caracteres. Ambas contraseñas deben coincidir.';
      const count=fields.filter(input=>input.validity.valid&&(input.type==='checkbox'?input.checked:input.value.trim())).length;
      progress.querySelector('progress').value=count;
      progress.querySelector('[data-se-progress-text]').textContent=count+' de '+fields.length+' datos completos';
    }
    form.addEventListener('input',update); form.addEventListener('change',update); form.addEventListener('reset',()=>setTimeout(update,0)); update();
  }
})();

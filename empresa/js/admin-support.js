(() => {
  'use strict';
  const supportId = new URLSearchParams(location.search).get('support');
  if (!supportId) return;
  let current, exit, timer;
  function render(user, onExit) {
    current = user;
    exit = onExit;
    let banner = document.getElementById('qoriSupportBanner');
    if (!banner) {
      banner = document.createElement('aside');
      banner.id = 'qoriSupportBanner';
      banner.className = 'qori-support-banner';
      banner.setAttribute('aria-label', 'Asistencia administrativa');
      banner.innerHTML = '<div><strong>Modo soporte · Qori</strong><span data-support-company></span><small data-support-time></small></div><button type="button" class="secondary-button" data-support-exit>Finalizar y volver a Admin</button><p role="status" hidden></p>';
      document.body.prepend(banner);
      banner.querySelector('button').onclick = async () => {
        const button = banner.querySelector('button'), message = banner.querySelector('[role=status]');
        button.disabled = true;
        message.hidden = true;
        try { await exit(); }
        catch (error) { message.hidden = false; message.textContent = error.message; button.disabled = false; }
      };
    }
    const content = user && document.querySelector('#workspace .content-shell');
    const parent = content || document.body;
    if (banner.parentNode !== parent) parent.prepend(banner);
    banner.querySelector('[data-support-company]').textContent = user?.support
      ? `${user.support.business_name} · Asiste: ${user.full_name || user.email}. Los cambios se aplican a esta empresa.`
      : 'La asistencia no está activa. Vuelve a Admin para entrar de nuevo.';
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((new Date(current?.support?.expires_at || 0) - Date.now()) / 60000));
      banner.querySelector('[data-support-time]').textContent = remaining ? `Acceso temporal: ${remaining} min restantes` : 'Acceso de soporte finalizado';
    };
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 15000);
    const login = document.getElementById('loginForm');
    if (login) login.hidden = !user;
  }
  window.QoriAdminSupport = { render };
})();

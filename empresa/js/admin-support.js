(() => {
  'use strict';
  const supportId = new URLSearchParams(location.search).get('support');
  if (!supportId) return;
  let current, exit, timer;
  const date = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short',
  });
  function updateSubscription(plan, status, preview) {
    const panel = document.querySelector('#qoriSupportBanner [data-support-period]');
    if (!panel) return;
    panel.hidden = !current?.support_mode || !plan;
    if (panel.hidden) return;
    const details = [plan.name || plan.code, status];
    const due = plan.official_payment_due_at || plan.current_period_ends_at;
    const cutoff = plan.grace_period_ends_at;
    function addDate(label, value) {
      if (value && Number.isFinite(Date.parse(value))) details.push(label + ' ' + date.format(new Date(value)));
    }
    if (plan.lifetime_access) details.push('Acceso vitalicio');
    else if (plan.billing_period === 'prepaid') details.push('Prepago sin mensualidad');
    else if (plan.free_program) details.push('Programa gratuito');
    else if (plan.category === 'growth_temporal') addDate('Fin del beneficio', plan.growth_expires_at);
    else {
      addDate(plan.code === 'DESCUBRE' ? 'Fin de la prueba' : 'Vencimiento', due);
      if (plan.grace_period_days > 0) addDate('Fin de la gracia', cutoff);
      const inGrace = plan.access_status === 'GRACE';
      const days = inGrace ? plan.days_until_lock : plan.days_until_due;
      if ((inGrace || plan.access_status === 'ACTIVE') && days != null && due) {
        details.push(days === 0 ? 'Vence hoy' : days === 1 ? 'Queda 1 día' : `Quedan ${days} días`);
      }
    }
    if (plan.billing_period === 'monthly' && !plan.lifetime_access && plan.auto_renew) {
      const auto = plan.auto_renew;
      const pending = auto.mercado_pago_preapproval_id && !['CANCELLED', 'EXPIRED'].includes(auto.status);
      details.push('Renovación automática ' + (auto.enabled ? 'activa' : auto.status === 'PAUSED' ? 'pausada' : pending ? 'pendiente' : 'desactivada'));
      if (auto.enabled) addDate('Próximo cobro', auto.next_payment_at);
    }
    panel.querySelector('span').textContent = details.filter(Boolean).join(' · ');
    const button = panel.querySelector('button');
    button.hidden = !preview;
    button.onclick = preview;
  }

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
      banner.insertAdjacentHTML('beforeend', '<section data-support-period hidden aria-label="Suscripción del negocio en hora de Colombia"><span></span><button type="button" class="secondary-button" hidden>Ver aviso de renovación</button></section>');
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
    updateSubscription(null);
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
  window.QoriAdminSupport = { render, updateSubscription };
})();

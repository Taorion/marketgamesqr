/* Visual workspace around the canonical activation form and publishing pipeline. */
(() => {
  let modal, frame, screen = 'welcome', timer, returnFocus, lastType, previewRevision = 0;
  const storageKey = 'qori:activation-studio:design:v1';
  const $ = id => document.getElementById(id);
  const pages = [['welcome', 'Bienvenida'], ['capture', 'Datos'], ['game', 'Juego'], ['result', 'Entrega']];
  const isDemo = () => new URLSearchParams(location.search).get('studio') === 'demo';
  function visualConfig() {
    return { design: window.QoriDesignEditor?.get(), appearance: { primary: $('studioPrimary')?.value || '#0759d6', background: $('studioBackground')?.value || '#eef4fb', font: $('studioFont')?.value || 'Inter', button_label: $('studioButtonLabel')?.value.trim() || 'Comenzar', welcome_message: $('studioWelcome')?.value.trim() || '' } };
  }
  function payload() {
    const type = currentActivationType();
    const input = { questions: collectTriviaQuestions(), survey_questions: collectSurveyQuestions(), reveal_cards: collectRevealCards(), thermometer_discounts: collectThermometerDiscounts(), thermometer_speed: collectThermometerSpeed() };
    const result = buildInteractiveActivationPayload(type, input);
    // An unfinished question still has a readable preview, without changing the form.
    result.questions = result.questions?.map((question, index) => ({ ...question, question_text: question.question_text || `Tu pregunta ${index + 1}`, options: question.options?.map((option, i) => typeof option === 'object' ? { ...option, label: option.label || `Opción ${i + 1}` } : option) }));
    return { ...result, active: true, public_slug: 'studio-preview', title: result.title || 'Una experiencia para tus clientes', activation_label: activationTypeLabel(type), business: { name: isDemo() ? 'Tu negocio' : activationBusinessName(), logo_url: state.businessProfile?.logo_data_url || state.businessProfile?.settings?.logo_data_url || '' } };
  }
  function refresh() {
    if (!frame || modal?.classList.contains('hidden')) return;
    const revision = ++previewRevision;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const activation = payload();
        frame.contentWindow?.postMessage({ source: 'qori-activation-studio', activation, screen, revision, designer: window.QoriDesignEditor?.options() }, location.origin);
        $('studioPreviewStatus').textContent = 'Vista previa actualizada';
        const type = currentActivationType();
        if (type !== lastType) {
          lastType = type;
          $('studioSelectedName').textContent = activationTypeLabel(type);
          modal.querySelectorAll('[data-studio-card]').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.studioCard === type)));
        }
      } catch (error) {
        $('studioPreviewStatus').textContent = 'Completa el campo que estás editando para actualizar la vista.';
        console.debug('Activation preview pending:', error.message);
      }
    }, 140);
  }
  function showScreen(next) {
    screen = pages.some(([key]) => key === next) ? next : 'welcome';
    window.QoriDesignEditor?.screen(screen);
    modal?.querySelectorAll('[data-studio-screen]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.studioScreen === screen)));
    refresh();
  }
  function panel(name) {
    modal.dataset.studioPanel = name;
    modal.querySelectorAll('[data-studio-panel]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.studioPanel === name)));
  }
  function choose(type) {
    const original = $('activationTypePicker')?.querySelector(`[data-activation-type="${CSS.escape(type)}"]`);
    if (!original) return;
    original.click();
    setActivationType(type);
    setTimeout(() => showScreen('game'), 20);
    panel('canvas');
    $('studioPreviewStatus').textContent = `${activationTypeLabel(type)} añadido al lienzo`;
  }
  function mount(root, builder) {
    modal = root;
    if (root.classList.contains('visual-studio')) return;
    root.classList.add('visual-studio');
    root.dataset.studioPanel = 'canvas';
    const heading = root.querySelector('.gaming-activation-builder-modal-head');
    heading.innerHTML = `<a class="studio-brand" href="/" aria-label="Qori, inicio"><img src="/img/qori-logo.png" alt="Qori"></a><div class="studio-heading"><h3 id="gamingActivationBuilderTitle">Estudio de activaciones</h3><p>${isDemo() ? 'Prueba gratis · sin cuenta · sin tarjeta' : 'Diseña la experiencia que vivirán tus clientes'}</p></div><span class="studio-mode">${isDemo() ? 'EXPLORA Y CREA' : 'EDITOR VISUAL'}</span>${isDemo() ? '<button class="studio-primary" type="button" data-studio-use>Usar en mi negocio ↗</button>' : ''}<button class="studio-close" type="button" data-close-gaming-activation-builder aria-label="Cerrar editor">✕</button>`;
    const body = root.querySelector('[data-gaming-activation-builder-body]');
    body.insertAdjacentHTML('afterbegin', `<nav class="studio-mobile-nav" aria-label="Paneles del editor"><button type="button" data-studio-panel="catalog">Biblioteca</button><button type="button" data-studio-panel="canvas" aria-pressed="true">Lienzo</button><button type="button" data-studio-panel="settings">Propiedades</button></nav><aside class="studio-catalog" aria-label="Biblioteca de estrategias"><div class="studio-panel-title"><span>01 / EXPLORA</span><h4>Elige tu estrategia</h4><p>Arrástrala al lienzo o tócala para probar.</p></div><label class="studio-search"><span>Buscar una dinámica</span><input type="search" id="studioSearch" placeholder="Topo, naval, cumbre…"></label><div id="studioCatalog"></div><p class="studio-empty" hidden>No encontramos esa dinámica. Prueba otro nombre.</p><div class="studio-catalog-note">Todas las dinámicas, en todos los planes.<br>Explorar y diseñar aquí es gratis.</div></aside><section class="studio-canvas" aria-label="Lienzo de la activación"><div class="studio-canvas-toolbar"><div><span>02 / VISUALIZA</span><strong id="studioSelectedName">Tu activación</strong></div><div class="studio-devices" aria-label="Tamaño de vista previa"><button type="button" data-studio-device="mobile" aria-pressed="true">Móvil</button><button type="button" data-studio-device="desktop">Escritorio</button></div></div><nav class="studio-pages" aria-label="Pantallas de la landing">${pages.map(([key, label], i) => `<button type="button" data-studio-screen="${key}" aria-pressed="${key === screen}"><small>0${i + 1}</small>${label}</button>`).join('')}</nav><div class="studio-dropzone" id="studioDropzone"><div class="studio-device" data-device="mobile"><div class="studio-device-bar"><i></i><span>Tu experiencia Qori</span><i></i></div><iframe id="studioFrame" title="Vista previa interactiva de tu activación" src="/activacion/index.html?studio=preview" sandbox="allow-scripts allow-same-origin" referrerpolicy="same-origin"></iframe></div><span class="studio-drop-hint">Suelta aquí tu estrategia</span></div><footer class="studio-canvas-footer"><span id="studioPreviewStatus" role="status">Preparando vista previa…</span><button type="button" data-studio-next-screen>Siguiente pantalla →</button></footer><p class="studio-preview-note">Vista previa interactiva · los resultados son de ejemplo y no generan premios.</p></section>`);
    builder.classList.add('studio-settings');
    builder.insertAdjacentHTML('afterbegin', '<div class="studio-panel-title"><span>03 / PERSONALIZA</span><h4>Hazla tuya</h4><p>Los cambios se ven en el lienzo.</p></div>');
    builder.querySelector('.activation-builder-design').insertAdjacentHTML('afterbegin', `<div class="studio-appearance"><label><span>Color principal</span><input id="studioPrimary" type="color" value="#0759d6"></label><label><span>Fondo de la landing</span><input id="studioBackground" type="color" value="#eef4fb"></label><label class="full"><span>Tipografía</span><select id="studioFont"><option>Inter</option><option>Arial</option><option>Georgia</option><option>Verdana</option></select></label><label class="full"><span>Texto del botón de bienvenida</span><input id="studioButtonLabel" maxlength="60" value="Comenzar"></label><label class="full"><span>Mensaje de bienvenida</span><textarea id="studioWelcome" rows="2" maxlength="500" placeholder="Juega, diviértete y descubre lo que tenemos para ti."></textarea></label></div>`);
    const design = builder.querySelector('.activation-builder-design');
    const associations = document.createElement('details'); associations.className = 'studio-associations';
    associations.innerHTML = '<summary>Organización y atribución <small>Opcional</small></summary>';
    design.querySelectorAll('.association-field').forEach(field => associations.append(field));
    design.append(associations);
    design.prepend($('triviaDescriptionInput').closest('label'));
    design.prepend($('triviaTitleInput').closest('label'));
    if (isDemo() && !$('triviaCampaignInput').options.length) $('triviaCampaignInput').innerHTML = '<option value="">Sin campaña asociada</option>';
    const originals = [...$('activationTypePicker').querySelectorAll('[data-activation-type]')];
    $('studioCatalog').innerHTML = originals.map(button => {
      const type = button.dataset.activationType;
      const name = button.querySelector('strong')?.textContent || type;
      const desc = button.querySelector('small')?.textContent || '';
      return `<button type="button" class="studio-card" draggable="true" data-studio-card="${escapeHtml(type)}" aria-pressed="false"><span class="studio-card-art art-${type.toLowerCase()}" aria-hidden="true"><img src="/empresa/img/activation-studio/${encodeURIComponent(type)}.jpg" alt="" loading="lazy"><i>↗</i></span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(desc)}</small><span class="studio-card-action">Arrastrar o elegir <b>＋</b></span></button>`;
    }).join('');
    frame = $('studioFrame');
    frame.addEventListener('load', refresh);
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      if (event.data?.source === 'qori-studio-preview-ready') refresh();
      if (event.data?.source === 'qori-studio-preview-screen') {
        if (event.data.revision !== previewRevision) return;
        screen = event.data.screen;
        window.QoriDesignEditor?.screen(screen);
        modal.querySelectorAll('[data-studio-screen]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.studioScreen === screen)));
      }
    });
    root.addEventListener('input', event => { if (event.target.id !== 'studioSearch') refresh(); });
    root.addEventListener('change', refresh);
    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.studioCard) choose(button.dataset.studioCard);
      if (button.dataset.studioScreen) showScreen(button.dataset.studioScreen);
      if (button.dataset.studioPanel) panel(button.dataset.studioPanel);
      if (button.dataset.studioDevice) {
        root.querySelector('.studio-device').dataset.device = button.dataset.studioDevice;
        root.querySelectorAll('[data-studio-device]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      }
      if (button.hasAttribute('data-studio-next-screen')) showScreen(pages[(pages.findIndex(([key]) => key === screen) + 1) % pages.length][0]);
      if (button.hasAttribute('data-studio-use')) useDesign();
      // Existing handlers add/remove capture questions and apply recipes synchronously.
      refresh();
    });
    $('studioSearch').addEventListener('input', event => {
      const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const query = normalize(event.target.value.trim());
      let count = 0;
      root.querySelectorAll('[data-studio-card]').forEach(card => { card.hidden = !normalize(card.textContent).includes(query); if (!card.hidden) count++; });
      root.querySelector('.studio-empty').hidden = count > 0;
    });
    root.addEventListener('dragstart', event => {
      const card = event.target.closest('[data-studio-card]');
      if (!card) return;
      event.dataTransfer.setData('application/x-qori-activation', card.dataset.studioCard);
      event.dataTransfer.effectAllowed = 'copy';
      root.classList.add('studio-dragging');
    });
    root.addEventListener('dragend', () => root.classList.remove('studio-dragging'));
    const zone = $('studioDropzone');
    zone.addEventListener('dragover', event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; });
    zone.addEventListener('drop', event => {
      event.preventDefault(); root.classList.remove('studio-dragging');
      choose(event.dataTransfer.getData('application/x-qori-activation'));
    });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); closeGamingActivationBuilderModal(); }
      if (event.key !== 'Tab') return;
      const focusable = [...root.querySelectorAll('button,a[href],input,select,textarea,iframe')].filter(el => !el.disabled && el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    window.QoriDesignEditor?.mount(root);
  }
  function opened() {
    returnFocus = document.activeElement;
    document.body.classList.add('visual-studio-open');
    lastType = null;
    modal.querySelector('.studio-settings').scrollTop = 0;
    showScreen('welcome');
    syncStep(Number(state.gamingActivationWizardStep || 0));
  }
  function closed() {
    document.body.classList.remove('visual-studio-open');
    frame?.contentWindow?.postMessage({ source: 'qori-activation-studio-pause' }, location.origin);
    returnFocus?.focus?.();
  }
  function syncStep(step) {
    if (!modal?.classList.contains('visual-studio')) return;
    const next = modal.querySelector('[data-gaming-wizard-next]');
    if (next && step === 4 && isDemo()) next.textContent = 'Usar en mi negocio ↗';
    else if (next && step === 4 && state.gamingActivationEditingStatus && state.gamingActivationEditingStatus !== 'draft') next.textContent = 'Guardar cambios';
    const save = modal.querySelector('[data-gaming-wizard-save-draft]');
    if (save && isDemo()) save.textContent = 'Guardar en este navegador';
    if (step === 2) showScreen('capture');
    else if (step === 3) showScreen('game');
    else if (step === 1 || step === 4) showScreen('result');
    else showScreen('welcome');
  }
  function saveDemo() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(gamingActivationDraftSnapshot()));
      $('studioPreviewStatus').textContent = 'Diseño guardado en este navegador';
      setInlineMessage(triviaLauncherMessage, 'Diseño guardado en este navegador. Puedes continuar después o usarlo en tu negocio.', 'success');
      return true;
    } catch { setInlineMessage(triviaLauncherMessage, 'El navegador no permitió guardar. Habilita el almacenamiento para conservar tu diseño.', 'error'); return false; }
  }
  function restoreDemo() {
    try {
      const snapshot = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (snapshot?.version === 1) restoreGamingActivationDraft(snapshot);
    } catch { /* A missing/obsolete local draft never blocks the editor. */ }
    refresh();
  }
  function useDesign() {
    if (saveDemo()) location.assign('/empresa/?studio_import=1');
  }
  window.QoriActivationStudio = { mount, opened, closed, visualConfig, refresh, cancelRefresh: () => clearTimeout(timer), syncStep, saveDemo, restoreDemo, useDesign };
})();

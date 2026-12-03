/* Same-origin, local-only preview. No participant, room or reward is created. */
(() => {
  let data, screen = 'welcome', cleanup, designer = {}, revision;
  const notify = () => parent.postMessage({ source: 'qori-studio-preview-screen', screen, revision }, location.origin);
  const safe = value => String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function reset() {
    cleanup?.(); cleanup = null;
    cleanupGameState();
    document.getElementById('studioWelcomePreview')?.remove();
    experienceBody.innerHTML = '';
    ticketResult.innerHTML = '';
    participantForm.classList.add('hidden');
    experienceStage.classList.add('hidden');
    ticketResult.classList.add('hidden');
    progressPanel.classList.add('hidden');
    selectedChoice = null; selectedPosition = null;
  }
  function show(next) {
    if (!data || !activationStudioPreview) return;
    screen = next;
    reset();
    renderActivation(data);
    participantForm.classList.add('hidden');
    document.getElementById('summitSessionControls').hidden = true;
    document.getElementById('chaseSessionControls').hidden = true;
    card.parentElement.classList.remove('has-summit-session');
    document.body.classList.remove('chase-page');
    statusPanel.classList.add('hidden');
    if (screen === 'welcome') {
      progressPanel.classList.add('hidden');
      const welcome = document.createElement('section');
      welcome.id = 'studioWelcomePreview'; welcome.className = 'studio-welcome';
      welcome.innerHTML = `<span class="studio-welcome-icon" aria-hidden="true">✦</span><h2>${safe(data.activation_label || 'Vive la experiencia')}</h2><p>${safe(data.visual_config?.appearance?.welcome_message || 'Descubre la experiencia que preparamos para ti.')}</p><button type="button" class="submit-button">${safe(data.visual_config?.appearance?.button_label || 'Comenzar')}</button><p class="studio-sample-note">Prueba libre · no se registran datos ni se emiten premios</p>`;
      welcome.querySelector('button').onclick = () => show(activationCollectsParticipantData() ? 'capture' : 'game');
      card.append(welcome);
    } else if (screen === 'capture') {
      if (activationCollectsParticipantData()) {
        participantForm.classList.remove('hidden');
        participantForm.noValidate = true;
        const note = document.createElement('p'); note.className = 'studio-sample-note';
        note.textContent = 'Vista previa del formulario. Puedes continuar sin escribir datos personales.';
        participantForm.querySelector('.studio-sample-note')?.remove();
        participantForm.prepend(note);
      } else {
        experienceStage.classList.remove('hidden');
        experienceTitle.textContent = 'Acceso directo';
        experienceCopy.textContent = 'Elegiste no solicitar datos. Tus visitantes pasarán directamente a la experiencia.';
        experienceBody.innerHTML = '<button type="button" class="submit-button">Ver la experiencia</button>';
        experienceBody.querySelector('button').onclick = () => show('game');
      }
    } else if (screen === 'game') {
      participant = { id: 'studio-local-participant' }; gameSessionToken = 'studio-local-seed';
      if (data.activation_type === 'QORI_SUMMIT') {
        experienceStage.classList.remove('hidden'); experienceTitle.textContent = 'Cumbre Qori';
        experienceCopy.textContent = 'Prueba individual. Las salas multijugador estarán disponibles en tu activación publicada.';
        const mounted = QoriSummit.mount(experienceBody, { config: data.game_config || {}, seed: 'qori-studio', prize: data.reward_config?.reward_label || 'Tu beneficio', onFinish: () => show('result') });
        cleanup = () => mounted.destroy();
      } else if (data.activation_type === 'QORI_CHASE') {
        experienceStage.classList.remove('hidden'); experienceTitle.textContent = 'Policías y Ladrones';
        experienceCopy.textContent = 'Explora los escenarios del juego. Al publicar, el anfitrión crea la sala y elige el mundo para 2 a 8 jugadores.';
        experienceBody.innerHTML = `<label>Escenario de muestra <select id="studioChaseWorld">${QoriChaseCore.WORLDS.map(world => `<option value="${safe(world.id)}">${safe(world.name || world.label || world.id)}</option>`).join('')}</select></label><canvas id="studioChaseCanvas" style="display:block;width:100%;height:360px;border-radius:14px;margin-top:16px" aria-label="Vista real del escenario de Policías y Ladrones"></canvas><p class="studio-sample-note">Vista del escenario · no se abre una sala ni se registra una partida.</p>`;
        const world = QoriChaseCore.lobby(Date.now());
        world.players = [{ id: 'preview-guard', name: 'Guarda', team: 'police', color: '#56c9ff' }, { id: 'preview-thief', name: 'Rufián', team: 'thief', color: '#ffcb52' }];
        QoriChaseCore.place(world);
        const view = QoriChaseView.create(document.getElementById('studioChaseCanvas'));
        let live = true, request;
        const draw = time => { if (!live) return; world.server_now = Date.now(); view.draw(world, 'preview-guard', time, true); request = requestAnimationFrame(draw); };
        view.prepare(world).then(() => { if (live) draw(0); });
        document.getElementById('studioChaseWorld').onchange = event => { world.scenario_id = event.target.value; QoriChaseCore.place(world); };
        cleanup = () => { live = false; cancelAnimationFrame(request); view.dispose(); };
      } else if (minigameTypes.has(data.activation_type)) {
        renderMinigame();
        if (!['WHACK_A_MOLE', 'DODGE_RUNNER'].includes(data.activation_type)) startConfiguredMinigame();
      } else renderExperience();
    } else if (screen === 'result') {
      ticketResult.classList.remove('hidden');
      const reward = data.reward_config || {};
      const fulfillment = reward.fulfillment || reward.reward_value?.fulfillment || {};
      const mode = fulfillment.mode || 'PHYSICAL_QR';
      const invitation = data.activation_type === 'PRIVATE_INVITATION';
      ticketResult.innerHTML = `<div class="studio-result"><span>${invitation ? 'Invitación confirmada' : 'Beneficio desbloqueado'}</span><h2>${safe(reward.reward_label || (invitation ? data.title : 'Tu beneficio especial'))}</h2>${mode === 'ECOMMERCE_CODE' ? '<div class="ecommerce-reward-card"><span>Código de ejemplo</span><strong>QORI-DEMO</strong></div>' : mode === 'DIGITAL_ASSET' ? '<div class="ecommerce-reward-card"><strong>Tu archivo estará listo para descargar</strong></div>' : '<div class="studio-result-stamp" role="img" aria-label="Muestra ilustrativa de la entrega del QR, sin validez"><span>MUESTRA</span></div>'}<p>${safe(fulfillment.instructions || 'Presenta tu QR para recibir el beneficio en el punto autorizado.')}</p><p>${safe(reward.reward_value?.conditions || '')}</p><p class="studio-sample-note">Ejemplo de entrega. El QR real se genera al cumplir las condiciones de la activación. Esta muestra no es redimible.</p><button type="button" class="submit-button">Volver al inicio</button></div>`;
      ticketResult.querySelector('button').onclick = () => show('welcome');
    }
    window.QoriActivationDesign?.screen(screen);
    window.QoriActivationDesign?.editor(designer);
    if (designer.editing && data.visual_config?.design?.enabled) document.getElementById('activationDesignSurface')?.scrollIntoView({block:'start'});
    else if (screen === 'game') experienceStage.scrollIntoView({ block: 'start' });
    else if (screen === 'capture') (activationCollectsParticipantData() ? participantForm : experienceStage).scrollIntoView({ block: 'start' });
    else if (screen === 'result') ticketResult.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    notify();
  }
  window.QoriStudioPreview = {
    show,
    ready() {
      document.body.classList.add('studio-preview');
      // In preview, submit only navigates the local experience.
      participantForm.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); show('game'); }, true);
      window.addEventListener('message', event => {
        if (event.origin !== location.origin || event.source !== parent || parent === window) return;
        if (event.data?.source === 'qori-activation-studio-pause') { reset(); return; }
        if (event.data?.source !== 'qori-activation-studio' || !event.data.activation || typeof event.data.activation !== 'object') return;
        data = event.data.activation;
        revision = event.data.revision;
        designer = event.data.designer || {};
        show(event.data.screen || 'welcome');
      });
      parent.postMessage({ source: 'qori-studio-preview-ready' }, location.origin);
    }
  };
})();

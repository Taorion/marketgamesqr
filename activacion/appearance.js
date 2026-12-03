(() => {
  const fonts = window.QoriDesignModel?.fonts || { Inter: 'Inter, Arial, sans-serif', Arial: 'Arial, sans-serif', Georgia: 'Georgia, serif', Verdana: 'Verdana, sans-serif' };
  window.QoriActivationAppearance = {
    apply(config = {}) {
      const appearance = config?.appearance || {};
      const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
      const primary = color(appearance.primary, '#0759d6');
      const rgb = primary.slice(1).match(/../g).map(part => parseInt(part, 16));
      const light = rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114 > 155;
      document.documentElement.style.setProperty('--activation-primary', primary);
      document.documentElement.style.setProperty('--activation-on-primary', light ? '#12223d' : '#ffffff');
      document.documentElement.style.setProperty('--activation-background', color(appearance.background, '#eef4fb'));
      document.documentElement.style.setProperty('--activation-font', fonts[appearance.font] || fonts.Inter);
      window.QoriActivationDesign?.loadFonts([appearance.font]);
      document.body.classList.toggle('activation-custom-appearance', Boolean(config?.appearance));
      const existing = document.getElementById('activationWelcome');
      existing?.remove();
      document.body.classList.remove('has-activation-welcome');
      if (!appearance.welcome_message && !appearance.button_label) return;
      if (!currentActivation?.active) return;
      if (typeof activationStudioPreview !== 'undefined' && activationStudioPreview) return;
      const section = document.createElement('section'); section.id = 'activationWelcome'; section.className = 'activation-welcome';
      document.body.classList.add('has-activation-welcome');
      const title = document.createElement('h2'); title.textContent = currentActivation?.activation_label || 'Vive la experiencia';
      const message = document.createElement('p'); message.textContent = appearance.welcome_message || 'Descubre la experiencia que preparamos para ti.';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'submit-button'; button.textContent = appearance.button_label || 'Comenzar';
      button.addEventListener('click', () => {
        document.body.classList.remove('has-activation-welcome'); section.remove();
        window.QoriActivationDesign?.screen(activationCollectsParticipantData() ? 'capture' : 'game');
        if (!activationCollectsParticipantData()) {
          if (minigameTypes.has(currentActivation.activation_type)) startGameSession();
          else renderExperience();
        } else document.getElementById('participantForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      section.append(title, message, button); document.querySelector('.activation-head')?.after(section);
    }
  };
})();

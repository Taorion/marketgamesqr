const { badRequest } = require('../utils/http');

function normalizeEvent(value = {}) {
  const event = value && typeof value === 'object' ? value : {};
  const modality = String(event.modality || 'IN_PERSON').toUpperCase();
  if (!['IN_PERSON', 'VIRTUAL', 'HYBRID'].includes(modality)) throw badRequest('Selecciona una modalidad válida para el evento.');
  const url = (value, label) => {
    const text = String(value || '').trim();
    if (!text) return null;
    try {
      const parsed = new URL(text);
      if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password || text.length > 2000) throw Error();
      return parsed.href;
    } catch { throw badRequest(`El enlace de ${label} debe comenzar con https:// y tener una dirección válida.`); }
  };
  const time = String(event.time || '').trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw badRequest('Escribe una hora válida para el evento.');
  const timezone = String(event.timezone || 'America/Bogota').trim();
  try { new Intl.DateTimeFormat('es', { timeZone: timezone }); } catch { throw badRequest('Selecciona una zona horaria válida.'); }
  return { modality, time: time || null, timezone, location: String(event.location || '').trim().slice(0, 300) || null,
    meeting_url: url(event.meeting_url, 'la reunión'), page_url: url(event.page_url, 'la página'),
    page_label: String(event.page_label || '').trim().slice(0, 80) || 'Ver página del evento' };
}

function normalizeInteraction(type, config = {}) {
  return type === 'PRIVATE_INVITATION' ? { ...config, event: normalizeEvent(config.event) } : config;
}

function publicInteraction(type, config = {}) {
  if (type !== 'PRIVATE_INVITATION') return config;
  const { meeting_url, page_url, ...details } = normalizeEvent(config.event);
  return { ...config, event: { ...details, has_links: Boolean(meeting_url || page_url) } };
}

function invitationAccess(activation, body) {
  if (activation.activation_type !== 'PRIVATE_INVITATION') return undefined;
  return { ...normalizeEvent(activation.interaction_config?.event),
    title: activation.interaction_config?.schedule?.service_label || activation.title,
    date: body.answers?.visit_date || null };
}

module.exports = { normalizeEvent, normalizeInteraction, publicInteraction, invitationAccess };

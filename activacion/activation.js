const activationStudioPreview = location.pathname === "/activacion/index.html" && new URLSearchParams(location.search).get("studio") === "preview";
const card = document.getElementById("activationCard");
const statusPanel = document.getElementById("statusPanel");
const progressPanel = document.getElementById("progressPanel");
const progressLabel = document.getElementById("progressLabel");
const progressPercent = document.getElementById("progressPercent");
const progressBar = document.getElementById("progressBar");
const businessName = document.getElementById("businessName");
const activationBusinessLogo = document.getElementById("activationBusinessLogo");
const activationTitle = document.getElementById("activationTitle");
const activationDescription = document.getElementById("activationDescription");
const participantForm = document.getElementById("participantForm");
const participantName = document.getElementById("participantName");
const participantFirstSurname = document.getElementById("participantFirstSurname");
const participantSecondSurname = document.getElementById("participantSecondSurname");
const participantPhone = document.getElementById("participantPhone");
const participantPhoneCountry = document.getElementById("participantPhoneCountry");
const participantEmail = document.getElementById("participantEmail");
const participantDocument = document.getElementById("participantDocument");
const participantDocumentType = document.getElementById("participantDocumentType");
const activationCustomForm = document.getElementById("activationCustomForm");
const experienceStage = document.getElementById("experienceStage");
const experienceTitle = document.getElementById("experienceTitle");
const experienceCopy = document.getElementById("experienceCopy");
const experienceBody = document.getElementById("experienceBody");
const ticketResult = document.getElementById("ticketResult");

let currentActivation = null;
let participant = null;
let gameSessionToken = null;
let selectedChoice = null;
let selectedPosition = null;
let gameState = null;
let summitSessionVersion = 0;
const summitPendingRequests = new Set();

const minigameTypes = new Set([
  "QORI_CHASE",
  "QORI_SUMMIT",
  "SPACE_SHOOTER",
  "BREAKOUT",
  "SNAKE",
  "CATCH_PRIZE",
  "MEMORY_PAIRS",
  "FAST_TAP",
  "MINI_MAZE",
  "WHACK_A_MOLE",
  "DODGE_RUNNER",
  "BALLOON_POP",
  "ROULETTE_SPIN",
  "TOUCH_CATCH",
  "TRUE_FALSE",
  "ORDER_OPTIONS",
  "CONNECTORS",
  "BATTLESHIP_COORDS",
]);

function minigameInstruction(type, config = {}) {
  if (config.instruction) return config.instruction;
  return {
    SPACE_SHOOTER: "Arrastra el dedo a izquierda o derecha para mover la nave. Dispara automaticamente y evita el dano enemigo.",
    BREAKOUT: "Rompe la mayor cantidad de bloques posible antes de que termine el tiempo.",
    SNAKE: "Captura objetivos y evita toques incorrectos para superar el score minimo.",
    CATCH_PRIZE: "Mueve la canasta, arma combos, atrapa bonus y evita bombas. Algunos objetos cambian velocidad, tiempo o proteccion.",
    MEMORY_PAIRS: "Encuentra pares rapidamente y acumula puntos por cada acierto.",
    FAST_TAP: "Toca cada objetivo apenas aparezca. La velocidad define tu score.",
    MINI_MAZE: "Avanza tocando objetivos cercanos a la ruta y evita penalizaciones.",
    WHACK_A_MOLE: "Toca los topos antes de que se escondan, encadena rachas, aprovecha el topo dorado y evita las trampas rojas.",
    DODGE_RUNNER: "Mueve la canasta únicamente de izquierda a derecha. Atrapa las frutas frescas para sumar puntos y evita recoger las frutas dañadas porque quitan vidas.",
    BALLOON_POP: "Revienta globos de valor, encadena aciertos y evita globos penalizados.",
    ROULETTE_SPIN: "Gira la ruleta, detenla en una zona de beneficio y acumula el score requerido.",
    TOUCH_CATCH: "Toca y atrapa objetivos moviles antes de que escapen.",
    TRUE_FALSE: "Elige falso o verdadero rapidamente y encadena respuestas correctas.",
    ORDER_OPTIONS: "Toca las opciones en el orden correcto para completar el menu o secuencia.",
    CONNECTORS: "Conecta cada elemento de la izquierda con su par correcto de la derecha.",
    BATTLESHIP_COORDS: "Selecciona coordenadas, encuentra barcos contiguos y hunde toda la flota para desbloquear tu beneficio.",
  }[type] || "Completa la partida y supera el score minimo para recibir tu QR.";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rewardValueFromResult(data = {}) {
  return data.reward?.reward_value
    || data.reward?.value
    || data.qr_code?.benefit_value?.value
    || data.qr_code?.benefit_value
    || {};
}

function benefitFulfillmentFromResult(data = {}) {
  const value = rewardValueFromResult(data);
  const source = value?.fulfillment || value?.value?.fulfillment || {};
  const mode = String(source.mode || value.redemption_channel || "PHYSICAL_QR").toUpperCase();
  if (mode === "ECOMMERCE_CODE" || mode === "ECOMMERCE") {
    return {
      mode: "ECOMMERCE_CODE",
      ecommerce_code: source.ecommerce_code || value.ecommerce_code || "",
      ecommerce_url: source.ecommerce_url || value.ecommerce_url || "",
      instructions: source.instructions || value.instructions || "Copia este codigo y aplicalo en el checkout de la tienda online.",
    };
  }
  if (mode === "DIGITAL_ASSET" || mode === "DIGITAL_DOWNLOAD") {
    return {
      mode: "DIGITAL_ASSET",
      asset_title: data.digital_asset?.title || source.asset_title || value.digital_asset_title || "Activo digital",
      download_url: data.digital_asset?.download_url || source.download_url || value.download_url || "",
      instructions: source.instructions || value.instructions || "Completaste la dinámica. Descarga tu activo digital ahora.",
    };
  }
  return {
    mode: "PHYSICAL_QR",
    instructions: source.instructions || "Presenta este QR en el punto autorizado para redimir el beneficio.",
  };
}

function slugFromPath() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  return parts[1] || parts[0] || "";
}

async function api(path, options = {}) {
  if (activationStudioPreview) throw new Error("Vista previa: no se crean participaciones ni premios reales.");
  const customerParams=new URLSearchParams(location.search),invitation=customerParams.get('customer_invitation'),publication=customerParams.get('customer_publication'),customerContext=invitation||publication;
  const guestInvitation = currentActivation?.activation_type === 'PRIVATE_INVITATION';
  if(!guestInvitation&&(await window.QoriCustomerContextReady)&&customerContext&&/^[a-f0-9-]{36}$/i.test(customerContext)&&options.method==='POST'&&/\/api\/public\/activations\/[^/]+\/(participants|complete)$/.test(path)){
    path='/api/customer/'+(invitation?'invitations/':'explore/publications/')+customerContext+'/'+path.split('/').pop();
    options={...options,credentials:'same-origin',headers:{...(options.headers||{}),'X-Qori-Web':'1'}};
  }
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const error = new Error(apiErrorMessage(data)); error.status = response.status; throw error;
  }
  return data;
}

function apiErrorMessage(data = {}) {
  const baseMessage = data.error?.message || "No se pudo completar la solicitud.";
  const fieldErrors = data.error?.details?.fieldErrors || {};
  const firstField = Object.keys(fieldErrors)[0];
  const firstMessage = firstField ? fieldErrors[firstField]?.[0] : "";
  if (firstField && firstMessage) {
    return `${baseMessage} ${firstField}: ${firstMessage}`;
  }
  const formErrors = data.error?.details?.formErrors || [];
  return formErrors.length ? `${baseMessage} ${formErrors[0]}` : baseMessage;
}

function setStatus(message, tone = "info") {
  statusPanel.textContent = message;
  statusPanel.dataset.tone = tone;
}

function setProgress(done = 0, total = 1) {
  const safeTotal = Math.max(1, total);
  const safeDone = Math.min(Math.max(0, done), safeTotal);
  const percent = Math.round((safeDone / safeTotal) * 100);
  progressLabel.textContent = `${safeDone} de ${safeTotal} pasos completados`;
  progressPercent.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
  progressPanel.classList.remove("hidden");
}

function customCaptureFields() {
  return Array.isArray(currentActivation?.capture_config?.custom_fields)
    ? currentActivation.capture_config.custom_fields
    : [];
}

function productInterestConfig() {
  const config = currentActivation?.capture_config?.product_interest;
  return config && typeof config === "object" ? config : {};
}

function activationCollectsParticipantData(activation = currentActivation) {
  return activation?.capture_config?.collect_participant_data !== false;
}

function customFieldName(field) {
  return `custom_${field.key || field.id}`;
}

function customFieldOptions(field) {
  if (Array.isArray(field.options) && field.options.length) return field.options;
  if (field.type === "YES_NO") return ["Si", "No"];
  if (field.type === "LEVEL") return ["Bajo", "Medio", "Alto"];
  if (field.type === "RATING") return Array.from({ length: 5 }, (_, index) => String(index + 1));
  if (field.type === "SCALE") return Array.from({ length: 10 }, (_, index) => String(index + 1));
  return [];
}

function optionValue(option) {
  return String(option?.value || option?.label || option || "");
}

function optionLabel(option) {
  return String(option?.label || option?.value || option || "");
}

function renderCustomInput(field, index) {
  const name = customFieldName(field);
  const required = field.required ? "required" : "";
  const options = customFieldOptions(field);
  const commonAttrs = `data-custom-field="${escapeHtml(field.key)}" ${required}`;
  if (["SINGLE_CHOICE", "YES_NO", "RATING", "SCALE", "LEVEL"].includes(field.type)) {
    return `<div class="activation-form-options" role="radiogroup">
      ${options.map((option) => `
        <label class="activation-form-option">
          <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(optionValue(option))}" ${commonAttrs}>
          <span>${escapeHtml(optionLabel(option))}</span>
        </label>
      `).join("")}
    </div>`;
  }
  if (["MULTIPLE_CHOICE", "CHECKBOXES"].includes(field.type)) {
    return `<div class="activation-form-options">
      ${options.map((option) => `
        <label class="activation-form-option">
          <input type="checkbox" name="${escapeHtml(name)}" value="${escapeHtml(optionValue(option))}" data-custom-field="${escapeHtml(field.key)}">
          <span>${escapeHtml(optionLabel(option))}</span>
        </label>
      `).join("")}
    </div>`;
  }
  if (field.type === "SELECT") {
    return `<select ${commonAttrs}>
      <option value="">Selecciona una opcion</option>
      ${options.map((option) => `<option value="${escapeHtml(optionValue(option))}">${escapeHtml(optionLabel(option))}</option>`).join("")}
    </select>`;
  }
  if (field.type === "TEXTAREA") {
    return `<textarea ${commonAttrs} rows="3" maxlength="1000" placeholder="Escribe tu respuesta"></textarea>`;
  }
  const inputType = {
    NUMBER: "number",
    DATE: "date",
    EMAIL: "email",
    PHONE: "tel",
  }[field.type] || "text";
  return `<input type="${inputType}" ${commonAttrs} maxlength="240" placeholder="Tu respuesta">`;
}

function renderCustomFormFields(activation) {
  const fields = Array.isArray(activation.capture_config?.custom_fields) ? activation.capture_config.custom_fields : [];
  if (!activationCustomForm) return;
  if (!fields.length) {
    activationCustomForm.classList.add("hidden");
    activationCustomForm.innerHTML = "";
    return;
  }
  activationCustomForm.innerHTML = `
    <div class="activation-custom-head">
      <span>Formulario del negocio</span>
      <strong>Cuentanos un poco mas antes de jugar</strong>
      <p>Estas respuestas ayudan al negocio a entender tu interes y atenderte mejor.</p>
    </div>
    ${fields.map((field, index) => `
      <article class="activation-form-field" data-custom-card="${escapeHtml(field.key)}">
        <div class="activation-form-title">
          <span>${index + 1}</span>
          <strong>${escapeHtml(field.label)}</strong>
          ${field.required ? "<small>Obligatoria</small>" : "<small>Opcional</small>"}
        </div>
        ${field.help_text ? `<p class="activation-form-help">${escapeHtml(field.help_text)}</p>` : ""}
        ${renderCustomInput(field, index)}
      </article>
    `).join("")}
  `;
  activationCustomForm.classList.remove("hidden");
}

function collectCustomFormResponses() {
  const fields = customCaptureFields();
  const responses = {};
  const labels = {};
  const summary = [];
  fields.forEach((field) => {
    const key = field.key;
    const inputs = Array.from(activationCustomForm?.querySelectorAll("[data-custom-field]") || [])
      .filter((input) => input.dataset.customField === key);
    let value = "";
    if (["MULTIPLE_CHOICE", "CHECKBOXES"].includes(field.type)) {
      value = inputs.filter((input) => input.checked).map((input) => input.value);
    } else if (["SINGLE_CHOICE", "YES_NO", "RATING", "SCALE", "LEVEL"].includes(field.type)) {
      value = inputs.find((input) => input.checked)?.value || "";
    } else {
      value = inputs[0]?.value?.trim() || "";
    }
    if (Array.isArray(value) ? value.length : value) {
      responses[key] = value;
      labels[key] = field.label;
      summary.push({
        key,
        label: field.label,
        value,
        type: field.type,
        rms_field: field.rms_field || "custom",
      });
    }
  });
  return {
    schema_version: currentActivation?.capture_config?.form_schema_version || 1,
    fields: fields.map((field) => ({
      key: field.key,
      label: field.label,
      type: field.type,
      required: field.required,
      help_text: field.help_text || null,
      rms_field: field.rms_field || "custom",
    })),
    labels,
    responses,
    summary,
  };
}

function rmsIntakeFromCustomForm(form) {
  return (form.summary || []).reduce((acc, item) => {
    if (item.rms_field && item.rms_field !== "custom") {
      acc[item.rms_field] = item.value;
    }
    return acc;
  }, {
    source: "activation_custom_form",
    phase: "recoleccion",
    activation_type: currentActivation?.activation_type || null,
  });
}

function applyFixedProductInterest(activationForm, rmsIntake) {
  const config = productInterestConfig();
  const productName = String(config.product_name || "").trim();
  if (config.mode !== "PROMOTED_PRODUCT" || !productName) return { activationForm, rmsIntake };
  const nextForm = {
    ...activationForm,
    labels: {
      ...(activationForm.labels || {}),
      product_interest: (activationForm.labels || {}).product_interest || "Producto promocionado",
    },
    responses: {
      ...(activationForm.responses || {}),
      product_interest: (activationForm.responses || {}).product_interest || productName,
    },
    summary: Array.isArray(activationForm.summary) && activationForm.summary.some((item) => item.key === "product_interest")
      ? activationForm.summary
      : [
        {
          key: "product_interest",
          label: "Producto promocionado",
          value: productName,
          type: "FIXED_PRODUCT",
          rms_field: "interest",
        },
        ...(activationForm.summary || []),
      ],
  };
  const nextRms = {
    ...rmsIntake,
    interest: rmsIntake.interest || productName,
    product_interest: productName,
    product_interest_mode: config.mode,
    product_interest_id: config.product_id || null,
  };
  return { activationForm: nextForm, rmsIntake: nextRms };
}

function participantPayload() {
  const trackingMetadata = {
    source_url: window.location.href,
    user_agent: navigator.userAgent,
    communication_tracking_token: new URLSearchParams(window.location.search).get("qori_ref") || null,
    communication_tracking_source: new URLSearchParams(window.location.search).get("qori_source") || null,
  };
  if (!activationCollectsParticipantData()) {
    return {
      metadata: {
        ...trackingMetadata,
        capture_mode: "ANONYMOUS",
        beneficiary_data_collected: false,
        ticket_identity_mode: "TRANSFERABLE",
      },
    };
  }
  const activationForm = collectCustomFormResponses();
  const rmsIntake = rmsIntakeFromCustomForm(activationForm);
  const enriched = applyFixedProductInterest(activationForm, rmsIntake);
  return {
    given_names: participantName.value.trim(),
    first_surname: participantFirstSurname.value.trim(),
    second_surname: participantSecondSurname.value.trim() || null,
    name: [participantName.value, participantFirstSurname.value, participantSecondSurname.value].map((value) => value.trim()).filter(Boolean).join(" "),
    phone: `+${participantPhoneCountry?.value || "57"}${participantPhone.value.replace(/\D/g, "")}`,
    email: participantEmail.value.trim() || null,
    document: participantDocument.value.trim() || null,
    document_type: participantDocumentType?.value || "CC",
    metadata: {
      ...trackingMetadata,
      activation_form: enriched.activationForm,
      rms_intake: enriched.rmsIntake,
    },
  };
}

function isPremium(activation) {
  return activation.category === "premium";
}

function renderActivation(activation) {
  currentActivation = activation;
  document.body.classList.toggle("trivia-page", isTriviaExperience());
  window.QoriActivationAppearance?.apply(activation.visual_config);
  document.body.classList.toggle("chase-page", activation.activation_type === "QORI_CHASE");
  document.getElementById('summitSessionControls').hidden = activation.activation_type !== 'QORI_SUMMIT' || !activation.active;
  document.getElementById('chaseSessionControls').hidden = activation.activation_type !== 'QORI_CHASE' || !activation.active;
  card.parentElement.classList.toggle('has-summit-session', ['QORI_SUMMIT', 'QORI_CHASE'].includes(activation.activation_type) && activation.active);
  const business = activation.business || {};
  const businessLabel = business.name || "Qori RMS";
  const logoUrl = String(business.logo_url || "").trim();
  const fallbackLogo = isTriviaExperience() ? "/img/qori-logo.png" : "/img/qori-logo-vf.png";
  businessName.textContent = businessLabel;
  if (activationBusinessLogo) {
    activationBusinessLogo.src = logoUrl || fallbackLogo;
    activationBusinessLogo.alt = logoUrl ? `Logo de ${businessLabel}` : "Logo Qori";
    activationBusinessLogo.onerror = () => {
      activationBusinessLogo.onerror = null;
      activationBusinessLogo.src = fallbackLogo;
      activationBusinessLogo.alt = "Logo Qori";
    };
  }
  activationTitle.textContent = activation.title;
  const collectsParticipantData = activationCollectsParticipantData(activation);
  window.QoriActivationDesign?.apply(activation);
  window.QoriActivationDesign?.screen(document.body.classList.contains('has-activation-welcome') ? 'welcome' : collectsParticipantData ? 'capture' : 'game');
  activationDescription.textContent = activation.activation_type === "SCRATCH_WIN" && collectsParticipantData
    ? "Registra tus datos, responde el formulario y raspa la superficie para descubrir el premio."
    : activation.description || (collectsParticipantData
      ? "Deja tus datos, responde el formulario y completa la experiencia para desbloquear tu QR."
      : "Entra directamente a la experiencia y descubre el beneficio preparado por el negocio.");
  document.title = `${activation.title} | ${activation.activation_type === 'QORI_CHASE' ? 'Qori Games' : 'Activacion Qori'}`;
  card.classList.toggle("is-premium", isPremium(activation));
  syncCaptureRequirements(activation);
  if (!activation.active) {
    participantForm.classList.add("hidden");
    setStatus("Esta activacion no esta activa en este momento.", "error");
    return;
  }
  const experienceStepLabel = experienceStage?.querySelector(".section-head > span");
  if (!collectsParticipantData) {
    participantForm.classList.add("hidden");
    if (experienceStepLabel) experienceStepLabel.textContent = "Paso 1";
    setStatus(isTriviaExperience() ? "¡Vamos a jugar! No necesitas registrarte. Si obtienes un beneficio, recibirás un QR transferible para usarlo según sus condiciones." : "Acceso directo: no solicitaremos datos personales. El ticket que obtengas será transferible y se validará únicamente por su beneficio, vigencia y estado.", "success");
    setProgress(0, 1);
    if (activationStudioPreview || document.body.classList.contains('has-activation-welcome')) return;
    window.setTimeout(() => {
      if (minigameTypes.has(activation.activation_type)) startGameSession();
      else renderExperience();
    }, 0);
    return;
  }
  if (experienceStepLabel) experienceStepLabel.textContent = "Paso 2";
  setStatus(
    activation.activation_type === "SCRATCH_WIN"
      ? "Primero registra tus datos y responde el formulario. Luego raspa para descubrir tu premio."
      : "Primero registra tus datos y responde el formulario. Luego completa la experiencia para obtener tu beneficio.",
    "success"
  );
  participantForm.classList.remove("hidden");
  setProgress(0, 2);
}

function syncCaptureRequirements(activation) {
  if (!activationCollectsParticipantData(activation)) {
    participantName.required = false;
    participantFirstSurname.required = false;
    participantSecondSurname.required = false;
    participantPhone.required = false;
    participantEmail.required = false;
    participantDocument.required = false;
    if (participantDocumentType) participantDocumentType.required = false;
    renderCustomFormFields({ ...activation, capture_config: { ...(activation.capture_config || {}), custom_fields: [] } });
    return;
  }
  const requiredFields = new Set(activation.capture_config?.required_fields || []);
  participantName.required = true;
  participantFirstSurname.required = true;
  participantSecondSurname.required = false;
  requiredFields.add("phone");
  requiredFields.add("email");
  requiredFields.add("document");
  const requiresDocument = requiredFields.has("document");
  const requiresEmail = requiredFields.has("email");
  participantDocument.required = requiresDocument;
  participantDocument.placeholder = requiresDocument ? "Obligatorio" : "Opcional";
  participantEmail.required = requiresEmail;
  participantEmail.placeholder = requiresEmail ? "Obligatorio" : "Opcional";
  if (participantDocumentType) participantDocumentType.required = requiresDocument;
  participantPhone.required = requiredFields.has("phone");
  participantPhone.placeholder = "Obligatorio";
  renderCustomFormFields(activation);
}

function personalInvitationPath(value) {
  try { const url = new URL(value, location.origin); return url.origin === location.origin && /^\/invitacion\/[A-Za-z0-9_-]{43}$/.test(url.pathname) ? url.pathname : null; } catch { return null; }
}
function rememberPersonalInvitation(data) {
  const target = personalInvitationPath(data.personal_invitation_url);
  if (!target) return null;
  try { localStorage.setItem('qori-personal-invitation:' + currentActivation.public_slug, target); } catch {}
  return target;
}
async function loadActivation() {
  try {
    const slug = slugFromPath();
    if (!slug) throw new Error("Link de activacion incompleto.");
    try {
      const key='qori-personal-invitation:' + slug;
      if (new URLSearchParams(location.search).get('nueva') === '1') localStorage.removeItem(key);
      else { const saved = personalInvitationPath(localStorage.getItem(key)); if(saved){location.replace(saved);return;} }
    } catch {}
    const data = await api(`/api/public/activations/${encodeURIComponent(slug)}`);
    renderActivation(data.activation);
    if (currentActivation.activation_type === 'QORI_SUMMIT' && activationCollectsParticipantData()) {
      await resumeSummitSession().catch(error => setStatus(error.message, 'error'));
    }
    if (currentActivation.activation_type === 'QORI_CHASE' && activationCollectsParticipantData()) {
      await resumeChaseSession().catch(error => setStatus(error.message, 'error'));
    }
  } catch (error) {
    activationTitle.textContent = "Activacion no disponible";
    activationDescription.textContent = "Revisa el link o solicita uno nuevo al negocio.";
    setStatus(error.message, "error");
  }
}

async function handleParticipantSubmit(event) {
  event.preventDefault();
  if (!currentActivation) return;
  ticketResult.classList.add("hidden");
  selectedChoice = null;
  selectedPosition = null;
  if (minigameTypes.has(currentActivation.activation_type)) {
    await startGameSession();
    return;
  }
  participantForm.classList.add("hidden");
  renderExperience();
}

function setSummitSessionBusy(busy, message = 'Vuelve a elegir Individual o Multijugador.') {
  const button = document.getElementById('summitNewSession');
  button.disabled = busy;
  button.textContent = busy ? 'Preparando…' : 'Nueva sesión';
  document.getElementById('summitSessionStatus').textContent = message;
}

async function summitSessionApi(path, options) {
  const controller = new AbortController();
  summitPendingRequests.add(controller);
  let timedOut = false;
  const cancelled = new Promise((_, reject) => controller.signal.addEventListener('abort', () => {
    const error = new Error(timedOut ? 'La conexión tardó demasiado. Pulsa Nueva sesión para intentarlo de nuevo.' : 'Sesión anterior cancelada.');
    error.name = timedOut ? 'TimeoutError' : 'AbortError';
    reject(error);
  }, { once: true }));
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 12000);
  try { return await Promise.race([api(path, { ...options, signal: controller.signal }), cancelled]); }
  finally { clearTimeout(timer); summitPendingRequests.delete(controller); }
}

async function restartSummitSession() {
  summitSessionVersion++;
  summitPendingRequests.forEach(controller => controller.abort());
  cleanupGameState();
  participant = null;
  gameSessionToken = null;
  experienceStage.classList.add('hidden');
  experienceBody.replaceChildren();
  try { sessionStorage.removeItem('qori-summit:' + location.pathname + location.search); } catch (_) {}
  if (!activationCollectsParticipantData()) {
    if (await startGameSession({ resume: false })) experienceStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  setSummitSessionBusy(false);
  participantForm.classList.remove('hidden');
  setProgress(0, 2);
  setStatus('Confirma los datos de quien va a jugar. Se aplican los límites de participación del negocio.', 'info');
  participantForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  participantForm.querySelector('input:not([type="hidden"]), button[type="submit"]')?.focus({ preventScroll: true });
}

async function resumeSummitSession() {
  const version = summitSessionVersion;
  let saved;
  const key = 'qori-summit:' + location.pathname + location.search;
  try { saved = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (_) {}
  if (!saved?.participant_id || !saved?.game_session_token) return false;
  let resumed;
  try {
    resumed = await summitSessionApi(`/api/public/activations/${encodeURIComponent(currentActivation.public_slug)}/summit`, {
      method: 'POST', body: JSON.stringify({ action: 'resume', ...saved }),
    });
  } catch (error) {
    if (version !== summitSessionVersion) return false;
    if ([400,403,404].includes(error.status)) { try { sessionStorage.removeItem(key); } catch (_) {} return false; }
    throw error;
  }
  if (version !== summitSessionVersion) return false;
  if (!resumed.room) return false;
  if (resumed.room.status === 'expired' && !resumed.room.own?.result) {
    try { sessionStorage.removeItem(key); } catch (_) {}
    return false;
  }
  participant = { id: saved.participant_id }; gameSessionToken = saved.game_session_token;
  participantForm.classList.add('hidden'); renderMinigame(); return true;
}

async function resumeChaseSession() {
  const key = 'qori-chase:' + currentActivation.public_slug;
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (_) {}
  if (!saved?.participant_id || !saved?.game_session_token) return false;
  try {
    const restored = await summitSessionApi('/api/public/activations/' + encodeURIComponent(currentActivation.public_slug) + '/chase', {
      method: 'POST', body: JSON.stringify({ ...saved, action: 'resume' }),
    });
    if (!restored.room && !restored.can_play) return false;
    participant = { id: saved.participant_id }; gameSessionToken = saved.game_session_token;
    participantForm.classList.add('hidden'); ticketResult.classList.add('hidden');
    renderMinigame(); return true;
  } catch (error) {
    if ([400,403,404].includes(error.status)) { try { sessionStorage.removeItem(key); } catch (_) {} return false; }
    throw error;
  }
}

async function startGameSession({ resume = true } = {}) {
  if (activationStudioPreview) { window.QoriStudioPreview?.show("game"); return true; }
  const summit = currentActivation.activation_type === 'QORI_SUMMIT', version = summitSessionVersion;
  const chaseRetry = currentActivation.activation_type === 'QORI_CHASE' ? document.getElementById('chaseRetrySession') : null;
  if (chaseRetry?.disabled) return;
  if (chaseRetry) chaseRetry.disabled = true;
  let sessionError;
  if (summit) setSummitSessionBusy(true, 'Preparando tu sesión…');
  const button = participantForm.querySelector("button[type='submit']");
  if (button) {
    button.disabled = true;
    button.textContent = "Preparando...";
  }
  try {
    if (resume && currentActivation.activation_type === 'QORI_CHASE' && await resumeChaseSession()) return true;
    if (resume && summit && await resumeSummitSession()) return;
    if (summit && version !== summitSessionVersion) return;
    const data = await (summit || currentActivation.activation_type === 'QORI_CHASE' ? summitSessionApi : api)(`/api/public/activations/${encodeURIComponent(currentActivation.public_slug)}/participants`, {
      method: "POST",
      body: JSON.stringify(participantPayload()),
    });
    if (summit && version !== summitSessionVersion) return;
    if (data.rewarded && !(currentActivation.activation_type === 'QORI_CHASE' && data.participant?.id && data.game_session_token)) {
      participantForm.classList.add("hidden");
      setStatus(data.message || "QR recuperado.", "success");
      if (summit) setSummitSessionBusy(false);
      await renderResult(data, () => !summit || version === summitSessionVersion);
      return;
    }
    participant = data.participant;
    gameSessionToken = data.game_session_token;
    if (currentActivation.activation_type === 'QORI_SUMMIT') {
      try { sessionStorage.setItem('qori-summit:' + location.pathname + location.search, JSON.stringify({ participant_id: participant.id, game_session_token: gameSessionToken })); } catch (_) {}
    }
    participantForm.classList.add("hidden");
    ticketResult.classList.add('hidden');
    renderMinigame();
    if (currentActivation.activation_type === 'QORI_SUMMIT') setStatus('Elige cómo jugar o únete a una nueva sala.', 'info');
    return true;
  } catch (error) {
    if (summit && version !== summitSessionVersion) return;
    sessionError = error.message;
    setStatus(error.message, "error");
  } finally {
    if (chaseRetry) chaseRetry.disabled = false;
    if (summit && version !== summitSessionVersion) return;
    if (summit) setSummitSessionBusy(false, sessionError);
    if (button) {
      button.disabled = false;
      button.textContent = "Continuar";
    }
  }
}

function renderExperience() {
  window.QoriActivationDesign?.screen('game');
  experienceStage.classList.remove("hidden");
  const diagnostic = ["QUICK_DIAGNOSTIC", "PREMIUM_NEED_DIAGNOSTIC"].includes(currentActivation.activation_type);
  experienceTitle.textContent = diagnostic ? "Completa tu diagnóstico" : (currentActivation.activation_label || "Completa la experiencia");
  experienceCopy.textContent = diagnostic
    ? "Marca una respuesta por pregunta. Al final verás tu puntuación, el diagnóstico preparado por el negocio y tu beneficio."
    : currentActivation.activation_type === "SCRATCH_WIN"
    ? "Raspa una sola zona. Al comenzar, las otras quedan bloqueadas y veras el beneficio seleccionado."
    : currentActivation.activation_type === "OPEN_QUESTION"
    ? "No hay respuesta correcta. Escribe tu opinion o necesidad y el sistema generara el QR configurado."
    : currentActivation.category === "premium"
    ? "Esta experiencia esta disenada como atencion personalizada. Al completar se generara el pase configurado."
    : isTriviaExperience()
    ? "Lee cada pregunta y elige tu respuesta. Puedes cambiarla antes de enviar. Al finalizar conocerás tu resultado."
    : "Al completar, el sistema validara el beneficio y generara el QR unico.";
  if (currentActivation.reward_mode === "by_position" || currentActivation.activation_type === "DISCOUNT_THERMOMETER") {
    renderThermometer();
    return;
  }
  if (currentActivation.activation_type === "SCRATCH_WIN") {
    renderScratchExperience();
    return;
  }
  if (currentActivation.activation_type === "SEALED_LETTER") {
    renderSealedLetterExperience();
    return;
  }
  if (currentActivation.activation_type === "PRIVATE_INVITATION") {
    renderPrivateInvitationExperience();
    return;
  }
  if (["SPIN_DISCOVER", "TAP_REVEAL", "CHOOSE_DOOR", "BENEFIT_SELECTOR", "QUICK_VOTE", "VIP_EXPERIENCE_SELECTOR", "STYLE_PROFILE"].includes(currentActivation.activation_type)) {
    renderChoiceExperience();
    return;
  }
  renderQuestionExperience();
}

function sealedLetterOccasionLabel(value) {
  return {
    WELCOME: "Cortesía de bienvenida",
    BIRTHDAY: "Celebración de cumpleaños",
    THANK_YOU: "Nuestro agradecimiento",
    LOYALTY: "Reconocimiento por tu fidelidad",
    SPECIAL: "Atención especial",
  }[String(value || "").toUpperCase()] || "Atención especial";
}

function renderSealedLetterExperience() {
  const visual = currentActivation.visual_config || {};
  const businessLabel = currentActivation.business?.name || "Nuestro equipo";
  const recipientName = String(participant?.name || "cliente especial").trim();
  const benefitLabel = currentActivation.reward_config?.reward_label || "Una cortesía especialmente para ti";
  const fulfillmentMode = String(currentActivation.reward_config?.fulfillment?.mode || "PHYSICAL_QR").toUpperCase();
  const claimLabel = fulfillmentMode === "DIGITAL_ASSET"
    ? "Recibir mi obsequio digital"
    : fulfillmentMode === "ECOMMERCE_CODE"
      ? "Recibir mi código de cortesía"
      : "Generar pase para reclamar";
  const occasion = sealedLetterOccasionLabel(visual.occasion);
  const salutation = visual.salutation || "Tenemos el gusto de entregarte una atención especial.";
  const message = visual.message || "Queremos agradecer tu visita y hacer de este momento una experiencia memorable. Hemos preparado esta cortesía especialmente para ti.";
  const closing = visual.closing || "Con aprecio,";
  const signature = visual.signature || businessLabel;
  const sealInitial = Array.from(businessLabel.trim())[0]?.toLocaleUpperCase("es") || "Q";

  experienceTitle.textContent = "Tienes una carta de cortesía";
  experienceCopy.textContent = `Correspondencia privada preparada por ${businessLabel}. Abre el sello para conocer tu beneficio.`;
  experienceBody.innerHTML = `
    <section class="sealed-letter-experience" aria-label="Carta sellada de ${escapeHtml(businessLabel)}">
      <div class="sealed-letter-correspondence">
        <span>Correspondencia privada</span>
        <strong>${escapeHtml(recipientName)}</strong>
      </div>
      <button class="sealed-envelope" type="button" id="sealedLetterEnvelope" aria-expanded="false" aria-controls="sealedLetterSheet">
        <span class="sealed-envelope-shadow" aria-hidden="true"></span>
        <span class="sealed-envelope-back" aria-hidden="true"></span>
        <span class="sealed-envelope-letter-preview" aria-hidden="true"></span>
        <span class="sealed-envelope-front" aria-hidden="true"></span>
        <span class="sealed-envelope-flap" aria-hidden="true"></span>
        <span class="sealed-envelope-seal" aria-hidden="true">${escapeHtml(sealInitial)}</span>
        <span class="sealed-envelope-action">Romper el sello y abrir</span>
      </button>
      <article class="sealed-letter-sheet hidden" id="sealedLetterSheet" tabindex="-1">
        <header class="sealed-letter-heading">
          <span>${escapeHtml(occasion)}</span>
          <small>${escapeHtml(businessLabel)}</small>
        </header>
        <p class="sealed-letter-recipient">Para ${escapeHtml(recipientName)},</p>
        <h3>${escapeHtml(salutation)}</h3>
        <p class="sealed-letter-message">${escapeHtml(message)}</p>
        <section class="sealed-letter-benefit" aria-label="Beneficio revelado">
          <span>La cortesía que hemos preparado para ti</span>
          <strong>${escapeHtml(benefitLabel)}</strong>
        </section>
        <footer class="sealed-letter-signature">
          <span>${escapeHtml(closing)}</span>
          <strong>${escapeHtml(signature)}</strong>
        </footer>
        <button class="submit-button sealed-letter-claim" type="button" id="sealedLetterClaimButton">${escapeHtml(claimLabel)}</button>
      </article>
    </section>
  `;

  const envelope = document.getElementById("sealedLetterEnvelope");
  const sheet = document.getElementById("sealedLetterSheet");
  envelope.addEventListener("click", () => {
    envelope.disabled = true;
    envelope.setAttribute("aria-expanded", "true");
    envelope.classList.add("is-opening");
    setStatus("Abriendo tu carta de cortesía...", "info");
    window.setTimeout(() => {
      envelope.classList.add("is-open");
      sheet.classList.remove("hidden");
      window.requestAnimationFrame(() => sheet.classList.add("is-visible"));
      setProgress(1, 1);
      setStatus("Tu carta está abierta. Revisa la cortesía preparada para ti.", "success");
      sheet.focus({ preventScroll: true });
      sheet.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 850);
  }, { once: true });

  document.getElementById("sealedLetterClaimButton").addEventListener("click", () => completeActivation({
    answers: {},
    metadata: { sealed_letter_opened: true, sealed_letter_occasion: visual.occasion || "SPECIAL" },
  }), { once: true });
}

function formatPrivateInvitationDate(value) {
  const normalized = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return "Fecha por confirmar";
  const date = new Date(`${normalized}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Fecha por confirmar";
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function privateInvitationClaimLabel() {
  const mode = String(currentActivation.reward_config?.fulfillment?.mode || "PHYSICAL_QR").toUpperCase();
  if (mode === "DIGITAL_ASSET") return "Confirmar fecha y recibir activo";
  if (mode === "ECOMMERCE_CODE") return "Confirmar fecha y recibir código";
  return "Confirmar fecha y generar invitación";
}

function renderPrivateInvitationExperience() {
  const eventDetails = currentActivation.interaction_config?.event || {};
  const virtual = ["VIRTUAL", "HYBRID"].includes(eventDetails.modality);
  const visual = currentActivation.visual_config || {};
  const schedule = currentActivation.interaction_config?.schedule || {};
  const mode = String(schedule.mode || "GUEST_CHOOSES_DATE").toUpperCase();
  const isFixed = mode === "FIXED_EVENT_DATE";
  const businessLabel = currentActivation.business?.name || "Nuestro equipo";
  const serviceLabel = schedule.service_label || currentActivation.title || "Experiencia privada";
  const message = visual.message || "Tenemos el gusto de invitarte a una experiencia privada preparada especialmente para ti.";
  const fixedDate = String(schedule.fixed_date || "");
  const minDate = String(schedule.min_date || "");
  const maxDate = String(schedule.max_date || "");

  experienceTitle.textContent = isFixed ? "Tu invitación privada" : "Reserva tu experiencia privada";
  experienceCopy.textContent = isFixed
    ? "Revisa la fecha y confirma tu asistencia. Tu registro ya está listo para enviarse."
    : "Selecciona cuándo quieres vivir esta experiencia dentro de las fechas disponibles.";
  experienceBody.innerHTML = `
    <form class="private-invitation-experience" id="privateInvitationForm">
      <header class="private-invitation-heading">
        <span>${virtual ? "Invitación a evento virtual" : "Invitación exclusiva"}</span>
        <small>${escapeHtml(businessLabel)}</small>
      </header>
      <div class="private-invitation-copy">
        <h3>${escapeHtml(serviceLabel)}</h3>
        <p>${escapeHtml(message)}</p>
      </div>
      <section class="private-invitation-date ${isFixed ? "is-fixed" : "is-selectable"}" aria-label="Fecha de la invitación">
        <span>${isFixed ? "Fecha reservada para ti" : "¿Cuándo vas a asistir?"}</span>
        ${isFixed ? `
          <strong>${escapeHtml(formatPrivateInvitationDate(fixedDate))}</strong>
          <input id="privateInvitationDateInput" type="hidden" value="${escapeHtml(fixedDate)}">
          <small>Esta fecha fue definida por el negocio y no puede modificarse.</small>
        ` : `
          <input id="privateInvitationDateInput" type="date" min="${escapeHtml(minDate)}" max="${escapeHtml(maxDate)}" required>
          <small>Disponible del ${escapeHtml(formatPrivateInvitationDate(minDate))} al ${escapeHtml(formatPrivateInvitationDate(maxDate))}.</small>
        `}
      </section>
      <div class="invitation-details">
        ${eventDetails.time ? `<p><strong>Hora:</strong> ${escapeHtml(eventDetails.time)} · ${escapeHtml(eventDetails.timezone || 'America/Bogota')}</p>` : ''}
        ${eventDetails.location ? `<p><strong>Lugar:</strong> ${escapeHtml(eventDetails.location)}</p>` : ''}
        <p>${eventDetails.has_links ? 'Al confirmar recibirás tu invitación y los enlaces del evento.' : 'Al confirmar recibirás tu invitación.'} No necesitas una cuenta Customer.</p>
      </div>
      <button class="submit-button" type="submit">${escapeHtml(privateInvitationClaimLabel())}</button>
    </form>
  `;

  document.getElementById("privateInvitationForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const selectedDate = document.getElementById("privateInvitationDateInput")?.value || "";
    if (!selectedDate) {
      setStatus("Selecciona la fecha de tu visita para continuar.", "error");
      document.getElementById("privateInvitationDateInput")?.focus();
      return;
    }
    setProgress(1, 1);
    setStatus(isFixed ? "Confirmando tu invitación..." : "Reservando la fecha elegida...", "info");
    completeActivation({
      answers: { visit_date: selectedDate },
      metadata: {
        private_invitation_schedule_mode: mode,
        private_invitation_date: selectedDate,
        private_invitation_service: serviceLabel,
      },
    });
  });
}

function isTriviaExperience() {
  return ["TRIVIA", "TRIVIA_QUIZ"].includes(currentActivation?.activation_type);
}

function renderTriviaQuestion(question, index) {
  const options = Array.isArray(question.options) ? question.options : Object.entries(question.options || {}).map(([value, label]) => ({ value, label }));
  const multiple = ["MULTIPLE_CHOICE", "PRODUCT_CATEGORY"].includes(String(question.question_type).toUpperCase());
  if (!options.length) return null;
  const id = escapeHtml(question.id);
  return `<article class="question-card trivia-question" data-question="${id}" role="group" aria-labelledby="trivia-question-${index}">
    <div class="trivia-question-meta"><span>Pregunta ${index + 1} de ${currentActivation.questions.length}</span><span class="trivia-answer-state">Sin responder</span></div>
    <h3 id="trivia-question-${index}">${escapeHtml(question.question_text)}</h3>
    <p class="trivia-question-hint">${multiple ? "Puedes elegir varias respuestas." : "Elige una respuesta."}${question.required ? "" : " Opcional."}</p>
    <div class="answer-grid">
      ${options.map((option, optionIndex) => `<label class="answer-option">
        <input type="${multiple ? "checkbox" : "radio"}" name="${id}" value="${escapeHtml(option?.value ?? option?.label ?? option)}" ${question.required && !multiple ? "required" : ""}>
        <span class="answer-key" aria-hidden="true">${String.fromCharCode(65 + optionIndex)}</span>
        <span class="answer-text">${escapeHtml(option?.label ?? option?.value ?? option)}</span>
      </label>`).join("")}
    </div>
  </article>`;
}

function renderQuestionExperience() {
  const questions = currentActivation.questions || [];
  const submitLabel = ["QUICK_DIAGNOSTIC", "PREMIUM_NEED_DIAGNOSTIC"].includes(currentActivation.activation_type)
    ? "Ver mi diagnóstico y beneficio"
    : currentActivation.activation_type === "OPEN_QUESTION"
    ? "Enviar respuesta y obtener QR"
    : isTriviaExperience() ? "Enviar respuestas y ver resultado" : "Generar mi QR";
  if (!questions.length) {
    experienceBody.innerHTML = `
      <article class="question-card">
        <div class="question-title"><span>1</span><strong>Confirma tu participacion para desbloquear el beneficio.</strong></div>
        <button class="submit-button" type="button" id="completeActivationButton">${escapeHtml(submitLabel)}</button>
      </article>
    `;
    document.getElementById("completeActivationButton").addEventListener("click", () => completeActivation({ answers: {} }));
    return;
  }
  experienceBody.innerHTML = `
    <form id="answerForm" class="experience-form">
      ${questions.map((question, index) => renderQuestion(question, index)).join("")}
      ${isTriviaExperience() ? '<p class="trivia-submit-note" id="triviaSubmitNote" role="status">Revisa tus respuestas antes de enviarlas.</p>' : ''}
      <button class="submit-button" type="submit">${escapeHtml(submitLabel)}</button>
    </form>
  `;
  document.getElementById("answerForm").addEventListener("submit", (event) => {
    event.preventDefault();
    completeActivation({ answers: collectAnswers() });
  });
  experienceBody.querySelectorAll("input, textarea, select").forEach((field) => {
    field.addEventListener("input", updateQuestionProgress);
    field.addEventListener("change", updateQuestionProgress);
  });
  updateQuestionProgress();
}

function renderQuestion(question, index) {
  if (isTriviaExperience()) {
    const triviaQuestion = renderTriviaQuestion(question, index);
    if (triviaQuestion) return triviaQuestion;
  }
  const type = String(question.question_type || "open").toUpperCase();
  const options = Array.isArray(question.options) ? question.options : Object.values(question.options || {});
  if (["SINGLE_CHOICE", "OPTION", "YES_NO", "STARS", "NPS", "SCALE_1_5", "SCALE_1_10"].includes(type)) {
    const list = options.length
      ? options
      : (type === "YES_NO" ? ["Si", "No"] : Array.from({ length: type.includes("10") || type === "NPS" ? 10 : 5 }, (_, item) => String(item + 1)));
    return `
      <article class="question-card" data-question="${escapeHtml(question.id)}">
        <div class="question-title"><span>${index + 1}</span><strong>${escapeHtml(question.question_text)}</strong></div>
        <div class="answer-grid">
          ${list.map((option) => `
            <label class="answer-option">
              <input type="radio" name="${escapeHtml(question.id)}" value="${escapeHtml(option.value || option)}" ${question.required ? "required" : ""}>
              <span>${escapeHtml(option.label || option)}</span>
            </label>
          `).join("")}
        </div>
      </article>
    `;
  }
  if (["MULTIPLE_CHOICE", "PRODUCT_CATEGORY"].includes(type)) {
    return `
      <article class="question-card" data-question="${escapeHtml(question.id)}">
        <div class="question-title"><span>${index + 1}</span><strong>${escapeHtml(question.question_text)}</strong></div>
        <div class="answer-grid">
          ${options.map((option) => `
            <label class="answer-option">
              <input type="checkbox" name="${escapeHtml(question.id)}" value="${escapeHtml(option.value || option)}">
              <span>${escapeHtml(option.label || option)}</span>
            </label>
          `).join("")}
        </div>
      </article>
    `;
  }
  const inputType = {
    EMAIL: "email",
    PHONE: "tel",
    NUMBER: "number",
    DATE: "date",
    DOCUMENT: "text",
  }[type] || "text";
  return `
    <article class="question-card" data-question="${escapeHtml(question.id)}">
      <div class="question-title"><span>${index + 1}</span><strong>${escapeHtml(question.question_text)}</strong></div>
      ${type === "OPEN" || type === "SHORT_TEXT"
        ? `<textarea data-answer="${escapeHtml(question.id)}" ${question.required ? "required" : ""}></textarea>`
        : `<input data-answer="${escapeHtml(question.id)}" type="${inputType}" ${question.required ? "required" : ""}>`}
    </article>
  `;
}

function collectAnswers() {
  const answers = {};
  (currentActivation.questions || []).forEach((question) => {
    const checked = Array.from(experienceBody.querySelectorAll(`input[name="${question.id}"]:checked`)).map((item) => item.value);
    const direct = experienceBody.querySelector(`[data-answer="${question.id}"]`)?.value.trim();
    answers[question.id] = checked.length > 1 ? checked : (checked[0] || direct || "");
  });
  return answers;
}

function updateQuestionProgress() {
  const total = Math.max(1, (currentActivation.questions || []).length);
  const answers = collectAnswers();
  const done = Object.values(answers).filter((value) => Array.isArray(value) ? value.length : Boolean(value)).length;
  setProgress(done, total);
  if (isTriviaExperience()) {
    progressLabel.textContent = `${done} de ${total} preguntas respondidas`;
    experienceBody.querySelectorAll('.trivia-question').forEach((question) => {
      const answered = Boolean(question.querySelector('input:checked'));
      question.classList.toggle('is-complete', answered);
      question.querySelector('.trivia-answer-state').textContent = answered ? 'Respondida' : 'Sin responder';
    });
    const note = document.getElementById('triviaSubmitNote');
    if (note) note.textContent = done === total ? '¡Todo listo! Revisa tus respuestas y envíalas para conocer tu resultado.' : 'Puedes cambiar tus respuestas antes de enviarlas.';
  }
  experienceBody.querySelectorAll(".answer-option").forEach((option) => {
    option.classList.toggle("is-selected", Boolean(option.querySelector("input:checked")));
  });
}

function renderChoiceExperience() {
  const choices = currentActivation.reward_config?.choices
    || currentActivation.reward_config?.profiles
    || currentActivation.interaction_config?.choices
    || currentActivation.touch_zones
    || [];
  const fallbackChoices = choices.length ? choices : [
    { value: "A", label: "Beneficio A" },
    { value: "B", label: "Beneficio B" },
    { value: "C", label: "Beneficio C" },
    { value: "D", label: "Beneficio D" },
  ];
  if (["SPIN_DISCOVER", "TAP_REVEAL"].includes(currentActivation.activation_type)) {
    renderSpinDiscoverExperience(fallbackChoices);
    return;
  }
  experienceBody.innerHTML = `
    <article class="question-card">
      <div class="question-title"><span>?</span><strong>Elige una opcion para desbloquear tu beneficio.</strong></div>
      <div class="reveal-grid">
        ${fallbackChoices.map((choice, index) => `
          <button class="reveal-card ${choice.image_data_url || choice.image_url ? "has-image" : ""}" type="button" data-choice="${escapeHtml(choice.value || choice.key || choice.label || index)}">
            ${choice.image_data_url || choice.image_url ? `<img src="${escapeHtml(choice.image_data_url || choice.image_url)}" alt="${escapeHtml(choice.label || choice.reward_label || `Opcion ${index + 1}`)}">` : ""}
            <span>${escapeHtml(choice.label || choice.reward_label || `Opcion ${index + 1}`)}</span>
          </button>
        `).join("")}
      </div>
      <button class="submit-button" type="button" id="choiceCompleteButton" disabled>Generar mi QR</button>
    </article>
  `;
  experienceBody.querySelectorAll("[data-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedChoice = button.dataset.choice;
      experienceBody.querySelectorAll(".reveal-card").forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      document.getElementById("choiceCompleteButton").disabled = false;
      setProgress(1, 1);
    });
  });
  document.getElementById("choiceCompleteButton").addEventListener("click", () => completeActivation({ selected_choice: selectedChoice }));
}

function spinDiscoverRewardLabel(choice, index) {
  return choice.reward_label || choice.benefit_label || choice.label || `Beneficio ${index + 1}`;
}

function spinDiscoverChoiceHasReward(choice = {}) {
  return choice.delivery_mode !== "none" && choice.is_winner !== false && choice.reward_value?.is_winner !== false;
}

function renderSpinDiscoverExperience(choices = []) {
  selectedChoice = null;
  let choiceLocked = false;
  experienceTitle.textContent = "Gira una carta y descubre tu resultado";
  experienceCopy.textContent = "Elige con cuidado: solo puedes girar una carta y el resultado revelado quedará registrado.";
  experienceBody.innerHTML = `
    <article class="question-card spin-discover-experience">
      <div class="question-title"><span>?</span><strong>Elige una carta. Cuando la gires, las demás quedarán bloqueadas.</strong></div>
      <div class="reveal-grid spin-discover-grid" role="group" aria-label="Cartas de premio">
        ${choices.map((choice, index) => {
          const value = choice.value || choice.key || choice.label || index;
          const rewardLabel = spinDiscoverRewardLabel(choice, index);
          const hasReward = spinDiscoverChoiceHasReward(choice);
          const imageUrl = choice.image_data_url || choice.image_url || "";
          return `
            <button class="reveal-card spin-discover-card" type="button" data-choice="${escapeHtml(value)}" data-reward-label="${escapeHtml(rewardLabel)}" data-has-reward="${hasReward ? "true" : "false"}" aria-label="Carta ${index + 1}: girar para descubrir" aria-pressed="false">
              <span class="spin-discover-card-inner">
                <span class="spin-discover-card-face spin-discover-card-front" aria-hidden="true">
                  <span class="spin-discover-card-mark">Q</span>
                  <strong>Carta ${String(index + 1).padStart(2, "0")}</strong>
                  <small>Gira para descubrir</small>
                </span>
                <span class="spin-discover-card-face spin-discover-card-back" aria-hidden="true">
                  ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="">` : `<span class="spin-discover-reward-icon" aria-hidden="true">✦</span>`}
                  <small>${hasReward ? "Premio revelado" : "Resultado revelado"}</small>
                  <strong>${escapeHtml(rewardLabel)}</strong>
                </span>
              </span>
            </button>`;
        }).join("")}
      </div>
      <div class="spin-discover-result hidden" id="spinDiscoverResult" role="status" aria-live="polite"></div>
      <button class="submit-button" type="button" id="choiceCompleteButton" disabled>Primero gira una carta</button>
    </article>
  `;
  const cards = Array.from(experienceBody.querySelectorAll(".spin-discover-card"));
  const completeButton = document.getElementById("choiceCompleteButton");
  const result = document.getElementById("spinDiscoverResult");
  cards.forEach((button) => {
    button.addEventListener("click", () => {
      if (choiceLocked) return;
      choiceLocked = true;
      selectedChoice = button.dataset.choice;
      const rewardLabel = button.dataset.rewardLabel || "Premio desbloqueado";
      const hasReward = button.dataset.hasReward !== "false";
      cards.forEach((item) => {
        const selected = item === button;
        item.disabled = true;
        item.setAttribute("aria-disabled", "true");
        item.setAttribute("aria-pressed", selected ? "true" : "false");
        item.classList.toggle("is-flipped", selected);
        item.classList.toggle("is-selected", selected);
        item.classList.toggle("is-locked", !selected);
        item.setAttribute("aria-label", selected
          ? `Carta elegida. Resultado: ${rewardLabel}`
          : "Carta bloqueada porque ya elegiste tu premio");
      });
      result.innerHTML = hasReward
        ? `<span>Tu premio</span><strong>${escapeHtml(rewardLabel)}</strong><small>Este será el beneficio asociado a tu entrega.</small>`
        : `<span>Tu resultado</span><strong>${escapeHtml(rewardLabel)}</strong><small>La participación quedará registrada sin generar ticket ni descarga.</small>`;
      result.classList.remove("hidden");
      completeButton.disabled = false;
      completeButton.textContent = hasReward ? "Recibir mi premio" : "Ver mi resultado";
      setProgress(1, 1);
      window.setTimeout(() => completeButton.focus(), 720);
    }, { once: true });
  });
  completeButton.addEventListener("click", () => {
    if (!choiceLocked || selectedChoice === null) return;
    completeButton.disabled = true;
    completeActivation({ selected_choice: selectedChoice });
  });
}

function getChoiceOptions() {
  return currentActivation.reward_config?.choices
    || currentActivation.reward_config?.profiles
    || currentActivation.interaction_config?.choices
    || currentActivation.touch_zones
    || [];
}

function choiceValue(choice, index) {
  return String(choice.value || choice.key || choice.label || choice.profile || index);
}

function scratchSlotLabel(choice, index) {
  return String(choice.slot_label || `Casilla ${index + 1}`);
}

function scratchBenefitLabel(choice, index) {
  return String(choice.reveal_label || choice.reward_label || choice.benefit_label || choice.label || `Casilla ${index + 1}`);
}

function renderScratchExperience() {
  const choices = getChoiceOptions();
  const fallbackChoices = choices.length ? choices : [
    { value: "scratch-0", label: "Casilla 1" },
    { value: "scratch-1", label: "Casilla 2" },
    { value: "scratch-2", label: "Casilla 3" },
    { value: "scratch-3", label: "Casilla 4" },
  ];

  experienceBody.innerHTML = `
    <article class="question-card scratch-card">
      <div class="question-title"><span>?</span><strong>Elige una casilla y raspa solo una superficie.</strong></div>
      <div class="scratch-option-grid">
        ${fallbackChoices.slice(0, 4).map((choice, index) => `
          <div class="scratch-surface" data-scratch-option="${escapeHtml(choiceValue(choice, index))}" data-scratch-index="${index}">
            <div class="scratch-prize" aria-hidden="true">
              <span>${escapeHtml(scratchSlotLabel(choice, index))}</span>
              <strong>${escapeHtml(scratchBenefitLabel(choice, index))}</strong>
            </div>
            <canvas class="scratch-canvas" width="320" height="220" aria-label="Raspar casilla ${index + 1}"></canvas>
          </div>
        `).join("")}
      </div>
      <div class="scratch-selected-result hidden" id="scratchSelectedResult" aria-live="polite">
        <span id="scratchSelectedZone">Zona seleccionada</span>
        <strong id="scratchSelectedBenefit">Beneficio pendiente</strong>
      </div>
      <p class="scratch-help" id="scratchHelp">Raspa una sola casilla. Al desbloquearla, las otras quedan cerradas.</p>
      <button class="submit-button" type="button" id="scratchCompleteButton" disabled>Ver mi resultado</button>
    </article>
  `;
  window.requestAnimationFrame(() => initScratchCanvases());
  document.getElementById("scratchCompleteButton").addEventListener("click", () => completeActivation({ selected_choice: selectedChoice }));
}

function initScratchCanvases() {
  const surfaces = Array.from(experienceBody.querySelectorAll("[data-scratch-option]"));
  const button = document.getElementById("scratchCompleteButton");
  const help = document.getElementById("scratchHelp");
  const selectedResult = document.getElementById("scratchSelectedResult");
  const selectedZone = document.getElementById("scratchSelectedZone");
  const selectedBenefit = document.getElementById("scratchSelectedBenefit");
  if (!surfaces.length || !button || !help) return;
  let lockedChoice = "";

  const lockSurface = (surface) => {
    if (lockedChoice && lockedChoice !== surface.dataset.scratchOption) return false;
    if (!lockedChoice) {
      lockedChoice = surface.dataset.scratchOption || "";
      selectedChoice = lockedChoice;
      surfaces.forEach((item) => {
        const isSelected = item === surface;
        item.classList.toggle("is-selected", isSelected);
        item.classList.toggle("is-disabled", !isSelected);
        if (!isSelected) item.querySelector("canvas")?.setAttribute("aria-disabled", "true");
      });
      const slotText = surface.querySelector(".scratch-prize span")?.textContent?.trim() || "Zona seleccionada";
      const benefitText = surface.querySelector(".scratch-prize strong")?.textContent?.trim() || "Beneficio seleccionado";
      if (selectedZone) selectedZone.textContent = slotText;
      if (selectedBenefit) selectedBenefit.textContent = benefitText;
      selectedResult?.classList.remove("hidden");
      help.textContent = "Casilla seleccionada. Las otras quedaron bloqueadas. Termina de raspar para ver tu resultado.";
    }
    return true;
  };

  surfaces.forEach((surface) => {
    const canvas = surface.querySelector("canvas");
    if (!canvas) return;
    initScratchCanvas(surface, canvas, {
      onStart: () => lockSurface(surface),
      onUnlock: () => {
        if (!lockSurface(surface)) return;
        button.disabled = false;
        help.textContent = "Resultado descubierto. Continua para registrarlo.";
        setProgress(1, 1);
      },
      isLocked: () => Boolean(lockedChoice && lockedChoice !== surface.dataset.scratchOption),
    });
  });
}

function initScratchCanvas(surface, canvas, options = {}) {
  const button = document.getElementById("scratchCompleteButton");
  const help = document.getElementById("scratchHelp");
  if (!canvas || !surface || !button || !help) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const rect = surface.getBoundingClientRect();
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.round(rect.width * ratio));
  canvas.height = Math.max(180, Math.round(rect.height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const width = canvas.width / ratio;
  const height = canvas.height / ratio;
  ctx.globalCompositeOperation = "source-over";
  const cover = ctx.createLinearGradient(0, 0, width, height);
  cover.addColorStop(0, "#c8d1d0");
  cover.addColorStop(0.45, "#7d8a8f");
  cover.addColorStop(1, "#d9c27a");
  ctx.fillStyle = cover;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,.22)";
  for (let line = -height; line < width; line += 24) {
    ctx.fillRect(line, 0, 9, height * 2);
  }
  ctx.fillStyle = "rgba(17, 32, 38, .82)";
  ctx.font = "900 22px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RASPA AQUI", width / 2, height / 2 - 4);
  ctx.font = "700 13px Inter, sans-serif";
  ctx.fillText("para descubrir tu premio", width / 2, height / 2 + 24);

  let scratching = false;
  let unlocked = false;
  const scratchAt = (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
  };
  const updateScratchProgress = () => {
    if (unlocked) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    for (let index = 3; index < data.length; index += 16) {
      if (data[index] < 48) cleared += 1;
    }
    const sampledPixels = data.length / 16;
    const percent = Math.min(100, Math.round((cleared / sampledPixels) * 100));
    setProgress(percent, 100);
    if (percent >= 55) {
      unlocked = true;
      ctx.clearRect(0, 0, width, height);
      surface.classList.add("is-revealed");
      surface.querySelector(".scratch-prize")?.removeAttribute("aria-hidden");
      options.onUnlock?.();
    }
  };

  canvas.addEventListener("pointerdown", (event) => {
    if (options.isLocked?.()) return;
    if (options.onStart && options.onStart() === false) return;
    scratching = true;
    canvas.setPointerCapture(event.pointerId);
    scratchAt(event);
    updateScratchProgress();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!scratching || options.isLocked?.()) return;
    event.preventDefault();
    scratchAt(event);
    updateScratchProgress();
  });
  canvas.addEventListener("pointerup", (event) => {
    scratching = false;
    canvas.releasePointerCapture(event.pointerId);
    updateScratchProgress();
  });
  canvas.addEventListener("pointercancel", () => {
    scratching = false;
  });
}

function renderThermometer() {
  const zones = currentActivation.touch_zones?.length
    ? currentActivation.touch_zones
    : (currentActivation.reward_config?.points || []);
  const labels = zones.length ? zones : [
    { label: "5%", position_percent: 0 },
    { label: "10%", position_percent: 25 },
    { label: "25%", position_percent: 50 },
    { label: "10%", position_percent: 75 },
    { label: "5%", position_percent: 100 },
  ];
  const configuredSpeed = Number(currentActivation.interaction_config?.speed_percent_per_second || 90);
  const speed = Math.max(25, Math.min(250, Number.isFinite(configuredSpeed) ? configuredSpeed : 90));
  const speedLabel = speed >= 170 ? "Muy rápida" : speed >= 120 ? "Rápida" : speed <= 65 ? "Lenta" : "Normal";
  experienceBody.innerHTML = `
    <article class="question-card">
      <div class="question-title"><span>%</span><strong>Deten el indicador cerca del mejor beneficio configurado.</strong></div>
      <div class="thermometer-track" id="thermometerTrack">
        <span class="thermometer-pointer" id="thermometerPointer"></span>
        ${labels.map((zone) => `<i>${escapeHtml(zone.label || zone.reward_label)}</i>`).join("")}
      </div>
      <button class="submit-button" type="button" id="stopThermometerButton">Detener</button>
      <p id="thermometerResult">Velocidad ${escapeHtml(speedLabel.toLowerCase())}. El mayor beneficio puede estar en cualquier punto.</p>
    </article>
  `;
  let position = 0;
  let direction = 1;
  let previousTime = null;
  const pointer = document.getElementById("thermometerPointer");
  let animationFrame = null;
  const movePointer = (timestamp) => {
    if (previousTime === null) previousTime = timestamp;
    const elapsedSeconds = Math.min(0.064, Math.max(0, timestamp - previousTime) / 1000);
    previousTime = timestamp;
    position += direction * speed * elapsedSeconds;
    if (position >= 100) {
      position = Math.max(0, 200 - position);
      direction = -1;
    } else if (position <= 0) {
      position = Math.min(100, -position);
      direction = 1;
    }
    pointer.style.left = `${position}%`;
    animationFrame = window.requestAnimationFrame(movePointer);
  };
  animationFrame = window.requestAnimationFrame(movePointer);
  document.getElementById("stopThermometerButton").addEventListener("click", () => {
    window.cancelAnimationFrame(animationFrame);
    selectedPosition = position;
    document.getElementById("thermometerResult").textContent = `Posicion registrada: ${Math.round(position)}%.`;
    setProgress(1, 1);
    completeActivation({ position_percent: selectedPosition });
  }, { once: true });
}

function renderMinigame() {
  window.QoriActivationDesign?.screen('game');
  if (currentActivation.activation_type === 'QORI_CHASE') {
    cleanupGameState(); experienceStage.classList.remove('hidden');
    const recovery = document.getElementById('chaseSessionControls'); if (recovery) recovery.hidden = true;
    experienceTitle.textContent = 'Policías y Ladrones';
    experienceCopy.textContent = 'Guardias y rufianes en 20 mundos de fantasía. El anfitrión elige el escenario. De 2 a 8 personas.';
    const session = { participant_id: participant.id, game_session_token: gameSessionToken };
    try { sessionStorage.setItem('qori-chase:' + currentActivation.public_slug, JSON.stringify(session)); } catch (_) {}
    const mounted = QoriChase.mount(experienceBody, {
      request: (body, { signal } = {}) => api('/api/public/activations/' + encodeURIComponent(currentActivation.public_slug) + '/chase', { method: 'POST', signal, body: JSON.stringify({ ...body, ...session }) }),
      onResult: async data => {
        await renderResult(data);
        const back = document.createElement('button');
        back.type = 'button'; back.className = 'btn btn-primary'; back.textContent = 'Volver al juego';
        back.addEventListener('click', () => {
          ticketResult.classList.add('hidden');
          experienceStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        ticketResult.prepend(back);
      },
      onExit: () => {
        const url = new URL(location.href); url.searchParams.delete('room'); history.replaceState(null, '', url.href);
        ticketResult.classList.add('hidden'); setProgress(0, 1);
        setStatus('Elige Crear sala o introduce un código para unirte. Tu resultado anterior se conserva; no se generan beneficios adicionales.', 'info');
      },
    });
    gameState = { cleanupFns: [() => mounted.destroy()] }; return;
  }
  if (currentActivation.activation_type === "QORI_SUMMIT") {
    cleanupGameState();
    experienceStage.classList.remove("hidden");
    experienceTitle.textContent = "Cumbre Qori";
    experienceCopy.textContent = "El premio está en la cima. Llega al cofre antes de que se agote el tiempo.";
    let active = true;
    const session = { participant_id: participant.id, game_session_token: gameSessionToken };
    const mounted = QoriSummitModes.mount(experienceBody, { solo: {
      config: currentActivation.game_config, seed: gameSessionToken,
      prize: currentActivation.reward_config?.reward_label,
      onFinish(result) {
        return completeActivation({ ...session, summit_trace: result.trace, duration_ms: result.duration_ms }, () => active);
      },
    },
      request: (body, { signal } = {}) => api(`/api/public/activations/${encodeURIComponent(currentActivation.public_slug)}/summit`, {
        method: 'POST', signal, body: JSON.stringify({ ...body, ...session }),
      }),
      onResult: async data => { if (!active) return; setStatus(data.message, data.rewarded ? 'success' : 'info'); await renderResult(data, () => active); },
      onRestart: restartSummitSession,
    });
    gameState = { cleanupFns: [() => { active = false; mounted.destroy(); }] };
    return;
  }
  const config = currentActivation.game_config || {};
  const rouletteMode = currentActivation.activation_type === "ROULETTE_SPIN";
  const whackMode = currentActivation.activation_type === "WHACK_A_MOLE";
  const basketMode = currentActivation.activation_type === "DODGE_RUNNER";
  experienceStage.classList.remove("hidden");
  experienceTitle.textContent = currentActivation.activation_label || (rouletteMode ? "Ruleta de beneficios" : "Minijuego con score");
  experienceCopy.textContent = minigameInstruction(currentActivation.activation_type, config);
  experienceBody.innerHTML = `
    <article class="game-panel retro-game-panel ${whackMode ? "whack-a-mole-panel" : basketMode ? "fruit-basket-panel" : ""}">
      <div class="game-hud">
        <span id="scoreValue">${rouletteMode ? "Resultado pendiente" : whackMode || basketMode ? "Puntos: 0" : "Score: 0"}</span>
        <span id="timeValue" ${rouletteMode ? 'style="display:none"' : ""}>Tiempo: ${escapeHtml(config.duration_seconds || 30)}</span>
        <span id="livesValue" ${rouletteMode ? 'style="display:none"' : ""}>Vidas: ${escapeHtml(config.lives || 3)}</span>
        <span id="gameObjectiveValue">${escapeHtml(minigameShortGoal(currentActivation.activation_type))}</span>
      </div>
      ${whackMode ? `
        <div class="whack-legend" aria-label="Cómo jugar">
          <span><i class="whack-legend-mole" aria-hidden="true">●</i> Toca el topo</span>
          <span><i class="whack-legend-gold" aria-hidden="true">★</i> Topo dorado: puntos extra</span>
          <span><i class="whack-legend-trap" aria-hidden="true">!</i> Evita la trampa</span>
        </div>` : basketMode ? `
        <div class="fruit-basket-legend" aria-label="Cómo jugar">
          <span><i class="fruit-legend-good" aria-hidden="true">●</i> Atrapa las frutas frescas</span>
          <span><i class="fruit-legend-bad" aria-hidden="true">×</i> La fruta dañada quita una vida</span>
        </div>` : ""}
      <div class="game-screen-wrap">
        <canvas class="game-canvas" id="gameCanvas" width="720" height="405" ${whackMode ? 'aria-label="Tablero de Golpea el topo. Toca los topos que aparezcan y evita las trampas."' : basketMode ? 'aria-label="Canasta de frutas. Mueve la canasta de lado a lado, atrapa frutas frescas y evita las dañadas."' : ""}></canvas>
      </div>
      ${basketMode ? `
        <div class="game-controls fruit-basket-controls" aria-label="Mover la canasta">
          <button type="button" data-game-control="left" aria-label="Mover canasta a la izquierda">← Izquierda</button>
          <button type="button" data-game-control="right" aria-label="Mover canasta a la derecha">Derecha →</button>
        </div>` : `
        <div class="game-controls" aria-label="Controles touch" ${whackMode ? "hidden" : ""}>
          <button type="button" data-game-control="up">Arriba</button>
          <button type="button" data-game-control="left">Izq</button>
          <button type="button" data-game-control="fire">Accion</button>
          <button type="button" data-game-control="right">Der</button>
          <button type="button" data-game-control="down">Abajo</button>
        </div>`}
      <button class="submit-button" type="button" id="startGameButton">${rouletteMode ? "Girar ruleta" : whackMode ? "Comenzar el reto" : basketMode ? "Comenzar la cosecha" : "Iniciar partida"}</button>
      <small class="game-help">${rouletteMode ? "Toca la ruleta o el boton de accion para detenerla. El segmento final define el beneficio." : whackMode ? "Toca directamente el tablero. Encadena aciertos para multiplicar puntos; tocar una trampa sí descuenta una vida." : basketMode ? "Arrastra la canasta horizontalmente o usa los botones. Las frutas frescas suman; solo una fruta dañada atrapada quita vida." : "Touch directo en pantalla. En celular tambien puedes usar los controles inferiores."}</small>
    </article>
  `;
  document.getElementById("startGameButton").addEventListener("click", startConfiguredMinigame);
  if (whackMode) drawWhackPreview(document.getElementById("gameCanvas"), config);
  if (basketMode) drawFruitBasketPreview(document.getElementById("gameCanvas"), config);
}

function minigameShortGoal(type) {
  return {
    SPACE_SHOOTER: "Derriba naves",
    BREAKOUT: "Rompe bloques",
    SNAKE: "Come premios",
    CATCH_PRIZE: "Combos y bonus",
    MEMORY_PAIRS: "Encuentra pares",
    FAST_TAP: "Toca rapido",
    MINI_MAZE: "Llega a meta",
    WHACK_A_MOLE: "Encadena topos",
    DODGE_RUNNER: "Atrapa frutas buenas",
    BALLOON_POP: "Revienta globos",
    ROULETTE_SPIN: "Deten la ruleta",
    TOUCH_CATCH: "Atrapa objetivos",
    TRUE_FALSE: "Falso o verdadero",
    ORDER_OPTIONS: "Orden correcto",
    CONNECTORS: "Une pares",
    BATTLESHIP_COORDS: "Acierta coordenadas",
  }[type] || "Suma score";
}

function startConfiguredMinigame() {
  const config = currentActivation.game_config || {};
  const gameType = currentActivation.activation_type || config.game_type || "FAST_TAP";
  const canvas = document.getElementById("gameCanvas");
  const button = document.getElementById("startGameButton");
  cleanupGameState();
  button.disabled = true;
  button.textContent = "Partida en curso";
  gameState = createGameRuntime(canvas, config);
  ({
    SPACE_SHOOTER: startSpaceShooter,
    BREAKOUT: startBreakout,
    SNAKE: startSnake,
    CATCH_PRIZE: startCatchPrize,
    MEMORY_PAIRS: startMemoryPairs,
    FAST_TAP: startFastTap,
    MINI_MAZE: startMiniMaze,
    WHACK_A_MOLE: startWhackAMole,
    DODGE_RUNNER: startDodgeRunner,
    BALLOON_POP: startBalloonPop,
    ROULETTE_SPIN: startRouletteSpin,
    TOUCH_CATCH: startTouchCatch,
    TRUE_FALSE: startTrueFalse,
    ORDER_OPTIONS: startOrderOptions,
    CONNECTORS: startConnectors,
    BATTLESHIP_COORDS: startBattleshipCoords,
  }[gameType] || startFastTap)(gameState);
}

function createGameRuntime(canvas, config = {}) {
  const ctx = canvas.getContext("2d");
  const runtime = {
    canvas,
    ctx,
    config,
    width: canvas.width,
    height: canvas.height,
    duration: Math.max(10, Number(config.duration_seconds || 30)),
    points: Math.max(1, Number(config.points_per_target || 50)),
    penalty: Math.max(0, Number(config.penalty || 10)),
    maxScore: Math.max(100, Number(config.max_score || 10000)),
    minScoreForReward: Math.max(1, Number(config.min_score_for_reward || 1)),
    lives: Math.max(1, Math.min(10, Number(config.lives || 3))),
    fireInterval: Math.max(0.25, Math.min(1.2, Number(config.fire_interval_ms || 480) / 1000)),
    invulnerableUntil: 0,
    score: 0,
    done: false,
    startedAt: Date.now(),
    pausedMs: 0,
    pointer: { down: false, x: canvas.width / 2, y: canvas.height / 2, tap: false },
    keys: {},
    timers: [],
    cleanupFns: [],
    setScore(value) {
      runtime.score = Math.min(runtime.maxScore, Math.max(0, Math.round(value)));
      document.getElementById("scoreValue").textContent = `Score: ${runtime.score}`;
    },
    addScore(value) {
      runtime.setScore(runtime.score + value);
    },
    setLives(value) {
      runtime.lives = Math.max(0, Math.round(value));
      const livesValue = document.getElementById("livesValue");
      if (livesValue) livesValue.textContent = `Vidas: ${runtime.lives}`;
    },
    damage(amount = 1) {
      if (Date.now() < runtime.invulnerableUntil || runtime.lives <= 0) return false;
      runtime.setLives(runtime.lives - amount);
      runtime.addScore(-runtime.penalty);
      runtime.invulnerableUntil = Date.now() + 900;
      return true;
    },
    finish() {
      if (runtime.done) return;
      runtime.done = true;
      finishGame(runtime.score, Date.now() - runtime.startedAt, runtime.completionPayload || {});
    },
  };

  const pointerPosition = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  const pointerDown = (event) => {
    event.preventDefault();
    const pos = pointerPosition(event);
    runtime.pointer = { ...runtime.pointer, down: true, tap: true, ...pos };
    runtime.onPointerDown?.(pos);
  };
  const pointerMove = (event) => {
    if (!runtime.pointer.down) return;
    event.preventDefault();
    const pos = pointerPosition(event);
    runtime.pointer = { ...runtime.pointer, ...pos };
    runtime.onPointerMove?.(pos);
  };
  const pointerUp = (event) => {
    event.preventDefault();
    runtime.pointer.down = false;
    runtime.onPointerUp?.();
  };
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("pointercancel", pointerUp);
  runtime.cleanupFns.push(() => {
    canvas.removeEventListener("pointerdown", pointerDown);
    canvas.removeEventListener("pointermove", pointerMove);
    canvas.removeEventListener("pointerup", pointerUp);
    canvas.removeEventListener("pointercancel", pointerUp);
  });

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", " ": "fire", Enter: "fire" };
  const keyDown = (event) => {
    const key = keyMap[event.key];
    if (!key) return;
    event.preventDefault();
    runtime.keys[key] = true;
    runtime.onControl?.(key);
  };
  const keyUp = (event) => {
    const key = keyMap[event.key];
    if (key) runtime.keys[key] = false;
  };
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  runtime.cleanupFns.push(() => {
    window.removeEventListener("keydown", keyDown);
    window.removeEventListener("keyup", keyUp);
  });

  document.querySelectorAll("[data-game-control]").forEach((control) => {
    const key = control.dataset.gameControl;
    const activate = (event) => {
      event.preventDefault();
      runtime.keys[key] = true;
      runtime.onControl?.(key);
    };
    const release = (event) => {
      event.preventDefault();
      runtime.keys[key] = false;
    };
    control.addEventListener("pointerdown", activate);
    control.addEventListener("pointerup", release);
    control.addEventListener("pointerleave", release);
    control.addEventListener("pointercancel", release);
    runtime.cleanupFns.push(() => {
      control.removeEventListener("pointerdown", activate);
      control.removeEventListener("pointerup", release);
      control.removeEventListener("pointerleave", release);
      control.removeEventListener("pointercancel", release);
    });
  });

  runtime.loop = (update) => {
    let last = performance.now();
    const frame = (now) => {
      if (runtime.done) return;
      const elapsed = (Date.now() - runtime.startedAt) / 1000;
      const effectiveElapsed = Math.max(0, elapsed - (runtime.pausedMs || 0) / 1000);
      const remaining = Math.max(0, runtime.duration - effectiveElapsed);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      update(dt, elapsed, remaining, effectiveElapsed);
      if (runtime.done) return;
      drawScanlines(runtime.ctx, runtime.width, runtime.height);
      document.getElementById("timeValue").textContent = `Tiempo: ${Math.ceil(remaining)}`;
      setProgress(Math.min(runtime.duration, effectiveElapsed), runtime.duration);
      runtime.pointer.tap = false;
      if (remaining <= 0) {
        runtime.finish();
        return;
      }
      runtime.frame = requestAnimationFrame(frame);
    };
    runtime.frame = requestAnimationFrame(frame);
  };

  runtime.setScore(0);
  runtime.setLives(runtime.lives);
  return runtime;
}

function drawRetroBackground(ctx, width, height, title) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#07111f";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(124, 251, 255, .08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 18px monospace";
  ctx.fillText(title || "MARKETGAMES", 18, 30);
}

function drawScanlines(ctx, width, height) {
  ctx.fillStyle = "rgba(0, 0, 0, .13)";
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function circleRectHit(circle, rect) {
  const x = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const y = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  return Math.hypot(circle.x - x, circle.y - y) <= circle.r;
}

function drawPixelShip(ctx, x, y, color = "#7cfbff") {
  ctx.fillStyle = color;
  ctx.fillRect(x - 4, y - 16, 8, 10);
  ctx.fillRect(x - 16, y - 6, 32, 12);
  ctx.fillRect(x - 24, y + 4, 12, 8);
  ctx.fillRect(x + 12, y + 4, 12, 8);
}

function drawGameOver(ctx, width, height, label = "SIN VIDAS") {
  ctx.fillStyle = "rgba(7, 17, 31, .72)";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ff5c8a";
  ctx.font = "900 30px monospace";
  const textWidth = ctx.measureText(label).width;
  ctx.fillText(label, (width - textWidth) / 2, height / 2);
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  const hint = "Validando participacion...";
  ctx.fillText(hint, (width - ctx.measureText(hint).width) / 2, height / 2 + 30);
}

function shouldFinishAfterNoLives(runtime, elapsed, minSeconds = 3) {
  return runtime.lives <= 0 && elapsed >= minSeconds;
}

function startSpaceShooter(runtime) {
  const { ctx, width, height } = runtime;
  const enemySpawnSeconds = boundedGameNumber(runtime.config.enemy_spawn_ms, 480, 250, 1200) / 1000;
  const enemyBaseSpeed = boundedGameNumber(runtime.config.enemy_base_speed, 70, 40, 180);
  const enemyFireChance = boundedGameNumber(runtime.config.enemy_fire_chance, 55, 0, 100) / 100;
  const playerSpeed = boundedGameNumber(runtime.config.player_speed, 280, 160, 520);
  const player = { x: width / 2, y: height - 42, w: 44, h: 24, dead: false };
  const bullets = [];
  const enemyBullets = [];
  const enemies = [];
  let spawn = 0;
  let fireDelay = 0;
  let lastTouchX = null;
  const moveShipRelative = (pos) => {
    if (lastTouchX === null) {
      lastTouchX = pos.x;
      return;
    }
    const deltaX = pos.x - lastTouchX;
    player.x = Math.max(28, Math.min(width - 28, player.x + deltaX));
    lastTouchX = pos.x;
  };
  runtime.onPointerDown = (pos) => { lastTouchX = pos.x; };
  runtime.onPointerMove = moveShipRelative;
  runtime.onPointerUp = () => { lastTouchX = null; };
  runtime.onControl = (key) => { if (key === "fire") fireDelay = 0; };
  runtime.loop((dt, elapsed) => {
    if (player.dead) {
      drawRetroBackground(ctx, width, height, "MARCIANITOS");
      drawShooterObjects(ctx, bullets, enemies, enemyBullets);
      drawDestroyedShip(ctx, player.x, player.y);
      ctx.fillStyle = "#ff5c8a";
      ctx.font = "900 28px monospace";
      ctx.fillText("NAVE SIN VIDAS", width / 2 - 126, height / 2);
      if (elapsed >= 3) runtime.finish();
      return;
    }

    if (runtime.keys.left) player.x -= playerSpeed * dt;
    if (runtime.keys.right) player.x += playerSpeed * dt;
    player.x = Math.max(28, Math.min(width - 28, player.x));

    fireDelay -= dt;
    if (fireDelay <= 0) {
      bullets.push({ x: player.x, y: player.y - 18, w: 5, h: 14, vy: -460 });
      fireDelay = runtime.fireInterval;
    }
    spawn -= dt;
    if (spawn <= 0) {
      const lane = Math.floor(Math.random() * 9);
      enemies.push({
        x: 48 + lane * ((width - 96) / 8),
        y: 42,
        w: 28,
        h: 22,
        vy: enemyBaseSpeed + Math.random() * Math.max(18, enemyBaseSpeed),
        wobble: Math.random() * Math.PI * 2,
        shot: Math.random() <= enemyFireChance ? 0.5 + Math.random() * 1.4 : 999,
      });
      spawn = enemySpawnSeconds;
    }
    bullets.forEach((bullet) => { bullet.y += bullet.vy * dt; });
    enemyBullets.forEach((bullet) => { bullet.y += bullet.vy * dt; });
    enemies.forEach((enemy) => {
      enemy.y += enemy.vy * dt;
      enemy.wobble += dt * 3;
      enemy.x += Math.sin(enemy.wobble) * 0.9;
      enemy.shot -= dt;
      if (enemy.shot <= 0 && enemy.y < height * 0.62) {
        enemyBullets.push({ x: enemy.x, y: enemy.y + enemy.h + 4, r: 5, vy: 190 + Math.random() * 70 });
        enemy.shot = 1 + Math.random() * 1.5;
      }
    });
    for (let e = enemies.length - 1; e >= 0; e -= 1) {
      const enemyRect = { x: enemies[e].x - enemies[e].w / 2, y: enemies[e].y, w: enemies[e].w, h: enemies[e].h };
      const playerRect = { x: player.x - player.w / 2, y: player.y - player.h / 2, w: player.w, h: player.h };
      if (rectsOverlap(enemyRect, playerRect)) {
        enemies.splice(e, 1);
        runtime.damage(1);
        if (runtime.lives <= 0) player.dead = true;
        continue;
      }
      if (enemyRect.y > height) {
        enemies.splice(e, 1);
        runtime.addScore(-runtime.penalty);
        continue;
      }
      for (let b = bullets.length - 1; b >= 0; b -= 1) {
        const bulletRect = { x: bullets[b].x - 2, y: bullets[b].y, w: bullets[b].w, h: bullets[b].h };
        if (rectsOverlap(enemyRect, bulletRect)) {
          enemies.splice(e, 1);
          bullets.splice(b, 1);
          runtime.addScore(runtime.points);
          break;
        }
      }
    }
    const playerRect = { x: player.x - player.w / 2, y: player.y - player.h / 2, w: player.w, h: player.h };
    for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = enemyBullets[i];
      if (circleRectHit(bullet, playerRect)) {
        enemyBullets.splice(i, 1);
        runtime.damage(1);
        if (runtime.lives <= 0) player.dead = true;
      } else if (bullet.y > height + 20) {
        enemyBullets.splice(i, 1);
      }
    }
    for (let b = bullets.length - 1; b >= 0; b -= 1) {
      if (bullets[b].y < -20) bullets.splice(b, 1);
    }
    drawRetroBackground(ctx, width, height, "MARCIANITOS");
    drawShooterObjects(ctx, bullets, enemies, enemyBullets);
    const blink = Date.now() < runtime.invulnerableUntil && Math.floor(Date.now() / 90) % 2 === 0;
    if (!blink) drawPixelShip(ctx, player.x, player.y);
  });
}

function drawShooterObjects(ctx, bullets, enemies, enemyBullets) {
  ctx.fillStyle = "#ffe06b";
  bullets.forEach((bullet) => ctx.fillRect(bullet.x - 2, bullet.y, bullet.w, bullet.h));
  ctx.fillStyle = "#ff9a3d";
  enemyBullets.forEach((bullet) => {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
    ctx.fill();
  });
  enemies.forEach((enemy) => {
    ctx.fillStyle = "#ff5c8a";
    ctx.fillRect(enemy.x - 14, enemy.y, 28, 12);
    ctx.fillRect(enemy.x - 8, enemy.y + 12, 16, 10);
    ctx.fillStyle = "#fff";
    ctx.fillRect(enemy.x - 8, enemy.y + 4, 4, 4);
    ctx.fillRect(enemy.x + 4, enemy.y + 4, 4, 4);
  });
}

function drawDestroyedShip(ctx, x, y) {
  ctx.fillStyle = "#ff5c8a";
  ctx.fillRect(x - 22, y - 8, 10, 10);
  ctx.fillRect(x + 12, y - 8, 10, 10);
  ctx.fillStyle = "#f2b84b";
  ctx.fillRect(x - 6, y - 18, 12, 12);
  ctx.fillRect(x - 12, y + 6, 24, 8);
}

function startBreakout(runtime) {
  const { ctx, width, height } = runtime;
  const paddleWidth = boundedGameInteger(runtime.config.paddle_width, 108, 70, 170);
  const ballSpeed = boundedGameNumber(runtime.config.ball_speed, 250, 150, 420);
  const paddle = { x: width / 2 - paddleWidth / 2, y: height - 36, w: paddleWidth, h: 14 };
  const ball = { x: width / 2, y: height - 64, r: 8, vx: ballSpeed * 0.76, vy: -ballSpeed };
  let bricks = buildBricks(width, runtime.config);
  let serving = 0.8;
  let dead = false;
  function resetBall() {
    ball.x = width / 2;
    ball.y = height - 64;
    ball.vx = ballSpeed * 0.68 * (Math.random() > 0.5 ? 1 : -1);
    ball.vy = -ballSpeed;
    serving = 0.8;
  }
  runtime.onPointerMove = (pos) => { paddle.x = Math.max(12, Math.min(width - paddle.w - 12, pos.x - paddle.w / 2)); };
  runtime.onPointerDown = runtime.onPointerMove;
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "BREAKOUT");
      drawBreakoutObjects(ctx, bricks, paddle, ball);
      drawGameOver(ctx, width, height, "SIN BOLAS");
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    if (runtime.keys.left) paddle.x -= 360 * dt;
    if (runtime.keys.right) paddle.x += 360 * dt;
    paddle.x = Math.max(12, Math.min(width - paddle.w - 12, paddle.x));
    if (serving > 0) {
      const beforeServing = serving;
      serving -= dt;
      runtime.pausedMs += Math.max(0, Math.min(beforeServing, dt)) * 1000;
      ball.x = paddle.x + paddle.w / 2;
      ball.y = paddle.y - 18;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
    }
    if (ball.x < ball.r || ball.x > width - ball.r) ball.vx *= -1;
    if (ball.y < 44) ball.vy = Math.abs(ball.vy);
    if (circleRectHit(ball, paddle) && ball.vy > 0) {
      const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      ball.vx = ballSpeed * 1.04 * hit;
      ball.vy = -Math.abs(ball.vy) - 6;
    }
    for (let i = bricks.length - 1; i >= 0; i -= 1) {
      if (circleRectHit(ball, bricks[i])) {
        bricks.splice(i, 1);
        ball.vy *= -1;
        runtime.addScore(runtime.points);
        break;
      }
    }
    if (!bricks.length) bricks = buildBricks(width, runtime.config);
    if (ball.y > height + 20) {
      runtime.damage(1);
      if (runtime.lives <= 0) {
        dead = true;
      } else {
        resetBall();
      }
    }
    drawRetroBackground(ctx, width, height, "BREAKOUT");
    drawBreakoutObjects(ctx, bricks, paddle, ball);
    if (serving > 0) {
      ctx.fillStyle = "#eafcff";
      ctx.font = "800 14px monospace";
      ctx.fillText("PREPARATE", width / 2 - 38, height - 72);
    }
  });
}

function drawBreakoutObjects(ctx, bricks, paddle, ball) {
  bricks.forEach((brick, index) => {
    ctx.fillStyle = ["#7cfbff", "#f2b84b", "#ff5c8a", "#00bfe5"][index % 4];
    ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
  });
  ctx.fillStyle = "#f8fdff";
  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
  ctx.fillStyle = "#ffe06b";
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
}

function buildBricks(width, config = {}) {
  const bricks = [];
  const cols = boundedGameInteger(config.brick_cols, 9, 5, 12);
  const rows = boundedGameInteger(config.brick_rows, 4, 2, 6);
  const gap = 8;
  const w = (width - 40 - gap * (cols - 1)) / cols;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      bricks.push({ x: 20 + col * (w + gap), y: 58 + row * 28, w, h: 18 });
    }
  }
  return bricks;
}

function startSnake(runtime) {
  const { ctx, width, height } = runtime;
  const cols = boundedGameInteger(runtime.config.board_cols, 24, 14, 30);
  const rows = boundedGameInteger(runtime.config.board_rows, 13, 9, 18);
  const moveInterval = boundedGameNumber(runtime.config.move_interval_ms, 130, 90, 260) / 1000;
  const growthPerFood = boundedGameInteger(runtime.config.growth_per_food, 1, 1, 3);
  const cell = Math.floor(Math.min((width - 40) / cols, (height - 72) / rows));
  const ox = Math.floor((width - cols * cell) / 2);
  const oy = 54;
  let snake = [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }];
  let dir = { x: 1, y: 0 };
  let nextDir = dir;
  let food = randomSnakeFood(cols, rows, snake);
  let moveClock = 0;
  let dead = false;
  function resetSnake() {
    snake = [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    food = randomSnakeFood(cols, rows, snake);
    moveClock = 0;
  }
  runtime.onControl = (key) => {
    const map = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
    if (map[key] && !(map[key].x === -dir.x && map[key].y === -dir.y)) nextDir = map[key];
  };
  let swipeStart = null;
  runtime.onPointerDown = (pos) => { swipeStart = pos; };
  runtime.onPointerUp = () => {
    if (!swipeStart) return;
    const dx = runtime.pointer.x - swipeStart.x;
    const dy = runtime.pointer.y - swipeStart.y;
    runtime.onControl(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    swipeStart = null;
  };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "CULEBRITA");
      drawSnakeBoard(ctx, snake, food, ox, oy, cols, rows, cell);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    moveClock += dt;
    if (moveClock >= moveInterval) {
      moveClock = 0;
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      const crash = head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows || snake.some((part) => part.x === head.x && part.y === head.y);
      if (crash) {
        runtime.damage(1);
        if (runtime.lives <= 0) {
          dead = true;
        } else {
          resetSnake();
        }
      } else {
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          runtime.addScore(runtime.points);
          for (let index = 1; index < growthPerFood; index += 1) {
            snake.push({ ...snake[snake.length - 1] });
          }
          food = randomSnakeFood(cols, rows, snake);
        } else {
          snake.pop();
        }
      }
    }
    drawRetroBackground(ctx, width, height, "CULEBRITA");
    drawSnakeBoard(ctx, snake, food, ox, oy, cols, rows, cell);
  });
}

function drawSnakeBoard(ctx, snake, food, ox, oy, cols, rows, cell) {
  ctx.strokeStyle = "#27465a";
  ctx.strokeRect(ox - 2, oy - 2, cols * cell + 4, rows * cell + 4);
  ctx.fillStyle = "#f2b84b";
  ctx.fillRect(ox + food.x * cell + 3, oy + food.y * cell + 3, cell - 6, cell - 6);
  snake.forEach((part, index) => {
    ctx.fillStyle = index === 0 ? "#7cfbff" : "#00bfe5";
    ctx.fillRect(ox + part.x * cell + 2, oy + part.y * cell + 2, cell - 4, cell - 4);
  });
}

function randomSnakeFood(cols, rows, snake) {
  let food;
  do {
    food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
  } while (snake.some((part) => part.x === food.x && part.y === food.y));
  return food;
}

function startCatchPrize(runtime) {
  const { ctx, width, height } = runtime;
  const laneCount = boundedGameInteger(runtime.config.lane_count, 7, 4, 9);
  const dropBaseSpeed = boundedGameNumber(runtime.config.drop_base_speed, 118, 80, 260);
  const startingLives = runtime.lives;
  const basket = { x: width / 2 - 48, y: height - 44, w: 96, h: 18 };
  const drops = [];
  const effects = [];
  const lanes = Array.from({ length: laneCount }, (_, index) => 38 + index * ((width - 76) / (laneCount - 1)));
  let spawn = 0.18;
  let burstClock = 5;
  let targetX = basket.x;
  let dragStartX = null;
  let basketStartX = basket.x;
  let combo = 0;
  let bestCombo = 0;
  let shield = 0;
  let magnetUntil = 0;
  let slowUntil = 0;
  let jackpotFlash = 0;
  let dead = false;
  const clampBasket = (value) => Math.max(10, Math.min(width - basket.w - 10, value));
  runtime.onPointerDown = (pos) => {
    dragStartX = pos.x;
    basketStartX = basket.x;
    targetX = basket.x;
  };
  runtime.onPointerMove = (pos) => {
    if (dragStartX === null) return;
    targetX = clampBasket(basketStartX + (pos.x - dragStartX));
  };
  runtime.onPointerUp = () => {
    dragStartX = null;
  };
  runtime.loop((dt, elapsed, remaining, effectiveElapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "ATRAPA EL PREMIO");
      drawCatchObjects(ctx, drops, basket, { combo, bestCombo, shield, magnetUntil, slowUntil, jackpotFlash, effects, elapsed });
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    if (runtime.keys.left) targetX -= 470 * dt;
    if (runtime.keys.right) targetX += 470 * dt;
    targetX = clampBasket(targetX);
    basket.x += (targetX - basket.x) * Math.min(1, dt * 13);
    spawn -= dt;
    burstClock -= dt;
    jackpotFlash = Math.max(0, jackpotFlash - dt);
    if (burstClock <= 0) {
      spawnCatchBurst(drops, lanes, width, effectiveElapsed, runtime.config);
      burstClock = 5.5 + Math.random() * 2.8;
    }
    if (spawn <= 0) {
      drops.push(createCatchDrop(lanes, width, effectiveElapsed, runtime.config));
      spawn = Math.max(0.16, 0.48 - effectiveElapsed * 0.01) + Math.random() * 0.16;
    }
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      const speedScale = Date.now() < slowUntil ? 0.62 : 1;
      if (Date.now() < magnetUntil && drop.good && Math.abs((drop.x || 0) - (basket.x + basket.w / 2)) < 130 && drop.y > 88) {
        drop.x += (basket.x + basket.w / 2 - drop.x) * Math.min(1, dt * 4.2);
      }
      drop.x += Math.sin(elapsed * drop.swaySpeed + drop.phase) * drop.sway * dt;
      drop.y += drop.vy * speedScale * dt;
      drop.spin += dt * drop.spinSpeed;
      if (circleRectHit(drop, basket)) {
        const result = applyCatchDrop(runtime, drop, {
          combo,
          startingLives,
          shield,
          magnetUntil,
          slowUntil,
        });
        combo = result.combo;
        shield = result.shield;
        magnetUntil = result.magnetUntil;
        slowUntil = result.slowUntil;
        bestCombo = Math.max(bestCombo, combo);
        if (drop.type === "bomb") {
          jackpotFlash = 0.45;
          addCatchExplosion(effects, drop.x, drop.y, "#ff5c8a");
          drops.splice(i, 1);
          removeDropsNear(drops, drop, 54);
        } else {
          addCatchPop(effects, drop.x, drop.y, drop.color, drop.label);
          drops.splice(i, 1);
        }
        if (runtime.lives <= 0) dead = true;
      } else if (drop.y > height + 20) {
        if (drop.good && drop.type !== "magnet" && drop.type !== "clock" && drop.type !== "shield") {
          runtime.addScore(-Math.ceil(runtime.penalty / 2));
          combo = 0;
        }
        drops.splice(i, 1);
      }
    }
    updateCatchEffects(effects, dt);
    drawRetroBackground(ctx, width, height, "ATRAPA EL PREMIO");
    drawCatchLanes(ctx, lanes, height, elapsed);
    drawCatchObjects(ctx, drops, basket, { combo, bestCombo, shield, magnetUntil, slowUntil, jackpotFlash, effects, elapsed });
  });
}

function createCatchDrop(lanes, width, elapsed = 0, config = {}) {
  const type = weightedCatchDropType(elapsed, config);
  const lane = lanes[Math.floor(Math.random() * lanes.length)] || (24 + Math.random() * (width - 48));
  const offset = (Math.random() - 0.5) * 18;
  const speedBoost = Math.min(170, elapsed * 5.5);
  const base = {
    x: Math.max(24, Math.min(width - 24, lane + offset)),
    y: 42,
    r: 12,
    vy: boundedGameNumber(config.drop_base_speed, 118, 80, 260) + speedBoost + Math.random() * 120,
    phase: Math.random() * Math.PI * 2,
    sway: 8 + Math.random() * 18,
    swaySpeed: 1.2 + Math.random() * 2.4,
    spin: 0,
    spinSpeed: 2 + Math.random() * 5,
  };
  const presets = {
    coin: { good: true, label: "$", color: "#f2b84b", scoreScale: 1, r: 12 },
    gem: { good: true, label: "*", color: "#7cfbff", scoreScale: 1.6, r: 11 },
    jackpot: { good: true, label: "VIP", color: "#00bfe5", scoreScale: 2.4, r: 15, vy: base.vy * 1.08 },
    magnet: { good: true, special: true, label: "M", color: "#b894ff", scoreScale: 0.5, r: 13 },
    clock: { good: true, special: true, label: "+T", color: "#eafcff", scoreScale: 0.4, r: 13 },
    shield: { good: true, special: true, label: "S", color: "#5ad7ff", scoreScale: 0.4, r: 13 },
    rotten: { good: false, label: "X", color: "#ff9a3d", damage: 1, r: 12 },
    bomb: { good: false, label: "!", color: "#ff5c8a", damage: 2, r: 15, vy: base.vy * 0.95 },
  };
  return { ...base, ...presets[type], type };
}

function weightedCatchDropType(elapsed = 0, config = {}) {
  const pressure = Math.min(0.16, elapsed * 0.004);
  const badRate = boundedGameNumber(config.bad_item_rate, 34, 10, 70) / 100;
  const bonusRate = boundedGameNumber(config.bonus_item_rate, 22, 0, 45) / 100;
  const roll = Math.random();
  if (roll < bonusRate * 0.27) return "clock";
  if (roll < bonusRate * 0.5) return "shield";
  if (roll < bonusRate * 0.73) return "magnet";
  if (roll < bonusRate * 0.88) return "gem";
  if (roll < bonusRate) return "jackpot";
  if (roll < bonusRate + badRate * 0.58 + pressure) return "rotten";
  if (roll < bonusRate + badRate + pressure) return "bomb";
  return "coin";
}

function spawnCatchBurst(drops, lanes, width, elapsed, config = {}) {
  const used = shuffleArray([...lanes]).slice(0, 3 + Math.floor(Math.random() * 2));
  used.forEach((lane, index) => {
    const drop = createCatchDrop([lane], width, elapsed + index * 3, config);
    drop.y -= index * 26;
    drop.vy += index * 28;
    drops.push(drop);
  });
}

function applyCatchDrop(runtime, drop, state) {
  let { combo, shield, magnetUntil, slowUntil } = state;
  if (drop.good) {
    combo += 1;
    const comboScale = Math.min(3, 1 + Math.floor(combo / 4) * 0.35);
    runtime.addScore(Math.round(runtime.points * (drop.scoreScale || 1) * comboScale));
    if (drop.type === "magnet") magnetUntil = Date.now() + 4500;
    if (drop.type === "clock") {
      runtime.pausedMs += 2500;
      slowUntil = Date.now() + 3200;
    }
    if (drop.type === "shield") shield = Math.min(2, shield + 1);
    if (drop.type === "jackpot") runtime.addScore(Math.round(runtime.points * Math.min(5, 1 + combo / 5)));
    if (drop.type === "clock" || drop.type === "magnet" || drop.type === "shield") {
      runtime.setLives(Math.min(state.startingLives, runtime.lives + (drop.type === "shield" ? 0 : 0)));
    }
    return { combo, shield, magnetUntil, slowUntil };
  }
  combo = 0;
  if (shield > 0) {
    shield -= 1;
    runtime.addScore(-Math.ceil(runtime.penalty / 2));
    return { combo, shield, magnetUntil, slowUntil };
  }
  runtime.damage(drop.damage || 1);
  return { combo, shield, magnetUntil, slowUntil };
}

function removeDropsNear(drops, source, radius) {
  for (let index = drops.length - 1; index >= 0; index -= 1) {
    const drop = drops[index];
    if (Math.hypot(drop.x - source.x, drop.y - source.y) <= radius) drops.splice(index, 1);
  }
}

function addCatchPop(effects, x, y, color, label) {
  effects.push({ x, y, color, label: `+${label}`, age: 0, ttl: 0.55, kind: "pop" });
}

function addCatchExplosion(effects, x, y, color) {
  effects.push({ x, y, color, label: "BOOM", age: 0, ttl: 0.7, kind: "blast" });
}

function updateCatchEffects(effects, dt) {
  for (let index = effects.length - 1; index >= 0; index -= 1) {
    effects[index].age += dt;
    if (effects[index].age >= effects[index].ttl) effects.splice(index, 1);
  }
}

function drawCatchLanes(ctx, lanes, height, elapsed) {
  lanes.forEach((lane, index) => {
    ctx.strokeStyle = index % 2 ? "rgba(124, 251, 255, .08)" : "rgba(242, 184, 75, .08)";
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.moveTo(lane, 46 + Math.sin(elapsed + index) * 3);
    ctx.lineTo(lane, height - 54);
    ctx.stroke();
  });
  ctx.setLineDash([]);
}

function drawCatchObjects(ctx, drops, basket, state = {}) {
  drops.forEach((drop) => {
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.rotate(drop.spin || 0);
    ctx.fillStyle = drop.color || (drop.good ? "#f2b84b" : "#ff5c8a");
    ctx.beginPath();
    ctx.arc(0, 0, drop.r, 0, Math.PI * 2);
    ctx.fill();
    if (drop.type === "bomb") {
      ctx.strokeStyle = "#ffe06b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, drop.r + 5 + Math.sin(Date.now() / 90) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#07111f";
    ctx.font = drop.label && drop.label.length > 1 ? "900 10px monospace" : "900 14px monospace";
    const label = drop.label || (drop.good ? "$" : "X");
    ctx.fillText(label, -ctx.measureText(label).width / 2, 5);
    ctx.restore();
  });
  if (state.jackpotFlash > 0) {
    ctx.fillStyle = `rgba(255, 92, 138, ${state.jackpotFlash * 0.22})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  const activeMagnet = Date.now() < (state.magnetUntil || 0);
  const activeSlow = Date.now() < (state.slowUntil || 0);
  if (activeMagnet) {
    ctx.strokeStyle = "rgba(184, 148, 255, .38)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(basket.x + basket.w / 2, basket.y + 4, 130, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = state.shield > 0 ? "#5ad7ff" : "#7cfbff";
  ctx.fillRect(basket.x, basket.y, basket.w, basket.h);
  ctx.fillRect(basket.x + 8, basket.y - 8, basket.w - 16, 8);
  ctx.fillStyle = "#07111f";
  ctx.fillRect(basket.x + 12, basket.y - 5, basket.w - 24, 3);
  if (state.shield > 0) {
    ctx.strokeStyle = "#eafcff";
    ctx.lineWidth = 3;
    ctx.strokeRect(basket.x - 5, basket.y - 15, basket.w + 10, basket.h + 24);
  }
  (state.effects || []).forEach((effect) => {
    const pct = effect.age / effect.ttl;
    ctx.globalAlpha = Math.max(0, 1 - pct);
    ctx.fillStyle = effect.color || "#eafcff";
    ctx.font = effect.kind === "blast" ? "900 22px monospace" : "900 16px monospace";
    ctx.fillText(effect.label, effect.x - ctx.measureText(effect.label).width / 2, effect.y - pct * 42);
    if (effect.kind === "blast") {
      ctx.strokeStyle = effect.color;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 14 + pct * 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  drawCatchStatus(ctx, state.combo || 0, state.bestCombo || 0, state.shield || 0, activeMagnet, activeSlow);
}

function drawCatchStatus(ctx, combo, bestCombo, shield, magnet, slow) {
  const items = [
    `COMBO x${combo}`,
    `MEJOR ${bestCombo}`,
    shield ? `ESCUDO ${shield}` : "",
    magnet ? "IMAN" : "",
    slow ? "TIEMPO+" : "",
  ].filter(Boolean);
  ctx.font = "900 13px monospace";
  let x = 16;
  items.forEach((item) => {
    const w = ctx.measureText(item).width + 18;
    ctx.fillStyle = "rgba(7, 17, 31, .72)";
    ctx.fillRect(x, 48, w, 24);
    ctx.strokeStyle = "#27465a";
    ctx.strokeRect(x, 48, w, 24);
    ctx.fillStyle = item.startsWith("COMBO") && combo >= 4 ? "#f2b84b" : "#eafcff";
    ctx.fillText(item, x + 9, 65);
    x += w + 8;
  });
}

function startMemoryPairs(runtime) {
  const { ctx, width, height } = runtime;
  const pairCount = boundedGameInteger(runtime.config.pair_count, 6, 3, 8);
  const mismatchRevealMs = boundedGameInteger(runtime.config.mismatch_reveal_ms, 650, 350, 1500);
  const configuredSymbols = Array.isArray(runtime.config.symbols) && runtime.config.symbols.length >= pairCount
    ? runtime.config.symbols
    : ["A", "B", "C", "D", "E", "F", "G", "H"];
  const cols = 4;
  const rows = Math.ceil((pairCount * 2) / cols);
  const cardW = Math.min(112, Math.floor((width - 90) / cols));
  const cardH = Math.min(78, Math.floor((height - 105) / rows));
  const gap = 14;
  const ox = (width - cols * cardW - (cols - 1) * gap) / 2;
  const oy = 66;
  const selectedSymbols = configuredSymbols.slice(0, pairCount);
  const symbols = shuffleArray([...selectedSymbols, ...selectedSymbols])
    .map((symbol, index) => ({ symbol, index, matched: false, open: false }));
  let selected = [];
  let lockUntil = 0;
  let dead = false;
  runtime.onPointerDown = (pos) => {
    if (dead || Date.now() < lockUntil) return;
    const card = cardAt(pos, ox, oy, cardW, cardH, gap, cols, symbols);
    if (!card || card.open || card.matched) return;
    card.open = true;
    selected.push(card);
    if (selected.length === 2) {
      if (selected[0].symbol === selected[1].symbol) {
        selected.forEach((item) => { item.matched = true; });
        selected = [];
        runtime.addScore(runtime.points);
      } else {
        runtime.damage(1);
        if (runtime.lives <= 0) dead = true;
        lockUntil = Date.now() + mismatchRevealMs;
        const pair = selected;
        selected = [];
        const timer = window.setTimeout(() => {
          pair.forEach((item) => { item.open = false; });
        }, Math.max(300, mismatchRevealMs - 30));
        runtime.timers.push(timer);
      }
    }
  };
  runtime.loop((dt, elapsed) => {
    drawRetroBackground(ctx, width, height, "MEMORIA DE PARES");
    drawMemoryCards(ctx, symbols, ox, oy, cardW, cardH, gap, cols);
    if (dead) {
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    if (symbols.every((card) => card.matched)) {
      runtime.addScore(runtime.points * 2);
      symbols.forEach((card) => { card.matched = false; card.open = false; });
      shuffleArray(symbols);
    }
  });
}

function drawMemoryCards(ctx, symbols, ox, oy, cardW, cardH, gap, cols) {
  symbols.forEach((card, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = ox + col * (cardW + gap);
    const y = oy + row * (cardH + gap);
    ctx.fillStyle = card.matched ? "#052a6b" : (card.open ? "#f2b84b" : "#182d45");
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = "#7cfbff";
    ctx.strokeRect(x, y, cardW, cardH);
    ctx.fillStyle = card.open || card.matched ? "#07111f" : "#7cfbff";
    ctx.font = "900 32px monospace";
    ctx.fillText(card.open || card.matched ? card.symbol : "?", x + cardW / 2 - 10, y + cardH / 2 + 11);
  });
}

function shuffleArray(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function cardAt(pos, ox, oy, cardW, cardH, gap, cols, cards) {
  return cards.find((card, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = ox + col * (cardW + gap);
    const y = oy + row * (cardH + gap);
    return pos.x >= x && pos.x <= x + cardW && pos.y >= y && pos.y <= y + cardH;
  });
}

function startFastTap(runtime) {
  const { ctx, width, height } = runtime;
  let target = fastTapTarget(width, height, runtime.config);
  let age = 0;
  let dead = false;
  runtime.onPointerDown = (pos) => {
    if (dead) return;
    const hit = Math.hypot(pos.x - target.x, pos.y - target.y) <= target.r + 10;
    if (hit) {
      runtime.addScore(runtime.points);
      target = fastTapTarget(width, height, runtime.config);
      age = 0;
    } else {
      runtime.damage(1);
      if (runtime.lives <= 0) dead = true;
    }
  };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "TAP RAPIDO");
      drawFastTapTarget(ctx, target, age);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    age += dt;
    if (age > target.ttl) {
      runtime.damage(1);
      if (runtime.lives <= 0) dead = true;
      target = fastTapTarget(width, height, runtime.config);
      age = 0;
    }
    drawRetroBackground(ctx, width, height, "TAP RAPIDO");
    drawFastTapTarget(ctx, target, age);
  });
}

function drawFastTapTarget(ctx, target, age) {
  const pulse = 1 + Math.sin(Date.now() / 80) * 0.08;
  ctx.fillStyle = "#ff5c8a";
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f2b84b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - age / target.ttl));
  ctx.stroke();
}

function fastTapTarget(width, height, config = {}) {
  const minSize = boundedGameNumber(config.target_min_size, 18, 12, 32);
  const maxSize = Math.max(minSize, boundedGameNumber(config.target_max_size, 32, 20, 48));
  return {
    x: 48 + Math.random() * (width - 96),
    y: 70 + Math.random() * (height - 120),
    r: minSize + Math.random() * (maxSize - minSize),
    ttl: boundedGameNumber(config.target_ttl_ms, 1050, 450, 1800) / 1000,
  };
}

function startMiniMaze(runtime) {
  const { ctx, width, height } = runtime;
  const playerSpeed = boundedGameNumber(runtime.config.player_speed, 180, 100, 280);
  const goalMultiplier = boundedGameInteger(runtime.config.goal_points_multiplier, 3, 1, 6);
  const difficulty = String(runtime.config.maze_difficulty || "medium");
  const start = { x: 48, y: height - 48 };
  const goal = { x: width - 52, y: 58, r: 22 };
  const player = { ...start, r: 12 };
  const baseWalls = [
    { x: 94, y: 78, w: 28, h: 258 },
    { x: 180, y: 52, w: 28, h: 250 },
    { x: 266, y: 132, w: 28, h: 250 },
    { x: 352, y: 52, w: 28, h: 250 },
    { x: 438, y: 132, w: 28, h: 250 },
    { x: 524, y: 52, w: 28, h: 250 },
    { x: 116, y: 78, w: 92, h: 24 },
    { x: 290, y: 356, w: 176, h: 24 },
    { x: 552, y: 132, w: 94, h: 24 },
  ];
  const wallScale = difficulty === "easy" ? 0.72 : difficulty === "hard" ? 1.22 : 1;
  const walls = baseWalls.map((wall) => ({ ...wall, w: Math.max(18, Math.round(wall.w * wallScale)) }));
  let target = { x: player.x, y: player.y };
  let dead = false;
  runtime.onPointerDown = (pos) => { target = pos; };
  runtime.onPointerMove = (pos) => { target = pos; };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "MINI LABERINTO");
      drawMazeObjects(ctx, walls, goal, player);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    if (runtime.keys.left) target.x = player.x - 40;
    if (runtime.keys.right) target.x = player.x + 40;
    if (runtime.keys.up) target.y = player.y - 40;
    if (runtime.keys.down) target.y = player.y + 40;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    const next = {
      x: player.x + (dx / distance) * Math.min(distance, playerSpeed * dt),
      y: player.y + (dy / distance) * Math.min(distance, playerSpeed * dt),
      r: player.r,
    };
    const hitWall = walls.some((wall) => circleRectHit(next, wall));
    if (hitWall || next.x < 16 || next.y < 44 || next.x > width - 16 || next.y > height - 16) {
      runtime.damage(1);
      player.x = start.x;
      player.y = start.y;
      target = { x: player.x, y: player.y };
      if (runtime.lives <= 0) dead = true;
    } else {
      player.x = next.x;
      player.y = next.y;
    }
    if (Math.hypot(player.x - goal.x, player.y - goal.y) < goal.r + player.r) {
      runtime.addScore(runtime.points * goalMultiplier);
      player.x = start.x;
      player.y = start.y;
      target = { x: player.x, y: player.y };
    }
    drawRetroBackground(ctx, width, height, "MINI LABERINTO");
    drawMazeObjects(ctx, walls, goal, player);
  });
}

function drawMazeObjects(ctx, walls, goal, player) {
  ctx.fillStyle = "#ff5c8a";
  walls.forEach((wall) => ctx.fillRect(wall.x, wall.y, wall.w, wall.h));
  ctx.fillStyle = "#00bfe5";
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7cfbff";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
  ctx.fill();
}

function drawWhackPreview(canvas, config = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const grid = buildWhackGrid(canvas.width, canvas.height, config);
  const target = { index: Math.floor(grid.length / 2), kind: "mole", good: true, ttl: 1.4 };
  drawWhackScene(ctx, canvas.width, canvas.height, grid, target, 0.55, 0, { text: "Toca el topo cuando aparezca", tone: "info", age: 0 }, null, [], 0);
}

function startWhackAMole(runtime) {
  const { ctx, width, height } = runtime;
  const grid = buildWhackGrid(width, height, runtime.config);
  let target = createWhackTarget(grid, runtime.config, { elapsed: 0 });
  let age = 0;
  let combo = 0;
  let bestCombo = 0;
  let hits = 0;
  let misses = 0;
  let traps = 0;
  let dead = false;
  let feedback = { text: "¡Prepárate!", tone: "info", age: 0 };
  let hammer = null;
  const particles = [];
  const comboBonus = boundedGameNumber(runtime.config.combo_bonus, 10, 0, 50);
  const scoreValue = document.getElementById("scoreValue");
  const objectiveValue = document.getElementById("gameObjectiveValue");

  const updateHud = () => {
    if (scoreValue) scoreValue.textContent = `Puntos: ${runtime.score}`;
    if (objectiveValue) objectiveValue.textContent = combo > 1 ? `Racha x${combo} · ${hits} aciertos` : `${hits} aciertos · récord x${bestCombo}`;
  };
  const nextTarget = (elapsed) => {
    target = createWhackTarget(grid, runtime.config, { lastIndex: target?.index, elapsed, combo });
    age = 0;
  };
  const burst = (hole, tone) => {
    for (let index = 0; index < 10; index += 1) {
      const angle = (Math.PI * 2 * index) / 10 + Math.random() * 0.35;
      particles.push({
        x: hole.x,
        y: hole.y - 28,
        vx: Math.cos(angle) * (55 + Math.random() * 85),
        vy: Math.sin(angle) * (55 + Math.random() * 85) - 35,
        age: 0,
        ttl: 0.46 + Math.random() * 0.2,
        tone,
      });
    }
  };

  runtime.onPointerDown = (pos) => {
    if (dead) return;
    const visible = whackTargetVisibility(target, age);
    const targetHole = grid[target.index];
    const targetY = targetHole.y + 13 - visible * (targetHole.r + 30);
    const hitTarget = visible >= 0.3 && Math.hypot(pos.x - targetHole.x, pos.y - targetY) <= targetHole.r * 1.18;
    hammer = { x: pos.x, y: pos.y, age: 0 };
    if (!hitTarget) {
      misses += 1;
      runtime.addScore(-Math.ceil(runtime.penalty / 2));
      combo = 0;
      feedback = { text: "¡Ese hueco estaba vacío!", tone: "miss", age: 0 };
    } else if (target.kind !== "trap") {
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      hits += 1;
      const multiplier = target.kind === "gold" ? 2 : 1;
      const earned = runtime.points * multiplier + Math.min(combo - 1, 8) * comboBonus;
      runtime.addScore(earned);
      feedback = { text: target.kind === "gold" ? `¡Dorado! +${earned}` : combo >= 3 ? `¡Racha x${combo}! +${earned}` : `¡Bien! +${earned}`, tone: target.kind, age: 0 };
      burst(grid[target.index], target.kind);
      nextTarget((Date.now() - runtime.startedAt) / 1000);
    } else {
      traps += 1;
      runtime.damage(1);
      combo = 0;
      feedback = { text: "¡Era una trampa!", tone: "trap", age: 0 };
      burst(grid[target.index], "trap");
      nextTarget((Date.now() - runtime.startedAt) / 1000);
    }
    updateHud();
    if (runtime.lives <= 0) dead = true;
  };

  runtime.setScore(0);
  updateHud();
  runtime.loop((dt, elapsed, remaining) => {
    feedback.age += dt;
    if (hammer) {
      hammer.age += dt;
      if (hammer.age > 0.28) hammer = null;
    }
    particles.forEach((particle) => {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 250 * dt;
    });
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      if (particles[index].age >= particles[index].ttl) particles.splice(index, 1);
    }
    runtime.completionPayload = {
      metadata: {
        game_stats: {
          game: "WHACK_A_MOLE",
          hits,
          misses,
          traps,
          best_combo: bestCombo,
          accuracy_percent: Math.round((hits / Math.max(1, hits + misses + traps)) * 100),
        },
      },
    };
    if (dead) {
      drawWhackScene(ctx, width, height, grid, target, age, combo, feedback, hammer, particles, elapsed);
      drawGameOver(ctx, width, height, `FIN · ${hits} ACIERTOS`);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    age += dt;
    if (age > target.ttl) {
      if (target.kind !== "trap") {
        misses += 1;
        combo = 0;
        feedback = { text: target.kind === "gold" ? "¡Se escapó el dorado!" : "¡Se escapó!", tone: "miss", age: 0 };
      }
      nextTarget(elapsed);
      updateHud();
    }
    drawWhackScene(ctx, width, height, grid, target, age, combo, feedback, hammer, particles, elapsed);
    if (remaining <= 0 && objectiveValue) objectiveValue.textContent = `${hits} aciertos · mejor racha x${bestCombo}`;
  });
}

function buildWhackGrid(width, height, config = {}) {
  const holes = [];
  const rows = boundedGameInteger(config.hole_rows, 3, 2, 4);
  const cols = boundedGameInteger(config.hole_cols, 3, 2, 4);
  const xGap = Math.min(170, (width - 120) / Math.max(1, cols - 1));
  const yGap = Math.min(88, (height - 166) / Math.max(1, rows - 1));
  const startX = width / 2 - ((cols - 1) * xGap) / 2;
  const startY = 118;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      holes.push({ x: startX + col * xGap, y: startY + row * yGap, r: rows > 3 || cols > 3 ? 27 : 33 });
    }
  }
  return holes;
}

function createWhackTarget(grid, config = {}, state = {}) {
  let index = Math.floor(Math.random() * grid.length);
  if (grid.length > 1 && index === state.lastIndex) index = (index + 1 + Math.floor(Math.random() * (grid.length - 1))) % grid.length;
  const badRate = boundedGameNumber(config.bad_target_rate, 14, 0, 45) / 100;
  const goldRate = boundedGameNumber(config.golden_target_rate, 12, 0, 35) / 100;
  const roll = Math.random();
  const kind = roll < badRate ? "trap" : roll < badRate + goldRate ? "gold" : "mole";
  const difficulty = String(config.whack_difficulty || "dynamic");
  const difficultyFactor = difficulty === "relaxed" ? 0.82 : difficulty === "fast" ? 1.18 : 1;
  const ramp = 1 + Math.min(0.42, Number(state.elapsed || 0) * 0.014 + Number(state.combo || 0) * 0.012);
  const baseTtl = boundedGameNumber(config.target_ttl_ms, 1100, 550, 1800) / 1000;
  return {
    index,
    kind,
    good: kind !== "trap",
    ttl: Math.max(0.46, baseTtl / (difficultyFactor * ramp)),
  };
}

function whackTargetVisibility(target, age) {
  if (!target) return 0;
  const rise = Math.min(1, age / 0.14);
  const hide = Math.min(1, Math.max(0, target.ttl - age) / 0.14);
  return Math.max(0, Math.min(rise, hide));
}

function drawWhackScene(ctx, width, height, grid, target, age, combo, feedback, hammer, particles, elapsed) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#bcecff");
  sky.addColorStop(0.44, "#e9fbff");
  sky.addColorStop(0.45, "#8ed36d");
  sky.addColorStop(1, "#3e8f52");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,.72)";
  [[92, 58, 54], [590, 72, 66]].forEach(([x, y, size]) => {
    ctx.beginPath();
    ctx.arc(x, y, size * 0.34, 0, Math.PI * 2);
    ctx.arc(x + size * 0.34, y - 8, size * 0.42, 0, Math.PI * 2);
    ctx.arc(x + size * 0.72, y, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "rgba(4, 58, 45, .78)";
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(width / 2 - 150, 16, 300, 52, 18);
  else ctx.rect(width / 2 - 150, 16, 300, 52);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "900 21px Inter, sans-serif";
  ctx.fillText("GOLPEA EL TOPO", width / 2, 49);
  ctx.textAlign = "left";
  drawWhackGrid(ctx, grid, target, age, combo);
  drawWhackParticles(ctx, particles);
  if (hammer) drawWhackHammer(ctx, hammer);
  if (feedback?.text && feedback.age < 0.9) {
    const alpha = Math.max(0, 1 - Math.max(0, feedback.age - 0.55) / 0.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = feedback.tone === "trap" || feedback.tone === "miss" ? "#8b173d" : feedback.tone === "gold" ? "#7a4b00" : "#064f43";
    ctx.font = "900 18px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(feedback.text, width / 2, height - 18 - Math.min(16, feedback.age * 22));
    ctx.restore();
  }
  ctx.fillStyle = "rgba(255,255,255,.7)";
  ctx.font = "700 11px Inter, sans-serif";
  ctx.fillText(`Ritmo ${elapsed < 8 ? "inicial" : elapsed < 18 ? "activo" : "máximo"}`, 16, height - 18);
}

function drawWhackGrid(ctx, grid, target, age, combo) {
  grid.forEach((hole, index) => {
    ctx.fillStyle = "rgba(19, 74, 45, .25)";
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y + 19, hole.r + 24, hole.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#54341f";
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y + 13, hole.r + 16, hole.r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7f5633";
    ctx.lineWidth = 5;
    ctx.stroke();
    if (index !== target.index) return;
    const visibility = whackTargetVisibility(target, age);
    const headY = hole.y + 13 - visibility * (hole.r + 30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(hole.x - hole.r - 12, hole.y - hole.r - 35, hole.r * 2 + 24, hole.r * 2 + 49);
    ctx.clip();
    if (target.kind === "trap") drawWhackTrap(ctx, hole.x, headY, hole.r, visibility);
    else drawWhackMole(ctx, hole.x, headY, hole.r, target.kind === "gold", visibility);
    ctx.restore();
  });
  if (combo > 1) {
    ctx.fillStyle = "#064f43";
    ctx.font = "900 16px Inter, sans-serif";
    ctx.fillText(`RACHA ×${combo}`, 18, 94);
  }
}

function drawWhackMole(ctx, x, y, radius, golden, visibility) {
  const body = golden ? "#f1b93f" : "#8a5938";
  const light = golden ? "#ffe59a" : "#d6a174";
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x - radius * 0.62, y - radius * 0.5, radius * 0.34, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.62, y - radius * 0.5, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y, radius * 0.94, radius * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.2, radius * 0.48, radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#10201d";
  ctx.beginPath();
  ctx.arc(x - radius * 0.34, y - radius * 0.2, 4.5, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.34, y - radius * 0.2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#43251d";
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.05, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#43251d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + radius * 0.22, 9, 0.12, Math.PI - 0.12);
  ctx.stroke();
  if (golden && visibility > 0.62) {
    ctx.fillStyle = "#fff4b8";
    ctx.font = "900 18px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★", x, y - radius - 9);
    ctx.textAlign = "left";
  }
}

function drawWhackTrap(ctx, x, y, radius) {
  ctx.fillStyle = "#d82f56";
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.38, y - radius * 0.38);
  ctx.lineTo(x + radius * 0.38, y + radius * 0.38);
  ctx.moveTo(x + radius * 0.38, y - radius * 0.38);
  ctx.lineTo(x - radius * 0.38, y + radius * 0.38);
  ctx.stroke();
}

function drawWhackHammer(ctx, hammer) {
  ctx.save();
  ctx.translate(hammer.x + 9, hammer.y - 12);
  ctx.rotate(-0.65 + Math.min(1, hammer.age / 0.12) * 0.78);
  ctx.globalAlpha = Math.max(0, 1 - hammer.age / 0.3);
  ctx.fillStyle = "#704124";
  ctx.fillRect(-4, -4, 9, 48);
  ctx.fillStyle = "#17334a";
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-25, -17, 50, 26, 7);
  else ctx.rect(-25, -17, 50, 26);
  ctx.fill();
  ctx.restore();
}

function drawWhackParticles(ctx, particles) {
  particles.forEach((particle) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.ttl);
    ctx.fillStyle = particle.tone === "trap" ? "#d82f56" : particle.tone === "gold" ? "#ffd75e" : "#ffffff";
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.tone === "gold" ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawFruitBasketPreview(canvas, config = {}) {
  if (!canvas) return;
  const basketWidth = boundedGameNumber(config.basket_width, 104, 72, 150);
  const basket = { x: canvas.width / 2 - basketWidth / 2, y: canvas.height - 56, w: basketWidth, h: 32 };
  const fruits = [
    { x: canvas.width * 0.34, y: 150, r: 17, good: true, kind: "apple", rotation: 0.2 },
    { x: canvas.width * 0.66, y: 102, r: 18, good: false, kind: "rotten", rotation: -0.2 },
  ];
  drawFruitBasketScene(canvas.getContext("2d"), canvas.width, canvas.height, basket, fruits, { text: "Mueve la canasta de lado a lado", tone: "good", age: 0 }, [], 0);
}

function startDodgeRunner(runtime) {
  const { ctx, width, height } = runtime;
  const basketSpeed = boundedGameNumber(runtime.config.basket_speed ?? runtime.config.player_speed, 390, 180, 620);
  const spawnBase = boundedGameNumber(runtime.config.fruit_spawn_ms ?? runtime.config.runner_spawn_ms, 620, 260, 1100) / 1000;
  const basketWidth = boundedGameNumber(runtime.config.basket_width, 104, 72, 150);
  const basket = { x: width / 2 - basketWidth / 2, y: height - 56, w: basketWidth, h: 32, targetX: width / 2 };
  const fruits = [];
  const splashes = [];
  let spawn = 0.45;
  let goodCaught = 0;
  let badCaught = 0;
  let missedGood = 0;
  let dead = false;
  let feedback = { text: "¡Canasta lista!", tone: "good", age: 0 };
  const scoreValue = document.getElementById("scoreValue");
  const objectiveValue = document.getElementById("gameObjectiveValue");

  const updateHud = () => {
    if (scoreValue) scoreValue.textContent = `Puntos: ${runtime.score}`;
    if (objectiveValue) objectiveValue.textContent = `${goodCaught} frutas frescas`;
  };
  const aimBasket = (pos) => {
    basket.targetX = Math.max(basket.w / 2, Math.min(width - basket.w / 2, pos.x));
  };
  runtime.onPointerDown = aimBasket;
  runtime.onPointerMove = aimBasket;
  runtime.onControl = (key) => {
    if (key === "left") basket.targetX = Math.max(basket.w / 2, basket.targetX - basket.w * 0.8);
    if (key === "right") basket.targetX = Math.min(width - basket.w / 2, basket.targetX + basket.w * 0.8);
  };
  runtime.setScore(0);
  updateHud();
  runtime.loop((dt, elapsed) => {
    feedback.age += dt;
    if (dead) {
      drawFruitBasketScene(ctx, width, height, basket, fruits, feedback, splashes, elapsed);
      drawGameOver(ctx, width, height, `FIN · ${goodCaught} FRUTAS`);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    if (runtime.keys.left) basket.targetX -= basketSpeed * dt;
    if (runtime.keys.right) basket.targetX += basketSpeed * dt;
    basket.targetX = Math.max(basket.w / 2, Math.min(width - basket.w / 2, basket.targetX));
    const basketCenter = basket.x + basket.w / 2;
    const step = Math.max(-basketSpeed * dt, Math.min(basketSpeed * dt, basket.targetX - basketCenter));
    basket.x = Math.max(0, Math.min(width - basket.w, basket.x + step));

    spawn -= dt;
    if (spawn <= 0) {
      fruits.push(createFallingFruit(width, elapsed, runtime.config));
      spawn = Math.max(0.26, spawnBase - Math.min(0.22, elapsed * 0.008));
    }
    for (let index = fruits.length - 1; index >= 0; index -= 1) {
      const fruit = fruits[index];
      fruit.y += fruit.vy * dt;
      fruit.x += Math.sin(elapsed * fruit.swaySpeed + fruit.phase) * fruit.sway * dt;
      fruit.rotation += fruit.spin * dt;
      const caught = fruit.y + fruit.r >= basket.y
        && fruit.y - fruit.r <= basket.y + basket.h
        && fruit.x >= basket.x - fruit.r * 0.35
        && fruit.x <= basket.x + basket.w + fruit.r * 0.35;
      if (caught) {
        if (fruit.good) {
          goodCaught += 1;
          runtime.addScore(runtime.points);
          feedback = { text: `¡Fruta fresca! +${runtime.points}`, tone: "good", age: 0 };
          splashes.push({ x: fruit.x, y: basket.y, text: `+${runtime.points}`, tone: "good", age: 0 });
        } else {
          badCaught += 1;
          runtime.setLives(runtime.lives - 1);
          runtime.addScore(-runtime.penalty);
          feedback = { text: "¡Fruta dañada! -1 vida", tone: "bad", age: 0 };
          splashes.push({ x: fruit.x, y: basket.y, text: "-1 VIDA", tone: "bad", age: 0 });
          if (runtime.lives <= 0) dead = true;
        }
        fruits.splice(index, 1);
        updateHud();
      } else if (fruit.y - fruit.r > height) {
        if (fruit.good) missedGood += 1;
        fruits.splice(index, 1);
      }
    }
    splashes.forEach((splash) => { splash.age += dt; });
    for (let index = splashes.length - 1; index >= 0; index -= 1) {
      if (splashes[index].age > 0.85) splashes.splice(index, 1);
    }
    runtime.completionPayload = {
      metadata: {
        game_stats: {
          game: "DODGE_RUNNER",
          good_fruits_caught: goodCaught,
          bad_fruits_caught: badCaught,
          good_fruits_missed: missedGood,
        },
      },
    };
    drawFruitBasketScene(ctx, width, height, basket, fruits, feedback, splashes, elapsed);
  });
}

function createFallingFruit(width, elapsed, config = {}) {
  const badRate = boundedGameNumber(config.bad_fruit_rate ?? config.bad_item_rate, 22, 0, 55) / 100;
  const goodKinds = ["apple", "orange", "pear", "berry"];
  const good = Math.random() >= badRate;
  const baseSpeed = boundedGameNumber(config.fruit_fall_speed ?? config.runner_item_speed, 145, 75, 300);
  return {
    x: 34 + Math.random() * (width - 68),
    y: -24,
    r: 16 + Math.random() * 4,
    vy: baseSpeed + Math.random() * 52 + Math.min(105, elapsed * 3.6),
    good,
    kind: good ? goodKinds[Math.floor(Math.random() * goodKinds.length)] : "rotten",
    phase: Math.random() * Math.PI * 2,
    sway: 5 + Math.random() * 13,
    swaySpeed: 1.1 + Math.random() * 1.8,
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.4,
  };
}

function drawFruitBasketScene(ctx, width, height, basket, fruits, feedback, splashes, elapsed) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#c7efff");
  sky.addColorStop(0.64, "#f5fbdf");
  sky.addColorStop(0.65, "#86c85c");
  sky.addColorStop(1, "#397b45");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  drawFruitOrchard(ctx, width, height, elapsed);
  fruits.forEach((fruit) => drawFruit(ctx, fruit));
  drawFruitBasket(ctx, basket);
  splashes.forEach((splash) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - splash.age / 0.85);
    ctx.fillStyle = splash.tone === "bad" ? "#a7193f" : "#12633f";
    ctx.font = "900 17px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(splash.text, splash.x, splash.y - 18 - splash.age * 28);
    ctx.restore();
  });
  if (feedback?.text && feedback.age < 1) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, feedback.age - 0.65) / 0.35);
    ctx.fillStyle = feedback.tone === "bad" ? "#a7193f" : "#115a3b";
    ctx.font = "900 18px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(feedback.text, width / 2, 38);
    ctx.restore();
  }
}

function drawFruitOrchard(ctx, width, height, elapsed) {
  ctx.fillStyle = "rgba(255,255,255,.7)";
  ctx.beginPath();
  ctx.arc(92, 58, 30, 0, Math.PI * 2);
  ctx.arc(122, 50, 38, 0, Math.PI * 2);
  ctx.arc(158, 60, 27, 0, Math.PI * 2);
  ctx.fill();
  [54, width - 62].forEach((x, index) => {
    ctx.fillStyle = "#6e4526";
    ctx.fillRect(x - 10, 130, 20, height - 130);
    ctx.fillStyle = index ? "#2d7744" : "#378b4b";
    ctx.beginPath();
    ctx.arc(x, 118, 58, 0, Math.PI * 2);
    ctx.arc(x + (index ? -28 : 28), 142, 42, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "rgba(255,255,255,.5)";
  ctx.font = "800 11px Inter, sans-serif";
  ctx.fillText(elapsed < 10 ? "COSECHA EN CURSO" : "¡SIGUE MOVIENDO LA CANASTA!", 16, height - 14);
}

function drawFruit(ctx, fruit) {
  ctx.save();
  ctx.translate(fruit.x, fruit.y);
  ctx.rotate(fruit.rotation || 0);
  const colors = { apple: "#ef3d4f", orange: "#f29d22", pear: "#c7d94e", berry: "#7951c7", rotten: "#72523b" };
  ctx.fillStyle = colors[fruit.kind] || colors.apple;
  ctx.beginPath();
  if (fruit.kind === "pear") ctx.ellipse(0, 3, fruit.r * 0.72, fruit.r, 0, 0, Math.PI * 2);
  else ctx.arc(0, 2, fruit.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(73,40,24,.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "#624025";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -fruit.r + 3);
  ctx.lineTo(3, -fruit.r - 8);
  ctx.stroke();
  ctx.fillStyle = "#3d8a43";
  ctx.beginPath();
  ctx.ellipse(9, -fruit.r + 1, 8, 4, -0.45, 0, Math.PI * 2);
  ctx.fill();
  if (!fruit.good) {
    ctx.strokeStyle = "#f8e8d0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(7, 8);
    ctx.moveTo(7, -4);
    ctx.lineTo(-7, 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFruitBasket(ctx, basket) {
  ctx.fillStyle = "rgba(19, 54, 34, .2)";
  ctx.beginPath();
  ctx.ellipse(basket.x + basket.w / 2, basket.y + basket.h + 7, basket.w * 0.54, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b86e31";
  ctx.beginPath();
  ctx.moveTo(basket.x, basket.y);
  ctx.lineTo(basket.x + basket.w, basket.y);
  ctx.lineTo(basket.x + basket.w - 12, basket.y + basket.h);
  ctx.lineTo(basket.x + 12, basket.y + basket.h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#70411f";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let x = basket.x + 18; x < basket.x + basket.w - 8; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, basket.y + 3);
    ctx.lineTo(x - 5, basket.y + basket.h - 3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(basket.x + basket.w / 2, basket.y + 2, basket.w * 0.35, Math.PI, 0);
  ctx.stroke();
}

function startBalloonPop(runtime) {
  const { ctx, width, height } = runtime;
  const spawnBase = boundedGameNumber(runtime.config.balloon_spawn_ms, 460, 160, 900) / 1000;
  const streakBonusStep = Math.ceil(boundedGameNumber(runtime.config.streak_bonus, 24, 0, 30) / 6);
  const balloons = [];
  let spawn = 0;
  let streak = 0;
  let dead = false;
  runtime.onPointerDown = (pos) => {
    if (dead) return;
    const index = balloons.findIndex((balloon) => Math.hypot(pos.x - balloon.x, pos.y - balloon.y) <= balloon.r + 8);
    if (index < 0) {
      runtime.damage(1);
      streak = 0;
    } else {
      const balloon = balloons[index];
      if (balloon.bad) {
        runtime.damage(2);
        streak = 0;
      } else {
        streak += 1;
        runtime.addScore(runtime.points * balloon.scale + Math.min(streak, 6) * streakBonusStep);
      }
      balloons.splice(index, 1);
    }
    if (runtime.lives <= 0) dead = true;
  };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "GLOBOS");
      drawBalloons(ctx, balloons, streak);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    spawn -= dt;
    if (spawn <= 0) {
      balloons.push(createBalloon(width, height, elapsed, runtime.config));
      spawn = Math.max(0.16, spawnBase - elapsed * 0.008);
    }
    for (let i = balloons.length - 1; i >= 0; i -= 1) {
      const balloon = balloons[i];
      balloon.y -= balloon.vy * dt;
      balloon.x += Math.sin(elapsed * balloon.swaySpeed + balloon.phase) * balloon.sway * dt;
      if (balloon.y < 40) {
        if (!balloon.bad) {
          runtime.damage(1);
          streak = 0;
        }
        balloons.splice(i, 1);
        if (runtime.lives <= 0) dead = true;
      }
    }
    drawRetroBackground(ctx, width, height, "GLOBOS");
    drawBalloons(ctx, balloons, streak);
  });
}

function createBalloon(width, height, elapsed, config = {}) {
  const bad = Math.random() < Math.min(0.55, boundedGameNumber(config.bad_balloon_rate, 16, 0, 45) / 100 + elapsed * 0.006);
  const scale = Math.random() > 0.78 ? 2 : 1;
  const baseSpeed = boundedGameNumber(config.balloon_speed, 95, 60, 240);
  return {
    x: 38 + Math.random() * (width - 76),
    y: height - 28,
    r: scale > 1 ? 18 : 14,
    vy: baseSpeed + Math.random() * 70 + Math.min(90, elapsed * 3),
    bad,
    scale,
    phase: Math.random() * Math.PI * 2,
    sway: 18 + Math.random() * 34,
    swaySpeed: 1.3 + Math.random() * 2.1,
  };
}

function drawBalloons(ctx, balloons, streak) {
  balloons.forEach((balloon) => {
    ctx.fillStyle = balloon.bad ? "#ff5c8a" : (balloon.scale > 1 ? "#00bfe5" : "#7cfbff");
    ctx.beginPath();
    ctx.ellipse(balloon.x, balloon.y, balloon.r * 0.9, balloon.r * 1.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(234, 252, 255, .45)";
    ctx.beginPath();
    ctx.moveTo(balloon.x, balloon.y + balloon.r);
    ctx.lineTo(balloon.x + Math.sin(balloon.phase) * 8, balloon.y + balloon.r + 28);
    ctx.stroke();
    ctx.fillStyle = "#07111f";
    ctx.font = "900 12px monospace";
    ctx.fillText(balloon.bad ? "!" : (balloon.scale > 1 ? "2x" : "+"), balloon.x - 7, balloon.y + 4);
  });
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText(`RACHA ${streak}`, 18, 54);
}

function startRouletteSpin(runtime) {
  const { ctx, width, height } = runtime;
  const configuredSegments = currentActivation.reward_config?.choices
    || currentActivation.game_config?.segments
    || [];
  const palette = ["#00bfe5", "#7cfbff", "#f2b84b", "#b894ff", "#ff9a3d", "#ff5c8a", "#5ad7ff", "#eafcff"];
  const segments = (configuredSegments.length ? configuredSegments : [
    { value: "ROULETTE_1", label: "10% de descuento" },
    { value: "ROULETTE_2", label: "Regalo sorpresa" },
    { value: "ROULETTE_3", label: "2x1 seleccionado" },
    { value: "ROULETTE_4", label: "Acceso VIP" },
  ]).map((segment, index) => ({
    value: segment.value || segment.key || `ROULETTE_${index + 1}`,
    label: segment.label || segment.reward_label || `Beneficio ${index + 1}`,
    delivery_mode: segment.delivery_mode || (segment.is_winner === false ? "none" : "physical"),
    is_winner: segment.is_winner !== false && segment.reward_value?.is_winner !== false,
    color: palette[index % palette.length],
  }));
  let angle = 0;
  let speed = 10 + Math.random() * 2;
  let stopping = false;
  let completed = false;
  runtime.onPointerDown = () => {
    stopping = true;
  };
  runtime.onControl = (key) => {
    if (key === "fire") stopping = true;
  };
  let last = performance.now();
  const frame = (now) => {
    if (runtime.done || completed) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    angle += speed * dt;
    if (stopping) {
      speed = Math.max(0, speed - dt * 4.2);
      if (speed <= 0.08) {
        completed = true;
        const landed = rouletteSegmentAtPointer(segments, angle);
        const scoreValue = document.getElementById("scoreValue");
        if (scoreValue) scoreValue.textContent = `Resultado: ${landed.label}`;
        drawRetroBackground(ctx, width, height, "RULETA");
        drawRoulette(ctx, width / 2, height / 2 + 8, 132, segments, angle, true, landed);
        setProgress(1, 1);
        const winsReward = landed.delivery_mode !== "none" && landed.is_winner;
        setStatus(
          winsReward
            ? landed.delivery_mode === "digital"
              ? `Ganaste ${landed.label}. Preparando tu descarga...`
              : `Ganaste ${landed.label}. Generando tu ticket...`
            : `${landed.label}. Este segmento no genera ticket ni descarga.`,
          winsReward ? "success" : "info"
        );
        window.setTimeout(() => {
          cleanupGameState();
          completeActivation({
            selected_choice: landed.value,
            score: 1,
            duration_ms: Date.now() - runtime.startedAt,
            participant_id: participant?.id,
            game_session_token: gameSessionToken,
          });
        }, 1200);
        return;
      }
    }
    drawRetroBackground(ctx, width, height, "RULETA");
    drawRoulette(ctx, width / 2, height / 2 + 8, 132, segments, angle, stopping);
    runtime.frame = requestAnimationFrame(frame);
  };
  drawRetroBackground(ctx, width, height, "RULETA");
  drawRoulette(ctx, width / 2, height / 2 + 8, 132, segments, angle, false);
  runtime.frame = requestAnimationFrame(frame);
}

function rouletteSegmentAtPointer(segments, angle) {
  const slice = (Math.PI * 2) / segments.length;
  const pointerAngle = -Math.PI / 2;
  const normalized = ((pointerAngle - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return segments[Math.floor(normalized / slice)] || segments[0];
}

function drawRoulette(ctx, cx, cy, r, segments, angle, stopping, landed = null) {
  const slice = (Math.PI * 2) / segments.length;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, .35)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "rgba(3, 9, 18, .58)";
  ctx.beginPath();
  ctx.arc(cx, cy + 8, r + 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  segments.forEach((segment, index) => {
    const start = angle + index * slice;
    ctx.fillStyle = segment.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + slice);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(7, 17, 31, .55)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#07111f";
    ctx.font = "900 14px monospace";
    rouletteLabelLines(segment.label).forEach((line, lineIndex, lines) => {
      ctx.fillText(line, r * 0.58, (lineIndex - (lines.length - 1) / 2) * 17);
    });
    ctx.restore();
  });

  ctx.strokeStyle = "#07111f";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#eafcff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f2b84b";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = "#07111f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 18px monospace";
  ctx.fillText("SM", cx, cy);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, .45)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#ff5c8a";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 18);
  ctx.lineTo(cx - 24, cy - r - 28);
  ctx.lineTo(cx + 24, cy - r - 28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.fillStyle = "#ff5c8a";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 18);
  ctx.lineTo(cx - 24, cy - r - 28);
  ctx.lineTo(cx + 24, cy - r - 28);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();

  ctx.fillStyle = "rgba(7, 17, 31, .86)";
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(cx - 210, cy + r + 20, 420, 36, 18);
  } else {
    ctx.rect(cx - 210, cy + r + 20, 420, 36);
  }
  ctx.fill();
  ctx.fillStyle = "#eafcff";
  ctx.textAlign = "center";
  ctx.font = "800 14px monospace";
  const hint = landed ? `RESULTADO: ${landed.label}` : (stopping ? "DETENIENDO..." : "TOCA PARA DETENER");
  ctx.fillText(hint.slice(0, 52), cx, cy + r + 43);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function rouletteLabelLines(value) {
  const text = String(value || "Beneficio").trim();
  if (text.length <= 12) return [text];
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= 12) {
      current = next;
      return;
    }
    if (current) lines.push(current);
    current = word.length > 12 ? `${word.slice(0, 11)}...` : word;
  });
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function startTouchCatch(runtime) {
  const { ctx, width, height } = runtime;
  let target = touchCatchTarget(width, height, 0, runtime.config);
  let trail = [];
  let dead = false;
  runtime.onPointerDown = (pos) => catchTouchTarget(pos);
  runtime.onPointerMove = (pos) => catchTouchTarget(pos);
  function catchTouchTarget(pos) {
    if (dead) return;
    const hit = Math.hypot(pos.x - target.x, pos.y - target.y) <= target.r + 14;
    if (hit) {
      runtime.addScore(runtime.points * target.scale);
      trail.push({ x: target.x, y: target.y, ttl: 0.35 });
      target = touchCatchTarget(width, height, runtime.score, runtime.config);
    }
  }
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "TOUCH ATRAPALO");
      drawTouchCatch(ctx, target, trail);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    target.age += dt;
    target.x += target.vx * dt;
    target.y += target.vy * dt;
    if (target.x < target.r || target.x > width - target.r) target.vx *= -1;
    if (target.y < 54 + target.r || target.y > height - target.r) target.vy *= -1;
    if (target.age > target.ttl) {
      runtime.damage(1);
      target = touchCatchTarget(width, height, runtime.score, runtime.config);
      if (runtime.lives <= 0) dead = true;
    }
    trail.forEach((item) => { item.ttl -= dt; });
    trail = trail.filter((item) => item.ttl > 0);
    drawRetroBackground(ctx, width, height, "TOUCH ATRAPALO");
    drawTouchCatch(ctx, target, trail);
  });
}

function touchCatchTarget(width, height, score, config = {}) {
  const baseSpeed = boundedGameNumber(config.target_speed, 150, 60, 360);
  const fast = Math.min(180, score * 0.6);
  return {
    x: 52 + Math.random() * (width - 104),
    y: 74 + Math.random() * (height - 130),
    r: 22,
    vx: (Math.random() > 0.5 ? 1 : -1) * (baseSpeed + Math.random() * 80 + fast),
    vy: (Math.random() > 0.5 ? 1 : -1) * (baseSpeed * 0.85 + Math.random() * 70 + fast),
    ttl: boundedGameNumber(config.target_ttl_ms, 1350, 650, 2200) / 1000,
    age: 0,
    scale: Math.random() < boundedGameNumber(config.bonus_target_rate, 22, 0, 45) / 100 ? 2 : 1,
  };
}

function drawTouchCatch(ctx, target, trail) {
  trail.forEach((item) => {
    ctx.fillStyle = `rgba(87, 210, 127, ${Math.max(0, item.ttl * 2)})`;
    ctx.beginPath();
    ctx.arc(item.x, item.y, 18 + (0.35 - item.ttl) * 80, 0, Math.PI * 2);
    ctx.fill();
  });
  const pulse = 1 + Math.sin(Date.now() / 70) * 0.08;
  ctx.fillStyle = target.scale > 1 ? "#f2b84b" : "#7cfbff";
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#eafcff";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#07111f";
  ctx.font = "900 13px monospace";
  ctx.fillText(target.scale > 1 ? "2x" : "+", target.x - 8, target.y + 5);
}

function startTrueFalse(runtime) {
  const { ctx, width, height } = runtime;
  const prompts = Array.isArray(runtime.config.prompts) && runtime.config.prompts.length >= 2 ? runtime.config.prompts : [
    { text: "Un QR redimido puede medirse contra ventas", answer: true },
    { text: "Mas intentos siempre significan mas revenue", answer: false },
    { text: "Un beneficio vencido debe validarse igual", answer: false },
    { text: "Capturar telefono ayuda a controlar duplicados", answer: true },
    { text: "La redencion fisica cierra el ciclo RMS", answer: true },
    { text: "Un cliente sin datos mide igual que un lead", answer: false },
  ];
  const promptTime = boundedGameNumber(runtime.config.prompt_time_ms, 3600, 1800, 7000) / 1000;
  let prompt = randomPrompt(prompts);
  let age = 0;
  let streak = 0;
  let dead = false;
  runtime.onPointerDown = (pos) => {
    if (dead) return;
    const selected = pos.x >= width / 2;
    answerTrueFalse(selected);
  };
  runtime.onControl = (key) => {
    if (key === "left") answerTrueFalse(false);
    if (key === "right" || key === "fire") answerTrueFalse(true);
  };
  function answerTrueFalse(value) {
    if (value === prompt.answer) {
      streak += 1;
      runtime.addScore(runtime.points + Math.min(streak, 5) * 5);
    } else {
      streak = 0;
      runtime.damage(1);
      if (runtime.lives <= 0) dead = true;
    }
    prompt = randomPrompt(prompts, prompt);
    age = 0;
  }
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "FALSO VERDADERO");
      drawTrueFalse(ctx, width, height, prompt, age, streak, promptTime);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    age += dt;
    if (age > promptTime) {
      streak = 0;
      runtime.damage(1);
      prompt = randomPrompt(prompts, prompt);
      age = 0;
      if (runtime.lives <= 0) dead = true;
    }
    drawRetroBackground(ctx, width, height, "FALSO VERDADERO");
    drawTrueFalse(ctx, width, height, prompt, age, streak, promptTime);
  });
}

function randomPrompt(prompts, current = null) {
  let next;
  do {
    next = prompts[Math.floor(Math.random() * prompts.length)];
  } while (prompts.length > 1 && next === current);
  return next;
}

function drawTrueFalse(ctx, width, height, prompt, age, streak, promptTime = 3.6) {
  ctx.fillStyle = "#eafcff";
  ctx.font = "900 21px monospace";
  wrapCanvasText(ctx, prompt.text, width / 2, 122, width - 90, 26, "center");
  ctx.fillStyle = "#ff5c8a";
  ctx.fillRect(70, 214, width / 2 - 95, 104);
  ctx.fillStyle = "#00bfe5";
  ctx.fillRect(width / 2 + 25, 214, width / 2 - 95, 104);
  ctx.fillStyle = "#07111f";
  ctx.font = "900 26px monospace";
  ctx.fillText("FALSO", 145, 276);
  ctx.fillText("VERDADERO", width / 2 + 84, 276);
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText(`RACHA ${streak}`, 18, 54);
  ctx.fillRect(70, 350, Math.max(0, 1 - age / promptTime) * (width - 140), 8);
}

function startOrderOptions(runtime) {
  const { ctx, width, height } = runtime;
  const configuredSets = Array.isArray(runtime.config.sequences)
    ? runtime.config.sequences
      .filter(Array.isArray)
      .map((sequence) => sequence.map((step) => String(step || "").trim()).filter(Boolean).slice(0, 8))
      .filter((sequence) => sequence.length >= 3)
    : [];
  const sets = configuredSets.length
    ? configuredSets
    : [
    ["Entrada", "Plato fuerte", "Postre", "Cafe"],
    ["Escanear", "Jugar", "Recibir QR", "Redimir"],
    ["Prospecto", "Lead", "Cliente", "Referido"],
    ["Bajo", "Medio", "Alto", "Premium"],
  ];
  let sequence = createOrderSequence(sets);
  let step = 0;
  let dead = false;
  let completed = false;
  let mistakes = 0;
  let focusPosition = 0;
  const prompt = runtime.config.order_prompt || "Toca los pasos en el orden correcto";
  const successMessage = runtime.config.order_success_message || "¡Orden perfecto! Preparando tu beneficio.";
  const objective = document.getElementById("gameObjectiveValue");
  if (objective) objective.textContent = prompt;
  const chooseItem = (item) => {
    if (dead || completed) return;
    if (!item || item.done) return;
    if (item.index === step) {
      item.done = true;
      step += 1;
      runtime.addScore(runtime.points);
      if (step < sequence.items.length) setStatus(`Paso ${step} correcto. Continúa con el siguiente.`, "success");
      if (step >= sequence.items.length) {
        runtime.addScore(runtime.points * 2);
        completed = true;
        runtime.completionPayload = {
          answers: {
            order_completed: true,
            order_sequence: sequence.labels,
            order_mistakes: mistakes,
          },
          metadata: { order_options_completed: true, order_options_steps: sequence.labels.length },
        };
        setProgress(1, 1);
        setStatus(successMessage, "success");
        const completionTimer = window.setTimeout(() => runtime.finish(), 1200);
        runtime.timers.push(completionTimer);
      }
    } else {
      mistakes += 1;
      runtime.damage(1);
      setStatus("Ese no es el siguiente paso. Intenta nuevamente.", "error");
      if (runtime.lives <= 0) dead = true;
    }
  };
  runtime.onPointerDown = (pos) => {
    const position = sequence.items.findIndex((entry) => pos.x >= entry.x && pos.x <= entry.x + entry.w && pos.y >= entry.y && pos.y <= entry.y + entry.h);
    if (position < 0) return;
    focusPosition = position;
    chooseItem(sequence.items[position]);
  };
  runtime.onControl = (key) => {
    if (dead || completed) return;
    if (["left", "up"].includes(key)) focusPosition = (focusPosition - 1 + sequence.items.length) % sequence.items.length;
    if (["right", "down"].includes(key)) focusPosition = (focusPosition + 1) % sequence.items.length;
    if (key === "fire") chooseItem(sequence.items[focusPosition]);
  };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "ORDEN CORRECTO");
      drawOrderSequence(ctx, sequence, step, focusPosition);
      drawGameOver(ctx, width, height);
      setStatus("Se terminaron los intentos. Registraremos el resultado sin generar el beneficio.", "error");
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    drawRetroBackground(ctx, width, height, "ORDEN CORRECTO");
    drawOrderSequence(ctx, sequence, step, focusPosition);
    if (completed) drawOrderSuccess(ctx, width, height);
  });
}

function createOrderSequence(sets) {
  const source = sets[Math.floor(Math.random() * sets.length)].slice(0, 8);
  const shuffled = shuffleArray(source.map((label, index) => ({ label, index })));
  const columns = source.length <= 4 ? 1 : 2;
  const w = columns === 1 ? 480 : 286;
  const h = 52;
  return {
    labels: source,
    items: shuffled.map((item, pos) => ({
      ...item,
      x: columns === 1 ? 120 : 58 + (pos % 2) * 318,
      y: 96 + Math.floor(pos / columns) * 68,
      w,
      h,
      done: false,
    })),
  };
}

function drawOrderSequence(ctx, sequence, step, focusPosition = -1) {
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText(step < sequence.labels.length ? `PASO ${step + 1} DE ${sequence.labels.length}` : "SECUENCIA COMPLETA", 18, 54);
  sequence.items.forEach((item, position) => {
    ctx.fillStyle = item.done ? "#052a6b" : "#182d45";
    ctx.fillRect(item.x, item.y, item.w, item.h);
    ctx.strokeStyle = position === focusPosition ? "#f2b84b" : "#7cfbff";
    ctx.lineWidth = 3;
    ctx.strokeRect(item.x, item.y, item.w, item.h);
    ctx.fillStyle = item.done ? "#00bfe5" : "#eafcff";
    ctx.font = "900 15px monospace";
    wrapCanvasText(ctx, item.label, item.x + item.w / 2, item.y + 23, item.w - 24, 17, "center");
  });
}

function startConnectors(runtime) {
  const { ctx, width, height } = runtime;
  const pairs = connectorPairsFromConfig(runtime.config);
  let board = createConnectorBoard(pairs, width, height);
  let selected = null;
  let dead = false;
  let completed = false;
  runtime.onPointerDown = (pos) => {
    if (dead || completed) return;
    const left = board.left.find((item) => pointInConnector(pos, item));
    const right = board.right.find((item) => pointInConnector(pos, item));
    if (left && !left.done) {
      selected = left;
      return;
    }
    if (!right || right.done || !selected) return;
    if (selected.key === right.key) {
      selected.done = true;
      right.done = true;
      board.links.push({ from: selected, to: right });
      selected = null;
      runtime.addScore(runtime.points);
      if (board.left.every((item) => item.done)) {
        completed = true;
        runtime.setScore(Math.max(runtime.score + runtime.points * 2, runtime.minScoreForReward));
        setProgress(1, 1);
        setStatus("¡Muy bien! Todas las conexiones son correctas. Estamos preparando tu premio o descarga.", "success");
        const completionTimer = window.setTimeout(() => runtime.finish(), 1400);
        runtime.timers.push(completionTimer);
      }
    } else {
      selected = null;
      runtime.damage(1);
      if (runtime.lives <= 0) dead = true;
    }
  };
  runtime.loop((dt, elapsed) => {
    if (completed) {
      drawRetroBackground(ctx, width, height, "CONECTORES");
      drawConnectorBoard(ctx, board, null);
      drawConnectorSuccess(ctx, width, height);
      return;
    }
    if (dead) {
      drawRetroBackground(ctx, width, height, "CONECTORES");
      drawConnectorBoard(ctx, board, selected);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    drawRetroBackground(ctx, width, height, "CONECTORES");
    drawConnectorBoard(ctx, board, selected);
  });
}

function drawOrderSuccess(ctx, width, height) {
  const panelWidth = Math.min(500, width - 48);
  const panelHeight = 118;
  const x = (width - panelWidth) / 2;
  const y = (height - panelHeight) / 2;
  ctx.fillStyle = "rgba(3, 19, 35, 0.95)";
  ctx.fillRect(x, y, panelWidth, panelHeight);
  ctx.strokeStyle = "#7cfbff";
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, panelWidth, panelHeight);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2b84b";
  ctx.font = "900 26px monospace";
  ctx.fillText("¡ORDEN CORRECTO!", width / 2, y + 42);
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText("Preparando tu premio o descarga...", width / 2, y + 78);
  ctx.textAlign = "left";
}

function drawConnectorSuccess(ctx, width, height) {
  const panelWidth = Math.min(520, width - 48);
  const panelHeight = 122;
  const x = (width - panelWidth) / 2;
  const y = (height - panelHeight) / 2;
  ctx.fillStyle = "rgba(3, 19, 35, 0.94)";
  ctx.fillRect(x, y, panelWidth, panelHeight);
  ctx.strokeStyle = "#7cfbff";
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, panelWidth, panelHeight);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2b84b";
  ctx.font = "900 25px monospace";
  ctx.fillText("¡CONEXIONES CORRECTAS!", width / 2, y + 42);
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText("Preparando tu premio o descarga...", width / 2, y + 78);
  ctx.textAlign = "left";
}

function connectorPairsFromConfig(config = {}) {
  const configured = Array.isArray(config.pairs)
    ? config.pairs
      .map((pair) => [String(pair?.left ?? pair?.[0] ?? "").trim(), String(pair?.right ?? pair?.[1] ?? "").trim()])
      .filter(([left, right]) => left && right)
      .slice(0, 8)
    : [];
  const uniqueLeft = new Set(configured.map(([left]) => left.toLocaleLowerCase("es")));
  const uniqueRight = new Set(configured.map(([, right]) => right.toLocaleLowerCase("es")));
  if (configured.length >= 2 && uniqueLeft.size === configured.length && uniqueRight.size === configured.length) {
    return configured;
  }
  return [
    ["QR", "Redención"],
    ["Lead", "Contacto"],
    ["Ticket", "Beneficio"],
    ["Venta", "Ingresos"],
  ];
}

function shuffledConnectorOptions(pairs) {
  const options = shuffleArray(pairs.map((pair, index) => ({ key: index, label: pair[1] })));
  if (options.length > 1 && options.every((item, index) => item.key === index)) {
    options.push(options.shift());
  }
  return options;
}

function createConnectorBoard(pairs, width, height) {
  const rightOrder = shuffledConnectorOptions(pairs);
  const top = 62;
  const availableHeight = Math.max(210, height - top - 18);
  const gap = Math.max(6, Math.min(18, Math.floor(availableHeight / pairs.length / 4)));
  const itemHeight = Math.max(30, Math.min(46, Math.floor((availableHeight - gap * (pairs.length - 1)) / pairs.length)));
  const itemWidth = Math.max(180, Math.min(245, Math.floor(width * 0.34)));
  const leftX = 34;
  const rightX = width - itemWidth - 34;
  return {
    links: [],
    left: pairs.map((pair, index) => ({ key: index, label: pair[0], x: leftX, y: top + index * (itemHeight + gap), w: itemWidth, h: itemHeight, done: false })),
    right: rightOrder.map((item, index) => ({ ...item, x: rightX, y: top + index * (itemHeight + gap), w: itemWidth, h: itemHeight, done: false })),
  };
}

function pointInConnector(pos, item) {
  return pos.x >= item.x && pos.x <= item.x + item.w && pos.y >= item.y && pos.y <= item.y + item.h;
}

function drawConnectorBoard(ctx, board, selected) {
  board.links.forEach((link) => {
    ctx.strokeStyle = "#00bfe5";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(link.from.x + link.from.w, link.from.y + link.from.h / 2);
    ctx.lineTo(link.to.x, link.to.y + link.to.h / 2);
    ctx.stroke();
  });
  [...board.left, ...board.right].forEach((item) => {
    ctx.fillStyle = item.done ? "#052a6b" : (item === selected ? "#f2b84b" : "#182d45");
    ctx.fillRect(item.x, item.y, item.w, item.h);
    ctx.strokeStyle = item === selected ? "#fff" : "#7cfbff";
    ctx.strokeRect(item.x, item.y, item.w, item.h);
    ctx.fillStyle = item === selected ? "#07111f" : "#eafcff";
    ctx.font = `900 ${item.h <= 34 ? 12 : 15}px monospace`;
    ctx.textBaseline = "middle";
    ctx.fillText(fitConnectorLabel(ctx, item.label, item.w - 24), item.x + 12, item.y + item.h / 2);
  });
  ctx.textBaseline = "alphabetic";
}

function fitConnectorLabel(ctx, value, maxWidth) {
  const label = String(value || "");
  if (ctx.measureText(label).width <= maxWidth) return label;
  let shortened = label;
  while (shortened.length > 1 && ctx.measureText(`${shortened}…`).width > maxWidth) {
    shortened = shortened.slice(0, -1);
  }
  return `${shortened}…`;
}

function startBattleshipCoords(runtime) {
  const { ctx, width, height } = runtime;
  const board = createBattleshipBoard(currentActivation.game_config || {});
  let dead = false;
  runtime.onPointerDown = (pos) => {
    if (dead || board.completed) return;
    const cell = battleshipCellAt(pos, width, height, board.size);
    if (!cell) return;
    const key = battleshipCellKey(cell.x, cell.y);
    if (board.shots.has(key)) return;
    board.shots.add(key);
    const ship = board.cellToShip.get(key);
    if (ship) {
      ship.hits.add(key);
      runtime.addScore(runtime.points * 2);
      if (!ship.sunk && ship.hits.size >= ship.cells.length) {
        ship.sunk = true;
        runtime.addScore(runtime.points * ship.cells.length);
      }
      if (board.ships.every((item) => item.sunk)) {
        board.completed = true;
        runtime.setScore(Math.max(runtime.score + runtime.points * 3, runtime.minScoreForReward));
        drawRetroBackground(ctx, width, height, "BATALLA NAVAL");
        drawBattleshipBoard(ctx, width, height, board);
        window.setTimeout(() => runtime.finish(), 550);
      }
    } else {
      runtime.damage(1);
      if (runtime.lives <= 0) dead = true;
    }
  };
  runtime.loop((dt, elapsed) => {
    if (dead) {
      drawRetroBackground(ctx, width, height, "BATALLA NAVAL");
      drawBattleshipBoard(ctx, width, height, board);
      drawGameOver(ctx, width, height);
      if (shouldFinishAfterNoLives(runtime, elapsed)) runtime.finish();
      return;
    }
    drawRetroBackground(ctx, width, height, "BATALLA NAVAL");
    drawBattleshipBoard(ctx, width, height, board);
  });
}

function createBattleshipBoard(config = {}) {
  const normalized = normalizeBattleshipConfig(config);
  const ships = placeBattleshipFleet(normalized.size, normalized.shipLengths);
  const cellToShip = new Map();
  ships.forEach((ship) => {
    ship.cells.forEach((cell) => {
      cellToShip.set(battleshipCellKey(cell.x, cell.y), ship);
    });
  });
  return {
    size: normalized.size,
    ships,
    cellToShip,
    shots: new Set(),
    completed: false,
  };
}

function normalizeBattleshipConfig(config = {}) {
  const size = boundedGameInteger(config.grid_size, 6, 5, 8);
  const shipCount = boundedGameInteger(config.ship_count, 3, 1, 3);
  const defaults = [3, 2, 2];
  const rawLengths = Array.isArray(config.ship_lengths) ? config.ship_lengths : defaults;
  const shipLengths = rawLengths
    .slice(0, shipCount)
    .map((length, index) => boundedGameInteger(length, defaults[index] || 2, 1, Math.min(5, size - 1)));
  while (shipLengths.length < shipCount) {
    shipLengths.push(defaults[shipLengths.length] || 2);
  }
  return { size, shipLengths };
}

function boundedGameInteger(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function boundedGameNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function placeBattleshipFleet(size, shipLengths) {
  const occupied = new Set();
  return shipLengths.map((length, index) => {
    let cells = null;
    for (let attempt = 0; attempt < 160 && !cells; attempt += 1) {
      const horizontal = Math.random() > 0.5;
      const maxX = horizontal ? size - length : size - 1;
      const maxY = horizontal ? size - 1 : size - length;
      const startX = Math.floor(Math.random() * (maxX + 1));
      const startY = Math.floor(Math.random() * (maxY + 1));
      const candidate = Array.from({ length }, (_, offset) => ({
        x: startX + (horizontal ? offset : 0),
        y: startY + (horizontal ? 0 : offset),
      }));
      if (candidate.every((cell) => !occupied.has(battleshipCellKey(cell.x, cell.y)))) {
        cells = candidate;
      }
    }
    if (!cells) {
      cells = fallbackBattleshipCells(size, length, occupied);
    }
    cells.forEach((cell) => occupied.add(battleshipCellKey(cell.x, cell.y)));
    return {
      id: index + 1,
      label: `Barco ${index + 1}`,
      length,
      cells,
      hits: new Set(),
      sunk: false,
    };
  });
}

function fallbackBattleshipCells(size, length, occupied) {
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x <= size - length; x += 1) {
      const candidate = Array.from({ length }, (_, offset) => ({ x: x + offset, y }));
      if (candidate.every((cell) => !occupied.has(battleshipCellKey(cell.x, cell.y)))) {
        return candidate;
      }
    }
  }
  return [{ x: 0, y: 0 }];
}

function battleshipCellKey(x, y) {
  return `${x},${y}`;
}

function battleshipLayout(width, height, size) {
  const cell = Math.max(34, Math.min(46, Math.floor((height - 132) / size)));
  const gridWidth = size * cell;
  return {
    cell,
    ox: 64,
    oy: Math.round((height - gridWidth) / 2) + 26,
    gridWidth,
  };
}

function battleshipCellAt(pos, width, height, size) {
  const { cell, ox, oy } = battleshipLayout(width, height, size);
  const x = Math.floor((pos.x - ox) / cell);
  const y = Math.floor((pos.y - oy) / cell);
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  return { x, y };
}

function drawBattleshipBoard(ctx, width, height, board) {
  const { cell, ox, oy } = battleshipLayout(width, height, board.size);
  const sunkCount = board.ships.filter((ship) => ship.sunk).length;
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 14px monospace";
  ctx.fillText(`Hunde la flota: ${sunkCount}/${board.ships.length} barcos`, 18, 54);
  ctx.font = "900 13px monospace";
  for (let index = 0; index < board.size; index += 1) {
    ctx.fillStyle = "#7cfbff";
    ctx.fillText(String.fromCharCode(65 + index), ox + index * cell + cell / 2 - 5, oy - 10);
    ctx.fillText(String(index + 1), ox - 26, oy + index * cell + cell / 2 + 5);
  }
  for (let y = 0; y < board.size; y += 1) {
    for (let x = 0; x < board.size; x += 1) {
      const key = battleshipCellKey(x, y);
      const shot = board.shots.has(key);
      const ship = board.cellToShip.get(key);
      const hit = shot && ship;
      const miss = shot && !ship;
      const revealShip = board.completed && ship;
      ctx.fillStyle = hit ? (ship.sunk ? "#f2b84b" : "#00bfe5") : (miss ? "#ff5c8a" : (revealShip ? "#244b58" : "#12314d"));
      ctx.fillRect(ox + x * cell, oy + y * cell, cell - 3, cell - 3);
      ctx.strokeStyle = hit ? "#ffffff" : "#7cfbff";
      ctx.lineWidth = hit ? 3 : 1.5;
      ctx.strokeRect(ox + x * cell, oy + y * cell, cell - 3, cell - 3);
      ctx.fillStyle = "#eafcff";
      ctx.font = "900 12px monospace";
      const label = hit ? (ship.sunk ? `B${ship.id}` : "HIT") : (miss ? "X" : `${String.fromCharCode(65 + x)}${y + 1}`);
      ctx.fillText(label, ox + x * cell + 8, oy + y * cell + Math.round(cell * 0.6));
    }
  }
  drawBattleshipStatus(ctx, ox + board.size * cell + 42, oy, width, board);
}

function drawBattleshipStatus(ctx, x, y, width, board) {
  const panelWidth = Math.max(220, width - x - 36);
  ctx.fillStyle = "rgba(7, 17, 31, .78)";
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, panelWidth, 208, 18);
  } else {
    ctx.rect(x, y, panelWidth, 208);
  }
  ctx.fill();
  ctx.strokeStyle = "rgba(124, 251, 255, .45)";
  ctx.stroke();
  ctx.fillStyle = "#eafcff";
  ctx.font = "900 17px monospace";
  ctx.fillText("FLOTA", x + 18, y + 30);
  board.ships.forEach((ship, index) => {
    const rowY = y + 62 + index * 48;
    ctx.fillStyle = ship.sunk ? "#00bfe5" : "#eafcff";
    ctx.font = "900 14px monospace";
    ctx.fillText(`${ship.label}: ${ship.hits.size}/${ship.length}`, x + 18, rowY);
    for (let dot = 0; dot < ship.length; dot += 1) {
      ctx.fillStyle = dot < ship.hits.size ? (ship.sunk ? "#f2b84b" : "#00bfe5") : "#12314d";
      ctx.fillRect(x + 18 + dot * 22, rowY + 12, 16, 16);
      ctx.strokeStyle = "#7cfbff";
      ctx.strokeRect(x + 18 + dot * 22, rowY + 12, 16, 16);
    }
    ctx.fillStyle = ship.sunk ? "#f2b84b" : "#8eb2c7";
    ctx.font = "800 12px monospace";
    ctx.fillText(ship.sunk ? "HUNDIDO" : "BUSCANDO", x + panelWidth - 92, rowY);
  });
  ctx.fillStyle = board.completed ? "#00bfe5" : "#8eb2c7";
  ctx.font = "800 12px monospace";
  ctx.fillText(board.completed ? "FLOTA HUNDIDA" : "Los barcos estan ocultos.", x + 18, y + 190);
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, align = "left") {
  const words = String(text || "").split(/\s+/);
  let line = "";
  ctx.textAlign = align;
  words.forEach((word, index) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = test;
    }
    if (index === words.length - 1 && line) ctx.fillText(line, x, y);
  });
  ctx.textAlign = "left";
}

function cleanupGameState() {
  if (!gameState) return;
  if (gameState.frame) cancelAnimationFrame(gameState.frame);
  gameState.timers?.forEach((timer) => window.clearTimeout(timer));
  gameState.cleanupFns?.forEach((cleanup) => cleanup());
  gameState = null;
}

function finishGame(score, durationMs, completionPayload = {}) {
  cleanupGameState();
  const startButton = document.getElementById("startGameButton");
  if (startButton) startButton.textContent = "Validando score...";
  completeActivation({
    ...completionPayload,
    score,
    duration_ms: durationMs,
    participant_id: participant?.id,
    game_session_token: gameSessionToken,
  });
}

async function completeActivation(payload = {}, isCurrent = () => true) {
  if (activationStudioPreview) { window.QoriStudioPreview?.show("result"); return; }
  const button = experienceBody.querySelector(".submit-button");
  if (isTriviaExperience() && button?.disabled) return;
  const originalButtonLabel = button?.textContent;
  if (button) {
    button.disabled = true;
    button.textContent = isTriviaExperience() ? "Revisando tus respuestas…" : "Generando...";
  }
  try {
    const basePayload = participantPayload();
    const summit = currentActivation.activation_type === 'QORI_SUMMIT';
    const data = await (summit ? summitSessionApi : api)(`/api/public/activations/${encodeURIComponent(currentActivation.public_slug)}/complete`, {
      method: "POST",
      body: JSON.stringify({
        ...basePayload,
        ...payload,
        metadata: {
          ...(basePayload.metadata || {}),
          ...(payload.metadata || {}),
          source_url: window.location.href,
          user_agent: navigator.userAgent,
        },
      }),
    });
    if (!isCurrent()) return;
    experienceStage.classList.add("hidden");
    setStatus(data.message, data.rewarded ? "success" : "info");
    const personalPath = rememberPersonalInvitation(data);
    await renderResult(data, isCurrent);
    if (personalPath && isCurrent()) location.assign(personalPath);
  } catch (error) {
    if (!isCurrent()) return;
    setStatus(error.message, "error");
    if (button) {
      button.disabled = false;
      button.textContent = originalButtonLabel || "Generar mi QR";
    }
  }
}

async function renderResult(data, isCurrent = () => true) {
  const fulfillment = benefitFulfillmentFromResult(data);
  const isEcommerceReward = fulfillment.mode === "ECOMMERCE_CODE";
  const isDigitalAssetReward = fulfillment.mode === "DIGITAL_ASSET";
  const benefitUrl = !isDigitalAssetReward ? String(data.personal_invitation_url || data.benefit_url || "") : "";
  const rewardQrDataUrl = data.rewarded && !isDigitalAssetReward ? await ticketImageDataUrlForBrowser(data.qr_image_data_url) : "";
  if (!isCurrent()) return;
  window.QoriActivationDesign?.screen('result');
  const diagnostic = data.diagnostic_result;
  const scratchResult = data.scratch_result;
  const diagnosticMarkup = diagnostic ? `
    <section class="diagnostic-result-card" aria-label="Resultado del diagnóstico">
      <span>Tu puntuación</span>
      <strong class="diagnostic-score">${escapeHtml(diagnostic.score ?? data.participant?.score ?? 0)} puntos</strong>
      <h3>${escapeHtml(diagnostic.title || "Tu resultado")}</h3>
      <p>${escapeHtml(diagnostic.text || "")}</p>
    </section>
  ` : "";
  ticketResult.dataset.tone = data.rewarded || data.invitation_access ? "success" : scratchResult ? "neutral" : "error";
  if (isTriviaExperience() && !data.rewarded) ticketResult.dataset.tone = "neutral";
  ticketResult.innerHTML = data.rewarded && isDigitalAssetReward ? `
    ${diagnosticMarkup}
    <div class="result-copy">
      <span>Activo digital desbloqueado</span>
      <strong>${escapeHtml(fulfillment.asset_title || data.reward?.reward_label || "Activo digital")}</strong>
      <p>Tu archivo está listo para descargar.</p>
    </div>
    <div class="ecommerce-reward-card">
      <span>Tu descarga segura está lista</span>
      <strong>${escapeHtml(data.digital_asset?.file_name || fulfillment.asset_title || "Activo digital")}</strong>
    </div>
    <div class="ticket-actions">
      ${fulfillment.download_url ? `<a class="submit-button" href="${escapeHtml(fulfillment.download_url)}">Descargar activo</a>` : ""}
    </div>
  ` : data.rewarded && isEcommerceReward ? `
    ${diagnosticMarkup}
    <div class="result-copy">
      <span>Beneficio desbloqueado</span>
      <strong>${escapeHtml(data.reward?.reward_label || "Codigo ecommerce")}</strong>
      <p>${escapeHtml(fulfillment.instructions)}</p>
    </div>
    <div class="ecommerce-reward-card">
      <span>Codigo para usar en la tienda online</span>
      <strong>${escapeHtml(fulfillment.ecommerce_code || data.reward?.public_code || "CODIGO")}</strong>
      ${fulfillment.ecommerce_url ? `<a class="submit-button" href="${escapeHtml(fulfillment.ecommerce_url)}" target="_blank" rel="noreferrer">Ir a la tienda</a>` : ""}
    </div>
    <div class="ticket-actions">
      <button class="submit-button" type="button" id="copyEcommerceCodeButton">Copiar codigo</button>
      ${benefitUrl ? `<button class="submit-button secondary" type="button" data-copy-benefit-link>${data.invitation_access ? 'Copiar enlace de mi invitación' : 'Copiar link del beneficio'}</button>` : ""}
    </div>
  ` : data.rewarded ? `
    ${diagnosticMarkup}
    <div class="result-copy">
      <span>Beneficio generado</span>
      <strong>${escapeHtml(data.reward?.reward_label || "QR unico")}</strong>
      <p>${data.invitation_access ? "Guarda este QR como comprobante de tu invitación." : activationCollectsParticipantData() ? "Guarda este QR y preséntalo para redimir tu beneficio." : "Guarda este QR transferible. Al redimirlo no se solicitará ni cotejará una cédula; se validarán el beneficio, la vigencia y que no haya sido usado."}</p>
    </div>
    <img src="${escapeHtml(rewardQrDataUrl)}" alt="Beneficio QR" id="rewardQrImage">
    <div class="ticket-actions">
      <button class="submit-button" type="button" id="downloadRewardQrButton">Descargar QR</button>
      ${benefitUrl ? `<button class="submit-button secondary" type="button" data-copy-benefit-link>${data.invitation_access ? 'Copiar enlace de mi invitación' : 'Copiar link del beneficio'}</button>` : ""}
    </div>
  ` : data.invitation_access ? `` : scratchResult ? `
    <div class="result-copy">
      <span>Resultado del Raspa digital</span>
      <strong>${escapeHtml(scratchResult.label || "No ganaste esta vez")}</strong>
      <p>Esta casilla no genera ticket QR. Tu participacion quedo registrada.</p>
    </div>
  ` : `
    ${diagnosticMarkup}
    <div class="result-copy">
      <span>Participacion registrada</span>
      <strong>${isTriviaExperience() ? "Gracias por participar" : escapeHtml(data.participant?.score ?? "")}</strong>
      <p>${escapeHtml(data.message || "No se genero beneficio para esta participacion.")}</p>
    </div>
  `;
  if (isTriviaExperience() && data.participant?.score != null && Number.isFinite(Number(data.participant.score))) {
    const score = Number(data.participant.score);
    ticketResult.insertAdjacentHTML('afterbegin', `<div class="trivia-result-summary"><span>Trivia completada</span><strong>${escapeHtml(score)} ${score === 1 ? 'punto' : 'puntos'}</strong><p>Esta es tu puntuación final.</p></div>`);
  }
  if (data.invitation_access) {
    const access = data.invitation_access;
    const safeUrl = value => { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };
    const meeting = safeUrl(access.meeting_url), page = safeUrl(access.page_url);
    ticketResult.insertAdjacentHTML('afterbegin', `<section class="invitation-access" aria-label="Acceso al evento">
      <span class="invitation-access-kicker">Registro completado</span><h2>Tu invitación está lista</h2>
      <h3>${escapeHtml(access.title || currentActivation.title)}</h3>
      <p>${escapeHtml(formatPrivateInvitationDate(access.date))}${access.time ? ` · ${escapeHtml(access.time)} (${escapeHtml(access.timezone)})` : ''}</p>
      ${access.location ? `<p>${escapeHtml(access.location)}</p>` : ''}
      <div class="invitation-access-actions">
        ${personalInvitationPath(data.personal_invitation_url) ? `<a class="submit-button" href="${escapeHtml(data.personal_invitation_url)}">Abrir mi invitación personal</a>` : ''}
        ${meeting ? `<a class="submit-button" href="${escapeHtml(meeting)}" target="_blank" rel="noopener noreferrer">Entrar a la reunión ↗</a>` : ''}
        ${page ? `<a class="ghost-button" href="${escapeHtml(page)}" target="_blank" rel="noopener noreferrer">${escapeHtml(access.page_label || 'Ver página del evento')} ↗</a>` : ''}
      </div><p class="invitation-access-note">${meeting || page ? 'Conserva estos enlaces para el día del evento. Se abrirán en una pestaña nueva.' : 'Conserva tu invitación y revisa las indicaciones del organizador.'}</p>
    </section>`);
  }
  ticketResult.classList.remove("hidden");
  ticketResult.querySelectorAll("[data-copy-benefit-link]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard API no disponible");
        await navigator.clipboard.writeText(benefitUrl);
        setStatus("Link del beneficio copiado. Puedes enviarlo para abrir el ticket QR.", "success");
      } catch (error) {
        window.prompt("Copia el link del beneficio", benefitUrl);
      }
    });
  });
  if (data.rewarded && isEcommerceReward) {
    document.getElementById("copyEcommerceCodeButton")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard?.writeText(fulfillment.ecommerce_code || data.reward?.public_code || "");
      } catch (error) {
        console.warn("No fue posible copiar el codigo ecommerce", error);
      }
      setStatus("Codigo copiado. Usalo en el checkout de la tienda online.", "success");
    });
  } else if (data.rewarded && !isDigitalAssetReward) {
    const filename = rewardQrFilename();
    document.getElementById("downloadRewardQrButton")?.addEventListener("click", () => {
      downloadDataUrl(filename, rewardQrDataUrl);
    });
  }
  setProgress(2, 2);
  if (isTriviaExperience()) progressLabel.textContent = 'Trivia completada';
  ticketResult.scrollIntoView({ behavior: "smooth", block: "center" });
}

function rewardQrFilename() {
  return "beneficio-sales-machine-qr.png";
}

function loadImageDataUrl(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo cargar la imagen del ticket."));
    image.src = src;
  });
}

async function convertSvgDataUrlToPngDataUrl(dataUrl) {
  const image = await loadImageDataUrl(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width || 1080;
  canvas.height = image.naturalHeight || image.height || 1350;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png", 0.96);
}

async function ticketImageDataUrlForBrowser(dataUrl) {
  const value = String(dataUrl || "");
  if (!value.startsWith("data:image/svg+xml")) {
    return value;
  }
  try {
    return await convertSvgDataUrlToPngDataUrl(value);
  } catch (error) {
    console.warn("No se pudo convertir el ticket a PNG.", error);
    return value;
  }
}

async function downloadDataUrl(filename, dataUrl) {
  let finalDataUrl = dataUrl || "";
  if (String(finalDataUrl).startsWith("data:image/svg+xml")) {
    finalDataUrl = await convertSvgDataUrlToPngDataUrl(finalDataUrl);
  }
  const link = document.createElement("a");
  link.href = finalDataUrl;
  link.download = rewardQrFilename();
  document.body.appendChild(link);
  link.click();
  link.remove();
}

participantForm.addEventListener("submit", handleParticipantSubmit);
document.getElementById('summitNewSession').addEventListener('click', restartSummitSession);
document.getElementById('chaseRetrySession').addEventListener('click', () => {
  if (activationCollectsParticipantData()) resumeChaseSession().catch(error => setStatus(error.message, 'error'));
  else startGameSession();
});
if (!activationStudioPreview) loadActivation();
else window.QoriStudioPreview?.ready();

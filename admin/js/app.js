const SESSION_KEY = "market_games_admin_session_v1";
const APP_VERSION = "admin-exclusive-20261113";
const APP_VERSION_KEY = "market_games_admin_app_version";
const APP_UPDATE_NOTICE_KEY = "market_games_admin_update_notice";

const loginPanel = document.getElementById("loginPanel");
const workspace = document.getElementById("workspace");
const loginForm = document.getElementById("loginForm");
const agreementClientForm = document.getElementById("agreementClientForm");
const businessForm = document.getElementById("businessForm");
const campaignForm = document.getElementById("campaignForm");
const deliveryForm = document.getElementById("deliveryForm");
const creditForm = document.getElementById("creditForm");
const userForm = document.getElementById("userForm");
const userAccessForm = document.getElementById("userAccessForm");
const subscriptionForm = document.getElementById("subscriptionForm");
const logoutButton = document.getElementById("logoutButton");
const refreshButton = document.getElementById("refreshButton");
const markReadyButton = document.getElementById("markReadyButton");
const campaignsTable = document.getElementById("campaignsTable");
const businessCampaignsTable = document.getElementById("businessCampaignsTable");
const campaignTimelineTable = document.getElementById("campaignTimelineTable");
const campaignSnapshotsTable = document.getElementById("campaignSnapshotsTable");
const summaryGrid = document.getElementById("summaryGrid");
const adminStatsGrid = document.getElementById("adminStatsGrid");
const creditStrip = document.getElementById("creditStrip");
const creditDashboard = document.getElementById("creditDashboard");
const creditLedgerTable = document.getElementById("creditLedgerTable");
const clientsTable = document.getElementById("clientsTable");
const usersTable = document.getElementById("usersTable");
const packageRequestsTable = document.getElementById("packageRequestsTable");
const campaignReportGrid = document.getElementById("campaignReportGrid");
const businessFilter = document.getElementById("businessFilter");
const userBusinessId = document.getElementById("userBusinessId");
const userBusinessField = document.getElementById("userBusinessField");
const userRole = document.getElementById("userRole");
const userCrossBusiness = document.getElementById("userCrossBusiness");
const userAccessId = document.getElementById("userAccessId");
const userAccessRole = document.getElementById("userAccessRole");
const userAccessActive = document.getElementById("userAccessActive");
const userAccessCrossBusiness = document.getElementById("userAccessCrossBusiness");
const clientSearchInput = document.getElementById("clientSearchInput");
const loginMessage = document.getElementById("loginMessage");
const agreementClientMessage = document.getElementById("agreementClientMessage");
const businessMessage = document.getElementById("businessMessage");
const campaignMessage = document.getElementById("campaignMessage");
const creditMessage = document.getElementById("creditMessage");
const userMessage = document.getElementById("userMessage");
const userAccessMessage = document.getElementById("userAccessMessage");
const subscriptionMessage = document.getElementById("subscriptionMessage");
const packageRequestMessage = document.getElementById("packageRequestMessage");
const deliveryMessage = document.getElementById("deliveryMessage");
const selectedCampaignLabel = document.getElementById("selectedCampaignLabel");
const campaignBusinessId = document.getElementById("campaignBusinessId");
const agreementLifetime = document.getElementById("agreementLifetime");
const agreementMonthlyRequired = document.getElementById("agreementMonthlyRequired");
const agreementBusinessName = document.getElementById("agreementBusinessName");
const agreementSlug = document.getElementById("agreementSlug");
const selectedClientName = document.getElementById("selectedClientName");
const selectedClientMeta = document.getElementById("selectedClientMeta");
const selectedClientStats = document.getElementById("selectedClientStats");
const subscriptionPlanCode = document.getElementById("subscriptionPlanCode");
const subscriptionStatus = document.getElementById("subscriptionStatus");
const subscriptionEndsAt = document.getElementById("subscriptionEndsAt");
const subscriptionIsActive = document.getElementById("subscriptionIsActive");
const subscriptionActivateUsers = document.getElementById("subscriptionActivateUsers");

const state = {
  businesses: [],
  campaigns: [],
  users: [],
  packageRequests: [],
  selectedBusinessId: "",
  selectedCampaignId: "",
  selectedBusinessSummary: null,
  selectedCampaignReport: null,
  selectedCredits: null,
  clientSearch: "",
};

const INTERNAL_UNIT_PRICE_COP = 1000;

let session = loadSession();
let businessGeneration=0, campaignGeneration=0, campaignListGeneration=0;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadSession() {
  try {
    const rawSession = localStorage.getItem(SESSION_KEY);
    const storedVersion = localStorage.getItem(APP_VERSION_KEY);
    if (rawSession && storedVersion !== APP_VERSION) {
      localStorage.removeItem(SESSION_KEY);
      localStorage.setItem(APP_UPDATE_NOTICE_KEY, "Actualizamos el panel admin. Por seguridad cerramos tu sesion anterior; inicia sesion de nuevo.");
      localStorage.setItem(APP_VERSION_KEY, APP_VERSION);
      return null;
    }
    localStorage.setItem(APP_VERSION_KEY, APP_VERSION);
    return JSON.parse(rawSession) || null;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function clearSession(message = "") {
  session = null;
  ++businessGeneration;++campaignGeneration;++campaignListGeneration;
  for(const key of Object.keys(state))state[key]=Array.isArray(state[key])?[]:typeof state[key]==="string"?"":null;
  document.querySelectorAll('input[type="password"]').forEach(input=>input.value="");
  workspace.querySelectorAll("tbody").forEach(table=>table.innerHTML="");
  [summaryGrid,adminStatsGrid,creditStrip,creditDashboard,campaignReportGrid,selectedClientStats].forEach(el=>el.innerHTML="");
  document.body.classList.remove("legacy-visible");
  window.QoriAdminWorkspace?.clear();
  localStorage.removeItem(SESSION_KEY);
  if (message) {
    localStorage.setItem(APP_UPDATE_NOTICE_KEY, message);
  }
}

function consumeAppUpdateNotice() {
  const notice = localStorage.getItem(APP_UPDATE_NOTICE_KEY) || "";
  if (notice) localStorage.removeItem(APP_UPDATE_NOTICE_KEY);
  return notice;
}

function money(value) {
  return `$${Number(value || 0).toLocaleString("es-CO")}`;
}

function pct(value) {
  if (value === null || value === undefined) return "-";
  return `${Number(value || 0).toFixed(1)}%`;
}

function ratio(value) {
  if (value === null || value === undefined) return "-";
  return `${Number(value || 0).toFixed(2)}x`;
}

function number(value) {
  return Number(value || 0).toLocaleString("es-CO");
}

function internalValue(qrAmount, unitPrice = INTERNAL_UNIT_PRICE_COP) {
  return Number(qrAmount || 0) * Number(unitPrice || INTERNAL_UNIT_PRICE_COP);
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function dateInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

function statusLabel(status) {
  const labels = {
    DRAFT: "Borrador",
    READY_FOR_CLIENT_SETUP: "Lista para cliente",
    SCHEDULED: "Programada",
    ACTIVE: "Activa",
    PAUSED: "Pausada",
    FINISHED: "Finalizada",
    ARCHIVED: "Archivada",
  };
  return labels[status] || status || "-";
}

async function api(path, options = {}) {
  const requestSession=session;
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if(requestSession!==session)throw new Error("La sesión cambió; se descartó la respuesta anterior.");
  if (!response.ok) {
    if (response.status === 401 || (response.status === 403 && path === "/api/admin/session")) {
      clearSession(data.error?.message || "Tu sesion expiro o el panel fue actualizado. Inicia sesion de nuevo.");
      renderShell();
    }
    const error = new Error(data.error?.message || "Error de API");
    error.details = data.error?.details;
    throw error;
  }
  return data;
}

function renderShell() {
  if(session?.token && !session.user?.admin_access) clearSession("Tu cuenta no tiene acceso a Admin. Ingresa al Portal de embajadores.");
  const logged = Boolean(session?.token);
  const cachedRole=session?.user?.platform_role || session?.user?.role;
  document.getElementById('accountsNav').classList.toggle('hidden',!logged||cachedRole!=='QORI_SUPERADMIN');
  if(logged){
    document.body.classList.toggle("commercial-mode",["QORI_SUPERADMIN","QORI_SELLER"].includes(cachedRole));
    if(cachedRole!=="QORI_SUPERADMIN")document.body.classList.remove("legacy-visible");
  }
  loginPanel.classList.toggle("hidden", logged);
  workspace.classList.toggle("hidden", !logged);
  if (!logged) {
    window.QoriRecharges?.clear();
    window.QoriAccounts?.clear();
    window.QoriCommercial?.clear();
    document.body.classList.remove("commercial-mode", "legacy-visible");
  }
  if (!logged) {
    const notice = consumeAppUpdateNotice();
    if (notice) loginMessage.textContent = notice;
  }
  const renderingSession=session;
  if (logged) loadWorkspace().catch(error => {
    if(session!==renderingSession)return;
    if (document.getElementById("commercialWorkspace")) document.getElementById("commercialWorkspace").textContent = error.message;
    loginMessage.textContent = error.message;
  });
}

function checklistReady() {
  return [
    document.getElementById("checkBrief").checked,
    document.getElementById("checkCopies").checked,
    document.getElementById("checkCreatives").checked,
    document.getElementById("checkLinks").checked,
    document.getElementById("checkQa").checked,
    document.getElementById("checkShared").checked,
  ].every(Boolean);
}

async function login(event) {
  event.preventDefault();
  loginMessage.textContent = "";
  try {
    const data = await api("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("emailInput").value,
        password: document.getElementById("passwordInput").value,
      }),
    });
    if(data.user?.admin_access !== true) throw new Error("Esta cuenta no tiene acceso a Admin. Ingresa al Portal de embajadores.");
    session = data;
    localStorage.setItem(APP_VERSION_KEY, APP_VERSION);
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    renderShell();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
}

function syncBusinessRegistrationFields() {
  const prospect = !document.getElementById("initialPackageSize").value;
  const password = document.getElementById("ownerPassword");
  password.disabled = prospect;
  password.closest("label").hidden = prospect;
  document.getElementById("ownerEmail").required = prospect;
  document.getElementById("businessSlug").disabled = prospect;
  document.getElementById("businessSlug").closest("label").hidden = prospect;
  document.getElementById("initialPublicLabel").disabled = prospect;
  document.getElementById("initialPublicLabel").closest("label").hidden = prospect;
  for (const id of ["ownerPassword", "businessSlug", "initialPublicLabel"]) {
    document.getElementById(id).closest("label").classList.toggle("hidden", prospect);
  }
  document.getElementById("businessOwnerHelp").textContent = prospect
    ? "Se guardará en los prospectos de Admin y en los leads de Orbital. No crea cuenta de empresa, plan, contraseña ni tickets."
    : "Para crear el acceso al portal, completa correo y contraseña (mínimo 8 caracteres). El nombre del contacto y el nombre del negocio se guardan por separado.";
  document.getElementById("createBusinessButton").textContent = prospect ? "Guardar prospecto" : "Crear negocio";
}

async function createBusiness(event) {
  event.preventDefault();
  businessMessage.textContent = "";
  try {
    const prospect = !document.getElementById("initialPackageSize").value;
    const email = document.getElementById("ownerEmail").value.trim();
    const password = prospect ? "" : document.getElementById("ownerPassword").value;
    if (!prospect && (email || password) && password.length < 8) {
      document.getElementById("ownerPassword").focus();
      throw new Error("La contraseña del administrador debe tener al menos 8 caracteres.");
    }
    if (password && !email) {
      document.getElementById("ownerEmail").focus();
      throw new Error("Escribe el correo del administrador para crear su acceso.");
    }
    if (!businessForm.reportValidity()) return;
    const data = await api("/api/admin/businesses", {
      method: "POST",
      body: JSON.stringify({
        registration_type: prospect ? "PROSPECT" : "BUSINESS",
        name: document.getElementById("businessName").value.trim(),
        owner_name: document.getElementById("ownerName").value.trim() || undefined,
        contact_phone: document.getElementById("ownerPhone").value.trim() || undefined,
        slug: prospect ? undefined : document.getElementById("businessSlug").value.trim() || undefined,
        owner_email: email || undefined,
        owner_password: password || undefined,
        package_size: document.getElementById("initialPackageSize").value
          ? Number(document.getElementById("initialPackageSize").value)
          : undefined,
        public_label: prospect ? undefined : document.getElementById("initialPublicLabel").value.trim() || undefined,
        package_notes: document.getElementById("initialPackageNotes").value.trim() || undefined,
      }),
    });
    if (data.registration_type === "PROSPECT") {
      businessMessage.textContent = `Prospecto no inscrito guardado: ${data.prospect.business_name}. Contacto: ${data.prospect.contact_name}. Disponible en los leads de Orbital.`;
      businessForm.reset();
      syncBusinessRegistrationFields();
      await loadWorkspace();
      return;
    }
    businessMessage.textContent = `Negocio creado: ${data.business.name}${data.business.slug ? ` · Identificador: ${data.business.slug}` : ""}`;
    businessForm.reset();
    syncBusinessRegistrationFields();
    await loadBusinesses();
    if (data.business?.id) {
      state.selectedBusinessId = data.business.id;
      businessFilter.value = data.business.id;
      campaignBusinessId.value = data.business.id;
      await loadBusinessSummary(data.business.id);
    }
  } catch (error) {
    const fields = {
      name: ["businessName", "Nombre: escribe entre 2 y 160 caracteres."],
      slug: ["businessSlug", "Identificador (slug): usa de 2 a 120 caracteres, con letras minúsculas, números y guiones."],
      owner_email: ["ownerEmail", "Escribe un correo válido para el administrador."],
      owner_name: ["ownerName", "Escribe el nombre de la persona de contacto."],
      contact_phone: ["ownerPhone", "Revisa el teléfono de contacto."],
      registration_type: ["initialPackageSize", "Elige prospecto no inscrito o un paquete para inscribir el negocio."],
      owner_password: ["ownerPassword", "La contraseña del administrador debe tener al menos 8 caracteres."],
      public_label: ["initialPublicLabel", "La etiqueta visible admite hasta 120 caracteres."],
      package_notes: ["initialPackageNotes", "La nota interna admite hasta 1000 caracteres."],
      package_size: ["initialPackageSize", "Selecciona un paquete de la lista o elige Prospecto no inscrito."],
    };
    const invalidFields = Object.keys(error.details?.fieldErrors || {}).filter(key => error.details.fieldErrors[key]?.length);
    const firstField = fields[invalidFields.find(key => fields[key])];
    if (firstField) document.getElementById(firstField[0]).focus();
    businessMessage.textContent = error.message.startsWith("Invalid request payload.")
      ? invalidFields.map(key => fields[key]?.[1]).filter(Boolean).join(" ") || "Revisa los datos del negocio e intenta nuevamente."
      : error.message;
  }
}

async function createAgreementClient(event) {
  event.preventDefault();
  agreementClientMessage.textContent = "Inscribiendo cliente...";
  try {
    const data = await api("/api/admin/agreement-clients", {
      method: "POST",
      body: JSON.stringify({
        business_name: agreementBusinessName.value.trim(),
        slug: agreementSlug.value.trim() || undefined,
        owner_name: document.getElementById("agreementOwnerName").value.trim(),
        owner_email: document.getElementById("agreementOwnerEmail").value.trim(),
        owner_password: document.getElementById("agreementOwnerPassword").value.trim(),
        owner_document: document.getElementById("agreementOwnerDocument").value.trim() || undefined,
        contact_phone: document.getElementById("agreementPhone").value.trim() || undefined,
        city: document.getElementById("agreementCity").value.trim() || undefined,
        plan_code: document.getElementById("agreementPlanCode").value,
        free_months: Number(document.getElementById("agreementFreeMonths").value || 0),
        initial_tickets: Number(document.getElementById("agreementInitialTickets").value || 0),
        lifetime_access: agreementLifetime.checked,
        monthly_payment_required: agreementLifetime.checked ? false : agreementMonthlyRequired.checked,
        agreement_notes: document.getElementById("agreementNotes").value.trim() || undefined,
      }),
    });
    const balance = data.credit_account?.qr_balance ?? 0;
    agreementClientMessage.textContent = `Cliente inscrito: ${data.business.name}. Saldo inicial: ${number(balance)} tickets.`;
    agreementClientForm.reset();
    delete agreementSlug.dataset.edited;
    agreementMonthlyRequired.checked = true;
    syncAgreementFields();
    await loadBusinesses();
    await loadUsers();
    if (data.business?.id) {
      state.selectedBusinessId = data.business.id;
      businessFilter.value = data.business.id;
      campaignBusinessId.value = data.business.id;
      userBusinessId.value = data.business.id;
      await loadBusinessSummary(data.business.id);
      await loadCampaigns();
    }
  } catch (error) {
    agreementClientMessage.textContent = error.message;
  }
}

async function createCampaign(event) {
  event.preventDefault();
  campaignMessage.textContent = "";
  try {
    await api("/api/admin/campaigns", {
      method: "POST",
      body: JSON.stringify({
        business_id: campaignBusinessId.value,
        name: document.getElementById("campaignName").value.trim(),
        slug: document.getElementById("campaignSlug").value.trim(),
        type: document.getElementById("campaignType").value,
        budget_total: Number(document.getElementById("campaignBudget").value || 0),
        expected_sales_goal: Number(document.getElementById("campaignGoal").value || 0),
        objective: document.getElementById("campaignObjective").value.trim() || null,
        strategy_summary: document.getElementById("campaignStrategy").value.trim() || null,
        status: document.getElementById("campaignStatus").value,
      }),
    });
    campaignMessage.textContent = "Campana creada.";
    campaignForm.reset();
    campaignBusinessId.value = state.selectedBusinessId || campaignBusinessId.value;
    document.getElementById("campaignStatus").value = "DRAFT";
    document.getElementById("campaignType").value = "GAME";
    await loadCampaigns();
    if (state.selectedBusinessId) await loadBusinessSummary(state.selectedBusinessId);
  } catch (error) {
    campaignMessage.textContent = error.message;
  }
}

async function createUser(event) {
  event.preventDefault();
  userMessage.textContent = "";
  try {
    const role = userRole.value;
    await api("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        full_name: document.getElementById("userFullName").value.trim(),
        email: document.getElementById("userEmail").value.trim(),
        password: document.getElementById("userPassword").value.trim(),
        role,
        business_id: role === "ADMIN_MARKET_GAMES" ? null : userBusinessId.value,
        can_redeem_cross_business: role === "VALIDATOR" && userCrossBusiness.checked,
      }),
    });
    userMessage.textContent = "Usuario creado.";
    userForm.reset();
    syncUserRoleFields();
    await loadUsers();
    await loadBusinesses();
  } catch (error) {
    userMessage.textContent = error.message;
  }
}

async function updateUserAccess(event) {
  event.preventDefault();
  if (!userAccessId.value) {
    userAccessMessage.textContent = "Selecciona un usuario.";
    return;
  }
  const selectedUser = state.users.find((user) => user.id === userAccessId.value);
  const role = userAccessRole.value;
  userAccessMessage.textContent = "Actualizando acceso...";
  try {
    await api(`/api/admin/users/${encodeURIComponent(userAccessId.value)}`, {
      method: "PATCH",
      body: JSON.stringify({
        full_name: selectedUser?.full_name,
        role,
        business_id: role === "ADMIN_MARKET_GAMES" ? null : (selectedUser?.business_id || state.selectedBusinessId || null),
        password: document.getElementById("userAccessPassword").value.trim() || undefined,
        is_active: userAccessActive.checked,
        can_redeem_cross_business: role === "VALIDATOR" && userAccessCrossBusiness.checked,
      }),
    });
    userAccessMessage.textContent = "Acceso actualizado.";
    document.getElementById("userAccessPassword").value = "";
    await loadUsers();
    await loadBusinesses();
    if (state.selectedBusinessId) await loadBusinessSummary(state.selectedBusinessId);
  } catch (error) {
    userAccessMessage.textContent = error.message;
  }
}

async function updateSubscription(event) {
  event.preventDefault();
  if (!state.selectedBusinessId || !state.selectedBusinessSummary) {
    subscriptionMessage.textContent = "Selecciona un cliente.";
    return;
  }
  subscriptionMessage.textContent = "Guardando plan...";
  try {
    const endsAt = subscriptionEndsAt.value ? new Date(`${subscriptionEndsAt.value}T23:59:59.999`).toISOString() : null;
    await api(`/api/admin/businesses/${state.selectedBusinessId}/subscription`, {
      method: "PATCH",
      body: JSON.stringify({
        plan_code: subscriptionPlanCode.value,
        subscription_status: subscriptionStatus.value,
        subscription_current_period_ends_at: endsAt,
        is_active: subscriptionIsActive.checked,
        activate_business_users: subscriptionActivateUsers.checked,
      }),
    });
    subscriptionMessage.textContent = "Plan y acceso actualizados.";
    subscriptionActivateUsers.checked = false;
    await loadBusinesses();
    await loadBusinessSummary(state.selectedBusinessId);
  } catch (error) {
    subscriptionMessage.textContent = error.message;
  }
}

async function loadWorkspace() {
  const currentSession=session;
  const identity = await api("/api/admin/session");
  if(!session||session!==currentSession)return;
  if(identity.user?.admin_access !== true){clearSession("Tu cuenta no tiene acceso a Admin. Ingresa al Portal de embajadores.");renderShell();return;}
  session.user = identity.user;
  window.QoriAdminWorkspace?.configure({user:identity.user,loadLegacy:loadLegacyWorkspace});
  await window.QoriRecharges?.load({api,user:identity.user});
  if(session!==currentSession)return;
  document.getElementById('accountsNav').classList.toggle('hidden',(identity.user?.platform_role||identity.user?.role)!=='QORI_SUPERADMIN');
  const commercial = ["QORI_SUPERADMIN", "QORI_SELLER"].includes(identity.user?.platform_role || identity.user?.role);
  document.body.classList.toggle("commercial-mode", commercial);
  document.getElementById("commercialWorkspace").classList.toggle("hidden", !commercial);
  if (commercial) {
    await window.QoriCommercial.load({ api, user: identity.user, onPasswordChanged: () => { clearSession("Contraseña actualizada. Inicia sesión de nuevo."); renderShell(); }, loadLegacy: async () => {
      await window.QoriAdminWorkspace?.open("service");
    } });
    await window.QoriAccounts?.load({api,user:identity.user,
      showTeam:()=>window.QoriAdminWorkspace.open('team'),
      showLegacy:async businessId=>{if(businessId){state.selectedBusinessId=businessId;await loadLegacyWorkspace();}await window.QoriAdminWorkspace.open(businessId?'service':'newBusiness');},
      showSellerAdmin:()=>{sessionStorage.setItem('qori-seller-token',session.token);location.assign('/seller/#admin');},
      download:async(path,filename)=>{const activeSession=session;const response=await fetch(path,{headers:{Authorization:`Bearer ${session.token}`}});if(!response.ok)throw new Error('No se pudo descargar el documento.');const blob=await response.blob();if(session!==activeSession)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    });
    await window.QoriAdminWorkspace?.restore();
    return;
  }
  window.QoriAccounts?.clear();
  await loadLegacyWorkspace();
  await window.QoriAdminWorkspace?.restore();
}

async function loadLegacyWorkspace() {
  await Promise.all([loadBusinesses(), loadUsers(), loadPackageRequests()]);
  const businessId = state.selectedBusinessId || state.businesses[0]?.id || "";
  if (businessId) {
    businessFilter.value = businessId;
    state.selectedBusinessId = businessId;
    campaignBusinessId.value = businessId;
    userBusinessId.value = businessId;
    renderUsers();
    await Promise.all([loadBusinessSummary(businessId), loadCampaigns()]);
  } else {
    await loadCampaigns();
    renderBusinessSummary();
  }
}

async function loadBusinesses() {
  const data = await api("/api/admin/businesses");
  state.businesses = data.businesses || [];
  renderBusinessOptions();
  renderAdminStats();
  renderClientsTable();
}

async function loadUsers() {
  const businessId = state.selectedBusinessId;
  const data = await api("/api/admin/users" + (businessId ? `?business_id=${encodeURIComponent(businessId)}` : ""));
  if (businessId !== state.selectedBusinessId) return;
  state.users = data.users || [];
  renderUsers();
}

async function loadPackageRequests() {
  const data = await api("/api/admin/package-requests");
  state.packageRequests = data.requests || [];
  renderPackageRequests();
}

function renderBusinessOptions() {
  const options = state.businesses.map((business) =>
    `<option value="${escapeHtml(business.id)}">${escapeHtml(business.name)}</option>`
  ).join("");

  businessFilter.innerHTML = options || '<option value="">Sin clientes</option>';
  campaignBusinessId.innerHTML = options || '<option value="">Sin clientes</option>';
  userBusinessId.innerHTML = options || '<option value="">Sin clientes</option>';

  if (state.selectedBusinessId && state.businesses.some((business) => business.id === state.selectedBusinessId)) {
    businessFilter.value = state.selectedBusinessId;
    campaignBusinessId.value = state.selectedBusinessId;
    userBusinessId.value = state.selectedBusinessId;
  } else if (state.businesses[0]) {
    state.selectedBusinessId = state.businesses[0].id;
    businessFilter.value = state.selectedBusinessId;
    campaignBusinessId.value = state.selectedBusinessId;
    userBusinessId.value = state.selectedBusinessId;
  }
}

function selectedBusiness() {
  return state.businesses.find((business) => business.id === state.selectedBusinessId) || null;
}

function filteredBusinesses() {
  const term = state.clientSearch.trim().toLowerCase();
  if (!term) return state.businesses;
  return state.businesses.filter((business) => [
    business.name,
    business.slug,
    business.plan_code,
    business.subscription_status,
    business.is_active ? "activo" : "inactivo",
  ].some((value) => String(value || "").toLowerCase().includes(term)));
}

function renderAdminStats() {
  const totals = state.businesses.reduce((acc, business) => {
    const balance = Number(business.qr_balance || 0);
    const used = Number(business.qr_used_total || 0);
    const purchased = Number(business.qr_purchased_total || 0);
    const unit = Number(business.internal_unit_price_cop || INTERNAL_UNIT_PRICE_COP);
    acc.balance += balance;
    acc.used += used;
    acc.purchased += purchased;
    acc.balanceValue += internalValue(balance, unit);
    acc.usedValue += internalValue(used, unit);
    if (balance <= 0 && purchased > 0) acc.exhausted += 1;
    if (balance > 0 && balance <= Math.max(10, Math.ceil(Number(business.current_package_size || 0) * 0.1))) acc.low += 1;
    return acc;
  }, { balance: 0, used: 0, purchased: 0, balanceValue: 0, usedValue: 0, exhausted: 0, low: 0 });

  const items = [
    ["Clientes activos", state.businesses.length, `${totals.exhausted} agotados`],
    ["Trafico disponible", `${number(totals.balance)} creditos`, money(totals.balanceValue)],
    ["Trafico consumido", `${number(totals.used)} / ${number(totals.purchased)}`, money(totals.usedValue)],
  ];

  adminStatsGrid.innerHTML = items.map(([label, value, meta]) => `
    <article class="kpi-card">
      <span class="mono-label">${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <div class="kpi-meta">${escapeHtml(meta)}</div>
    </article>
  `).join("");
}

function renderClientsTable() {
  const businesses = filteredBusinesses();
  clientsTable.innerHTML = businesses.map((business) => {
    const balance = Number(business.qr_balance || 0);
    const purchased = Number(business.qr_purchased_total || 0);
    const used = Number(business.qr_used_total || 0);
    const unit = Number(business.internal_unit_price_cop || INTERNAL_UNIT_PRICE_COP);
    const usedRate = purchased ? ((used / purchased) * 100).toFixed(1) : "0.0";
    const lowBalance = balance > 0 && balance <= Math.max(10, Math.ceil(Number(business.current_package_size || 0) * 0.1));
    const rowClass = purchased && balance <= 0 ? "danger-row" : lowBalance ? "warning-row" : "";
    return `
      <tr class="${rowClass}" data-business-id="${escapeHtml(business.id)}">
        <td><strong>${escapeHtml(business.name)}</strong><br><small>${escapeHtml(business.slug)}</small></td>
        <td>${escapeHtml(business.plan_code || "-")}<br><small>${business.current_package_size ? `${number(business.current_package_size)} QR` : "Sin paquete"}</small></td>
        <td>${number(balance)} trafico</td>
        <td>${number(used)} / ${number(purchased)}<br><small>${usedRate}% usado</small></td>
        <td>${money(internalValue(balance, unit))}</td>
        <td>${number(business.validators_count || 0)}<br><small>${number(business.users_count || 0)} usuarios</small></td>
      </tr>
    `;
  }).join("") || '<tr><td colspan="6">Sin clientes con ese filtro.</td></tr>';

  clientsTable.querySelectorAll("[data-business-id]").forEach((row) => {
    row.addEventListener("click", async () => {
      state.selectedBusinessId = row.dataset.businessId;
      businessFilter.value = state.selectedBusinessId;
      campaignBusinessId.value = state.selectedBusinessId;
      userBusinessId.value = state.selectedBusinessId;
      await loadBusinessSummary(state.selectedBusinessId);
      await loadCampaigns();
    });
  });
}

function renderUsers() {
  const selectedUsers = state.selectedBusinessId
    ? state.users.filter((user) => user.business_id === state.selectedBusinessId || user.role === "ADMIN_MARKET_GAMES")
    : state.users;

  usersTable.innerHTML = selectedUsers.slice(0, 18).map((user) => `
    <tr>
      <td><strong>${escapeHtml(user.full_name)}</strong><br><small>${escapeHtml(user.email)}</small></td>
      <td>${escapeHtml(user.role)}</td>
      <td>${escapeHtml(user.business_name || "Interno")}</td>
      <td><span class="status-chip ${user.is_active ? "" : "danger"}">${user.is_active ? "Activo" : "Inactivo"}</span></td>
    </tr>
  `).join("") || '<tr><td colspan="4">Sin usuarios cargados.</td></tr>';

  renderUserAccessOptions(selectedUsers);
}

function renderUserAccessOptions(users = state.users) {
  users=users.filter(user=>!user.platform_role&&!user.role.startsWith("QORI_"));
  const currentValue = userAccessId.value;
  userAccessId.innerHTML = users.map((user) => `
    <option value="${escapeHtml(user.id)}">${escapeHtml(user.full_name)} - ${escapeHtml(user.email)}</option>
  `).join("") || '<option value="">Sin usuarios</option>';
  if (currentValue && users.some((user) => user.id === currentValue)) {
    userAccessId.value = currentValue;
  }
  syncUserAccessFields();
}

function syncUserAccessFields() {
  const user = state.users.find((item) => item.id === userAccessId.value);
  if (!user) {
    userAccessRole.value = "BUSINESS_OWNER";
    userAccessActive.checked = true;
    userAccessCrossBusiness.checked = false;
    return;
  }
  userAccessRole.value = user.role === "ADMIN" ? "ADMIN_MARKET_GAMES" : user.role;
  userAccessActive.checked = Boolean(user.is_active);
  userAccessCrossBusiness.checked = Boolean(user.can_redeem_cross_business);
}

function requestStatusChip(isDone, doneLabel, pendingLabel) {
  return `<span class="status-chip ${isDone ? "" : "warning"}">${escapeHtml(isDone ? doneLabel : pendingLabel)}</span>`;
}

function renderPackageRequests() {
  packageRequestsTable.innerHTML = state.packageRequests.map((item) => `
    <tr>
      <td>
        <strong>${escapeHtml(item.company_name)}</strong><br>
        <small>NIT: ${escapeHtml(item.nit || "-")} · ${escapeHtml(formatDate(item.created_at))}</small>
      </td>
      <td>
        <strong>${escapeHtml(item.package_code)}</strong><br>
        <small>${escapeHtml(item.package_title)} · ${money(item.price_cop)}</small>
      </td>
      <td>
        ${escapeHtml(item.contact_name)}<br>
        <small>${escapeHtml(item.phone)} · ${escapeHtml(item.email)}</small>
      </td>
      <td>
        <label class="checkbox-row">
          <input type="checkbox" data-request-toggle="${escapeHtml(item.id)}" data-field="payment_confirmed" ${item.payment_confirmed ? "checked" : ""}>
          <span>${requestStatusChip(item.payment_confirmed, "Pago confirmado", "Pago pendiente")}</span>
        </label>
      </td>
      <td>
        <label class="checkbox-row">
          <input type="checkbox" data-request-toggle="${escapeHtml(item.id)}" data-field="service_assigned" ${item.service_assigned ? "checked" : ""}>
          <span>${requestStatusChip(item.service_assigned, "Disfrutando", "Sin asignar")}</span>
        </label>
        <small>${escapeHtml(item.assigned_business_name || "")}</small>
      </td>
      <td>
        <button class="secondary-button compact" type="button" data-use-request="${escapeHtml(item.id)}">Usar datos</button>
      </td>
    </tr>
  `).join("") || '<tr><td colspan="6">Sin solicitudes de paquetes.</td></tr>';

  packageRequestsTable.querySelectorAll("[data-request-toggle]").forEach((input) => {
    input.addEventListener("change", () => {
      const patch = { [input.dataset.field]: input.checked };
      if (input.dataset.field === "service_assigned" && input.checked && state.selectedBusinessId) {
        patch.assigned_business_id = state.selectedBusinessId;
      }
      updatePackageRequest(input.dataset.requestToggle, patch);
    });
  });

  packageRequestsTable.querySelectorAll("[data-use-request]").forEach((button) => {
    button.addEventListener("click", () => usePackageRequest(button.dataset.useRequest));
  });
}

async function updatePackageRequest(id, patch) {
  packageRequestMessage.textContent = "Actualizando solicitud...";
  try {
    await api(`/api/admin/package-requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    packageRequestMessage.textContent = "Solicitud actualizada.";
    await loadPackageRequests();
  } catch (error) {
    packageRequestMessage.textContent = error.message;
    await loadPackageRequests();
  }
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "cliente";
}

function usePackageRequest(id) {
  const item = state.packageRequests.find((request) => request.id === id);
  if (!item) return;

  document.getElementById("businessName").value = item.company_name;
  document.getElementById("businessSlug").value = slugify(item.company_name);
  document.getElementById("ownerEmail").value = item.email;
  document.getElementById("ownerName").value = item.contact_name || "";
  document.getElementById("ownerPhone").value = item.phone || "";
  document.getElementById("initialPackageSize").value = String(item.package_size);
  syncBusinessRegistrationFields();
  document.getElementById("initialPublicLabel").value = `${item.package_title} · trafico inicial`;
  document.getElementById("initialPackageNotes").value = [
    `Solicitud landing ${item.package_code}`,
    `Precio cliente ${money(item.price_cop)}`,
    `Contacto ${item.contact_name} ${item.phone}`,
    item.nit ? `NIT ${item.nit}` : "",
    item.website ? `Web ${item.website}` : "",
  ].filter(Boolean).join(" · ");
  packageRequestMessage.textContent = "Datos copiados al formulario de crear cliente. Crea el cliente y luego marca servicio asignado.";
  if(window.QoriAdminWorkspace)window.QoriAdminWorkspace.open("newBusiness");
  else businessForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function syncUserRoleFields() {
  const isInternal = userRole.value === "ADMIN_MARKET_GAMES";
  userBusinessField.classList.toggle("hidden", isInternal);
  userCrossBusiness.closest("label").classList.toggle("hidden", userRole.value !== "VALIDATOR");
  userBusinessId.required = !isInternal;
}

function syncAgreementFields() {
  if (agreementLifetime.checked) {
    agreementMonthlyRequired.checked = false;
    agreementMonthlyRequired.disabled = true;
    document.getElementById("agreementFreeMonths").value = "0";
    document.getElementById("agreementFreeMonths").disabled = true;
  } else {
    agreementMonthlyRequired.disabled = false;
    document.getElementById("agreementFreeMonths").disabled = false;
  }
}

async function loadCampaigns() {
  const generation=++campaignListGeneration,businessId=state.selectedBusinessId;
  const path = state.selectedBusinessId
    ? `/api/admin/campaigns?business_id=${encodeURIComponent(state.selectedBusinessId)}`
    : "/api/admin/campaigns";
  const [filteredData, allData] = await Promise.all([
    api(path),
    api("/api/admin/campaigns"),
  ]);
  if(generation!==campaignListGeneration||businessId!==state.selectedBusinessId)return;
  state.campaigns = allData.campaigns || [];
  renderGlobalCampaigns();
  renderBusinessCampaigns(filteredData.campaigns || []);
}

function renderGlobalCampaigns() {
  campaignsTable.innerHTML = state.campaigns.map((item) => `
    <tr data-campaign-id="${escapeHtml(item.id)}">
      <td>${escapeHtml(item.business_name)}</td>
      <td>${item.qr_balance === null || item.qr_balance === undefined ? "-" : `${number(item.qr_balance)} trafico`}</td>
      <td>${escapeHtml(item.name)}</td>
      <td>${escapeHtml(item.type)}</td>
      <td><span class="status-chip">${escapeHtml(statusLabel(item.status))}</span></td>
      <td>${money(item.budget_total || 0)}</td>
      <td>${escapeHtml(item.objective || "-")}</td>
    </tr>
  `).join("") || '<tr><td colspan="7">Sin campanas.</td></tr>';

  campaignsTable.querySelectorAll("[data-campaign-id]").forEach((row) => {
    row.addEventListener("click", () => selectCampaign(row.dataset.campaignId));
  });
}

function renderBusinessCampaigns(campaigns) {
  businessCampaignsTable.innerHTML = campaigns.map((item) => `
    <tr data-campaign-id="${escapeHtml(item.id)}">
      <td>${escapeHtml(item.name)}</td>
      <td>${escapeHtml(statusLabel(item.status))}</td>
      <td>${escapeHtml(item.total_leads || 0)}</td>
      <td>${escapeHtml(item.total_qr_redeemed || 0)}</td>
      <td>${money(item.attributed_revenue || 0)}</td>
      <td>${ratio(item.estimated_roi)}</td>
    </tr>
  `).join("") || '<tr><td colspan="6">Sin campanas para este cliente.</td></tr>';

  businessCampaignsTable.querySelectorAll("[data-campaign-id]").forEach((row) => {
    row.addEventListener("click", () => selectCampaign(row.dataset.campaignId));
  });
}

async function loadBusinessSummary(businessId) {
  const generation=++businessGeneration;
  state.selectedBusinessSummary=null;state.selectedCredits=null;
  subscriptionForm.querySelectorAll("input,select,button").forEach(el=>el.disabled=true);
  renderBusinessSummary();
  if(!businessId)return;
  const [data, credits] = await Promise.all([
    api(`/api/admin/businesses/${businessId}/summary`),
    api(`/api/admin/businesses/${businessId}/credits`),
    loadUsers(),
  ]);
  if(generation!==businessGeneration||businessId!==state.selectedBusinessId)return;
  subscriptionForm.querySelectorAll("input,select,button").forEach(el=>el.disabled=false);
  state.selectedBusinessSummary = data;
  state.selectedCredits = credits;
  renderBusinessSummary();
  renderCredits();
}

function renderBusinessSummary() {
  const summary = state.selectedBusinessSummary?.summary;
  renderSelectedClientPanel();
  if (!summary) {
    summaryGrid.innerHTML = "";
    creditStrip.innerHTML = "";
    businessCampaignsTable.innerHTML = '<tr><td colspan="6">Selecciona un cliente.</td></tr>';
    return;
  }

  const items = [
    ["Campanas activas", summary.active_campaigns, "En ejecucion"],
    ["Listas para cliente", summary.ready_for_client_setup, "Pendientes de configuracion"],
    ["Leads", summary.total_leads, "Acumulado cliente"],
    ["QR redimidos", summary.total_qr_redeemed, `${pct(summary.redemption_rate)} tasa`],
    ["Ingreso atribuido", money(summary.attributed_revenue), ratio(summary.estimated_roi)],
    ["Inversion total", money(summary.total_investment), money(summary.sales_uplift)],
  ];

  summaryGrid.innerHTML = items.map(([label, value, meta]) => `
    <article class="kpi-card">
      <span class="mono-label">${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <div class="kpi-meta">${escapeHtml(meta)}</div>
    </article>
  `).join("");

  const account = state.selectedBusinessSummary?.credit_account || state.selectedCredits?.credit_account;
  creditStrip.innerHTML = account ? `
    <article class="credit-strip-card ${account.exhausted ? "danger" : account.low_balance ? "warning" : ""}">
      <span>Saldo visible para cliente</span>
      <strong>${number(account.qr_balance)} creditos de trafico</strong>
      <small>${number(account.qr_used_total)} usados de ${number(account.qr_purchased_total)} comprados · ${account.used_rate}% consumido</small>
    </article>
  ` : `
    <article class="credit-strip-card warning">
      <span>Sin cuenta de trafico</span>
      <strong>Cliente legacy</strong>
      <small>Asigna un paquete para activar control de saldo.</small>
    </article>
  `;
}

function renderSelectedClientPanel() {
  const business = selectedBusiness();
  const subscription = state.selectedBusinessSummary?.subscription?.plan;
  const account = state.selectedBusinessSummary?.credit_account || state.selectedCredits?.credit_account;
  if (!business) {
    selectedClientName.textContent = "Selecciona un cliente";
    selectedClientMeta.textContent = "Elige un cliente de la cartera para ver estado y acciones de servicio.";
    selectedClientStats.innerHTML = "";
    return;
  }

  selectedClientName.textContent = business.name;
  selectedClientMeta.textContent = `${business.slug} · ${business.is_active ? "Cliente activo" : "Cliente inactivo"} · ${business.plan_code || "Sin plan"}`;
  subscriptionPlanCode.value = business.plan_code || subscription?.code || "GROWTH";
  subscriptionStatus.value = business.subscription_status || subscription?.status || "ACTIVE";
  subscriptionEndsAt.value = dateInputValue(business.subscription_current_period_ends_at || subscription?.current_period_ends_at);
  subscriptionIsActive.checked = Boolean(business.is_active);

  const selectedUsers = state.users.filter((user) => user.business_id === business.id);
  const inactiveUsers = selectedUsers.filter((user) => !user.is_active).length;
  selectedClientStats.innerHTML = [
    ["Plan", business.plan_code || "-", subscription?.access_status || business.subscription_status || "-"],
    ["Tickets", number(account?.qr_balance || business.qr_balance || 0), `${number(account?.qr_used_total || business.qr_used_total || 0)} usados`],
    ["Usuarios", number(selectedUsers.length), inactiveUsers ? `${inactiveUsers} inactivos` : "Todos activos"],
    ["Campañas", number(business.campaigns_count || 0), `${number(business.active_campaigns_count || 0)} activas`],
  ].map(([label, value, meta]) => `
    <article class="service-card">
      <span class="mono-label">${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <small>${escapeHtml(meta)}</small>
    </article>
  `).join("");
}

function renderCredits() {
  const account = state.selectedCredits?.credit_account;
  if (!state.selectedBusinessId) {
    creditDashboard.innerHTML = '<p class="helper-text">Selecciona un cliente.</p>';
    creditLedgerTable.innerHTML = '<tr><td colspan="5">Sin cliente seleccionado.</td></tr>';
    return;
  }

  creditDashboard.innerHTML = account ? `
    <div class="credit-meter ${account.exhausted ? "danger" : account.low_balance ? "warning" : ""}">
      <div>
        <span class="mono-label">Trafico disponible</span>
        <strong>${number(account.qr_balance)}</strong>
        <p>${escapeHtml(account.public_label || "Creditos de trafico")}</p>
      </div>
      <div>
        <span class="mono-label">Uso interno</span>
        <strong>${number(account.qr_used_total)} / ${number(account.qr_purchased_total)}</strong>
        <p>${account.used_rate}% consumido · paquete ${number(account.current_package_size)}</p>
      </div>
    </div>
  ` : `
    <div class="empty-credit">
      <strong>Sin paquete asignado</strong>
      <p>Este cliente opera como legacy. Asigna un paquete para activar consumo por QR.</p>
    </div>
  `;

  creditLedgerTable.innerHTML = (state.selectedCredits?.ledger || []).map((item) => `
    <tr>
      <td>${escapeHtml(formatDate(item.created_at))}</td>
      <td>${escapeHtml(item.entry_type)}</td>
      <td>${escapeHtml(number(item.delta_qr))}</td>
      <td>${escapeHtml(number(item.balance_after))}</td>
      <td>${escapeHtml(item.notes || item.public_label || "-")}</td>
    </tr>
  `).join("") || '<tr><td colspan="5">Sin movimientos.</td></tr>';
}

async function addCredits(event) {
  event.preventDefault();
  if (!state.selectedBusinessId) {
    creditMessage.textContent = "Selecciona un cliente.";
    return;
  }

  creditMessage.textContent = "Asignando paquete...";
  try {
    const packageSize = Number(document.getElementById("creditPackageSize").value);
    await api(`/api/admin/businesses/${state.selectedBusinessId}/credits`, {
      method: "POST",
      body: JSON.stringify({
        package_size: packageSize,
        public_label: document.getElementById("creditPublicLabel").value.trim() || `Recarga de ${packageSize} creditos de trafico`,
        notes: document.getElementById("creditNotes").value.trim() || null,
      }),
    });
    creditMessage.textContent = "Paquete asignado.";
    creditForm.reset();
    await loadBusinesses();
    await loadBusinessSummary(state.selectedBusinessId);
  } catch (error) {
    creditMessage.textContent = error.message;
  }
}

async function selectCampaign(campaignId) {
  const generation=++campaignGeneration;
  state.selectedCampaignReport=null;
  state.selectedCampaignId = campaignId;
  selectedCampaignLabel.textContent = "Cargando campana...";
  deliveryMessage.textContent = "";
  const report = await api(`/api/admin/campaigns/${campaignId}/report`);
  if(generation!==campaignGeneration||campaignId!==state.selectedCampaignId)return;
  state.selectedCampaignReport = report;
  state.selectedBusinessId = report.business?.id || state.selectedBusinessId;
  businessFilter.value = state.selectedBusinessId;
  campaignBusinessId.value = state.selectedBusinessId;
  hydrateDeliveryForm(report.campaign);
  renderCampaignReport(report);
  await window.QoriAdminWorkspace?.open('delivery');
  await loadBusinessSummary(state.selectedBusinessId);
  await loadCampaigns();
}

function hydrateDeliveryForm(campaign) {
  const assets = campaign?.delivered_assets || {};
  const checklist = assets.checklist || {};
  selectedCampaignLabel.textContent = `${campaign.name} · ${campaign.business_name || state.selectedBusinessSummary?.business?.name || ""}`;
  document.getElementById("assetLandingUrl").value = assets.landing_url || "";
  document.getElementById("assetValidatorUrl").value = assets.validator_url || "";
  document.getElementById("assetGameUrl").value = assets.game_url || "";
  document.getElementById("assetPrimaryLink").value = assets.primary_link || "";
  document.getElementById("assetQrLandingUrl").value = assets.qr_landing_url || "";
  document.getElementById("assetNotes").value = assets.creative_notes || "";
  document.getElementById("checkBrief").checked = Boolean(checklist.brief_ready);
  document.getElementById("checkCopies").checked = Boolean(checklist.copies_ready);
  document.getElementById("checkCreatives").checked = Boolean(checklist.creatives_ready);
  document.getElementById("checkLinks").checked = Boolean(checklist.links_ready);
  document.getElementById("checkQa").checked = Boolean(checklist.qa_ready);
  document.getElementById("checkShared").checked = Boolean(checklist.client_shared);
}

function renderCampaignReport(report) {
  const campaign = report?.campaign;
  if (!campaign) {
    campaignReportGrid.innerHTML = "";
    campaignTimelineTable.innerHTML = '<tr><td colspan="4">Selecciona una campana.</td></tr>';
    campaignSnapshotsTable.innerHTML = '<tr><td colspan="4">Sin snapshots.</td></tr>';
    return;
  }

  const items = [
    ["Estado", statusLabel(campaign.status), campaign.type],
    ["Leads", campaign.total_leads, `${campaign.direct_sales_count} ventas`],
    ["QR", campaign.total_qr_generated, `${campaign.total_qr_redeemed} redimidos`],
    ["Ingreso", money(campaign.attributed_revenue), ratio(campaign.estimated_roi)],
    ["Meta", money(campaign.expected_sales_goal), money(campaign.sales_uplift)],
    ["Costo por lead", money(campaign.cost_per_lead || 0), money(campaign.cost_per_redeemed_qr || 0)],
  ];

  campaignReportGrid.innerHTML = items.map(([label, value, meta]) => `
    <article class="kpi-card">
      <span class="mono-label">${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <div class="kpi-meta">${escapeHtml(meta)}</div>
    </article>
  `).join("");

  const salesByDay = new Map((report.sales_by_day || []).map((item) => [item.date, item]));
  const redemptionsByDay = new Map((report.redemptions_by_day || []).map((item) => [item.date, item]));
  const dates = [...new Set([...salesByDay.keys(), ...redemptionsByDay.keys()])].sort();
  campaignTimelineTable.innerHTML = dates.map((date) => {
    const sales = salesByDay.get(date) || {};
    const redemptions = redemptionsByDay.get(date) || {};
    return `
      <tr>
        <td>${escapeHtml(date)}</td>
        <td>${escapeHtml(redemptions.count || 0)}</td>
        <td>${escapeHtml(sales.sales || 0)}</td>
        <td>${money(sales.revenue || 0)}</td>
      </tr>
    `;
  }).join("") || '<tr><td colspan="4">Sin actividad diaria aun.</td></tr>';

  campaignSnapshotsTable.innerHTML = (report.sales_snapshots || []).map((item) => `
    <tr>
      <td>${escapeHtml(item.period_type)}</td>
      <td>${escapeHtml(formatDate(item.start_date))} - ${escapeHtml(formatDate(item.end_date))}</td>
      <td>${money(item.total_sales_amount || 0)}</td>
      <td>${escapeHtml(item.total_orders || 0)}</td>
    </tr>
  `).join("") || '<tr><td colspan="4">Sin snapshots comerciales.</td></tr>';
}

async function saveDelivery(event) {
  event.preventDefault();
  if (!state.selectedCampaignId || !state.selectedCampaignReport) {
    deliveryMessage.textContent = "Selecciona una campana primero.";
    return;
  }

  deliveryMessage.textContent = "Guardando...";
  const currentAssets = state.selectedCampaignReport?.campaign?.delivered_assets || {};

  try {
    const result = await api(`/api/admin/campaigns/${state.selectedCampaignId}`, {
      method: "PATCH",
      body: JSON.stringify({
        delivered_assets: {
          ...currentAssets,
          landing_url: document.getElementById("assetLandingUrl").value.trim() || null,
          validator_url: document.getElementById("assetValidatorUrl").value.trim() || null,
          game_url: document.getElementById("assetGameUrl").value.trim() || null,
          primary_link: document.getElementById("assetPrimaryLink").value.trim() || null,
          qr_landing_url: document.getElementById("assetQrLandingUrl").value.trim() || null,
          creative_notes: document.getElementById("assetNotes").value.trim() || null,
          checklist: {
            brief_ready: document.getElementById("checkBrief").checked,
            copies_ready: document.getElementById("checkCopies").checked,
            creatives_ready: document.getElementById("checkCreatives").checked,
            links_ready: document.getElementById("checkLinks").checked,
            qa_ready: document.getElementById("checkQa").checked,
            client_shared: document.getElementById("checkShared").checked,
          },
        },
      }),
    });
    deliveryMessage.textContent = "Assets actualizados.";
    state.selectedCampaignReport.campaign = result.campaign;
    hydrateDeliveryForm(result.campaign);
    await loadCampaigns();
  } catch (error) {
    deliveryMessage.textContent = error.message;
  }
}

async function markReady() {
  if (!state.selectedCampaignId || !state.selectedCampaignReport) {
    deliveryMessage.textContent = "Selecciona una campana primero.";
    return;
  }
  if (!checklistReady()) {
    deliveryMessage.textContent = "Completa todo el checklist antes de marcar la campana como lista para cliente.";
    return;
  }

  deliveryMessage.textContent = "Marcando...";
  try {
    await api(`/api/admin/campaigns/${state.selectedCampaignId}/mark-ready`, {
      method: "POST",
    });
    deliveryMessage.textContent = "Campana marcada como lista para cliente.";
    await selectCampaign(state.selectedCampaignId);
  } catch (error) {
    deliveryMessage.textContent = error.message;
  }
}

function bindAsyncForm(form,handler){
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(form.dataset.saving==="true")return;
    form.dataset.saving="true";form.setAttribute("aria-busy","true");
    const buttons=[...form.querySelectorAll('button[type="submit"]')].map(button=>({button,disabled:button.disabled}));
    buttons.forEach(({button})=>button.disabled=true);
    try{await handler(event);}finally{delete form.dataset.saving;form.removeAttribute("aria-busy");buttons.forEach(({button,disabled})=>button.disabled=disabled);}
  });
}
[[loginForm,login],[agreementClientForm,createAgreementClient],[businessForm,createBusiness],[campaignForm,createCampaign],[deliveryForm,saveDelivery],[creditForm,addCredits],[userForm,createUser],[userAccessForm,updateUserAccess],[subscriptionForm,updateSubscription]].forEach(([form,handler])=>bindAsyncForm(form,handler));
refreshButton.addEventListener("click",async()=>{refreshButton.disabled=true;try{await loadWorkspace();}catch(error){loginMessage.textContent=error.message;const notice=document.getElementById("commercialNotice");if(notice)notice.textContent=error.message;}finally{refreshButton.disabled=false;}});
businessFilter.addEventListener("change", async (event) => {
  state.selectedBusinessId = event.target.value;
  campaignBusinessId.value = event.target.value;
  userBusinessId.value = event.target.value;
  await loadBusinessSummary(state.selectedBusinessId);
  renderUsers();
  await loadCampaigns();
});
markReadyButton.addEventListener("click", markReady);
userRole.addEventListener("change", syncUserRoleFields);
agreementLifetime.addEventListener("change", syncAgreementFields);
agreementBusinessName.addEventListener("input", () => {
  if (!agreementSlug.dataset.edited) {
    agreementSlug.value = slugify(agreementBusinessName.value);
  }
});
agreementSlug.addEventListener("input", () => {
  agreementSlug.dataset.edited = "true";
});
clientSearchInput.addEventListener("input", () => {
  state.clientSearch = clientSearchInput.value;
  renderClientsTable();
});
userAccessId.addEventListener("change", syncUserAccessFields);
logoutButton.addEventListener("click", () => {
  clearSession();
  renderShell();
});

syncUserRoleFields();
syncAgreementFields();
document.getElementById("initialPackageSize").addEventListener("change", syncBusinessRegistrationFields);
syncBusinessRegistrationFields();
renderShell();

const crypto = require("crypto");
const { randomUUID } = require("crypto");
const { query, withTransaction } = require("../config/db");
const { env } = require("../config/env");
const { badRequest, forbidden, notFound } = require("../utils/http");
const { canAccessBusiness } = require("../middleware/auth");
const { findPackageOffer } = require("./packageCatalog");
const {
  addQrCredits,
  ensureCreditAccount,
  resetIncludedTickets,
  mapPublicCreditAccount,
  trafficLabel,
} = require("./qrCreditService");
const {
  BASE_PORTAL_MIN_TICKETS,
  PLAN_CODES,
  getBusinessSubscription,
  listPlans,
} = require("./subscriptionService");
const { approveSignupAttribution, syncSignupAttributionStatus } = require("./sellerService");
const { storageAddonOffer, approveStorageAddonOrder } = require("./storageQuotaService");

const checkoutPolicy = require('./subscriptionCheckoutPolicy');

const MP_API_BASE = "https://api.mercadopago.com";

function requireMercadoPagoConfig() {
  if (!env.mercadoPagoAccessToken) {
    throw badRequest("Mercado Pago no esta configurado. Define MERCADO_PAGO_ACCESS_TOKEN.");
  }
  if (!env.mercadoPagoWebhookSecret) {
    throw badRequest("Mercado Pago no esta configurado. Define MERCADO_PAGO_WEBHOOK_SECRET.");
  }
}

function appUrl(path = "") {
  return `${env.publicAppUrl.replace(/\/$/, "")}${path}`;
}

function shouldEnableAutoReturn() {
  const baseUrl = env.publicAppUrl || "";
  return !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(baseUrl);
}

function webhookUrl() {
  return env.mercadoPagoWebhookUrl || appUrl("/api/payments/mercadopago/webhook");
}

function digitalOnlyPaymentMethods() {
  return {
    excluded_payment_methods: [
      { id: "efecty" },
    ],
    excluded_payment_types: [
      { id: "ticket" },
      { id: "atm" },
    ],
    installments: 12,
  };
}

function nextSubscriptionChargeDate(currentPeriodEndsAt) {
  const now = new Date();
  const currentEnd = currentPeriodEndsAt ? new Date(currentPeriodEndsAt) : null;
  if (currentEnd && !Number.isNaN(currentEnd.getTime()) && currentEnd > now) {
    return currentEnd;
  }
  return now;
}

function nextAutoRenewalChargeDate(currentPeriodEndsAt) {
  const now = new Date();
  const currentEnd = currentPeriodEndsAt ? new Date(currentPeriodEndsAt) : null;
  if (!currentEnd || Number.isNaN(currentEnd.getTime())) {
    throw badRequest("No hay una fecha oficial de renovacion activa. Configura o renueva primero la mensualidad antes de inscribir la tarjeta.");
  }
  if (currentEnd <= now) {
    throw badRequest("La mensualidad ya esta vencida. Renueva el periodo actual antes de activar el cobro automatico.");
  }
  return currentEnd;
}

function normalizeBillingCycle(value) {
  return value === "annual" ? "annual" : "monthly";
}

function planBillingFrequency(plan) {
  return {
    frequency: Number(plan.billing_frequency || 1),
    frequency_type: plan.billing_frequency_type || "months",
  };
}

function billingPeriodLabel(plan, fallback = "mensualidad") {
  return plan.billing_label || (plan.billing_period === "3_days" ? "cada 3 dias" : fallback);
}

function addPlanBillingPeriod(date, plan, billingCycle = "monthly") {
  if (plan.billing_period === "prepaid") return null;
  const next = new Date(date.getTime());
  const { frequency, frequency_type: frequencyType } = planBillingFrequency(plan || {});
  if (billingCycle === "annual") {
    next.setUTCMonth(next.getUTCMonth() + 12);
    return next;
  }
  if (frequencyType === "days") {
    next.setUTCDate(next.getUTCDate() + frequency);
    return next;
  }
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + frequency);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

function firstAutoRenewalChargeDate(plan, currentPeriodEndsAt) {
  if (plan.testing_plan && plan.billing_frequency_type === "days") {
    return addPlanBillingPeriod(new Date(), plan);
  }
  return nextAutoRenewalChargeDate(currentPeriodEndsAt);
}

function parseDealDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function monthlyChargeForBusiness(plan, business = {}, effectiveDate = new Date()) {
  const commercialCharge = require("./commercialTerms").commercialPrice(plan, business, effectiveDate);
  if (commercialCharge) return commercialCharge;
  const standardPriceCop = Number(plan.monthly_price_cop || 0);
  const deal = business.settings?.commercial_deal;
  const terms = deal?.terms || {};
  const dealPlanCode = terms.active_plan_code || terms.normal_price_plan_code;
  const discountedPriceCop = Number(terms.discounted_monthly_price_cop || deal?.discounted_monthly_price_cop || 0);
  const discountedStartsAt = parseDealDate(deal?.discounted_period_started_at || terms.discounted_period_started_at);
  const discountedEndsAt = parseDealDate(deal?.discounted_period_ends_at || terms.discounted_period_ends_at);
  const chargeDate = effectiveDate instanceof Date && !Number.isNaN(effectiveDate.getTime())
    ? effectiveDate
    : new Date();

  if (
    deal?.status
    && dealPlanCode === plan.code
    && discountedPriceCop > 0
    && (!discountedStartsAt || chargeDate >= discountedStartsAt)
    && (!discountedEndsAt || chargeDate < discountedEndsAt)
  ) {
    return {
      price_cop: discountedPriceCop,
      standard_price_cop: standardPriceCop,
      special_pricing_applied: true,
      special_pricing_label: deal.first_year_price_label || deal.summary || "Precio especial activo",
      special_pricing_ends_at: discountedEndsAt ? discountedEndsAt.toISOString() : null,
    };
  }

  return {
    price_cop: standardPriceCop,
    standard_price_cop: standardPriceCop,
    special_pricing_applied: false,
    special_pricing_label: null,
    special_pricing_ends_at: null,
  };
}

function isBaseAccessPackage(packageSize) {
  return Number(packageSize || 0) >= BASE_PORTAL_MIN_TICKETS;
}

async function assertActiveSubscriptionForTicketPurchase(user) {
  const subscription = await getBusinessSubscription(user.business_id);
  const plan = subscription.plan || {};
  if (plan.category !== "subscription" || plan.raw_status !== "ACTIVE" || (!plan.portal_access_allowed && plan.access_status !== "TICKETS_EXHAUSTED")) {
    throw badRequest("Para comprar tickets internos primero debes activar un plan de suscripcion.");
  }
  return subscription;
}

const CHECKOUT_CREATION_STALE_MS = 2 * 60 * 1000;

function checkoutKey(body = {}) {
  return body.idempotency_key || randomUUID();
}

async function createPortalCheckoutIntent(user, details, body = {}) {
  const key = checkoutKey(body);
  const inserted = await query(
    `insert into qr_credit_purchase_orders
      (business_id, created_by_user_id, package_code, package_size, package_title, price_cop,
       external_reference, metadata, checkout_key, checkout_expires_at)
     values ($1, $2, $3, $4, $5, $6, gen_random_uuid()::text, $7, $8, now() + interval '24 hours')
     on conflict (business_id, checkout_key) where checkout_key is not null do nothing
     returning *`,
    [
      user.business_id,
      user.id,
      details.package_code,
      details.package_size,
      details.package_title,
      details.price_cop,
      details.metadata,
      key,
    ]
  );
  if (inserted.rows[0]) return { order: inserted.rows[0], reused: false };

  const existingResult = await query(
    `select * from qr_credit_purchase_orders where business_id = $1 and checkout_key = $2 limit 1`,
    [user.business_id, key]
  );
  const existing = existingResult.rows[0];
  if (!existing) throw badRequest("No se pudo recuperar el intento de pago. Intenta nuevamente.");
  if ((existing.metadata?.signup?.payment_mode || 'one_time') !== (details.metadata?.signup?.payment_mode || 'one_time')) throw badRequest('Este intento corresponde a otra forma de pago. Inicia un nuevo intento.');
  if(existing.package_code!==details.package_code||Number(existing.package_size)!==Number(details.package_size)||Number(existing.price_cop)!==Number(details.price_cop))throw badRequest('Este intento de pago corresponde a otro paquete. Inicia una nueva compra.');
  if (existing.checkout_url || existing.sandbox_checkout_url) return { order: existing, reused: true };

  const ageMs = Date.now() - new Date(existing.updated_at || existing.created_at).getTime();
  if (existing.status === "PENDING" && ageMs < CHECKOUT_CREATION_STALE_MS) {
    throw badRequest("Tu pago ya se esta preparando. Espera unos segundos y vuelve a intentarlo.");
  }

  const reclaimed = await query(
    `update qr_credit_purchase_orders
     set status = 'PENDING', checkout_error = null, updated_at = now()
     where id = $1 and (status = 'ERROR' or updated_at < now() - interval '2 minutes')
     returning *`,
    [existing.id]
  );
  if (!reclaimed.rows[0]) {
    throw badRequest("Tu pago ya se esta preparando. Espera unos segundos y vuelve a intentarlo.");
  }
  return { order: reclaimed.rows[0], reused: false };
}

async function saveCheckoutReady(orderId, providerPayload) {
  const updated = await query(
    `update qr_credit_purchase_orders
     set mercado_pago_preference_id = $2,
         checkout_url = $3,
         sandbox_checkout_url = $4,
         payment_payload = $5,
         checkout_error = null,
         checkout_expires_at = coalesce($6::timestamptz, checkout_expires_at),
         updated_at = now()
     where id = $1
     returning *`,
    [
      orderId,
      providerPayload.id || null,
      providerPayload.init_point || null,
      providerPayload.sandbox_init_point || null,
      providerPayload,
      providerPayload.expiration_date_to || null,
    ]
  );
  return updated.rows[0];
}

async function saveCheckoutError(orderId, error) {
  const safeMessage = String(error?.message || "Mercado Pago no pudo crear el checkout").slice(0, 500);
  await query(
    `update qr_credit_purchase_orders
     set status = 'ERROR', checkout_error = $2, updated_at = now()
     where id = $1 and credited_at is null`,
    [orderId, safeMessage]
  );
}

async function activateTicketBaseAccess(client, businessId, userId = null, extraSettings = {}) {
  await client.query(
    `update businesses
     set is_active = true,
         plan_code = case when plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then plan_code else $2 end,
         plan_type = case when plan_type = 'premium_monthly' or plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then 'premium_monthly' else 'ticket_base' end,
         portal_status = 'ACTIVE',
         portal_activated_at = coalesce(portal_activated_at, now()),
         subscription_status = 'ACTIVE',
         subscription_started_at = coalesce(subscription_started_at, now()),
         settings = jsonb_set(
           jsonb_set(
             jsonb_set(coalesce(settings, '{}'::jsonb), '{access,plan_type}', to_jsonb(case when plan_type = 'premium_monthly' or plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then 'premium_monthly' else 'ticket_base' end), true),
             '{access,portal_status}', to_jsonb('ACTIVE'::text), true
           ),
           '{access,source}', to_jsonb($3::text), true
         ) || $4::jsonb,
         updated_at = now()
     where id = $1`,
    [
      businessId,
      PLAN_CODES.TICKET_BASE,
      extraSettings.source || "ticket_purchase",
      JSON.stringify(extraSettings.settings || {}),
    ]
  );
  if (userId) {
    await client.query(
      `update app_users
       set is_active = true,
           updated_at = now()
       where id = $1 and business_id = $2`,
      [userId, businessId]
    );
  }
}

async function activateGrowthTemporalAccess(client, businessId, userId = null, source = "gamified_campaign_service") {
  await activateTicketBaseAccess(client, businessId, userId, { source });
  await client.query(
    `update businesses
     set plan_code = case when plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then plan_code else $2 end,
         plan_type = case when plan_type = 'premium_monthly' or plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then 'premium_monthly' else 'growth_temporal' end,
         portal_status = 'ACTIVE',
         growth_started_at = coalesce(growth_started_at, now()),
         growth_expires_at = now() + interval '3 months',
         growth_source = $3,
         settings = jsonb_set(
           jsonb_set(
             jsonb_set(
               jsonb_set(coalesce(settings, '{}'::jsonb), '{access,plan_type}', to_jsonb(case when plan_type = 'premium_monthly' or plan_code in ('STARTER', 'GROWTH', 'PRO', 'GLOBAL') then 'premium_monthly' else 'growth_temporal' end), true),
               '{access,growth_source}', to_jsonb($3::text), true
             ),
             '{access,growth_started_at}', to_jsonb(now()::text), true
           ),
           '{access,growth_expires_at}', to_jsonb((now() + interval '3 months')::text), true
         ),
         updated_at = now()
     where id = $1`,
    [businessId, PLAN_CODES.TICKET_BASE, source]
  );
}

async function mpRequest(path, options = {}) {
  requireMercadoPagoConfig();
  const response = await fetch(`${MP_API_BASE}${path}`, {
    ...options,
    signal: options.signal || AbortSignal.timeout(15_000),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.mercadoPagoAccessToken}`,
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw badRequest(data.message || data.error || "Mercado Pago rechazo la operacion.", data);
  }
  return data;
}

async function createPublicPlanPaymentPreference(payload, plan, purchaseOrder, planPriceCop, billingLabel) {
  return mpRequest("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          id: plan.code,
          title: `${plan.name} - ${plan.billing_period === "prepaid" ? "pago prepago" : `suscripcion ${billingLabel}`} Qori`,
          quantity: 1,
          unit_price: planPriceCop,
          currency_id: "COP",
        },
      ],
      external_reference: purchaseOrder.external_reference,
      notification_url: webhookUrl(),
      back_urls: {
        success: appUrl("/paquetes/?signup=success"),
        failure: appUrl("/paquetes/?signup=failure"),
        pending: appUrl("/paquetes/?signup=pending"),
      },
      metadata: {
        order_id: purchaseOrder.id,
        business_id: payload.business_id,
        user_id: payload.user_id,
        plan_code: plan.code,
        signup_type: "portal_monthly_subscription",
        checkout_mode: "public_plan_initial_payment",
      },
      payment_methods: checkoutPolicy.manualMethods(digitalOnlyPaymentMethods(), plan),
      ...(shouldEnableAutoReturn() ? { auto_return: "approved" } : {}),
    }),
  });
}

function verifyWebhookSignature(req) {
  if (!env.mercadoPagoWebhookSecret) {
    throw forbidden("Webhook Mercado Pago no configurado.");
  }

  const signature = req.headers["x-signature"];
  const requestId = req.headers["x-request-id"];
  if (!signature || !requestId) {
    throw forbidden("Webhook Mercado Pago sin firma.");
  }

  const parts = String(signature).split(",").reduce((acc, part) => {
    const [key, value] = part.split("=");
    acc[key?.trim()] = value?.trim();
    return acc;
  }, {});
  const ts = parts.ts;
  const hash = parts.v1;
  const dataId = String(req.query["data.id"] || req.body?.data?.id || req.body?.id || "").toLowerCase();
  if (!/^\d+$/.test(String(ts || "")) || !dataId || (req.query["data.id"] && req.body?.data?.id && String(req.query["data.id"]).toLowerCase() !== String(req.body.data.id).toLowerCase())) throw forbidden("Firma Mercado Pago invalida.");
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", env.mercadoPagoWebhookSecret)
    .update(manifest)
    .digest("hex");

  const received = Buffer.from(hash || "", "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (!hash || received.length !== expectedBuffer.length || !crypto.timingSafeEqual(received, expectedBuffer)) {
    throw forbidden("Firma Mercado Pago invalida.");
  }
}

async function createAdminCreditCheckout(user, businessId, body) {
  require('./adminAccessPolicy').requireAdminAccess(user);
  return createCreditCheckout({...user, business_id: businessId}, body, {
    source: 'admin_recharges',
    returnPath: '/admin/?recharge_business=' + encodeURIComponent(businessId),
  });
}

async function createCreditCheckout(user, body, context = {}) {
  if (!user.business_id) {
    throw badRequest("Este usuario no tiene negocio asignado.");
  }
  if (!canAccessBusiness(user, user.business_id)) {
    throw forbidden("No puedes comprar tickets QR para este negocio.");
  }

  const offer = findPackageOffer(body.package_code);
  if (!offer) {
    throw badRequest("Paquete QR no disponible.");
  }
  const access=await assertActiveSubscriptionForTicketPurchase(user);
  if(offer.kind==='GIFTCARDS'&&!access.plan.features.gift_cards)throw forbidden('Las Gift Cards no están incluidas en tu programa actual.');
  if(offer.kind==='GIFTCARDS'&&Number.isFinite(access.plan.limits?.gift_cards_total))throw forbidden('Tu muestra tiene un cupo total. Elige una suscripción antes de comprar emisiones adicionales.');
  if (!offer.subscriber_allowed) {
    throw badRequest("Paquete QR no disponible para suscriptores.");
  }

  const intent = await createPortalCheckoutIntent(user, {
    package_code: offer.code,
    package_size: offer.package_size,
    package_title: offer.title,
    price_cop: offer.price_cop,
    metadata: {
        source: context.source || "business_portal",
        requested_by_email: user.email,
      },
  }, body);
  const purchaseOrder = intent.order;
  if (intent.reused) return mapPurchaseOrder(purchaseOrder);

  let preference;
  try {
    preference = await mpRequest("/checkout/preferences", {
      method: "POST",
      body: JSON.stringify({
      items: [
        {
          id: offer.code,
          title: offer.kind==='GIFTCARDS'?offer.title:`${offer.title} - ${trafficLabel(offer.package_size)}`,
          quantity: 1,
          unit_price: Number(offer.price_cop),
          currency_id: "COP",
        },
      ],
      payer: {
        email: user.email,
        name: user.full_name || undefined,
      },
      external_reference: purchaseOrder.external_reference,
      notification_url: webhookUrl(),
      back_urls: {
        success: appUrl(`${context.returnPath || '/empresa/?view=account'}&payment=success&order=${purchaseOrder.id}${context.returnPath ? '#recargas' : ''}`),
        failure: appUrl(`${context.returnPath || '/empresa/?view=account'}&payment=failure&order=${purchaseOrder.id}${context.returnPath ? '#recargas' : ''}`),
        pending: appUrl(`${context.returnPath || '/empresa/?view=account'}&payment=pending&order=${purchaseOrder.id}${context.returnPath ? '#recargas' : ''}`),
      },
      metadata: {
        order_id: purchaseOrder.id,
        business_id: user.business_id,
        package_code: offer.code,
      },
      payment_methods: digitalOnlyPaymentMethods(),
      ...(shouldEnableAutoReturn() ? { auto_return: "approved" } : {}),
      }),
    });
  } catch (error) {
    await saveCheckoutError(purchaseOrder.id, error);
    throw error;
  }

  return mapPurchaseOrder(await saveCheckoutReady(purchaseOrder.id, preference));
}

async function createStorageAddonCheckout(user, body) {
  if (!user.business_id || !canAccessBusiness(user, user.business_id)) {
    throw forbidden("No puedes comprar almacenamiento para este negocio.");
  }
  await assertActiveSubscriptionForTicketPurchase(user);
  const offer = storageAddonOffer(body.addon_code);
  if (!offer) throw badRequest("Ampliacion de almacenamiento no disponible.");
  const orderResult = await query(
    `insert into business_storage_addon_orders
      (business_id, created_by_user_id, addon_code, addon_name, storage_bytes, price_cop, external_reference)
     values ($1, $2, $3, $4, $5, $6, gen_random_uuid()::text)
     returning *`,
    [user.business_id, user.id, offer.code, offer.name, offer.storage_bytes, offer.price_cop]
  );
  const order = orderResult.rows[0];
  const preference = await mpRequest("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [{ id: offer.code, title: `Qori - ${offer.name} de almacenamiento`, quantity: 1, unit_price: Number(offer.price_cop), currency_id: "COP" }],
      payer: { email: user.email, name: user.full_name || undefined },
      external_reference: order.external_reference,
      notification_url: webhookUrl(),
      back_urls: { success: appUrl("/empresa/?payment=success&storage=success"), failure: appUrl("/empresa/?payment=failure&storage=failure"), pending: appUrl("/empresa/?payment=pending&storage=pending") },
      metadata: { storage_addon_order_id: order.id, business_id: user.business_id, addon_code: offer.code },
      payment_methods: digitalOnlyPaymentMethods(),
      ...(shouldEnableAutoReturn() ? { auto_return: "approved" } : {}),
    }),
  });
  const updated = await query(
    `update business_storage_addon_orders set mercado_pago_preference_id = $2, checkout_url = $3,
       sandbox_checkout_url = $4, payment_payload = $5::jsonb, updated_at = now() where id = $1 returning *`,
    [order.id, preference.id || null, preference.init_point || null, preference.sandbox_init_point || null, JSON.stringify(preference)]
  );
  return updated.rows[0];
}

async function createSubscriptionRenewalCheckout(user, body) {
  if (!user.business_id) {
    throw badRequest("Este usuario no tiene negocio asignado.");
  }
  if (!canAccessBusiness(user, user.business_id)) {
    throw forbidden("No puedes renovar la suscripcion de este negocio.");
  }

  const plan = listPlans().find((item) => (
    item.code === body.plan_code
    && item.category === "subscription"
    && item.public_signup_available !== false
    && !item.testing_plan
  ));
  if (!plan || !plan.monthly_price_cop) {
    throw badRequest("Plan mensual no disponible para renovacion automatica.");
  }

  const currentBusiness = await query(
    `select plan_code, settings, subscription_current_period_ends_at, subscription_auto_renew_enabled, mercado_pago_preapproval_id, subscription_auto_renew_status
     from businesses
     where id = $1`,
    [user.business_id]
  );
  const currentPlan = listPlans().find((item) => item.code === currentBusiness.rows[0]?.plan_code);
  const mandate = currentBusiness.rows[0];
  if (body.grace_due_at) {
    const { plan: current } = await getBusinessSubscription(user.business_id);
    if (current.code !== plan.code || current.access_status !== 'GRACE' || current.official_payment_due_at !== body.grace_due_at) {
      throw badRequest("La vigencia del plan cambió. Actualiza el portal antes de continuar.");
    }
  }
  if (mandate?.mercado_pago_preapproval_id && !["CANCELLED", "EXPIRED"].includes(mandate.subscription_auto_renew_status)) throw badRequest("Cancela el cobro automático antes de pagar manualmente o cambiar de plan para evitar dos cobros.");
  const mode = checkoutPolicy.paymentMode(plan, body);
  if (plan.billing_period === "prepaid") {
    if (currentPlan?.code === PLAN_CODES.DESPEGA) throw badRequest("Despega no requiere renovar mensualidad. Recarga tickets desde tu cuenta.");
    if (currentBusiness.rows[0]?.subscription_auto_renew_enabled) throw badRequest("Cancela el cobro automatico vigente antes de cambiar a Despega prepago.");
  }
  if (!currentPlan || (!require('./freeProgramPolicy').isFreeProgram(currentPlan.code) && !["subscription", "ticket_base", "growth_temporal", "prepaid"].includes(currentPlan.category))) {
    throw badRequest("Este negocio no puede activar una mensualidad del portal.");
  }

  if (mode === 'recurring_card') {
    const result = await createSubscriptionAutoRenewal(user, body, { initialCheckout: true });
    return result.order;
  }

  const monthlyQrIncluded = Number(plan.limits?.monthly_qr_included || plan.qr_monthly_included || 0);
  const chargeStartDate = nextSubscriptionChargeDate(currentBusiness.rows[0]?.subscription_current_period_ends_at);
  const charge = monthlyChargeForBusiness(plan, currentBusiness.rows[0], chargeStartDate);
  const periodLabel = billingPeriodLabel(plan);
  const intent = await createPortalCheckoutIntent(user, {
    package_code: plan.code,
    package_size: monthlyQrIncluded,
    package_title: `${plan.name} - renovacion ${periodLabel}`,
    price_cop: charge.price_cop,
    metadata: {
        source: "business_portal_subscription_renewal",
        requested_by_email: user.email,
        special_pricing: charge.special_pricing_applied ? {
          label: charge.special_pricing_label,
          standard_price_cop: charge.standard_price_cop,
          charged_price_cop: charge.price_cop,
          ends_at: charge.special_pricing_ends_at,
        } : null,
        signup: {
          type: "portal_monthly_subscription",
          business_id: user.business_id,
          user_id: user.id,
          email: user.email,
          plan_code: plan.code,
          plan_price_cop: charge.price_cop,
          standard_plan_price_cop: charge.standard_price_cop,
          billing_period: plan.billing_period || "monthly",
          billing_cycle: plan.billing_period === "prepaid" ? "prepaid" : "monthly",
          billing_frequency: plan.billing_frequency || 1,
          billing_frequency_type: plan.billing_frequency_type || "months",
          renewal: true,
          payment_mode: mode,
        },
      },
  }, body);
  const purchaseOrder = intent.order;
  if (intent.reused) return mapPurchaseOrder(purchaseOrder);

  let preference;
  try {
    preference = await mpRequest("/checkout/preferences", {
      method: "POST",
      body: JSON.stringify({
      items: [
        {
          id: plan.code,
          title: `${plan.name} - renovacion ${periodLabel} Sales Machine`,
          quantity: 1,
          unit_price: Number(charge.price_cop),
          currency_id: "COP",
        },
      ],
      payer: {
        email: user.email,
        name: user.full_name || undefined,
      },
      external_reference: purchaseOrder.external_reference,
      notification_url: webhookUrl(),
      back_urls: {
        success: appUrl(`/empresa/?payment=success&renewal=success&order=${purchaseOrder.id}`),
        failure: appUrl(`/empresa/?payment=failure&renewal=failure&order=${purchaseOrder.id}`),
        pending: appUrl(`/empresa/?payment=pending&renewal=pending&order=${purchaseOrder.id}`),
      },
      metadata: {
        order_id: purchaseOrder.id,
        business_id: user.business_id,
        user_id: user.id,
        plan_code: plan.code,
        plan_price_cop: charge.price_cop,
        special_pricing_applied: charge.special_pricing_applied,
        signup_type: "portal_monthly_subscription",
        renewal: true,
      },
      payment_methods: checkoutPolicy.manualMethods(digitalOnlyPaymentMethods(), plan),
      ...(shouldEnableAutoReturn() ? { auto_return: "approved" } : {}),
      }),
    });
  } catch (error) {
    await saveCheckoutError(purchaseOrder.id, error);
    throw error;
  }

  return mapPurchaseOrder(await saveCheckoutReady(purchaseOrder.id, preference));
}

async function createSubscriptionAutoRenewal(user, body, options = {}) {
  if (body.plan_code === PLAN_CODES.DESPEGA) {
    throw badRequest("Despega es prepago y no admite cobro mensual automatico.");
  }
  if (!user.business_id) {
    throw badRequest("Este usuario no tiene negocio asignado.");
  }
  if (!canAccessBusiness(user, user.business_id)) {
    throw forbidden("No puedes configurar cobro automatico para este negocio.");
  }

  const plan = listPlans().find((item) => (
    item.code === body.plan_code
    && item.category === "subscription"
    && item.public_signup_available !== false
    && !item.testing_plan
  ));
  if (!plan || !plan.monthly_price_cop) {
    throw badRequest("Plan mensual no disponible para cobro automatico.");
  }

  const currentBusiness = await query(
    `select plan_code, settings, subscription_current_period_ends_at, subscription_auto_renew_cancelled_at
     from businesses
     where id = $1 and is_active = true`,
    [user.business_id]
  );
  const currentPlan = listPlans().find((item) => item.code === currentBusiness.rows[0]?.plan_code);
  if (!options.initialCheckout && currentPlan?.category !== "subscription" && !plan.testing_plan) {
    throw badRequest("Este negocio no tiene una mensualidad del portal para activar cobro automatico.");
  }

  const monthlyQrIncluded = Number(plan.limits?.monthly_qr_included || plan.qr_monthly_included || 0);
  const current = currentBusiness.rows[0];
  if (!current) throw badRequest('El negocio no está activo.');
  const currentEnd = optionsDate(current.subscription_current_period_ends_at);
  const chargeStartDate = options.initialCheckout
    ? (current.plan_code === plan.code && currentEnd > new Date() ? currentEnd : null)
    : firstAutoRenewalChargeDate(plan, current.subscription_current_period_ends_at);
  const commercial = currentBusiness.rows[0]?.settings?.qori_commercial;
  if (commercial?.status === "ACTIVE" && commercial.plan_code === plan.code && commercial.discount_percent > 0 && new Date(commercial.discount_ends_at) > new Date()) {
    throw badRequest("Mientras esté vigente tu descuento comercial, elige PSE o saldo Mercado Pago · pago único. Podrás inscribir la tarjeta con cobro automático al terminar el beneficio.");
  }
  const charge = monthlyChargeForBusiness(plan, currentBusiness.rows[0], chargeStartDate || new Date());
  const { frequency, frequency_type: frequencyType } = planBillingFrequency(plan);
  const periodLabel = billingPeriodLabel(plan);
  const stableKey = crypto.createHash('sha256').update(JSON.stringify([user.business_id, plan.code, current.subscription_current_period_ends_at, current.subscription_auto_renew_cancelled_at, 'card-enrollment'])).digest('hex');
  const intentBody = { ...body, idempotency_key: [stableKey.slice(0,8),stableKey.slice(8,12),'4'+stableKey.slice(13,16),'a'+stableKey.slice(17,20),stableKey.slice(20,32)].join('-') };
  const intent = await createPortalCheckoutIntent(user, {
    package_code: plan.code,
    package_size: monthlyQrIncluded,
    package_title: `${plan.name} - cobro automatico ${periodLabel}`,
    price_cop: charge.price_cop,
    metadata: {
        source: "business_portal_subscription_auto_renewal",
        requested_by_email: user.email,
        special_pricing: charge.special_pricing_applied ? {
          label: charge.special_pricing_label,
          standard_price_cop: charge.standard_price_cop,
          charged_price_cop: charge.price_cop,
          ends_at: charge.special_pricing_ends_at,
        } : null,
        signup: {
          type: "portal_monthly_subscription_auto_renewal",
          business_id: user.business_id,
          user_id: user.id,
          email: user.email,
          plan_code: plan.code,
          plan_price_cop: charge.price_cop,
          standard_plan_price_cop: charge.standard_price_cop,
          billing_period: plan.billing_period || "monthly",
          billing_frequency: frequency,
          billing_frequency_type: frequencyType,
          auto_renew: true,
          payment_mode: 'recurring_card',
          initial_checkout: Boolean(options.initialCheckout),
          previous_plan_code: current.plan_code,
          renewal_consent: checkoutPolicy.consentRecord(user, plan, charge.price_cop),
          first_charge_at: chargeStartDate?.toISOString() || null,
        },
      },
  }, intentBody);
  const purchaseOrder = intent.order;
  let preapproval;
  try {
    const recovered = await mpRequest("/preapproval/search?" + new URLSearchParams({ external_reference: purchaseOrder.external_reference }));
    const matches = (recovered.results || []).filter(item => item.external_reference === purchaseOrder.external_reference && !["cancelled", "expired"].includes(item.status));
    if (matches.length > 1) throw badRequest("Hay varias autorizaciones asociadas. Se requiere revisión antes de continuar.");
    preapproval = matches[0] || await mpRequest("/preapproval", {
      method: "POST",
      body: JSON.stringify({
      reason: `${plan.name} - renovación Qori (${periodLabel})`,
      external_reference: purchaseOrder.external_reference,
      payer_email: user.email,
      back_url: appUrl(`/empresa/?subscription=automatic&order=${purchaseOrder.id}`),
      status: "pending",
      auto_recurring: {
        frequency,
        frequency_type: frequencyType,
        transaction_amount: Number(charge.price_cop),
        currency_id: "COP",
        ...(chargeStartDate ? { start_date: chargeStartDate.toISOString() } : {}),
        ...(charge.special_pricing_applied && charge.special_pricing_ends_at ? { end_date: charge.special_pricing_ends_at } : {}),
      },
      }),
    });
  } catch (error) {
    await saveCheckoutError(purchaseOrder.id, error);
    throw error;
  }

  const updatedOrder = await saveCheckoutReady(purchaseOrder.id, preapproval);

  await query(
    `update businesses
     set subscription_auto_renew_enabled = false,
         subscription_auto_renew_status = $2,
         mercado_pago_preapproval_id = $3,
         subscription_auto_renew_checkout_url = $4,
         subscription_auto_renew_cancelled_at = null,
         subscription_auto_renew_authorized_at = null,
         settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{subscription}',
           coalesce(settings->'subscription', '{}'::jsonb) || jsonb_build_object('auto_renew_status',$2::text,'auto_renew_plan_code',$5::text,'auto_renew_provider_updated_at',null,'auto_renew_next_payment_at',null,'auto_renew_amount_cop',null),true),
         updated_at = now()
     where id = $1`,
    [
      user.business_id,
      String(preapproval.status || "pending").toUpperCase(),
      preapproval.id || null,
      preapproval.init_point || preapproval.sandbox_init_point || null,
      plan.code,
    ]
  );

  return {
    order: mapPurchaseOrder(updatedOrder),
    auto_renewal: {
      status: String(preapproval.status || "pending").toUpperCase(),
      mercado_pago_preapproval_id: preapproval.id || null,
      checkout_url: preapproval.init_point || null,
      sandbox_checkout_url: preapproval.sandbox_init_point || null,
      first_charge_at: chargeStartDate?.toISOString() || null,
    },
  };
}

async function createPrepaidSignupCheckout(client, payload) {
  const offer = findPackageOffer(payload.package_code);
  if (!offer || !offer.base_access_allowed || !isBaseAccessPackage(offer.package_size)) {
    throw badRequest("Compra T200 o superior para activar tu Portal RMS sin mensualidad.");
  }

  const order = await client.query(
    `insert into qr_credit_purchase_orders
      (business_id, created_by_user_id, package_code, package_size, package_title, price_cop, external_reference, metadata)
     values ($1, $2, $3, $4, $5, $6, gen_random_uuid()::text, $7::jsonb)
     returning *`,
    [
      payload.business_id,
      payload.user_id,
      offer.code,
      offer.package_size,
      offer.title,
      offer.price_cop,
      JSON.stringify({
        source: "public_ticket_base_signup",
        signup: {
          type: "ticket_base_access",
          business_id: payload.business_id,
          user_id: payload.user_id,
          email: payload.email,
          plan_type: "ticket_base",
          initial_package_code: offer.code,
          initial_package_size: offer.package_size,
        },
      }),
    ]
  );
  const purchaseOrder = order.rows[0];

  const preference = await mpRequest("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          id: offer.code,
          title: `${offer.title} - activacion Portal RMS Base`,
          quantity: 1,
          unit_price: Number(offer.price_cop),
          currency_id: "COP",
        },
      ],
      payer: {
        email: payload.email,
        name: payload.full_name || undefined,
      },
      external_reference: purchaseOrder.external_reference,
      notification_url: webhookUrl(),
      back_urls: {
        success: appUrl("/paquetes/?signup=success"),
        failure: appUrl("/paquetes/?signup=failure"),
        pending: appUrl("/paquetes/?signup=pending"),
      },
      metadata: {
        order_id: purchaseOrder.id,
        business_id: payload.business_id,
        user_id: payload.user_id,
        package_code: offer.code,
        signup_type: "ticket_base_access",
      },
      payment_methods: digitalOnlyPaymentMethods(),
      ...(shouldEnableAutoReturn() ? { auto_return: "approved" } : {}),
    }),
  });

  const updated = await client.query(
    `update qr_credit_purchase_orders
     set mercado_pago_preference_id = $2,
         checkout_url = $3,
         sandbox_checkout_url = $4,
         payment_payload = $5,
         updated_at = now()
     where id = $1
     returning *`,
    [
      purchaseOrder.id,
      preference.id || null,
      preference.init_point || null,
      preference.sandbox_init_point || null,
      preference,
    ]
  );

  return mapPurchaseOrder(updated.rows[0]);
}

async function createPortalSignupCheckout(client, payload) {
  const plan = listPlans().find((item) => (
    item.code === payload.plan_code
    && item.category === "subscription"
    && item.public_signup_available !== false
    && !item.testing_plan
  ));
  if (!plan || !plan.monthly_price_cop) {
    throw badRequest("Plan mensual no disponible para pago automatico.");
  }
  if (payload.billing_cycle && payload.billing_cycle !== "monthly" && !(plan.billing_period === "prepaid" && payload.billing_cycle === "prepaid")) {
    throw badRequest("Los planes publicos de Qori se cobran exclusivamente por mensualidad.");
  }

  const billingCycle = plan.billing_period === "prepaid" ? "prepaid" : "monthly";
  const planPriceCop = Number(plan.monthly_price_cop);
  const mode = checkoutPolicy.paymentMode(plan, payload);
  const recurring = mode === 'recurring_card';
  const subscriptionType = recurring ? 'portal_monthly_subscription_auto_renewal' : 'portal_monthly_subscription';
  const billingLabel = plan.billing_period === "prepaid" ? "prepago" : "mensualidad";
  const order = await client.query(
    `insert into qr_credit_purchase_orders
      (business_id, created_by_user_id, package_code, package_size, package_title, price_cop, external_reference, metadata)
     values ($1, $2, $3, $4, $5, $6, gen_random_uuid()::text, $7::jsonb)
     returning *`,
    [
      payload.business_id,
      payload.user_id,
      plan.code,
      0,
      `${plan.name} - ${plan.billing_period === "prepaid" ? "pago prepago" : `suscripcion ${billingLabel}`}`,
      planPriceCop,
      JSON.stringify({
        source: "public_portal_signup",
        signup: {
          type: subscriptionType,
          activation_flow: recurring ? 'subscription_preapproval' : 'checkout_preference',
          requires_card_enrollment: recurring,
          payment_mode: mode,
          auto_renew: recurring,
          initial_checkout: recurring,
          previous_plan_code: plan.code,
          renewal_consent: recurring ? checkoutPolicy.consentRecord(payload, plan, planPriceCop) : null,
          business_id: payload.business_id,
          user_id: payload.user_id,
          email: payload.email,
          plan_code: plan.code,
          billing_cycle: billingCycle,
          courtesy_tickets_quantity: Number(plan.limits?.welcome_courtesy_tickets || 0),
          plan_price_cop: planPriceCop,
          sales_advisor_code: payload.sales_advisor_code || null,
        },
      }),
    ]
  );
  const purchaseOrder = order.rows[0];

  const checkout = recurring ? await mpRequest('/preapproval', {
    method: 'POST',
    body: JSON.stringify({ reason: plan.name + ' - suscripción mensual Qori', external_reference: purchaseOrder.external_reference,
      payer_email: payload.email, back_url: appUrl('/paquetes/?signup=automatic'), status: 'pending',
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: planPriceCop, currency_id: 'COP' } }),
  }) : await createPublicPlanPaymentPreference(payload, plan, purchaseOrder, planPriceCop, billingLabel);
  if (recurring) await client.query(    "update businesses set mercado_pago_preapproval_id=$2,subscription_auto_renew_status='PENDING',subscription_auto_renew_enabled=false,subscription_auto_renew_checkout_url=$3,settings=jsonb_set(coalesce(settings,'{}'),'{subscription}',coalesce(settings->'subscription','{}') || jsonb_build_object('auto_renew_plan_code',$4::text),true) where id=$1",
    [payload.business_id, checkout.id, checkout.init_point, plan.code]);

  const updated = await client.query(
    `update qr_credit_purchase_orders
     set mercado_pago_preference_id = $2,
         checkout_url = $3,
         sandbox_checkout_url = $4,
         payment_payload = $5,
         updated_at = now()
     where id = $1
     returning *`,
    [
      purchaseOrder.id,
      checkout.id || null,
      checkout.init_point || null,
      checkout.sandbox_init_point || null,
      checkout,
    ]
  );

  return mapPurchaseOrder(updated.rows[0]);
}

async function listCreditOrders(user, options = {}) {
  if (!user.business_id) {
    return [];
  }
  const limit = Math.min(Math.max(Number(options.limit || 20), 1), 40);
  const result = await query(
    `select *
     from qr_credit_purchase_orders
     where business_id = $1
     order by created_at desc
     limit $2`,
    [user.business_id, limit]
  );
  return result.rows.map(mapPurchaseOrder);
}

async function processPreapprovalWebhook(preapprovalId) {
  if (!preapprovalId) {
    return { ignored: true, reason: "missing_preapproval_id" };
  }
  const preapproval = await mpRequest(`/preapproval/${encodeURIComponent(preapprovalId)}`, { method: "GET" });
  if (String(preapproval.id) !== String(preapprovalId)) throw badRequest("La autorización recibida no coincide con la solicitada.");
  const status = String(preapproval.status || "pending").toUpperCase();
  const externalReference = preapproval.external_reference;

  return withTransaction(async (client) => {
    const orderResult = await client.query(
      `select *
       from qr_credit_purchase_orders
       where (mercado_pago_preference_id = $1 or external_reference = $2)
         and metadata->'signup'->>'type' = 'portal_monthly_subscription_auto_renewal'
       order by created_at desc
       limit 1
       for update`,
      [String(preapproval.id || preapprovalId), externalReference || ""]
    );
    const order = orderResult.rows[0];
    if (!order) {
      return { ignored: true, reason: "auto_renewal_order_not_found", preapproval_id: preapprovalId };
    }

    if (preapproval.external_reference !== order.external_reference
      || (order.mercado_pago_preference_id && order.mercado_pago_preference_id !== preapproval.id)) throw badRequest("La autorización no corresponde a esta orden.");
    if (status === "AUTHORIZED" && (preapproval.auto_recurring?.currency_id !== 'COP'
      || Number(preapproval.auto_recurring?.transaction_amount) !== Number(order.price_cop)
      || Number(preapproval.auto_recurring?.frequency) !== 1 || preapproval.auto_recurring?.frequency_type !== 'months')) {
      throw badRequest("La autorización no coincide con el importe y la frecuencia mensual contratados.");
    }
    const locked = (await client.query('select plan_code,mercado_pago_preapproval_id,settings from businesses where id=$1 for update', [order.business_id])).rows[0];
    if (locked.mercado_pago_preapproval_id && locked.mercado_pago_preapproval_id !== preapproval.id) {
      return { ignored: true, reason: 'superseded_preapproval' };
    }
    if (status === 'AUTHORIZED' && (order.package_code === PLAN_CODES.DESPEGA || (locked.plan_code !== order.package_code && !(order.metadata?.signup?.initial_checkout && !order.credited_at && locked.plan_code === order.metadata.signup.previous_plan_code)))) {
      throw badRequest('La autorización corresponde a otro plan o a Despega prepago. Cancélala antes de continuar.');
    }
    const previousVersion = optionsDate(locked.settings?.subscription?.auto_renew_provider_updated_at);
    const remoteVersion = optionsDate(preapproval.last_modified || preapproval.date_created);
    if (previousVersion && remoteVersion && remoteVersion < previousVersion) return { ignored: true, reason: 'older_preapproval' };

    await client.query(
      `update qr_credit_purchase_orders
       set payment_payload = $2,
           updated_at = now()
       where id = $1`,
      [order.id, preapproval]
    );

    await client.query(
      `update businesses
       set subscription_auto_renew_enabled = $2,
           subscription_auto_renew_status = $3,
           mercado_pago_preapproval_id = $4,
           subscription_auto_renew_checkout_url = coalesce($5, subscription_auto_renew_checkout_url),
           subscription_auto_renew_authorized_at = case when $2 then coalesce(subscription_auto_renew_authorized_at, now()) else subscription_auto_renew_authorized_at end,
           subscription_auto_renew_cancelled_at = case when not $2 and $3 in ('CANCELLED', 'PAUSED') then coalesce(subscription_auto_renew_cancelled_at, now()) else subscription_auto_renew_cancelled_at end,
           settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{subscription}', coalesce(settings->'subscription','{}') || $6::jsonb, true),
           updated_at = now()
       where id = $1`,
      [
        order.business_id,
        status === "AUTHORIZED",
        status,
        preapproval.id || preapprovalId,
        preapproval.init_point || preapproval.sandbox_init_point || null,
        JSON.stringify({ auto_renew_status: status, auto_renew_plan_code: order.package_code,
          auto_renew_next_payment_at: preapproval.next_payment_date || null,
          auto_renew_amount_cop: Number(preapproval.auto_recurring?.transaction_amount || order.price_cop),
          auto_renew_provider_updated_at: remoteVersion?.toISOString() || null }),
      ]
    );

    if (order.metadata?.signup?.type === "portal_monthly_subscription" && ["CANCELLED", "PAUSED"].includes(status)) {
      await syncSignupAttributionStatus(client, order.id, "CANCELLED");
    }

    return {
      auto_renewal: {
        business_id: order.business_id,
        status,
        enabled: status === "AUTHORIZED",
        mercado_pago_preapproval_id: preapproval.id || preapprovalId,
      },
    };
  });
}

function normalizeMercadoPagoWebhookTopic(value) {
  const topic = String(value || "").trim().toLowerCase();
  if (["preapproval", "subscription_preapproval"].includes(topic)) {
    return "subscription_preapproval";
  }
  if (topic === "subscription_authorized_payment") {
    return "subscription_authorized_payment";
  }
  if (["payment", "payments"].includes(topic)) {
    return "payment";
  }
  return topic;
}

function approvedPaymentIdFromAuthorizedInvoice(invoice) {
  const payment = invoice?.payment || {};
  if (String(payment.status || "").toLowerCase() !== "approved" || !payment.id) {
    return null;
  }
  return String(payment.id);
}

async function processMercadoPagoWebhook(req) {
  verifyWebhookSignature(req);
  const rawTopic = req.query.type || req.query.topic || req.body?.type || req.body?.topic;
  const topic = normalizeMercadoPagoWebhookTopic(rawTopic);
  const resourceId = req.query["data.id"] || req.body?.data?.id || req.body?.id;
  return processMercadoPagoResource(topic, resourceId);
}

async function verifyManualSubscriptionPayment(reference) {
  if (!reference) throw badRequest("La orden no tiene referencia de pago.");
  const found = await mpRequest('/v1/payments/search?' + new URLSearchParams({
    external_reference: reference, status: 'approved', limit: '50',
  }));
  const matches = (found.results || []).filter(p => p.external_reference === reference && p.status === 'approved');
  if (Number(found.paging?.total || matches.length) > 1 || matches.length > 1) {
    throw badRequest('Hay varios pagos. Se requiere revisar la orden antes de acreditarla.');
  }
  if (!matches[0]?.id) return false;
  await processMercadoPagoResource('payment', String(matches[0].id), reference);
  return true;
}

async function processMercadoPagoResource(topic, resourceId, expectedReference = null) {
  if (topic === "subscription_preapproval") {
    return processPreapprovalWebhook(resourceId);
  }
  if (topic && !["payment", "subscription_authorized_payment"].includes(topic)) {
    return { ignored: true, topic };
  }

  let paymentId = resourceId;
  let authorizedInvoice = null;
  if (topic === "subscription_authorized_payment") {
    if (!resourceId) {
      return { ignored: true, reason: "missing_authorized_payment_id" };
    }
    authorizedInvoice = await mpRequest(`/authorized_payments/${encodeURIComponent(resourceId)}`, { method: "GET" });
    if (String(authorizedInvoice?.id) !== String(resourceId)) throw badRequest("La factura devuelta no coincide con la solicitada.");
    paymentId = approvedPaymentIdFromAuthorizedInvoice(authorizedInvoice) || (authorizedInvoice?.payment?.id ? String(authorizedInvoice.payment.id) : null);
    if (!paymentId) {
      return {
        authorized_payment: {
          id: authorizedInvoice?.id || resourceId,
          status: authorizedInvoice?.payment?.status || authorizedInvoice?.summarized || authorizedInvoice?.status || "pending",
          credited: false,
        },
      };
    }
  }

  if (!paymentId) {
    return { ignored: true, reason: "missing_payment_id" };
  }

  const payment = await mpRequest(`/v1/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
  if (expectedReference && payment.external_reference !== expectedReference) {
    throw badRequest("El pago no corresponde a la referencia de esta orden.");
  }
  if (!authorizedInvoice && payment.external_reference) {
    const source = (await query("select mercado_pago_preference_id from qr_credit_purchase_orders where external_reference=$1 and metadata->'signup'->>'type'='portal_monthly_subscription_auto_renewal'", [payment.external_reference])).rows[0];
    if (source) {
      const found = await mpRequest('/authorized_payments/search?' + new URLSearchParams({payment_id: String(payment.id)}));
      const matches = (found.results || []).filter(item => String(item.payment?.id) === String(payment.id) && String(item.preapproval_id) === String(source.mercado_pago_preference_id));
      if (matches.length !== 1) throw badRequest('La factura del cobro todavía no está disponible. Se verificará nuevamente.');
      authorizedInvoice = matches[0];
    }
  }
  const externalReference = payment.external_reference || authorizedInvoice?.external_reference;
  const preapprovalId = authorizedInvoice?.preapproval_id || "";
  if (!externalReference && !preapprovalId) {
    return { ignored: true, reason: "missing_external_reference" };
  }

  if (String(payment.id) !== String(paymentId)) throw badRequest("La respuesta de pago no coincide con el recurso solicitado.");
  if (payment.live_mode === false && env.isProduction) throw badRequest("Un pago de prueba no puede activar una suscripción de producción.");
  return withTransaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", ["qori-mp-payment:" + String(payment.id)]);
    const storageOrderResult = await client.query(
      `select * from business_storage_addon_orders where external_reference = $1 for update`,
      [externalReference || ""]
    );
    if (storageOrderResult.rowCount) {
      const storageOrder = storageOrderResult.rows[0];
      const storageStatus = mapPaymentStatus(payment.status);
      if (storageStatus !== "APPROVED") {
        const updated = await client.query(
          `update business_storage_addon_orders set status = $2, mercado_pago_payment_id = coalesce(mercado_pago_payment_id, $3),
             payment_payload = $4::jsonb, updated_at = now() where id = $1 returning *`,
          [storageOrder.id, storageStatus, String(payment.id), JSON.stringify(payment)]
        );
        return { storage_order: updated.rows[0], credited: false };
      }
      return { storage_order: await approveStorageAddonOrder(client, storageOrder, payment), credited: false, storage_added: true };
    }
    const orderResult = await client.query(
      `select *
       from qr_credit_purchase_orders
       where external_reference = $1
          or ($2 <> '' and mercado_pago_preference_id = $2)
       order by created_at desc
       limit 1
       for update`,
      [externalReference || "", String(preapprovalId)]
    );
    const order = orderResult.rows[0];
    if (!order) {
      throw notFound("Orden de recarga de tickets no encontrada.");
    }

    let payableOrder = order;
    const signup = order.metadata?.signup;
    const status = mapPaymentStatus(payment.status);
    const isRecurringSubscription = (signup?.type === "portal_monthly_subscription_auto_renewal"
      || signup?.auto_renew === true) && signup?.plan_code !== PLAN_CODES.DESPEGA;
    if (status === "APPROVED" && (isRecurringSubscription || signup?.type === "portal_monthly_subscription")) {
      if (payment.currency_id !== "COP" || Number(payment.transaction_amount) !== Number(order.price_cop)) {
        throw badRequest("El valor o la moneda del pago no coinciden con la suscripción en COP.");
      }
      if (env.isProduction && payment.live_mode !== true) throw badRequest("Mercado Pago no confirmó un pago de producción.");
    }
    if (isRecurringSubscription) {
      if (!authorizedInvoice) throw badRequest('El pago recurrente requiere una factura verificada.');
      const current = (await client.query('select mercado_pago_preapproval_id from businesses where id=$1 for update', [order.business_id])).rows[0];
      if (String(current?.mercado_pago_preapproval_id) !== String(order.mercado_pago_preference_id)) throw badRequest('El cobro pertenece a una autorización reemplazada. Requiere revisión.');
    }
    if (authorizedInvoice && (String(authorizedInvoice.preapproval_id) !== String(order.mercado_pago_preference_id)
      || (authorizedInvoice.external_reference && authorizedInvoice.external_reference !== order.external_reference))) {
      throw badRequest("La factura no corresponde a la autorización de esta orden.");
    }
    if (isRecurringSubscription && (!payment.currency_id || payment.currency_id !== "COP")) throw badRequest("El cobro recurrente debe estar expresado en COP.");
    const previous = await client.query('select * from qr_credit_purchase_orders where mercado_pago_payment_id=$1 limit 1 for update', [String(payment.id)]);
    if (previous.rows[0]) {
      payableOrder = previous.rows[0];
      if (payableOrder.business_id !== order.business_id || (payableOrder.id !== order.id && payableOrder.metadata?.parent_order_id !== order.id)) throw badRequest("El pago ya pertenece a otra orden.");
      if (payableOrder.credited_at) {
        if (["REJECTED", "CANCELLED"].includes(status)) {
          const reversed = await client.query('update qr_credit_purchase_orders set status=$2,payment_payload=$3,updated_at=now() where id=$1 returning *', [payableOrder.id,status,payment]);
          await syncSignupAttributionStatus(client,payableOrder.id,status,payment.id);
          return {order:mapPurchaseOrder(reversed.rows[0]),credited:false,duplicate:true,reversed:true};
        }
        return {order:mapPurchaseOrder(payableOrder),credited:false,duplicate:true};
      }
    } else if (order.credited_at) {
      if (!isRecurringSubscription) throw badRequest("La orden ya fue pagada. El pago adicional requiere revisión.");
      const recurringOrder = await client.query(
        'insert into qr_credit_purchase_orders (business_id,created_by_user_id,package_code,package_size,package_title,price_cop,external_reference,metadata) values($1,$2,$3,$4,$5,$6,$7,$8) returning *',
        [order.business_id,order.created_by_user_id,order.package_code,order.package_size,order.package_title + ' - ' + payment.id,order.price_cop,
          order.external_reference + ':' + payment.id,{...order.metadata,source: "mercado_pago_auto_renewal_payment",parent_external_reference:order.external_reference,parent_order_id:order.id}]);
      payableOrder = recurringOrder.rows[0];
    }

    if (status !== "APPROVED") {
      const updated = await client.query(
        `update qr_credit_purchase_orders
         set status = $2,
             mercado_pago_payment_id = coalesce(mercado_pago_payment_id, $3),
             payment_payload = $4,
             updated_at = now()
         where id = $1
         returning *`,
        [payableOrder.id, status, String(payment.id), payment]
      );
      await syncSignupAttributionStatus(client, payableOrder.id, status, payment.id);
      return { order: mapPurchaseOrder(updated.rows[0]), credited: false };
    }

    if (isRecurringSubscription && authorizedInvoice?.debit_date) {
      const debit = optionsDate(authorizedInvoice.debit_date);
      if (!debit || debit > new Date(Date.now()+5*60*1000)) throw badRequest("La fecha del cobro recurrente no es válida.");
      payableOrder.metadata = {...payableOrder.metadata, recurring_debit_date: debit.toISOString()};
      await client.query("update qr_credit_purchase_orders set metadata=$2 where id=$1", [payableOrder.id,payableOrder.metadata]);
    }
    return finalizeApprovedCreditPurchase(client, payableOrder, payment, {
      publicLabel: `${payableOrder.package_title} comprado en Mercado Pago`,
      notes: `Recarga automatica Mercado Pago. Payment ID ${payment.id}.`,
    });
  });
}

async function createDemoCreditPurchase(user, body) {
  if (!user.business_id) {
    throw badRequest("Este usuario no tiene negocio asignado.");
  }
  if (!canAccessBusiness(user, user.business_id)) {
    throw forbidden("No puedes comprar tickets QR para este negocio.");
  }

  const offer = findPackageOffer(body.package_code);
  if (!offer) {
    throw badRequest("Paquete QR no disponible.");
  }
  await assertActiveSubscriptionForTicketPurchase(user);
  if (!offer.subscriber_allowed) {
    throw badRequest("Paquete QR no disponible para suscriptores.");
  }

  return withTransaction(async (client) => {
    const orderResult = await client.query(
      `insert into qr_credit_purchase_orders
        (business_id, created_by_user_id, package_code, package_size, package_title, price_cop, external_reference, metadata, status)
       values ($1, $2, $3, $4, $5, $6, gen_random_uuid()::text, $7, 'PENDING')
       returning *`,
      [
        user.business_id,
        user.id,
        offer.code,
        offer.package_size,
        offer.title,
        offer.price_cop,
        {
          source: "business_portal_demo",
          requested_by_email: user.email,
          simulated: true,
        },
      ]
    );
    const order = orderResult.rows[0];
    const payment = {
      id: `SIM-${randomUUID()}`,
      status: "approved",
      transaction_amount: Number(offer.price_cop),
      external_reference: order.external_reference,
      payment_type_id: "simulation",
      date_approved: new Date().toISOString(),
      simulated: true,
      title: `${offer.title} - ${trafficLabel(offer.package_size)}`,
    };

    return finalizeApprovedCreditPurchase(client, order, payment, {
      publicLabel: `${offer.title} comprado en simulación`,
      notes: `Recarga simulada para pruebas. Payment ID ${payment.id}.`,
    });
  });
}

function mapPaymentStatus(status) {
  if (status === "approved") return "APPROVED";
  if (["rejected", "cancelled"].includes(status)) return "REJECTED";
  if (["refunded", "charged_back"].includes(status)) return "CANCELLED";
  return "PENDING";
}

function validateApprovedPayment(order, payment) {
  if (payment.status && payment.status !== "approved") throw badRequest("El pago todavía no está aprobado.");
  const amount = Number(payment.transaction_amount || 0);
  if (!Number.isFinite(amount) || amount < Number(order.price_cop)) {
    throw badRequest("El pago aprobado no cubre el valor de la orden.");
  }

  const expectedCurrency = String(order.currency || "COP").trim().toUpperCase();
  const receivedCurrency = String(payment.currency_id || "").trim().toUpperCase();
  if (receivedCurrency && receivedCurrency !== expectedCurrency) {
    throw badRequest("La moneda del pago aprobado no coincide con la orden.");
  }
}

async function finalizeApprovedCreditPurchase(client, order, payment, options = {}) {
  if (order.credited_at) {
    return { order: mapPurchaseOrder(order), credited: false, duplicate: true };
  }

  validateApprovedPayment(order, payment);

  const signup = order.metadata?.signup;
  if (["portal_monthly_subscription", "portal_annual_subscription", "portal_monthly_subscription_auto_renewal"].includes(signup?.type)) {
    return finalizeApprovedPortalSubscription(client, order, payment, signup);
  }

  // Keep historical orders payable while only offering the current four packs.
  if(/^GF(5|10|25|50|100|200|600|2000|6000)$/.test(order.package_code)) {
    if(payment.status!=='approved'||payment.currency_id!=='COP')throw badRequest('La compra de Gift Cards requiere un pago aprobado en COP.');
    validateApprovedPayment(order,payment);
    if(order.credited_at)return {order:mapPurchaseOrder(order),credited:false,duplicate:true};
    const units=order.package_code==='GF5'?5:Number(order.package_code.slice(2));
    if(Number(order.package_size)!==units)throw badRequest('Cantidad de giftcards inconsistente.');
    await client.query('insert into qori_giftcard_credit_accounts(business_id,balance,purchased,welcome_granted) values($1,$2,$2,0) on conflict(business_id) do update set balance=qori_giftcard_credit_accounts.balance+$2,purchased=qori_giftcard_credit_accounts.purchased+$2',[order.business_id,units]);
    const r=await client.query("update qr_credit_purchase_orders set status='APPROVED',mercado_pago_payment_id=$2,payment_payload=$3,credited_at=now(),updated_at=now() where id=$1 returning *",[order.id,String(payment.id),payment]);
    return {order:mapPurchaseOrder(r.rows[0]),credited:true,giftcards_added:units};
  }
  const account = await addQrCredits(client, {
    business_id: order.business_id,
    package_size: order.package_size,
    public_label: options.publicLabel || `${order.package_title} comprado en Mercado Pago`,
    notes: options.notes || `Recarga automatica Mercado Pago. Payment ID ${payment.id}.`,
    created_by_user_id: order.created_by_user_id,
  });

  if (isBaseAccessPackage(order.package_size) && !require('./freeProgramPolicy').isFreeProgram((await client.query('select plan_code from businesses where id=$1',[order.business_id])).rows[0]?.plan_code)) {
    await activateTicketBaseAccess(client, order.business_id, order.created_by_user_id, {
      source: signup?.type || "ticket_purchase",
    });
  }

  if (signup?.growth_source === "gamified_campaign_service" || signup?.service === "gamified_campaign_service") {
    await activateGrowthTemporalAccess(client, order.business_id, order.created_by_user_id, "gamified_campaign_service");
  }

  const updated = await client.query(
    `update qr_credit_purchase_orders
     set status = 'APPROVED',
         mercado_pago_payment_id = $2,
         payment_payload = $3,
         credited_at = now(),
         updated_at = now()
     where id = $1
     returning *`,
    [order.id, String(payment.id), payment]
  );

  if (signup?.type === "prepaid_qr_validator") {
    await activateTicketBaseAccess(client, order.business_id, order.created_by_user_id, {
      source: "legacy_prepaid_qr_validator",
    });
  }

  return {
    order: mapPurchaseOrder(updated.rows[0]),
    credit_account: mapPublicCreditAccount(account),
    credited: true,
  };
}

function optionsDate(value) { const date = value ? new Date(value) : null; return date && Number.isFinite(date.getTime()) ? date : null; }

async function finalizeApprovedPortalSubscription(client, order, payment, signup) {
  if (order.credited_at) {
    return { order: mapPurchaseOrder(order), credited: false, duplicate: true };
  }

  validateApprovedPayment(order, payment);

  const planCode = signup.plan_code || order.package_code;
  const plan = listPlans().find((item) => (
    item.code === planCode
    && item.category === "subscription"
    && item.public_signup_available !== false
    && !item.testing_plan
  ));
  if (!plan || order.package_code !== planCode) {
    throw badRequest("La orden aprobada no coincide con un plan canonico activable.");
  }
  const currentPeriod = await client.query(
    `select plan_code, subscription_current_period_ends_at, mercado_pago_preapproval_id
     from businesses
     where id = $1
     for update`,
    [order.business_id]
  );
  const currentEnd = currentPeriod.rows[0]?.subscription_current_period_ends_at
    ? new Date(currentPeriod.rows[0].subscription_current_period_ends_at)
    : null;
  const now = new Date();
  const initialPlanChange = signup.initial_checkout && !order.metadata?.parent_order_id && currentPeriod.rows[0]?.plan_code === signup.previous_plan_code;
  if (signup.type === 'portal_monthly_subscription_auto_renewal' && currentPeriod.rows[0]?.plan_code !== planCode && !initialPlanChange) {
    throw badRequest('El plan del negocio cambió. El cobro de la autorización anterior requiere revisión administrativa.');
  }
  const previousPlan = listPlans().find(item => item.code === currentPeriod.rows[0]?.plan_code);
  let firstPaidPlan = !previousPlan?.monthly_price_cop || previousPlan.category !== 'subscription';
  const recovery = order.metadata?.reconciliation;
  let preservedEnd = null;
  if (recovery?.requested && recovery.authorized_by && recovery.preserve_period_end) {
    preservedEnd = optionsDate(recovery.preserve_period_end);
    if (!preservedEnd || !currentEnd || preservedEnd.getTime() !== currentEnd.getTime() || currentPeriod.rows[0]?.plan_code !== planCode || preservedEnd <= now) throw badRequest('La renovación cambió desde que se solicitó verificar el pago. Revisa la ficha.');
    const prior = await client.query("select 1 from qr_credit_purchase_orders where business_id=$1 and id<>$2 and status='APPROVED' and credited_at is not null and metadata->'signup'->>'type' in ('portal_monthly_subscription','portal_annual_subscription','portal_monthly_subscription_auto_renewal') limit 1", [order.business_id,order.id]);
    firstPaidPlan = !prior.rowCount;
  }
  const scheduled = optionsDate(order.metadata?.recurring_debit_date);
  const approvedAt = optionsDate(payment.date_approved);
  if (preservedEnd && !approvedAt) throw badRequest('Mercado Pago no devolvió la fecha de aprobación; requiere revisión.');
  const periodEnd = preservedEnd ? approvedAt : scheduled || (!firstPaidPlan && plan.billing_period !== "prepaid" && currentEnd && currentEnd > now ? currentEnd : now);
  const billingCycle = plan.billing_period === "prepaid" ? "prepaid" : normalizeBillingCycle(signup.billing_cycle || (signup.type === "portal_annual_subscription" ? "annual" : "monthly"));
  let nextPeriodEnd = addPlanBillingPeriod(periodEnd, plan, billingCycle);
  const advancesPeriod = !scheduled || !currentEnd || nextPeriodEnd > currentEnd;
  if (scheduled && currentEnd && nextPeriodEnd < currentEnd) nextPeriodEnd = currentEnd;
  if (preservedEnd) {
    if (periodEnd >= preservedEnd) throw badRequest('La fecha del pago no corresponde al periodo activado.');
    nextPeriodEnd = preservedEnd;
  }

  await ensureCreditAccount(client, order.business_id);
  let account = null;
  let courtesyTicketsGranted = false;
  if (signup.initial_package_code && Number(order.package_size || 0) > 0) {
    account = await addQrCredits(client, {
      business_id: order.business_id,
      package_size: order.package_size,
      public_label: `${order.package_title} comprado al activar el portal`,
      notes: `Paquete inicial de tickets al activar Portal RMS. Payment ID ${payment.id}.`,
      created_by_user_id: order.created_by_user_id,
    });
  }
  // A first paid plan preserves unused trial/free credits as existing balance.
  // Normal paid renewals keep the established non-accumulating period policy.
  if (firstPaidPlan) await client.query('update business_qr_credit_accounts set included_balance=0 where business_id=$1', [order.business_id]);
  const included = advancesPeriod ? await resetIncludedTickets(client, {
    business_id:order.business_id, quantity:Number(plan.limits?.welcome_courtesy_tickets||0),
    period_key:order.id,created_by_user_id:order.created_by_user_id
  }) : {account: await ensureCreditAccount(client, order.business_id), granted:false};
  account=included.account; courtesyTicketsGranted=included.granted;
  const commissionStart = await require('./sellerCommissionPeriod').commissionStartsAt(client, order.business_id, order.id, periodEnd);
  const updated = await client.query(
    `update qr_credit_purchase_orders
     set status = 'APPROVED',
         mercado_pago_payment_id = $2,
         payment_payload = $3,
         metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{commission_period}', $4::jsonb),
         credited_at = now(),
         updated_at = now()
     where id = $1
     returning *`,
    [order.id, String(payment.id), payment, JSON.stringify({starts_at:commissionStart.toISOString(),billing_starts_at:periodEnd.toISOString(),ends_at:nextPeriodEnd?.toISOString() || null})]
  );

  await client.query(
    `update businesses
     set is_active = true,
         plan_code = $2,
         plan_type = 'premium_monthly',
         portal_status = 'ACTIVE',
         portal_activated_at = coalesce(portal_activated_at, now()),
         subscription_status = 'ACTIVE',
         subscription_started_at = coalesce(subscription_started_at, now()),
         subscription_current_period_ends_at = $3,
         settings = jsonb_set(
           jsonb_set(
             jsonb_set(coalesce(settings, '{}'::jsonb), '{subscription,plan_code}', to_jsonb($2::text), true),
             '{subscription,status}', to_jsonb('ACTIVE'::text), true
           ),
           '{subscription,billing_cycle}', to_jsonb($4::text), true
         ),
         updated_at = now()
     where id = $1`,
    [order.business_id, planCode, nextPeriodEnd?.toISOString() || null, billingCycle]
  );

  await require('./sellerCommissionWorker').releaseDueCommissions(client, order.business_id);

  if (order.created_by_user_id) {
    await client.query(
      `update app_users
       set is_active = true,
           updated_at = now()
       where id = $1 and business_id = $2`,
      [order.created_by_user_id, order.business_id]
    );
  }

  await approveSignupAttribution(client, {
    purchase_order_id: order.id,
    approved_revenue_cop: Number(order.price_cop || 0),
    payment_id: payment.id,
  });

  if (preservedEnd) await client.query("insert into qori_commercial_audit(actor_id,action,entity_type,entity_id,detail) values($1,'SUBSCRIPTION_PAYMENT_RECOVERED','business',$2,$3)",[recovery.authorized_by,order.business_id,{order_id:order.id,payment_id:String(payment.id),provider:'MERCADO_PAGO',amount_cop:Number(order.price_cop),renewal_preserved:preservedEnd.toISOString(),commission_seller_id:order.commission_seller_id,payment_recorded:true}]);

  return {
    order: mapPurchaseOrder(updated.rows[0]),
    subscription: {
      business_id: order.business_id,
      plan_code: planCode,
      status: "ACTIVE",
      billing_cycle: billingCycle,
      current_period_ends_at: nextPeriodEnd?.toISOString() || null,
    },
    credit_account: account ? mapPublicCreditAccount(account) : null,
    courtesy_tickets_granted: courtesyTicketsGranted,
    credited: Boolean(account),
  };
}

function mapPurchaseOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    business_id: row.business_id,
    package_code: row.package_code,
    package_size: Number(row.package_size || 0),
    package_title: row.package_title,
    price_cop: Number(row.price_cop || 0),
    currency: row.currency,
    status: row.status,
    checkout_url: row.checkout_url,
    sandbox_checkout_url: row.sandbox_checkout_url,
    checkout_expires_at: row.checkout_expires_at,
    checkout_error: row.checkout_error,
    order_type: row.metadata?.source || "unknown",
    mercado_pago_preference_id: row.mercado_pago_preference_id,
    mercado_pago_payment_id: row.mercado_pago_payment_id,
    credited_at: row.credited_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

module.exports = {
  __testing: {
    finalizeApprovedCreditPurchase,
    finalizeApprovedPortalSubscription,
    monthlyChargeForBusiness,
    addPlanBillingPeriod,
    approvedPaymentIdFromAuthorizedInvoice,
    normalizeMercadoPagoWebhookTopic,
    validateApprovedPayment,
    verifyWebhookSignature,
  },
  createCreditCheckout,
  createAdminCreditCheckout,
  createStorageAddonCheckout,
  createDemoCreditPurchase,
  createPrepaidSignupCheckout,
  createPortalSignupCheckout,
  createSubscriptionAutoRenewal,
  createSubscriptionRenewalCheckout,
  listCreditOrders,
  processMercadoPagoWebhook,
  processMercadoPagoResource,
  verifyManualSubscriptionPayment,
  processPreapprovalWebhook,
  mpRequest,
};

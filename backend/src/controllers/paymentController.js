const { z } = require("zod");
const { validate } = require("../utils/validators");
const { badRequest } = require("../utils/http");
const { subscriberPackageOffers } = require("../services/packageCatalog");
const {
  createCreditCheckout,
  createStorageAddonCheckout,
  createSubscriptionAutoRenewal,
  createSubscriptionRenewalCheckout,
  listCreditOrders,
  processMercadoPagoWebhook,
} = require("../services/mercadoPagoService");
const { getBusinessSubscription } = require("../services/subscriptionService");

const creditCheckoutSchema = z.object({
  package_code: z.string().trim().min(2).max(40),
  idempotency_key: z.string().uuid().optional(),
});

const subscriptionRenewalSchema = z.object({
  plan_code: z.string().trim().min(2).max(40),
  idempotency_key: z.string().uuid().optional(),
  payment_mode: z.enum(['recurring_card', 'one_time']).optional(),
  auto_renewal_consent: z.boolean().optional(),
  grace_due_at: z.string().datetime().optional(),
});
const storageAddonSchema = z.object({ addon_code: z.string().trim().min(2).max(40) });

async function createQrCreditCheckout(req, res, next) {
  try {
    const body = validate(creditCheckoutSchema, req.body);
    const order = await createCreditCheckout(req.user, body);
    res.status(201).json({ order });
  } catch (error) {
    next(error);
  }
}

async function listQrCreditOffers(req, res, next) {
  try {
    if (!req.user.business_id) {
      throw badRequest("Este usuario no tiene negocio asignado.");
    }
    const subscription = await getBusinessSubscription(req.user.business_id);
    const plan = subscription.plan || {};
    if (plan.category !== "subscription" || plan.raw_status !== "ACTIVE" || (!plan.portal_access_allowed && plan.access_status !== "TICKETS_EXHAUSTED")) {
      throw badRequest("Para comprar tickets internos primero debes activar un plan de suscripcion.");
    }
    res.json({
      packages: subscriberPackageOffers().filter(offer=>offer.kind!=='GIFTCARDS'),
      pricing: {
        display_currency: "COP",
        payment_currency: "COP",
      },
    });
  } catch (error) {
    next(error);
  }
}

async function createSubscriptionCheckout(req, res, next) {
  try {
    const body = validate(subscriptionRenewalSchema, req.body);
    const order = await require('../services/subscriptionAutoRenewalService').withBusinessLock(req.user.business_id, () => createSubscriptionRenewalCheckout(req.user, body));
    res.status(201).json({ order });
  } catch (error) {
    next(error);
  }
}

async function verifySubscriptionCheckout(req, res, next) {
  try {
    const { order_id } = validate(z.object({ order_id: z.string().uuid() }).strict(), req.body);
    const result = await require('../services/subscriptionAutoRenewalService').verifyCheckout(req.user, order_id);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function createStorageCheckout(req, res, next) {
  try {
    const body = validate(storageAddonSchema, req.body);
    const order = await createStorageAddonCheckout(req.user, body);
    res.status(201).json({ order });
  } catch (error) {
    next(error);
  }
}

async function createSubscriptionAutoRenewalCheckout(req, res, next) {
  try {
    const body = validate(subscriptionRenewalSchema, req.body);
    const result = await require('../services/subscriptionAutoRenewalService').create(req.user, body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

async function listQrCreditOrders(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 40);
    res.json({ orders: await listCreditOrders(req.user, { limit }) });
  } catch (error) {
    next(error);
  }
}

async function mercadoPagoWebhook(req, res, next) {
  try {
    const result = await processMercadoPagoWebhook(req);
    res.status(200).json({ ok: true, ...result });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createQrCreditCheckout,
  createSubscriptionAutoRenewalCheckout,
  createSubscriptionCheckout,
  verifySubscriptionCheckout,
  createStorageCheckout,
  listQrCreditOffers,
  listQrCreditOrders,
  mercadoPagoWebhook,
};

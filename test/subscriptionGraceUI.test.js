const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const { planFromBusiness } = require("../backend/src/services/subscriptionService");

const html = fs.readFileSync("empresa/index.html", "utf8").match(/<dialog id="subscriptionGraceDialog"[\s\S]*?<\/dialog>/)[0];
const source = fs.readFileSync("empresa/js/app.js", "utf8");
const functions = source.slice(source.indexOf("async function subscriptionCheckoutUrl("), source.indexOf("async function submitSubscriptionRenewal("));

function setup(t, { code = "STARTER", daysOverdue = 4.5, canBill = true, changes = {}, support = false } = {}) {
  const plan = planFromBusiness({
    plan_code: code, subscription_status: "ACTIVE",
    subscription_current_period_ends_at: new Date(Date.now() - daysOverdue * 86400000),
  });
  const w = new JSDOM(html, { url: "https://example.test/empresa/", runScripts: "outside-only" }).window;
  t.after(() => w.close());
  const dialog = w.document.querySelector("dialog");
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const calls = [];
  Object.assign(w, {
    state: { subscription: { business_name: "Tienda", plan: { ...plan, ...changes } } },
    session: { user: { business_id: "local", support_mode: support } }, SELLER_DEMO_MODE: false,
    canManageBusinessBilling: () => canBill, isBusinessSeller: () => false,
    businessScopeKey: () => "local", isCurrentBusinessScope: () => true, refreshGraceAccess() {},
    copMoney: String, authHeaders: () => ({}), paymentCheckoutIdempotencyKey: scope => scope,
    openAccountSection: section => { w.section = section; },
    api: async (url, options) => {
      assert.equal(url, "/api/payments/subscriptions/checkout");
      calls.push(JSON.parse(options.body));
      return { order: { checkout_url: "#pay" } };
    },
  });
  w.eval(functions);
  w.showSubscriptionGraceDialog();
  return { w, dialog, calls, pay: w.gracePay, automatic: w.graceAutomatic };
}

test("only monthly grace periods trigger the reminder, with the server countdown and Colombian cutoff", t => {
  for (const options of [{ daysOverdue: -1 }, { daysOverdue: 16 }, { code: "DESCUBRE" }, { code: "DESPEGA" }]) {
    assert.equal(setup(t, options).dialog.open, false);
  }
  const { w, dialog, calls } = setup(t, { changes: { grace_period_ends_at: "2027-01-10T00:00:00Z" } });
  assert.equal(dialog.open, true);
  assert.match(w.graceTitle.textContent, /11 días/);
  assert.match(w.graceDeadline.textContent, /9 de enero de 2027/);
  w.graceClose.click();
  assert.equal(dialog.open, false);
  assert.equal(calls.length, 0);
  assert.match(setup(t, { daysOverdue: 14.5 }).w.graceTitle.textContent, /Último día/);
});

test("support sees the owner's deadline, payment options and price without creating orders", async t => {
  const changes = { grace_period_ends_at: "2027-01-01T04:59:59.999Z", days_until_lock: 2 };
  const owner = setup(t, { changes });
  const support = setup(t, { changes, support: true });
  assert.equal(support.dialog.open, true);
  assert.equal(support.dialog.textContent, owner.dialog.textContent);
  assert.match(support.w.graceDeadline.textContent, /31 de diciembre de 2026/);
  assert.match(support.w.graceTitle.textContent, /2 días/);
  for (const checked of [false, true]) {
    if (checked) {
      owner.automatic.click();
      support.automatic.click();
    }
    assert.equal(support.dialog.textContent, owner.dialog.textContent);
    await support.pay.onclick();
    assert.match(support.w.graceError.textContent, /asistencia/);
    assert.equal(support.calls.length, 0);
  }
  support.w.graceLater.click();
  support.w.showSubscriptionGraceDialog();
  assert.equal(support.dialog.open, true);
  assert.equal(support.automatic.checked, false);
  assert.equal(support.w.graceError.textContent, "");
  for (const daysOverdue of [-2, 16]) {
    assert.equal(setup(t, { support: true, daysOverdue }).dialog.open, false);
  }
});

test("renews each current plan directly and requests recurring consent only with the checkbox", async t => {
  for (const code of ["STARTER", "GROWTH", "PRO"]) {
    for (const recurring of [true, false]) {
      const { w, pay, automatic, calls } = setup(t, { code });
      assert.equal(automatic.checked, false);
      if (recurring) automatic.click();
      await Promise.all([pay.onclick(), pay.onclick()]);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].plan_code, code);
      assert.equal(calls[0].grace_due_at, w.state.subscription.plan.official_payment_due_at);
      assert.equal(calls[0].payment_mode, recurring ? "recurring_card" : "one_time");
      assert.equal(calls[0].auto_renewal_consent, recurring);
      assert.equal(w.location.hash, "#pay");
    }
  }
});

test("no checkout for staff or existing mandates, and temporary discounts allow only one-time payment", async t => {
  const staff = setup(t, { canBill: false });
  assert.ok(staff.pay.hidden && staff.automatic.disabled);
  await staff.pay.onclick();
  assert.equal(staff.calls.length, 0);
  for (const status of ["PENDING", "AUTHORIZED", "PAUSED"]) {
    const { w, pay, automatic, calls } = setup(t, { changes: { auto_renew: { mercado_pago_preapproval_id: "existing", status } } });
    assert.ok(automatic.disabled);
    await pay.onclick();
    assert.equal(w.section, "profile");
    assert.equal(calls.length, 0);
  }
  const discount = setup(t, { changes: { commercial: { discount_percent: 20 } } });
  assert.ok(discount.automatic.disabled);
  await discount.pay.onclick();
  assert.equal(discount.calls[0].payment_mode, "one_time");
});

test("a checkout error allows retry and closing the reminder prevents a late redirect", async t => {
  const { w, pay, dialog } = setup(t);
  w.api = async () => { throw new Error("Pago no disponible"); };
  await pay.onclick();
  assert.equal(w.graceError.textContent, "Pago no disponible");
  assert.ok(dialog.open && !pay.disabled);
  w.api = async () => ({ order: { checkout_url: "#late" } });
  const pending = pay.onclick();
  w.graceLater.click();
  await pending;
  assert.equal(w.location.hash, "");
});

test("a verified renewal closes the reminder and updates the session only for its business", async t => {
  const { w, dialog } = setup(t);
  const saved = [];
  const grace = { business_id: "local", plan: w.state.subscription.plan };
  const paid = { business_id: "local", plan: planFromBusiness({
    plan_code: "STARTER", subscription_status: "ACTIVE",
    subscription_current_period_ends_at: new Date(Date.now() + 30 * 86400000),
  }) };
  let requests = 0;
  Object.assign(w, {
    currentPlan: () => w.state.subscription.plan,
    saveSession(value) { saved.push(value.user.subscription); },
    clearApiResponseCache() {}, renderSubscriptionBanner() {}, applyPlanNavigation() {}, renderAccountView() {},
    setAutoRenewalMessage() {}, showFeedback() {}, loadWorkspace() {}, formatDateOnly: String, needsSubscriptionPayment: () => false,
    setTimeout: callback => callback(),
    api: async (url, opts) => {
      assert.equal(url, "/api/payments/subscriptions/verify");
      assert.deepEqual(JSON.parse(opts.body), { order_id: "specific-order" });
      requests++;
      return requests === 1 ? { subscription: grace, credited: false, status: "PENDING" }
        : { subscription: paid, credited: true, status: "APPROVED" };
    },
  });
  w.eval(source.slice(source.indexOf("function applyVerifiedSubscription("), source.indexOf("async function refreshAccountPaymentReturn(")));
  assert.equal(w.applyVerifiedSubscription({ ...paid, business_id: "another" }), false);
  assert.equal(dialog.open, true);
  await w.verifyReturnedRenewal("specific-order");
  assert.deepEqual(saved.map(s => s.plan.access_status), ["GRACE", "ACTIVE"]);
  assert.equal(dialog.open, false);
  w.showSubscriptionGraceDialog();
  assert.equal(dialog.open, false);
  w.state.subscription = grace;
  w.showSubscriptionGraceDialog();
  assert.equal(dialog.open, true);
  w.api = async () => ({ user: { subscription: paid } });
  await w.refreshGraceAccess();
  assert.equal(dialog.open, false);
});

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { planFromBusiness } = require("../backend/src/services/subscriptionService");

const due = "2026-12-26T00:00:00.000Z";
const cutoff = "2026-12-31T23:59:59.999-05:00";
const regularEnd = "2027-01-10T00:00:00.000Z";
const cap = { period_ends_at: due, ends_at: cutoff };

function plan(grace_period_cap, date = due, code = "STARTER") {
  return planFromBusiness({
    plan_code: code,
    subscription_status: "ACTIVE",
    subscription_current_period_ends_at: new Date(date),
    settings: { subscription: { grace_period_cap } },
  });
}

test("the business retains access through the entire last day in Colombia", t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-30T10:00:00Z") });
  const current = plan(cap);
  assert.equal(current.access_status, "GRACE");
  assert.equal(current.days_until_lock, 2);
  assert.equal(current.official_payment_due_at, due);
  assert.equal(current.grace_period_ends_at, "2027-01-01T04:59:59.999Z");
  t.mock.timers.setTime(Date.parse(cutoff) - 1000);
  assert.equal(plan(cap).days_until_lock, 1);
  t.mock.timers.tick(1000);
  assert.equal(plan(cap).portal_access_allowed, true);
  t.mock.timers.tick(1);
  assert.equal(plan(cap).access_status, "LOCKED");
  assert.equal(plan(cap).portal_access_allowed, false);
  assert.equal(plan(cap).days_until_lock, 0);
  assert.equal(plan().access_status, "GRACE");
  assert.equal(plan().grace_period_ends_at, regularEnd);
  const renewed = plan(cap, "2027-01-26T00:00:00.000Z");
  assert.equal(renewed.access_status, "ACTIVE");
  assert.equal(renewed.grace_period_days, 15);
  assert.equal(renewed.grace_period_ends_at, "2027-02-10T00:00:00.000Z");
});

test("a cap cannot extend grace, predate the due date or add grace to a trial", () => {
  for (const ends_at of ["invalid", "2026-12-20T00:00:00Z", "2027-02-01T00:00:00Z"]) {
    assert.equal(plan({ ...cap, ends_at }).grace_period_ends_at, regularEnd);
  }
  assert.equal(plan(cap, due, "DESCUBRE").grace_period_days, 0);
});

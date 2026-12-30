const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const source = fs.readFileSync('empresa/js/app.js', 'utf8');
function functionSource(name) {
  const start = source.indexOf('function ' + name + '(');
  const end = source.indexOf('\n}', start) + 2;
  assert.ok(start >= 0 && end > start, name);
  return source.slice(start, end);
}

test('support storage and logout leave ordinary company and Admin sessions untouched', () => {
  const dom = new JSDOM('', { url: 'https://qori.test/empresa/?support=qa-session' });
  const { window } = dom;
  window.localStorage.setItem('market_games_admin_session_v1', 'admin-preserved');
  window.localStorage.setItem('qr_business_portal_session_v1', 'customer-preserved');
  window.localStorage.setItem('universal_qr_validator_session_v1', 'validator-preserved');
  window.document.cookie = 'qori_portal_access=customer-cookie; Path=/';
  vm.runInContext(fs.readFileSync('empresa/js/portal-training-access.js', 'utf8'), vm.createContext({window,URLSearchParams}));
  const context = vm.createContext({ window, document: window.document, localStorage: window.localStorage, URLSearchParams,
    APP_VERSION_KEY: 'version', APP_VERSION: 'test', APP_UPDATE_NOTICE_KEY: 'notice', normalizeSession: v => v,
    isSessionExpired: () => false, resetBusinessScopedState() {}, session: null,
  });
  const declarations = source.split('\n').filter(line => /^const (SUPPORT_SESSION_ID|SUPPORT_MODE|PORTAL_SESSION_STORAGE|SELLER_DEMO_MODE|SESSION_KEY|VALIDATOR_SESSION_KEY) =/.test(line)).join('\n');
  vm.runInContext(declarations + '\n' + ['clearPortalAccessCookie', 'syncPortalAccessCookie', 'clearBusinessScopedStorage', 'clearPortalBrowserStorage', 'loadSession', 'saveSession', 'saveValidatorSession'].map(functionSource).join('\n'), context);
  const value = { token: 'support-only', user: { id: 'admin', business_id: 'client', support_mode: true } };
  context.saveSession(value); context.saveValidatorSession(value);
  assert.equal(context.loadSession().token, 'support-only');
  assert.equal(JSON.parse(window.sessionStorage.getItem('qori_support_portal_session:qa-session')).token, 'support-only');
  context.clearPortalBrowserStorage(); context.clearPortalAccessCookie();
  assert.equal(window.sessionStorage.getItem('qori_support_portal_session:qa-session'), null);
  assert.equal(window.localStorage.getItem('market_games_admin_session_v1'), 'admin-preserved');
  assert.equal(window.localStorage.getItem('qr_business_portal_session_v1'), 'customer-preserved');
  assert.equal(window.localStorage.getItem('universal_qr_validator_session_v1'), 'validator-preserved');
  assert.equal(window.document.cookie, 'qori_portal_access=customer-cookie');
  dom.window.close();
});

test('support banner names the company safely, shows expiry and handles failed exit with retry', async () => {
  const dom = new JSDOM('<form id="loginForm"></form><div id="workspace"><div class="content-shell"></div></div>', { url: 'https://qori.test/empresa/?support=qa', runScripts: 'outside-only' });
  dom.window.eval(fs.readFileSync('empresa/js/admin-support.js', 'utf8'));
  let fail = true, calls = 0;
  dom.window.QoriAdminSupport.render({ full_name: 'Admin QA', support: { business_name: '<img src=x onerror=alert(1)>', expires_at: new Date(Date.now() + 1800000).toISOString() } }, async () => { calls++; if (fail) throw new Error('Reintenta el cierre'); });
  const banner = dom.window.document.getElementById('qoriSupportBanner');
  assert.ok(banner.parentNode.classList.contains('content-shell'));
  assert.equal(banner.querySelector('img'), null);
  assert.match(banner.textContent, /Admin QA/); assert.match(banner.textContent, /30 min/);
  await banner.querySelector('button').onclick();
  assert.equal(banner.querySelector('button').disabled, false); assert.equal(banner.querySelector('[role=status]').textContent, 'Reintenta el cierre');
  fail = false; await banner.querySelector('button').onclick(); assert.equal(calls, 2);
  dom.window.QoriAdminSupport.render(null, async () => {});
  assert.equal(dom.window.document.getElementById('loginForm').hidden, true);
  dom.window.close();
});

test('support banner separates subscription deadlines from support time and updates on plan changes', t => {
  const dom = new JSDOM('', { url: 'https://qori.test/empresa/?support=qa', runScripts: 'outside-only' });
  const w = dom.window;
  t.after(() => w.close());
  w.eval(fs.readFileSync('empresa/js/admin-support.js', 'utf8'));
  w.QoriAdminSupport.render({ support_mode: true, support: { business_name: 'QA', expires_at: new Date(Date.now() + 1800000) } });
  const period = w.document.querySelector('[data-support-period]');
  const button = period.querySelector('button');
  const plan = { name: 'Crece', billing_period: 'monthly', access_status: 'GRACE', days_until_lock: 2,
    official_payment_due_at: '2026-12-26T00:00:00Z', grace_period_ends_at: '2027-01-01T04:59:59.999Z',
    grace_period_days: 7, auto_renew: { enabled: false } };
  let opened = 0;
  w.QoriAdminSupport.updateSubscription(plan, 'En gracia', () => opened++);
  assert.match(period.textContent, /Crece · En gracia.*Vencimiento.*Fin de la gracia 31.*Quedan 2 días.*desactivada/);
  assert.equal(button.hidden, false);
  button.click();
  assert.equal(opened, 1);
  w.QoriAdminSupport.updateSubscription({ ...plan, access_status: 'LOCKED' }, 'Bloqueada', null);
  assert.match(period.textContent, /Bloqueada/);
  assert.equal(button.hidden, true);
  assert.doesNotMatch(period.textContent, /Quedan/);
  w.QoriAdminSupport.updateSubscription({ code: 'DESPEGA', billing_period: 'prepaid' }, 'Activa', null);
  assert.match(period.textContent, /Prepago sin mensualidad/);
  assert.doesNotMatch(period.textContent, /Fin de la gracia/);
  w.QoriAdminSupport.render(null);
  assert.equal(period.hidden, true);
});

test('Admin business detail opens a required-reason support form and stores only a tab-scoped session', async () => {
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on('jsdomError', error => { if (!error.message.startsWith('Not implemented: navigation')) errors.push(error.message); });
  const dom = new JSDOM('<div id="accountsWorkspace"></div>', { url: 'https://qori.test/admin/', runScripts: 'outside-only', virtualConsole });
  const w = dom.window;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const company = { id: 'company-qa', name: 'Cliente QA', is_active: true, plan_code: 'GROWTH', subscription_status: 'ACTIVE', users: [], plan: { name: 'Growth', monthly_price_cop: 0 }, updated_at: '2026-12-01' };
  const calls = [];
  const ctx = { user: { role: 'QORI_SUPERADMIN' }, api: async (path, options = {}) => {
    calls.push({ path, options });
    if (path.endsWith('/bootstrap')) return { counts: { businesses: { total: 1, active: 1 }, sellers: { total: 0, active: 0 }, customers: { total: 0, active: 0 } }, versions: { businesses: [{ code: 'GROWTH', name: 'Growth' }], sellers: [], customers: [] } };
    if (path.includes('?')) return { rows: [company], total: 1, has_more: false };
    if (path.endsWith('/support')) return { token: 'support-token', user: { support_mode: true, support_session_id: 'support-id' } };
    return { record: company, history: [] };
  } };
  w.eval(fs.readFileSync('admin/js/accounts.js', 'utf8'));
  await w.QoriAccounts.load(ctx);
  await w.document.querySelector('[data-detail]').onclick();
  w.document.querySelector('[data-support-business]').onclick();
  const form = w.document.querySelector('dialog form');
  assert.equal(form.elements.reason.required, true); assert.equal(form.elements.reason.minLength, 10);
  form.elements.reason.value = 'Ayuda solicitada con configuración';
  await form.onsubmit({ preventDefault() {}, target: form });
  const request = calls.find(c => c.path.endsWith('/support'));
  assert.equal(request.options.method, 'POST');
  assert.equal(JSON.parse(request.options.body).reason, 'Ayuda solicitada con configuración');
  assert.equal(JSON.parse(w.sessionStorage.getItem('qori_support_portal_session:support-id')).token, 'support-token');
  assert.equal(w.localStorage.length, 0);
  assert.deepEqual(errors, []);
  dom.window.close();
});

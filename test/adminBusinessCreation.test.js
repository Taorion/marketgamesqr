const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const bcrypt = require('bcryptjs');
const { errorHandler } = require('../backend/src/middleware/errorHandler');

// Exercise the real controller and validation with an isolated persistence adapter.
function controllerHarness() {
  const writes = [];
  const client = { query: async (sql, values) => {
    writes.push({ sql, values });
    return { rows: [sql.includes('insert into businesses')
      ? { id: 'business-qa', name: values[0], slug: values[1] }
      : { id: 'owner-qa', email: values[1], business_id: values[0] }] };
  } };
  const dependencies = {
    'node:crypto': require('node:crypto'),
    bcryptjs: bcrypt, zod: require('zod'),
    '../utils/http': require('../backend/src/utils/http'),
    '../utils/validators': require('../backend/src/utils/validators'),
    '../config/db': { withTransaction: fn => fn(client) },
    '../services/subscriptionService': { normalizePlanCode: value => String(value || '').toUpperCase() },
    '../services/commercialContactSyncService': { syncCommercialBusiness: async () => {} },
    '../services/qrCreditService': {
      addQrCredits: async (_client, body) => { writes.push({ credits: body }); return body; },
      mapCreditAccount: value => value, trafficLabel: size => String(size), INTERNAL_UNIT_PRICE_COP: 1000,
    },
  };
  const context = vm.createContext({ module: { exports: {} }, require: id => dependencies[id] || {} });
  vm.runInContext(fs.readFileSync('backend/src/controllers/adminController.js', 'utf8'), context);
  return { writes, async submit(body, role = 'QORI_SUPERADMIN', explicitPlan = true) {
    if (explicitPlan && !body.package_size) body = { plan_code: 'STARTER', ...body };
    let status, data;
    const res = { status(value) { status = value; return this; }, json(value) { data = value; } };
    await context.module.exports.createBusiness({ body, user: { id: 'admin-qa', role } }, res,
      error => errorHandler(error, {}, res, () => {}));
    return { status, data };
  } };
}

function browserHarness(t) {
  const dom = new JSDOM(fs.readFileSync('admin/index.html', 'utf8'), { url: 'https://qori.test/admin/', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.eval(fs.readFileSync('admin/js/app.js', 'utf8'));
  w.eval('loadBusinesses = async () => {}; loadBusinessSummary = async () => {}; loadWorkspace = async () => {};');
  const set = (id, value) => { w.document.getElementById(id).value = value; };
  set('businessName', 'Negocio QA'); set('businessSlug', 'negocio-qa');
  set('ownerName', 'Ana Contacto'); set('initialPackageSize', '50'); w.syncBusinessRegistrationFields();
  return { w, set, submit: () => w.createBusiness({ preventDefault() {} }) };
}

test('eight numeric characters create the owner; optional packages remain supported', async () => {
  for (const size of [undefined, 50, 200, 600, 2000, 6000]) {
    const h = controllerHarness();
    const result = await h.submit({ name: 'Negocio QA', slug: 'negocio-qa', owner_email: 'qa@example.test', owner_password: '12345678', package_size: size });
    assert.equal(result.status, 201);
    assert.equal(result.data.owner.email, 'qa@example.test');
    assert.equal(await bcrypt.compare('12345678', h.writes[1].values[2]), true);
    assert.equal(h.writes.filter(row => row.credits).length, size ? 1 : 0);
  }
});

test('invalid inputs return actionable Spanish field errors before any write', async () => {
  for (const [extra, field, message] of [
    [{ owner_email: 'qa@example.test', owner_password: '1234567' }, 'owner_password', /8 caracteres/],
    [{ owner_email: 'qa@example.test' }, 'owner_password', /contraseña/],
    [{ owner_password: '12345678' }, 'owner_email', /correo/],
    [{ name: ' ' }, 'name', /nombre/],
    [{ slug: 'a' }, 'slug', /slug/],
    [{ owner_email: 'invalido', owner_password: '12345678' }, 'owner_email', /correo/],
    [{ public_label: 'x'.repeat(121) }, 'public_label', /120/],
    [{ package_notes: 'x'.repeat(1001) }, 'package_notes', /1000/],
  ]) {
    const h = controllerHarness();
    const result = await h.submit({ name: 'Negocio QA', slug: 'negocio-qa', ...extra });
    assert.equal(result.status, 400);
    assert.match(result.data.error.message, message);
    assert.ok(result.data.error.details.fieldErrors[field].length);
    assert.equal(h.writes.length, 0);
  }
});

test('business without an owner remains valid; role and Descubre restrictions remain enforced', async () => {
  const h = controllerHarness();
  assert.equal((await h.submit({ name: 'Negocio QA', slug: 'negocio-qa' })).status, 201);
  assert.equal(h.writes.length, 1);
  for (const [body, role, status] of [
    [{ name: 'QA', slug: 'qa', plan_code: 'DESCUBRE' }, 'QORI_SUPERADMIN', 400],
    [{ name: 'QA', slug: 'qa' }, 'BUSINESS_OWNER', 403],
  ]) {
    const denied = controllerHarness();
    assert.equal((await denied.submit(body, role)).status, status);
    assert.equal(denied.writes.length, 0);
  }
});

test('browser blocks incomplete credentials without sending or clearing form data', async t => {
  const h = browserHarness(t);
  let calls = 0; h.w.fetch = async () => { calls++; throw new Error('Unexpected request'); };
  h.set('ownerEmail', 'qa@example.test'); h.set('ownerPassword', '1234567');
  await h.submit();
  assert.equal(calls, 0);
  assert.match(h.w.document.getElementById('businessMessage').textContent, /8 caracteres/);
  assert.equal(h.w.document.getElementById('businessName').value, 'Negocio QA');
  h.set('ownerEmail', ''); h.set('ownerPassword', '12345678');
  await h.submit();
  assert.equal(calls, 0);
  assert.match(h.w.document.getElementById('businessMessage').textContent, /correo/);
});

test('browser shows legacy API field details, focuses rejected field and allows retry', async t => {
  const h = browserHarness(t);
  h.set('ownerEmail', 'qa@example.test'); h.set('ownerPassword', '12345678');
  h.w.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: {
    message: 'Invalid request payload.', details: { fieldErrors: { slug: ['Too small'] } },
  } }) });
  await h.submit();
  assert.match(h.w.document.getElementById('businessMessage').textContent, /Identificador.*2 a 120/);
  assert.equal(h.w.document.activeElement.id, 'businessSlug');
  assert.equal(h.w.document.getElementById('ownerPassword').value, '12345678');
  let payload;
  h.w.fetch = async (_path, options) => {
    payload = JSON.parse(options.body);
    return { ok: true, json: async () => ({ business: { id: 'qa', name: 'Negocio QA' } }) };
  };
  await h.submit();
  assert.equal(payload.owner_password, '12345678');
  assert.equal(payload.package_size, 50);
  assert.match(h.w.document.getElementById('businessMessage').textContent, /Negocio creado/);
  assert.equal(h.w.document.getElementById('businessName').value, '');
});

test('browser preserves the exact password, including intentional spaces', async t => {
  const h = browserHarness(t);
  h.set('ownerEmail', 'qa@example.test'); h.set('ownerPassword', ' 12345678 ');
  let payload;
  h.w.fetch = async (_path, options) => {
    payload = JSON.parse(options.body);
    return { ok: true, json: async () => ({ business: { name: 'QA' } }) };
  };
  await h.submit();
  assert.equal(payload.owner_password, ' 12345678 ');
});

test('browser allows an empty slug and shows the server-generated identifier', async t => {
  const h = browserHarness(t);
  h.set('businessSlug', '');
  assert.equal(h.w.document.getElementById('businessSlug').required, false);
  let payload;
  h.w.fetch = async (_path, options) => {
    payload = JSON.parse(options.body);
    return { ok: true, json: async () => ({ business: { name: 'Negocio QA', slug: 'negocio-qa-2' } }) };
  };
  await h.submit();
  assert.equal(Object.hasOwn(payload, 'slug'), false);
  assert.match(h.w.document.getElementById('businessMessage').textContent, /Identificador: negocio-qa-2/);
});

test('unregistered prospect sends separate business and contact data, without credentials or plan', async t => {
  const h = browserHarness(t);
  h.set('initialPackageSize', ''); h.set('ownerName', 'Ana Pérez'); h.set('ownerPhone', '3001234567');
  h.set('ownerEmail', 'ana@example.test'); h.set('ownerPassword', 'old-password');
  h.w.syncBusinessRegistrationFields();
  assert.equal(h.w.document.getElementById('ownerPassword').disabled, true);
  assert.equal(h.w.document.getElementById('ownerPassword').closest('label').classList.contains('hidden'),true);
  assert.equal(h.w.document.getElementById('businessSlug').disabled, true);
  let payload;
  h.w.fetch=async (_path,options)=>{payload=JSON.parse(options.body);return {ok:true,json:async()=>({registration_type:'PROSPECT',business:null,prospect:{business_name:'Negocio QA',contact_name:'Ana Pérez'}})};};
  await h.submit();
  assert.equal(payload.name,'Negocio QA');assert.equal(payload.owner_name,'Ana Pérez');assert.equal(payload.contact_phone,'3001234567');
  assert.equal(payload.owner_email,'ana@example.test');assert.equal(payload.registration_type,'PROSPECT');
  for(const field of ['owner_password','plan_code','package_size','slug'])assert.equal(Object.hasOwn(payload,field),false,field);
  assert.match(h.w.document.getElementById('businessMessage').textContent,/Prospecto no inscrito guardado/);
});

test('a business request cannot silently fall back to Crece without a package or explicit plan', async()=>{
  const h=controllerHarness();
  const r=await h.submit({name:'Sin paquete',owner_name:'Ana',registration_type:'BUSINESS'},'QORI_SUPERADMIN',false);
  assert.equal(r.status,400);assert.match(r.data.error.message,/prospecto no inscrito/);assert.equal(h.writes.length,0);
});

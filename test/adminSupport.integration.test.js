const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
process.env.DATABASE_URL = 'postgresql://postgres@127.0.0.1:55441/qori_customer_qa';
process.env.DB_SSL = 'false';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'admin-support-isolated-qa';
process.env.AGENDA_PUSH_WORKER_ENABLED = 'false';
const { query, pool } = require('../backend/src/config/db');
const { app } = require('../backend/src/app');
const jwt = require('jsonwebtoken');
let server, base, admin, owner, seller, business, other, free, support;
const sign = user => jwt.sign({ sub: user.id, password_version: Number(user.password_version || 0) }, process.env.JWT_SECRET);
async function api(path, token, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + (typeof token === 'string' ? token : sign(token)) } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, ...await response.json() };
}
const start = (user = admin, target = business) => api('/api/admin/accounts/businesses/' + target.id + '/support', user, { reason: 'Ayudar a configurar el portal del cliente' });
before(async () => {
  assert.equal((await query('select current_database() n')).rows[0].n, 'qori_customer_qa');
  admin = await require('./helpers/adminIdentity').admin(query);
  async function company(plan) {
    return (await query("insert into businesses(name,slug,plan_code,subscription_status,subscription_current_period_ends_at,settings) values('Soporte QA',$1,$2,'ACTIVE',now()+interval '1 year','{}') returning *", ['qa-support-' + randomUUID(), plan])).rows[0];
  }
  business = await company('GROWTH'); other = await company('GROWTH'); free = await company('PENSE_EN_TI');
  owner = (await query("insert into app_users(email,password_hash,full_name,role,business_id) values($1,'customer-password-preserved','Cliente soporte QA','BUSINESS_OWNER',$2) returning *", [randomUUID() + '@example.test', business.id])).rows[0];
  seller = (await query("insert into app_users(email,password_hash,full_name,role) values($1,'seller-password','Seller soporte QA','QORI_SELLER') returning *", [randomUUID() + '@example.test'])).rows[0];
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => { if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } await pool.end(); });

test('only authorized superadmin can start support and a reason is required', async () => {
  for (const user of [null, owner, seller]) assert.equal((await start(user)).status, user ? 403 : 401);
  assert.equal((await api('/api/admin/accounts/businesses/' + business.id + '/support', admin, { reason: 'short' })).status, 400);
  assert.equal((await start(admin, { id: randomUUID() })).status, 404);
  await query('update businesses set is_active=false where id=$1', [other.id]);
  assert.equal((await start(admin, other)).status, 403);
  await query('update businesses set is_active=true where id=$1', [other.id]);
});
test('session scopes the administrator to one company, preserves customer password and writes entry audit', async () => {
  support = await start(); assert.equal(support.status, 200, JSON.stringify(support));
  const claims = jwt.decode(support.token);
  assert.equal(claims.exp - claims.iat, 1800); assert.equal(claims.sub, admin.id);
  assert.equal(support.user.business_id, business.id); assert.equal(support.user.role, 'BUSINESS_OWNER');
  assert.equal(support.user.platform_role, null); assert.equal(support.user.can_redeem_cross_business, false);
  const me = await api('/api/auth/me', support.token);
  assert.equal(me.status, 200); assert.equal(me.user.support_mode, true); assert.equal(me.user.admin_access, false);
  assert.equal(me.user.id, admin.id); assert.equal(me.user.support_session_id, claims.support_session_id);
  for (const path of ['/api/business/profile', '/api/business/access', '/api/business/campaigns', '/api/portal/businesses/' + business.id + '/campaigns']) {
    const result = await api(path, support.token); assert.equal(result.status, 200, path + ' ' + JSON.stringify(result));
  }
  const after = (await query('select password_hash,password_version from app_users where id=$1', [owner.id])).rows[0];
  assert.equal(after.password_hash, owner.password_hash); assert.equal(after.password_version, owner.password_version);
  assert.equal((await api('/api/business/profile', owner)).status, 200);
  const audit = (await query('select * from qori_commercial_audit where id=$1', [claims.support_session_id])).rows[0];
  assert.equal(audit.actor_id, admin.id); assert.equal(audit.entity_id, business.id); assert.equal(audit.detail.reason, 'Ayudar a configurar el portal del cliente');
});
test('support cannot switch companies, escalate privileges or change credentials', async () => {
  for (const path of ['/api/admin/accounts/bootstrap', '/api/admin/session', '/api/seller/dashboard', '/api/portal/businesses/' + other.id + '/campaigns', '/api/dashboard/businesses/' + other.id]) {
    assert.equal((await api(path, support.token)).status, 403, path);
  }
  for (const path of ['/api/auth/password/change', '/api/business/users', '/api/business/sellers', '/api/admin/accounts/businesses/' + other.id + '/support']) {
    assert.equal((await api(path, support.token, {})).status, 403, path);
  }
  const fake = jwt.sign({ sub: admin.id, password_version: 0, support_session_id: randomUUID() }, process.env.JWT_SECRET);
  assert.equal((await api('/api/auth/me', fake)).status, 401);
  const copied = jwt.sign({ sub: owner.id, password_version: Number(owner.password_version || 0), support_session_id: support.user.support_session_id }, process.env.JWT_SECRET);
  assert.equal((await api('/api/auth/me', copied)).status, 403);
});
test('support can fix company data without modifying another company', async () => {
  const result = await api('/api/business/profile', support.token, { name: 'Empresa asistida QA' }, 'PATCH');
  assert.equal(result.status, 200, JSON.stringify(result));
  assert.equal((await query('select name from businesses where id=$1', [business.id])).rows[0].name, 'Empresa asistida QA');
  assert.equal((await query('select name from businesses where id=$1', [other.id])).rows[0].name, 'Soporte QA');
  assert.equal((await query('select password_hash from app_users where id=$1', [owner.id])).rows[0].password_hash, owner.password_hash);
});
test('privilege removal, password changes, business suspension and expiration invalidate support on the server', async () => {
  await query('update app_users set password_version=password_version+1 where id=$1', [admin.id]);
  assert.equal((await api('/api/auth/me', support.token)).status, 401);
  await query('update app_users set password_version=0 where id=$1', [admin.id]);
  await query("update app_users set role='BUSINESS_OWNER',platform_role=null where id=$1", [admin.id]);
  assert.equal((await api('/api/auth/me', support.token)).status, 403);
  await query("update app_users set role='QORI_SUPERADMIN' where id=$1", [admin.id]);
  await query('update businesses set is_active=false where id=$1', [business.id]);
  assert.equal((await api('/api/auth/me', support.token)).status, 401);
  await query('update businesses set is_active=true where id=$1', [business.id]);
  const expired = await start();
  await query("update qori_commercial_audit set detail=jsonb_set(detail,'{expires_at}',to_jsonb((now()-interval '1 second')::text)) where id=$1", [expired.user.support_session_id]);
  assert.equal((await api('/api/auth/me', expired.token)).status, 401);
});
test('closing support revokes the token while keeping the Admin and customer sessions valid', async () => {
  assert.equal((await api('/api/auth/support/end', support.token, {})).status, 200);
  assert.equal((await api('/api/auth/me', support.token)).status, 401);
  assert.equal((await api('/api/admin/session', admin)).status, 200);
  assert.equal((await api('/api/business/profile', owner)).status, 200);
  assert.equal((await query("select count(*)::int n from qori_commercial_audit where entity_type='support_session' and entity_id=$1 and action='SUPPORT_SESSION_ENDED'", [support.user.support_session_id])).rows[0].n, 1);
});
test('free programs retain their restrictions and can still close support', async () => {
  const session = await start(admin, free); assert.equal(session.status, 200, JSON.stringify(session));
  assert.equal((await api('/api/business/profile', session.token)).status, 200);
  assert.equal((await api('/api/business/campaigns', session.token)).status, 403);
  assert.equal((await api('/api/auth/support/end', session.token, {})).status, 200);
  assert.equal((await api('/api/auth/me', session.token)).status, 401);
});

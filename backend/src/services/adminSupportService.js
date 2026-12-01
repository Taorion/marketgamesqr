const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { env } = require('../config/env');
const { forbidden, unauthorized, notFound } = require('../utils/http');
const { validate } = require('../utils/validators');
const { requireAdminAccess } = require('./adminAccessPolicy');
const { requireSuperadmin } = require('./commercialAuthorization');

const inputSchema = z.object({ reason: z.string().trim().min(10).max(1000) }).strict();
const idSchema = z.string().uuid();
const DURATION_SECONDS = 30 * 60;

function authorize(user) {
  requireAdminAccess(user);
  requireSuperadmin({ ...user, role: user.platform_role || user.role });
  if (user.support_mode || user.demo_mode) throw forbidden('Regresa a Admin para iniciar otra asistencia.');
}

async function createSession(user, businessId, input) {
  authorize(user);
  validate(idSchema, businessId);
  const { reason } = validate(inputSchema, input);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + DURATION_SECONDS * 1000).toISOString();
  await withTransaction(async db => {
    const business = (await db.query(
      'select id,is_active,is_seller_demo,archived_at from businesses where id=$1 for share', [businessId]
    )).rows[0];
    if (!business || business.archived_at) throw notFound('Esta empresa ya no está disponible.');
    if (!business.is_active) throw forbidden('La empresa está suspendida. Revisa su acceso en Admin antes de asistirla.');
    if (business.is_seller_demo) throw forbidden('Usa el acceso a Demo Qori para esta empresa de práctica.');
    await db.query(
      `insert into qori_commercial_audit(id,actor_id,action,entity_type,entity_id,detail)
       values($1,$2,'SUPPORT_SESSION_STARTED','business',$3,$4::jsonb)`,
      [sessionId, user.id, businessId, JSON.stringify({ reason, expires_at: expiresAt })]
    );
  });
  const token = jwt.sign({
    sub: user.id, support_session_id: sessionId,
    session_version: env.appSessionVersion, password_version: Number(user.password_version || 0),
  }, env.jwtSecret, { expiresIn: DURATION_SECONDS });
  const effective = await effectiveUser(user, sessionId);
  const subscription = await require('./subscriptionService').getBusinessSubscription(businessId);
  return { token, user: { ...effective, subscription }, session: { token_type: 'Bearer', expires_at: expiresAt } };
}

async function effectiveUser(user, sessionId) {
  authorize(user);
  if (!idSchema.safeParse(sessionId).success) throw unauthorized('Sesión de soporte inválida.');
  const entry = (await query(
    `select a.entity_id business_id,a.detail,b.name,b.plan_code
     from qori_commercial_audit a join businesses b on b.id=a.entity_id
     where a.id=$1 and a.actor_id=$2 and a.action='SUPPORT_SESSION_STARTED' and a.entity_type='business'
       and (a.detail->>'expires_at')::timestamptz>now()
       and b.is_active and b.archived_at is null and not b.is_seller_demo
       and not exists(select 1 from qori_commercial_audit ended
         where ended.entity_type='support_session' and ended.entity_id=a.id and ended.action='SUPPORT_SESSION_ENDED')`,
    [sessionId, user.id]
  )).rows[0];
  if (!entry) throw unauthorized('La asistencia terminó o venció. Vuelve a Admin para entrar de nuevo.');
  return {
    id: user.id, auth_user_id: user.id, email: user.email, full_name: user.full_name,
    business_id: entry.business_id, role: 'BUSINESS_OWNER', platform_role: null, admin_access: false,
    is_active: true, can_redeem_cross_business: false, branch_id: null,
    support_mode: true, support_session_id: sessionId,
    support: { business_name: entry.name, expires_at: entry.detail.expires_at, reason: entry.detail.reason },
    ...(require('./freeProgramPolicy').isFreeProgram(entry.plan_code) ? { free_program_code: entry.plan_code } : {}),
  };
}

async function endSession(user) {
  if (!user?.support_mode || !user.support_session_id) throw forbidden('No hay una asistencia activa.');
  await withTransaction(async db => {
    await db.query('select id from qori_commercial_audit where id=$1 for update', [user.support_session_id]);
    const ended = await db.query("select 1 from qori_commercial_audit where entity_type='support_session' and entity_id=$1 and action='SUPPORT_SESSION_ENDED'", [user.support_session_id]);
    if (ended.rowCount) return;
    const detail = JSON.stringify({ session_id: user.support_session_id, business_id: user.business_id, reason: 'Asistencia finalizada por el administrador.' });
    await db.query("insert into qori_commercial_audit(actor_id,action,entity_type,entity_id,detail) values($1,'SUPPORT_SESSION_ENDED','support_session',$2,$3::jsonb)", [user.auth_user_id, user.support_session_id, detail]);
    await db.query("insert into qori_commercial_audit(actor_id,action,entity_type,entity_id,detail) values($1,'SUPPORT_SESSION_ENDED','business',$2,$3::jsonb)", [user.auth_user_id, user.business_id, detail]);
  });
  return { ok: true };
}

function enforceRequest(req) {
  if (!req.user?.support_mode) return;
  const path = decodeURIComponent(String(req.originalUrl || req.url || '').split('?')[0]).replace(/\/+/g, '/').replace(/\/$/, '');
  if (req.method === 'GET' && path === '/api/auth/me') return;
  if (req.method === 'POST' && path === '/api/auth/support/end') return;
  if (!/^\/api\/(?:business\/|portal\/businesses\/|businesses(?:\/|$)|qr\/|redemptions\/|dashboard\/|games(?:\/|$)|payments\/|pense-en-ti\/)/.test(path)) {
    throw forbidden('Esta sesión solo permite asistir a la empresa seleccionada. Regresa a Admin para administrar otras cuentas.');
  }
  const scoped = path.match(/^\/api\/(?:portal\/|dashboard\/)?businesses\/([^/]+)/);
  if (scoped && scoped[1] !== req.user.business_id) throw forbidden('La asistencia pertenece a otra empresa.');
  if (!['GET', 'HEAD'].includes(req.method) && /^\/api\/business\/(?:users|sellers)(?:\/|$)/.test(path)) {
    throw forbidden('Gestiona usuarios y contraseñas desde Admin. La asistencia conserva las credenciales del cliente.');
  }
}

module.exports = { createSession, effectiveUser, endSession, enforceRequest };

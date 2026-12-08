const { compileEmailContent, normalizeCommunicationEmail, safeUrl } = require('./communicationEmailContent');
const { query, withTransaction } = require("../config/db");
const { env } = require("../config/env");
const { badRequest, notFound } = require("../utils/http");
const { canonicalizePublicUrl, canonicalizePublicUrlsInText } = require("../utils/publicUrl");
const { listLeadCrmRows } = require("./leadCrmService");
const { moveRmsLeadPhase, recordActivationDelivery } = require("./rmsMachineService");
const { sendBusinessCommunicationEmail } = require("./businessCommunicationMailService");
const { getEmailConnectionStatus, getWhatsAppConnectionStatus, isMarketGamesInternalAccount, ownResendApiKey, saveEmailConnection, saveWhatsAppConnection } = require("./businessCommunicationCredentialService");
const { listApprovedWhatsAppTemplates, sendWhatsAppTemplate } = require("./businessCommunicationWhatsAppService");
const {
  assertDailyUsageLimit,
  assertMonthlyUsageLimit,
  getBusinessSubscription,
  recordUsage,
} = require("./subscriptionService");

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function personalize(value, contact) {
  const firstName = contact.first_name || String(contact.name || "").trim().split(/\s+/)[0] || "";
  return String(value || "")
    .replace(/{{\s*nombre\s*}}/gi, firstName)
    .replace(/{{\s*contacto\s*}}/gi, contact.name || firstName)
    .replace(/{{\s*interes\s*}}/gi, contact.top_interest || "nuestra oferta");
}

function messageWithActionUrl(message, actionUrl) {
  const text = canonicalizePublicUrlsInText(message).trim();
  const url = canonicalizePublicUrl(actionUrl, env.publicAppUrl);
  if (!url || text.includes(url)) return text;
  return `${text}\n\n${url}`.trim();
}

function normalizedRecipientEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function publicCommunicationUrl(pathname) {
  return `${String(env.publicAppUrl || "http://localhost:3000").replace(/\/$/, "")}${pathname}`;
}

async function emailPreferencesForAudience(businessId, emails = []) {
  const normalized = [...new Set(emails.map(normalizedRecipientEmail).filter(Boolean))];
  if (!normalized.length) return new Map();
  await query(
    `insert into business_communication_email_preferences (business_id, recipient_email)
     select $1, email from unnest($2::text[]) as email
     on conflict (business_id, recipient_email) do nothing`,
    [businessId, normalized]
  );
  const result = await query(
    `select recipient_email, unsubscribe_token, unsubscribed_at
     from business_communication_email_preferences
     where business_id = $1 and recipient_email = any($2::text[])`,
    [businessId, normalized]
  );
  return new Map(result.rows.map((row) => [row.recipient_email, row]));
}

async function beginCommunicationDispatch({ businessId, communicationId, idempotencyKey, channel, userId, recipientCount }) {
  const communication = await query("select id from business_communications where id = $1 and business_id = $2", [communicationId, businessId]);
  if (!communication.rowCount) throw notFound("Comunicación no encontrada.");
  const inserted = await query(
    `insert into business_communication_dispatches
      (business_id, communication_id, idempotency_key, channel, requested_by, recipient_count)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (business_id, idempotency_key) do nothing
     returning id, status, result`,
    [businessId, communicationId, idempotencyKey, channel, userId, recipientCount]
  );
  if (inserted.rowCount) return { dispatchId: inserted.rows[0].id, replay: null };
  const existing = await query(
    `select id, communication_id, channel, status, result
     from business_communication_dispatches
     where business_id = $1 and idempotency_key = $2`,
    [businessId, idempotencyKey]
  );
  const dispatch = existing.rows[0];
  if (!dispatch || String(dispatch.communication_id) !== String(communicationId) || dispatch.channel !== channel) {
    throw badRequest("La clave de seguridad del envío ya fue usada para otra operación.");
  }
  if (dispatch.status === "COMPLETED") return { dispatchId: dispatch.id, replay: { ...(dispatch.result || {}), idempotent_replay: true } };
  if (dispatch.status === "PROCESSING") throw badRequest("Este envío ya está en proceso. Espera el resultado antes de intentarlo de nuevo.");
  throw badRequest("Este intento de envío ya terminó con error. Inicia un nuevo intento desde Comunicaciones.");
}

async function completeCommunicationDispatch(dispatchId, result) {
  await query(
    `update business_communication_dispatches
     set status = 'COMPLETED', result = $2::jsonb, completed_at = now(), updated_at = now()
     where id = $1`,
    [dispatchId, JSON.stringify(result || {})]
  );
}

async function failCommunicationDispatch(dispatchId, error) {
  if (!dispatchId) return;
  await query(
    `update business_communication_dispatches
     set status = 'FAILED', error_message = $2, completed_at = now(), updated_at = now()
     where id = $1`,
    [dispatchId, String(error?.message || "Error de envío").slice(0, 1000)]
  );
}

function communicationSenderName(value) {
  return String(value || "").replace(/[<>\"\r\n]/g, "").trim();
}

async function businessCommunicationSender(businessId, connectedUserEmail) {
  const result = await query(
    "select name, slug, settings from businesses where id = $1 and is_active = true",
    [businessId]
  );
  const business = result.rows[0];
  if (!business) throw notFound("Empresa no encontrada.");

  const settings = business.settings || {};
  const internalMarketGames = isMarketGamesInternalAccount(business);
  const senderEmail = normalizedRecipientEmail(settings.communication_sender_email)
    || (internalMarketGames ? "contacto@marketgamesqr.com" : "");
  if (!senderEmail) {
    throw badRequest("Configura el email remitente verificado de tu empresa en Cuenta antes de enviar una comunicacion. No enviaremos desde MarketGamesQR por defecto.");
  }
  const senderName = communicationSenderName(settings.communication_sender_name || business.name || (internalMarketGames ? "MarketGames QR" : "Qori")) || "Qori";
  const replyTo = normalizedRecipientEmail(connectedUserEmail) || senderEmail;
  const apiKey = await ownResendApiKey(businessId) || env.resendApiKey;
  if (!apiKey) throw badRequest("Conecta tu cuenta de Resend en Cuenta > Correo masivo antes de enviar.");
  return { from: `${senderName} <${senderEmail}>`, replyTo, apiKey, brandName: senderName };
}

function normalizeMediaAssets(communication) {
  const saved = Array.isArray(communication?.metadata?.media_assets) ? communication.metadata.media_assets : [];
  const unique = [];
  const seen = new Set();
  [...saved, communication?.image_url ? { source: communication.image_url } : null].filter(Boolean).forEach((asset) => {
    const source = String(asset?.source || "").trim();
    if (!source || seen.has(source)) return;
    seen.add(source);
    unique.push({ source, name: String(asset?.name || "").trim(), type: String(asset?.type || "").trim() });
  });
  return unique.slice(0, 3);
}

function normalizeEmailAttachments(communication) {
  const saved = Array.isArray(communication?.metadata?.email_attachments) ? communication.metadata.email_attachments : [];
  const unique = [];
  const seen = new Set();
  saved.forEach((asset) => {
    const source = String(asset?.source || "").trim();
    if (!source || seen.has(source)) return;
    seen.add(source);
    unique.push({ source, name: String(asset?.name || "").trim(), type: String(asset?.type || "").trim() });
  });
  return unique.slice(0, 5);
}

function imageExtension(type = "") {
  return ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" }[type] || "png");
}

function makeEmailAttachments(assets = []) {
  return assets.map((asset, index) => {
    const cid = index === 0 ? "communication-image" : undefined;
    const source = String(asset.source || "");
    const match = source.match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,([a-z0-9+/=\s]+)$/i);
    const filename = asset.name || `comunicacion-${index + 1}.${imageExtension(match?.[1] || asset.type)}`;
    if (match) return { content: match[2].replace(/\s/g, ""), filename, content_id: cid, content_type: match[1] };
    return { path: source, filename, ...(cid ? { content_id: cid } : {}) };
  });
}

function makeEmailFileAttachments(assets = []) {
  return assets.map((asset, index) => {
    const source = String(asset.source || "");
    const match = source.match(/^data:([^;,]+);base64,([a-z0-9+/=\s]+)$/i);
    if (!match) return null;
    return {
      content: match[2].replace(/\s/g, ""),
      filename: asset.name || `adjunto-${index + 1}`,
      content_type: match[1],
    };
  }).filter(Boolean);
}

function buildEmailMarkup({ title, body, emailContent, contact, hasInlineImage, actionUrl, unsubscribeUrl, brandName = "Qori" }) {
  const compiled = compileEmailContent(emailContent, body, contact);
  actionUrl = safeUrl(actionUrl);
  const safeBrand = escapeHtml(String(brandName || "Qori").trim() || "Qori");
  const safeTitle = escapeHtml(String(title || "Información para ti").trim() || "Información para ti");
  const safeBody = compiled.html;
  const preview = escapeHtml(personalize(compiled.preheader || compiled.text, contact || {}).replace(/\s+/g, " ").trim().slice(0, 180));
  const image = hasInlineImage
    ? `<tr><td style="padding:0 32px 8px;"><img src="cid:communication-image" alt="${safeTitle}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:18px;outline:none;text-decoration:none;" /></td></tr>`
    : "";
  const action = actionUrl
    ? `<tr><td style="padding:10px 32px 10px;"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#0B5FFF" style="border-radius:12px;background:#0B5FFF;"><a href="${escapeHtml(actionUrl)}" target="_blank" style="display:inline-block;padding:15px 22px;border:1px solid #0B5FFF;border-radius:12px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:18px;font-weight:700;color:#ffffff;text-decoration:none;">${escapeHtml(compiled.actionLabel)} <span aria-hidden="true">→</span></a></td></tr></table></td></tr>`
    : "";
  return `<!doctype html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${safeTitle}</title>
    <style>
      @media screen and (max-width: 620px) {
        .qori-shell { width: 100% !important; }
        .qori-padding { padding-left: 22px !important; padding-right: 22px !important; }
        .qori-title { font-size: 27px !important; line-height: 33px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#EEF3F9;color:#10213A;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${preview}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:0;padding:0;background:#EEF3F9;">
      <tr><td align="center" style="padding:30px 12px;">
        <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table class="qori-shell" role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:22px;overflow:hidden;box-shadow:0 12px 34px rgba(30,61,104,.12);">
          <tr><td height="6" style="height:6px;line-height:6px;background:#0B5FFF;background:linear-gradient(90deg,#0B5FFF 0%,#16B8A6 100%);font-size:0;">&nbsp;</td></tr>
          <tr><td class="qori-padding" style="padding:28px 32px 20px;background:#10213A;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
              <td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:18px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8FE6DB;">${safeBrand}</td>
              <td align="right" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#B7C5D8;">Comunicación</td>
            </tr></table>
          </td></tr>
          <tr><td class="qori-padding" style="padding:30px 32px 18px;">
            <h1 class="qori-title" style="margin:0;color:#10213A;font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:37px;font-weight:800;letter-spacing:-0.6px;">${safeTitle}</h1>
          </td></tr>
          ${image}
          <tr><td class="qori-padding" style="padding:14px 32px 20px;color:#40536C;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:26px;">${safeBody}</td></tr>
          ${action}
          <tr><td class="qori-padding" style="padding:25px 32px 28px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="height:1px;line-height:1px;background:#E6ECF3;font-size:0;">&nbsp;</td></tr></table>
            <p style="margin:17px 0 0;color:#75859A;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;">Recibiste este correo de ${safeBrand}. Si tienes preguntas, responde a este mensaje.${unsubscribeUrl ? ` <a href="${escapeHtml(unsubscribeUrl)}" style="color:#52657D;text-decoration:underline;">Dejar de recibir estas comunicaciones</a>.` : ""}</p>
          </td></tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td></tr>
    </table>
  </body>
</html>`;
}

function safeFilters(filters = {}) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== ""));
}

function normalizeAudience(rows) {
  return rows.map((row) => ({
    source_id: row.id,
    source_type: row.source_type,
    lead_id: row.lead_id || null,
    name: row.name || "Sin nombre",
    email: row.email || "",
    phone: row.phone || "",
    city: row.city || "",
    interest: row.top_interest || "",
    purchased_product: row.top_product || "",
    purchased_products: row.purchased_products || row.top_product || "",
    audience_type: Number(row.purchase_count || 0) > 0 ? "CLIENT" : "LEAD",
    commercial_status: row.commercial_status || "",
    rms_phase: row.rms_phase || "recoleccion",
    campaign_name: row.campaign_name || "",
    channel: row.channel || "",
    score_total: Number(row.score_total || 0),
    purchase_count: Number(row.purchase_count || 0),
  }));
}

async function listAudience(businessId, filters = {}) {
  const result = await listLeadCrmRows(businessId, {
    ...safeFilters(filters),
    limit: filters.limit || 120,
    offset: filters.offset || 0,
  });
  const contacts = normalizeAudience(result.leads || []);
  const pagination = result.pagination || { total: contacts.length, limit: contacts.length, offset: 0, has_more: false };
  return { contacts, returned: contacts.length, total: Number(pagination.total || contacts.length), pagination, capped: false };
}

async function listAudienceForSourceIds(businessId, sourceIds = []) {
  const contacts = [];
  for (let offset = 0; offset < sourceIds.length; offset += 120) {
    const batch = await listAudience(businessId, { source_ids: sourceIds.slice(offset, offset + 120), limit: 120 });
    contacts.push(...(batch.contacts || []));
  }
  return { contacts };
}

async function assertRelationBelongsToBusiness(businessId, payload) {
  const checks = [
    ["campaign_id", "campaigns"],
    ["channel_id", "business_acquisition_channels"],
    ["branch_id", "branches"],
  ];
  for (const [field, table] of checks) {
    if (!payload[field]) continue;
    const result = await query(`select id from ${table} where id = $1 and business_id = $2`, [payload[field], businessId]);
    if (!result.rowCount) throw badRequest("La campaña o canal elegido no pertenece a esta empresa.");
  }
  if (payload.activation_id) {
    const result = await query("select id from interactive_activations where id = $1 and company_id = $2", [payload.activation_id, businessId]);
    if (!result.rowCount) throw badRequest("La activación elegida no pertenece a esta empresa.");
  }
}

async function listBusinessCommunications(businessId) {
  const result = await query(
    `select bc.id, bc.business_id, bc.title, bc.communication_type, bc.status, bc.campaign_id, bc.channel_id, bc.branch_id,
       bc.activation_id, bc.subject, bc.email_body, bc.whatsapp_body, bc.social_copy, bc.action_url, bc.audience_filters,
       bc.created_by, bc.updated_by, bc.created_at, bc.updated_at, bc.publication_status, bc.published_at, bc.published_by,
       bc.external_publication_url, bc.tracking_token,
       c.name as campaign_name, ch.name as channel_name, br.name as branch_name, ia.title as activation_name, ia.public_slug as activation_public_slug,
       sw.title as web_showcase_title, sw.slug as web_showcase_slug, sw.status as web_showcase_status,
       coalesce(rc.recipients_total, 0)::int as recipients_total, coalesce(rc.sent_count, 0)::int as recipients_sent, coalesce(rc.prepared_count, 0)::int as recipients_prepared, coalesce(rc.queued_count, 0)::int as recipients_queued, coalesce(rc.failed_count, 0)::int as recipients_failed, coalesce(rc.delivered_count, 0)::int as recipients_delivered, coalesce(rc.read_count, 0)::int as recipients_read,
       coalesce(rc.skipped_count, 0)::int as recipients_skipped,
       coalesce(em.views, 0)::int as views, coalesce(em.starts, 0)::int as starts, coalesce(em.leads, 0)::int as leads,
       coalesce(em.completions, 0)::int as completions, coalesce(em.rewards, 0)::int as rewards,
       coalesce(sm.sales, 0)::int as sales, coalesce(sm.revenue, 0)::numeric as revenue, coalesce(sm.customers, 0)::int as customers,
       coalesce(pm.investment, 0)::numeric as investment,
       (coalesce(bc.metadata, '{}'::jsonb) - 'media_assets' - 'email_attachments' - 'email_content') || jsonb_build_object(
         'payloads_redacted', true,
         'has_email_design', bc.metadata ? 'email_content',
         'media_asset_count', case when jsonb_typeof(bc.metadata->'media_assets') = 'array' then jsonb_array_length(bc.metadata->'media_assets') else 0 end,
         'email_attachment_count', case when jsonb_typeof(bc.metadata->'email_attachments') = 'array' then jsonb_array_length(bc.metadata->'email_attachments') else 0 end
       ) as metadata,
       case when bc.image_url like 'data:%' then null else bc.image_url end as image_url
     from business_communications bc
     left join campaigns c on c.id = bc.campaign_id and c.business_id = bc.business_id
     left join business_acquisition_channels ch on ch.id = bc.channel_id and ch.business_id = bc.business_id
     left join branches br on br.id = bc.branch_id and br.business_id = bc.business_id
     left join interactive_activations ia on ia.id = bc.activation_id and ia.company_id = bc.business_id
     left join smart_catalogs sw on sw.id::text = bc.metadata->>'web_showcase_id' and sw.business_id = bc.business_id
     left join lateral (
       select count(*) as recipients_total,
              count(*) filter (where status = 'SENT') as sent_count,
              count(*) filter (where status = 'PREPARED') as prepared_count,
              count(*) filter (where status = 'QUEUED') as queued_count,
              count(*) filter (where status = 'FAILED') as failed_count,
              count(*) filter (where metadata->>'channel' = 'WHATSAPP' and metadata->>'delivery_status' = 'DELIVERED') as delivered_count,
              count(*) filter (where metadata->>'channel' = 'WHATSAPP' and metadata->>'delivery_status' = 'READ') as read_count,
              count(*) filter (where status = 'SKIPPED') as skipped_count
       from business_communication_recipients r where r.communication_id = bc.id
     ) rc on true
     left join lateral (
       select count(*) filter (where event_type = 'ACTIVATION_VIEWED')::int as views,
              count(*) filter (where event_type = 'ACTIVATION_STARTED')::int as starts,
              count(*) filter (where event_type = 'LEAD_CAPTURED')::int as leads,
              count(*) filter (where event_type = 'ACTIVATION_COMPLETED')::int as completions,
              count(*) filter (where event_type = 'REWARD_ISSUED')::int as rewards
       from business_communication_events e where e.communication_id = bc.id
     ) em on true
     left join lateral (
       select coalesce(sum(bs.sale_amount), 0)::numeric as revenue,
              count(*)::int as sales,
              count(distinct coalesce(nullif(bs.customer_email, ''), nullif(bs.customer_phone, ''), bs.id::text))::int as customers
       from business_sales bs left join qr_codes q on q.id = bs.qr_code_id
       where bs.business_id = bc.business_id and (q.metadata->>'communication_id' = bc.id::text or bs.metadata->>'communication_id' = bc.id::text)
     ) sm on true
     left join lateral (
       select coalesce(e.budget_amount, 0)::numeric as investment
       from business_acquisition_channel_efforts e
       where e.business_id = bc.business_id and e.metadata->>'communication_id' = bc.id::text and e.status <> 'ARCHIVED'
       order by e.updated_at desc nulls last, e.created_at desc
       limit 1
     ) pm on true
     where bc.business_id = $1 and bc.status <> 'ARCHIVED'
     order by bc.updated_at desc`,
    [businessId]
  );
  return { communications: result.rows.map((row) => {
    const investment = Number(row.investment || 0); const revenue = Number(row.revenue || 0); const customers = Number(row.customers || 0);
    return { ...row, ...trackingUrls(row), views: Number(row.views || 0), starts: Number(row.starts || 0), leads: Number(row.leads || 0), completions: Number(row.completions || 0), rewards: Number(row.rewards || 0), sales: Number(row.sales || 0), revenue, investment, cac: customers ? investment / customers : null, roi: investment ? (revenue - investment) / investment : null };
  }) };
}

async function getBusinessCommunication(businessId, id) {
  const result = await query(
    `select bc.*, c.name as campaign_name, ch.name as channel_name, br.name as branch_name,
            ia.title as activation_name, ia.public_slug as activation_public_slug,
            sw.title as web_showcase_title, sw.slug as web_showcase_slug, sw.status as web_showcase_status
     from business_communications bc
     left join campaigns c on c.id = bc.campaign_id and c.business_id = bc.business_id
     left join business_acquisition_channels ch on ch.id = bc.channel_id and ch.business_id = bc.business_id
     left join branches br on br.id = bc.branch_id and br.business_id = bc.business_id
     left join interactive_activations ia on ia.id = bc.activation_id and ia.company_id = bc.business_id
     left join smart_catalogs sw on sw.id::text = bc.metadata->>'web_showcase_id' and sw.business_id = bc.business_id
     where bc.id = $1 and bc.business_id = $2`,
    [id, businessId]
  );
  if (!result.rowCount) throw notFound("Comunicación no encontrada.");
  return { communication: { ...result.rows[0], ...trackingUrls(result.rows[0]) } };
}

function publicActivationUrl(slug, trackingToken, source = "social") {
  const trackingSource = String(source || "social").toLowerCase() === "email" ? "email" : "social";
  return `${String(env.publicAppUrl || "http://localhost:3000").replace(/\/$/, "")}/activacion/${encodeURIComponent(slug)}?qori_ref=${encodeURIComponent(trackingToken)}&qori_source=${trackingSource}`;
}

function publicWebShowcaseUrl(slug) {
  return `${String(env.publicAppUrl || "http://localhost:3000").replace(/\/$/, "")}/c/${encodeURIComponent(slug)}`;
}

function publicWebShowcaseProductUrl(catalogSlug, productSlug) {
  return `${publicWebShowcaseUrl(catalogSlug)}/${encodeURIComponent(productSlug)}`;
}

function normalizeProductPromotion(value) {
  if (!value || typeof value !== "object") return null;
  const promotionalPrice = Number(value.promotional_price);
  const startsAt = new Date(value.starts_at);
  const endsAt = new Date(value.ends_at);
  if (!Number.isFinite(promotionalPrice) || promotionalPrice < 0 || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    throw badRequest("Define un precio promocional y una vigencia temporal válida.");
  }
  return {
    label: String(value.label || "Promoción temporal").trim().slice(0, 140) || "Promoción temporal",
    promotional_price: promotionalPrice,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
  };
}

async function normalizeWebShowcaseProductRelation(businessId, payload, existingMetadata = {}) {
  const hasProductSelection = Object.prototype.hasOwnProperty.call(payload, "web_showcase_product_id");
  const productId = hasProductSelection ? payload.web_showcase_product_id : existingMetadata?.web_showcase_product_id || null;
  const metadata = {
    ...(existingMetadata && typeof existingMetadata === "object" ? existingMetadata : {}),
    ...(payload.metadata && typeof payload.metadata === "object" ? payload.metadata : {}),
  };
  const promotion = Object.prototype.hasOwnProperty.call(payload, "product_promotion")
    ? normalizeProductPromotion(payload.product_promotion)
    : existingMetadata?.product_promotion || null;
  if (promotion) metadata.product_promotion = promotion;
  else delete metadata.product_promotion;
  if (!productId) {
    delete metadata.web_showcase_product_id;
    delete metadata.web_showcase_product_name;
    delete metadata.web_showcase_product_slug;
    return { ...payload, metadata };
  }
  const result = await query(
    `select p.id, p.name, p.slug, p.price, p.catalog_id, c.title as catalog_title, c.slug as catalog_slug
     from smart_catalog_products p
     join smart_catalogs c on c.id = p.catalog_id and c.business_id = p.business_id
     where p.id = $1 and p.business_id = $2 and p.stock_status <> 'HIDDEN'`,
    [productId, businessId]
  );
  if (!result.rowCount) throw badRequest("El producto elegido no pertenece a una vitrina web disponible de esta empresa.");
  const product = result.rows[0];
  if (payload.web_showcase_id && String(payload.web_showcase_id) !== String(product.catalog_id)) {
    throw badRequest("El producto seleccionado debe pertenecer a la vitrina web elegida.");
  }
  if (promotion && promotionalPriceIsInvalid(promotion.promotional_price, product.price)) {
    throw badRequest("El precio promocional debe ser menor que el precio actual del producto.");
  }
  return {
    ...payload,
    web_showcase_id: product.catalog_id,
    metadata: {
      ...metadata,
      web_showcase_product_id: product.id,
      web_showcase_product_name: product.name,
      web_showcase_product_slug: product.slug,
      web_showcase_product_price: product.price,
    },
    action_url: publicWebShowcaseProductUrl(product.catalog_slug, product.slug),
  };
}

function promotionalPriceIsInvalid(promotionalPrice, basePrice) {
  const currentPrice = Number(basePrice);
  return Number.isFinite(currentPrice) && currentPrice > 0 && Number(promotionalPrice) >= currentPrice;
}

async function syncCommunicationProductPromotion(businessId, communication) {
  const productId = communication?.metadata?.web_showcase_product_id;
  const promotion = String(communication?.status || "").toUpperCase() === "ARCHIVED" ? null : communication?.metadata?.product_promotion || null;
  if (!productId) return;
  const result = await query(
    "select id, price, metadata from smart_catalog_products where id = $1 and business_id = $2",
    [productId, businessId]
  );
  if (!result.rowCount) throw badRequest("El producto de esta comunicación ya no está disponible.");
  const product = result.rows[0];
  const productMetadata = product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  const existingPromotion = productMetadata.active_promotion;
  if (!promotion) {
    if (existingPromotion?.communication_id === communication.id) {
      delete productMetadata.active_promotion;
      await query("update smart_catalog_products set metadata = $3::jsonb, updated_at = now() where id = $1 and business_id = $2", [product.id, businessId, JSON.stringify(productMetadata)]);
    }
    return;
  }
  if (promotionalPriceIsInvalid(promotion.promotional_price, product.price)) throw badRequest("El precio promocional debe ser menor que el precio actual del producto.");
  const existingEndsAt = new Date(existingPromotion?.ends_at || 0).getTime();
  if (existingPromotion?.communication_id && existingPromotion.communication_id !== communication.id && existingEndsAt > Date.now()) {
    throw badRequest("Este producto ya tiene una promoción temporal vigente desde otra comunicación.");
  }
  productMetadata.active_promotion = {
    ...promotion,
    communication_id: communication.id,
    original_price: Number(product.price || 0),
    updated_at: new Date().toISOString(),
  };
  await query("update smart_catalog_products set metadata = $3::jsonb, updated_at = now() where id = $1 and business_id = $2", [product.id, businessId, JSON.stringify(productMetadata)]);
}

async function clearCommunicationProductPromotion(businessId, productId, communicationId) {
  if (!productId) return;
  const result = await query("select id, metadata from smart_catalog_products where id = $1 and business_id = $2", [productId, businessId]);
  if (!result.rowCount) return;
  const metadata = result.rows[0].metadata && typeof result.rows[0].metadata === "object" ? result.rows[0].metadata : {};
  if (metadata.active_promotion?.communication_id !== communicationId) return;
  delete metadata.active_promotion;
  await query("update smart_catalog_products set metadata = $3::jsonb, updated_at = now() where id = $1 and business_id = $2", [productId, businessId, JSON.stringify(metadata)]);
}

async function normalizeWebShowcaseRelation(businessId, payload, existingMetadata = {}) {
  const hasShowcaseSelection = Object.prototype.hasOwnProperty.call(payload, "web_showcase_id");
  const webShowcaseId = hasShowcaseSelection ? payload.web_showcase_id : existingMetadata?.web_showcase_id || null;
  const metadata = {
    ...(existingMetadata && typeof existingMetadata === "object" ? existingMetadata : {}),
    ...(payload.metadata && typeof payload.metadata === "object" ? payload.metadata : {}),
  };
  if (!webShowcaseId) {
    delete metadata.web_showcase_id;
    delete metadata.web_showcase_title;
    delete metadata.web_showcase_slug;
    return { ...payload, metadata };
  }
  const result = await query(
    "select id, title, slug from smart_catalogs where id = $1 and business_id = $2",
    [webShowcaseId, businessId]
  );
  if (!result.rowCount) throw badRequest("La vitrina web elegida no pertenece a esta empresa.");
  const showcase = result.rows[0];
  return {
    ...payload,
    metadata: { ...metadata, web_showcase_id: showcase.id, web_showcase_title: showcase.title, web_showcase_slug: showcase.slug },
    action_url: metadata.web_showcase_product_slug
      ? publicWebShowcaseProductUrl(showcase.slug, metadata.web_showcase_product_slug)
      : publicWebShowcaseUrl(showcase.slug),
  };
}

async function assertWebShowcaseIsActiveForDelivery(businessId, communication) {
  const webShowcaseId = communication?.metadata?.web_showcase_id;
  if (!webShowcaseId) return null;
  const result = await query(
    "select id, title, slug, status from smart_catalogs where id = $1 and business_id = $2",
    [webShowcaseId, businessId]
  );
  if (!result.rowCount || String(result.rows[0].status || "").toUpperCase() !== "ACTIVE") {
    throw badRequest("La vitrina web seleccionada debe estar activa antes de enviarla o publicarla.");
  }
  return result.rows[0];
}

function trackingUrls(row) {
  if (!row?.activation_public_slug || !row?.tracking_token) return { tracking_url: null, email_tracking_url: null };
  return {
    tracking_url: publicActivationUrl(row.activation_public_slug, row.tracking_token, "social"),
    email_tracking_url: publicActivationUrl(row.activation_public_slug, row.tracking_token, "email"),
  };
}

function communicationEffortContentType(communication = {}) {
  const type = String(communication.communication_type || "").toUpperCase();
  if (type === "EMAIL") return "EMAIL";
  if (type === "MIXED") return "CAMPAIGN";
  return "POST";
}

function communicationEffortStatus(communication = {}) {
  if (String(communication.status || "").toUpperCase() === "ARCHIVED") return "ARCHIVED";
  if (String(communication.publication_status || "").toUpperCase() === "PUBLISHED" || ["SENT", "READY"].includes(String(communication.status || "").toUpperCase())) return "ACTIVE";
  return "DRAFT";
}

async function syncCommunicationChannelEffort(businessId, userId, communication = {}) {
  const existing = await query(
    `select * from business_acquisition_channel_efforts
     where business_id = $1 and metadata->>'communication_id' = $2
     order by updated_at desc nulls last, created_at desc
     limit 1`,
    [businessId, communication.id]
  );
  const existingEffort = existing.rows[0] || null;
  const effortStatus = communicationEffortStatus(communication);
  if (!communication.channel_id || effortStatus === "ARCHIVED") {
    if (existingEffort && existingEffort.status !== "ARCHIVED") {
      await query(
        "update business_acquisition_channel_efforts set status='ARCHIVED', updated_at=now() where id=$1 and business_id=$2",
        [existingEffort.id, businessId]
      );
    }
    return null;
  }
  const metadata = {
    ...(existingEffort?.metadata && typeof existingEffort.metadata === "object" ? existingEffort.metadata : {}),
    source_module: "business_communication",
    communication_id: communication.id,
    tracking_token: communication.tracking_token || null,
    activation_id: communication.activation_id || null,
    web_showcase_id: communication.metadata?.web_showcase_id || null,
  };
  const media = normalizeMediaAssets(communication);
  const creativeUrl = String(communication.image_url || media.find((item) => /^https?:\/\//i.test(String(item?.source || "")))?.source || "").trim() || null;
  const sourceUrl = communication.external_publication_url || communication.action_url || existingEffort?.source_url || null;
  const description = communication.social_copy || communication.email_body || existingEffort?.description || null;
  const objective = existingEffort?.objective || (String(communication.communication_type || "").toUpperCase() === "EMAIL" ? "Comunicar y convertir por email" : "Comunicar y convertir desde la pieza");
  const publishedAt = String(communication.publication_status || "").toUpperCase() === "PUBLISHED"
    ? (communication.published_at || existingEffort?.published_at || new Date().toISOString())
    : existingEffort?.published_at || null;
  if (existingEffort) {
    await query(
      `update business_acquisition_channel_efforts
       set channel_id=$3, campaign_id=$4, title=$5, description=$6, objective=$7, content_type=$8, status=$9,
           published_at=$10::timestamptz, starts_at=coalesce(starts_at, $11::timestamptz),
           creative_url=$12, source_url=$13, metadata=$14::jsonb, updated_at=now()
       where id=$1 and business_id=$2`,
      [existingEffort.id, businessId, communication.channel_id, communication.campaign_id || null, communication.title, description,
        objective, communicationEffortContentType(communication), effortStatus, publishedAt,
        communication.created_at || new Date().toISOString(), creativeUrl, sourceUrl, JSON.stringify(metadata)]
    );
    await query(
      "update business_acquisition_channel_efforts set branch_id = $3, updated_at = now() where id = $1 and business_id = $2",
      [existingEffort.id, businessId, communication.branch_id || null]
    );
    return existingEffort.id;
  }
  const inserted = await query(
    `insert into business_acquisition_channel_efforts
      (business_id, channel_id, campaign_id, title, description, objective, content_type, status,
       published_at, starts_at, budget_amount, currency, creative_url, source_url, metadata, created_by_user_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9::timestamptz,$10::timestamptz,0,'COP',$11,$12,$13::jsonb,$14)
     returning id`,
    [businessId, communication.channel_id, communication.campaign_id || null, communication.title, description, objective,
      communicationEffortContentType(communication), effortStatus, publishedAt, communication.created_at || new Date().toISOString(),
      creativeUrl, sourceUrl, JSON.stringify(metadata), userId]
  );
  const effortId = inserted.rows[0]?.id || null;
  if (effortId) {
    await query(
      "update business_acquisition_channel_efforts set branch_id = $3, updated_at = now() where id = $1 and business_id = $2",
      [effortId, businessId, communication.branch_id || null]
    );
  }
  return effortId;
}

async function publishBusinessCommunication(businessId, userId, id, payload = {}) {
  const found = await query("select * from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!found.rowCount) throw notFound("Comunicación no encontrada.");
  const communication = found.rows[0];
  if (!["SOCIAL", "MIXED"].includes(communication.communication_type)) throw badRequest("Solo las piezas para redes pueden registrarse como publicación.");
  if (!communication.channel_id || (!communication.activation_id && !communication.metadata?.web_showcase_id)) throw badRequest("Conecta un canal y una activación o vitrina web antes de registrar esta publicación medida.");
  const showcase = await assertWebShowcaseIsActiveForDelivery(businessId, communication);
  const activation = communication.activation_id
    ? await query("select public_slug from interactive_activations where id = $1 and company_id = $2", [communication.activation_id, businessId])
    : null;
  if (communication.activation_id && !activation.rowCount) throw badRequest("La activación seleccionada ya no está disponible.");
  const trackingUrl = showcase
    ? publicWebShowcaseUrl(showcase.slug)
    : publicActivationUrl(activation.rows[0].public_slug, communication.tracking_token, "social");
  const investment = Number(payload.investment_amount || 0);
  if (!Number.isFinite(investment) || investment < 0) throw badRequest("La inversión debe ser un valor válido mayor o igual a cero.");
  const effortMetadata = JSON.stringify({ source_module: "business_communication", communication_id: communication.id, tracking_token: communication.tracking_token, tracking_url: trackingUrl, activation_id: communication.activation_id || null, branch_id: communication.branch_id || null, web_showcase_id: showcase?.id || null });
  const existingEffort = await query(
    `select id from business_acquisition_channel_efforts
     where business_id = $1 and metadata->>'communication_id' = $2 and status <> 'ARCHIVED'
     order by updated_at desc nulls last, created_at desc
     limit 1`,
    [businessId, communication.id]
  );
  if (existingEffort.rowCount) {
    await query(
      `update business_acquisition_channel_efforts
       set channel_id=$3, campaign_id=$4, branch_id=$5, title=$6, description=$7, content_type='POST', status='ACTIVE',
           published_at=coalesce(published_at, now()), budget_amount=$8, source_url=$9, metadata=$10::jsonb
       where id=$1 and business_id=$2`,
      [existingEffort.rows[0].id, businessId, communication.channel_id, communication.campaign_id || null, communication.branch_id || null, communication.title, communication.social_copy || null, investment, payload.external_publication_url || trackingUrl, effortMetadata]
    );
  } else {
    await query(
      `insert into business_acquisition_channel_efforts (business_id, channel_id, campaign_id, branch_id, title, description, content_type, status, published_at, budget_amount, source_url, metadata, created_by_user_id)
       values ($1,$2,$3,$4,$5,$6,'POST','ACTIVE',now(),$7,$8,$9::jsonb,$10)`,
      [businessId, communication.channel_id, communication.campaign_id || null, communication.branch_id || null, communication.title, communication.social_copy || null, investment, payload.external_publication_url || trackingUrl, effortMetadata, userId]
    );
  }
  const updated = await query("update business_communications set publication_status='PUBLISHED', published_at=coalesce(published_at, now()), published_by=$3, external_publication_url=coalesce($4, external_publication_url), updated_by=$3, updated_at=now() where id=$1 and business_id=$2 returning *", [id, businessId, userId, payload.external_publication_url || null]);
  await query("insert into business_communication_events (business_id, communication_id, activation_id, event_type, metadata) values ($1,$2,$3,'PUBLISHED',$4::jsonb)", [businessId, id, communication.activation_id || null, JSON.stringify({ tracking_url: trackingUrl, investment, branch_id: communication.branch_id || null, web_showcase_id: showcase?.id || null })]);
  return { communication: { ...updated.rows[0], tracking_url: trackingUrl, email_tracking_url: activation?.rowCount ? publicActivationUrl(activation.rows[0].public_slug, communication.tracking_token, "email") : null } };
}

async function createBusinessCommunication(businessId, userId, payload) {
  payload = normalizeCommunicationEmail(payload);
  const productNormalizedPayload = await normalizeWebShowcaseProductRelation(businessId, payload);
  const normalizedPayload = await normalizeWebShowcaseRelation(businessId, productNormalizedPayload);
  await assertRelationBelongsToBusiness(businessId, normalizedPayload);
  const result = await query(
    `insert into business_communications (
      business_id, title, communication_type, status, campaign_id, channel_id, branch_id, activation_id,
      subject, email_body, whatsapp_body, social_copy, image_url, action_url, audience_filters, metadata, created_by, updated_by
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,$17,$17)
    returning *`,
    [businessId, normalizedPayload.title, normalizedPayload.communication_type, normalizedPayload.status, normalizedPayload.campaign_id || null,
      normalizedPayload.channel_id || null, normalizedPayload.branch_id || null, normalizedPayload.activation_id || null, normalizedPayload.subject || null, normalizedPayload.email_body || null,
      normalizedPayload.whatsapp_body || null, normalizedPayload.social_copy || null, normalizedPayload.image_url || null, normalizedPayload.action_url || null,
      JSON.stringify(normalizedPayload.audience_filters || {}), JSON.stringify(normalizedPayload.metadata || {}), userId]
  );
  await syncCommunicationProductPromotion(businessId, result.rows[0]);
  await syncCommunicationChannelEffort(businessId, userId, result.rows[0]);
  return { communication: result.rows[0] };
}

async function updateBusinessCommunication(businessId, userId, id, payload) {
  const existing = await query("select * from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!existing.rowCount) throw notFound("Comunicación no encontrada.");
  const productNormalizedPayload = await normalizeWebShowcaseProductRelation(businessId, { ...existing.rows[0], ...payload }, existing.rows[0].metadata);
  const merged = normalizeCommunicationEmail(await normalizeWebShowcaseRelation(businessId, productNormalizedPayload, existing.rows[0].metadata));
  await assertRelationBelongsToBusiness(businessId, merged);
  const result = await query(
    `update business_communications set title=$3, communication_type=$4, status=$5, campaign_id=$6, channel_id=$7, branch_id=$8,
      activation_id=$9, subject=$10, email_body=$11, whatsapp_body=$12, social_copy=$13, image_url=$14, action_url=$15,
      audience_filters=$16::jsonb, metadata=$17::jsonb, updated_by=$18, updated_at=now()
     where id=$1 and business_id=$2 returning *`,
    [id, businessId, merged.title, merged.communication_type, merged.status, merged.campaign_id || null,
      merged.channel_id || null, merged.branch_id || null, merged.activation_id || null, merged.subject || null, merged.email_body || null,
      merged.whatsapp_body || null, merged.social_copy || null, merged.image_url || null, merged.action_url || null,
      JSON.stringify(merged.audience_filters || {}), JSON.stringify(merged.metadata || {}), userId]
  );
  const previousProductId = existing.rows[0].metadata?.web_showcase_product_id || null;
  if (previousProductId && String(previousProductId) !== String(result.rows[0].metadata?.web_showcase_product_id || "")) {
    await clearCommunicationProductPromotion(businessId, previousProductId, id);
  }
  await syncCommunicationProductPromotion(businessId, result.rows[0]);
  await syncCommunicationChannelEffort(businessId, userId, result.rows[0]);
  return { communication: result.rows[0] };
}

async function deleteBusinessCommunication(businessId, id) {
  const existing = await query(
    "select id, title, metadata from business_communications where id = $1 and business_id = $2",
    [id, businessId]
  );
  if (!existing.rowCount) throw notFound("Comunicación no encontrada.");
  const communication = existing.rows[0];
  await clearCommunicationProductPromotion(businessId, communication.metadata?.web_showcase_product_id || null, id);
  await query(
    "update business_acquisition_channel_efforts set status = 'ARCHIVED', updated_at = now() where business_id = $1 and metadata->>'communication_id' = $2 and status <> 'ARCHIVED'",
    [businessId, id]
  );
  await query("delete from business_communications where id = $1 and business_id = $2", [id, businessId]);
  return { deleted: true, communication: { id: communication.id, title: communication.title } };
}

async function saveRecipient({ businessId, communicationId, contact, status, providerMessageId, errorMessage, userId, metadata = {} }) {
  const recipient = await query(
    `insert into business_communication_recipients (
      business_id, communication_id, lead_id, source_type, source_id, recipient_name, recipient_email,
      status, provider_message_id, error_message, sent_at, metadata
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,case when $8 = 'SENT' then now() else null end,$11::jsonb)
    on conflict (communication_id, source_type, source_id) do update set
      recipient_name=excluded.recipient_name, recipient_email=excluded.recipient_email, status=excluded.status,
      provider_message_id=excluded.provider_message_id, error_message=excluded.error_message,
      sent_at=excluded.sent_at, metadata=excluded.metadata, updated_at=now()
    returning *`,
    [businessId, communicationId, contact.lead_id || null, contact.source_type, contact.source_id,
      contact.name, contact.email || null, status, providerMessageId || null, errorMessage || null,
      JSON.stringify({ sent_by: userId, ...metadata })]
  );
  return recipient.rows[0];
}

async function logLeadCommunication({ businessId, contact, communication, status, message, errorMessage, userId, channel = "email" }) {
  await query(
    `insert into lead_communications (
      business_id, lead_id, source_type, source_id, campaign_id, type, channel, subject, message, status, metadata, created_by
    ) values ($1,$2,$3,$4,$5,'BUSINESS_COMMUNICATION',$6,$7,$8,$9,$10::jsonb,$11)`,
    [businessId, contact.lead_id || null, contact.source_type, contact.source_id, communication.campaign_id || null,
      channel, communication.subject || communication.title, message, status === 'SENT' ? 'sent' : 'failed',
      JSON.stringify({ business_communication_id: communication.id, activation_id: communication.activation_id || null, web_showcase_id: communication.metadata?.web_showcase_id || null, error: errorMessage || null }), userId]
  );
}

async function sendBusinessCommunicationCore(businessId, userId, id, recipientRefs, consentConfirmed, connectedUserEmail = null, options = {}) {
  if (!consentConfirmed) throw badRequest("Confirma que los destinatarios aceptaron recibir esta comunicación antes de enviarla.");
  const found = await query("select * from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!found.rowCount) throw notFound("Comunicación no encontrada.");
  const communication = found.rows[0];
  if (!['EMAIL', 'MIXED'].includes(communication.communication_type)) throw badRequest("Esta comunicación no está configurada para email.");
  if (!communication.subject || !communication.email_body) throw badRequest("Completa asunto y mensaje antes de enviar.");
  await assertWebShowcaseIsActiveForDelivery(businessId, communication);
  const sender = await businessCommunicationSender(businessId, connectedUserEmail);
  let emailTrackingUrl = null;
  if (communication.activation_id) {
    const activation = await query("select public_slug from interactive_activations where id = $1 and company_id = $2", [communication.activation_id, businessId]);
    if (!activation.rowCount) throw badRequest("La activación seleccionada ya no está disponible.");
    emailTrackingUrl = publicActivationUrl(activation.rows[0].public_slug, communication.tracking_token, "email");
  }
  const requestedRecipients = [];
  const requestedKeys = new Set();
  for (const item of recipientRefs || []) {
    const sourceId = String(item?.source_id || "").trim();
    const sourceType = String(item?.source_type || "").trim().toUpperCase();
    if (!sourceId) continue;
    const key = `${sourceType}:${sourceId}`;
    if (requestedKeys.has(key)) continue;
    requestedKeys.add(key);
    requestedRecipients.push({
      source_id: sourceId,
      source_type: sourceType,
      ...(sourceType === "DIRECT_EMAIL" ? {
        recipient_email: normalizedRecipientEmail(item?.recipient_email),
        recipient_name: String(item?.recipient_name || "Contacto").trim() || "Contacto",
      } : {}),
    });
  }
  const audienceRecipients = requestedRecipients.filter((item) => item.source_type !== "DIRECT_EMAIL");
  const manualRecipients = requestedRecipients.filter((item) => item.source_type === "DIRECT_EMAIL");
  if (manualRecipients.some((item) => !item.recipient_email)) throw badRequest("Uno o más destinatarios manuales no tienen un correo válido.");
  const sourceIds = [...new Set(audienceRecipients.map((item) => item.source_id))];
  if (!requestedRecipients.length) throw badRequest("Selecciona al menos un contacto con el que comunicarte.");
  const maximumRecipients = options.rmsActivationBulk ? 2000 : 120;
  if (requestedRecipients.length > maximumRecipients) throw badRequest(`Envía máximo ${maximumRecipients} contactos por operación.`);
  const audience = sourceIds.length ? await listAudienceForSourceIds(businessId, sourceIds) : { contacts: [] };
  const byId = new Map(audience.contacts.map((contact) => [contact.source_id, contact]));
  const byTypedId = new Map(audience.contacts.map((contact) => [`${String(contact.source_type || "").toUpperCase()}:${contact.source_id}`, contact]));
  const selected = requestedRecipients.map((recipient) => (
    recipient.source_type === "DIRECT_EMAIL"
      ? { source_id: recipient.source_id, source_type: "DIRECT_EMAIL", lead_id: null, name: recipient.recipient_name, email: recipient.recipient_email }
      : (recipient.source_type ? byTypedId.get(`${recipient.source_type}:${recipient.source_id}`) : byId.get(recipient.source_id))
  )).filter(Boolean);
  if (!selected.length) throw badRequest("No encontramos contactos válidos para este envío.");
  if (selected.length !== requestedRecipients.length) throw badRequest("Uno o más contactos ya no están disponibles para este envío.");
  await require('./catalogOrderConsentService').assertOrderContactConsent({ query }, businessId, selected);

  const seenEmails = new Set();
  const recipientsForDelivery = [];
  const duplicateEmailRecipients = [];
  for (const contact of selected) {
    const email = normalizedRecipientEmail(contact.email);
    if (email && seenEmails.has(email)) {
      duplicateEmailRecipients.push(contact);
      continue;
    }
    if (email) seenEmails.add(email);
    recipientsForDelivery.push(contact);
  }
  const results = {
    attempted: selected.length,
    unique_emails: seenEmails.size,
    duplicate_emails: duplicateEmailRecipients.length,
    sent: 0,
    accepted: 0,
    pending_confirmation: 0,
    delivered: 0,
    failed: 0,
    skipped: 0,
    opted_out: 0,
    failure_reasons: [],
  };
  const emailPreferences = await emailPreferencesForAudience(businessId, recipientsForDelivery.map((contact) => contact.email));
  const billableRecipients = recipientsForDelivery.filter((contact) => {
    const email = normalizedRecipientEmail(contact.email);
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !emailPreferences.get(email)?.unsubscribed_at;
  }).length;
  const subscription = await getBusinessSubscription(businessId);
  await assertMonthlyUsageLimit(
    businessId,
    "communication_email",
    subscription.plan.limits?.communication_emails_month,
    billableRecipients,
    "emails de comunicaciones",
    { plan: subscription.plan, limit_key: "communication_emails_month" }
  );
  await assertDailyUsageLimit(
    businessId,
    "communication_email",
    subscription.plan.limits?.communication_emails_day,
    billableRecipients,
    "emails de comunicaciones",
    { plan: subscription.plan, limit_key: "communication_emails_day" }
  );
  const consentMetadata = { consent_confirmed: true, consent_confirmed_at: new Date().toISOString(), consent_confirmed_by: userId };
  for (const contact of duplicateEmailRecipients) {
    await saveRecipient({
      businessId,
      communicationId: id,
      contact,
      status: 'SKIPPED',
      errorMessage: 'Correo duplicado en la audiencia: se envió una sola copia a esta dirección.',
      userId,
      metadata: { ...consentMetadata, delivery_status: "OMITTED", channel: "EMAIL", sender: sender.from, activation_id: communication.activation_id || null },
    });
    results.skipped += 1;
  }
  const existingRecipients = options.rmsActivationBulk ? await query(
    `select source_type, source_id, status, metadata from business_communication_recipients where business_id = $1 and communication_id = $2`,
    [businessId, id]
  ) : { rows: [] };
  const existingBySource = new Map(existingRecipients.rows.map((row) => [`${row.source_type}:${row.source_id}`, row]));
  const deliveryBatches = [];
  for (let offset = 0; offset < recipientsForDelivery.length; offset += 50) deliveryBatches.push(recipientsForDelivery.slice(offset, offset + 50));
  for (const deliveryBatch of deliveryBatches) for (const contact of deliveryBatch) {
    const normalizedEmail = normalizedRecipientEmail(contact.email);
    const existingRecipient = existingBySource.get(`${contact.source_type}:${contact.source_id}`);
    if (options.retryFailedOnly && existingRecipient?.status !== "FAILED") continue;
    if (!options.retryFailedOnly && existingRecipient && ["SENT", "PREPARED"].includes(existingRecipient.status)) continue;
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      await saveRecipient({ businessId, communicationId: id, contact, status: 'SKIPPED', errorMessage: contact.email ? 'Correo electrónico inválido' : 'Sin correo electrónico', userId, metadata: { ...consentMetadata, delivery_status: "OMITTED", channel: "EMAIL", sender: sender.from, activation_id: communication.activation_id || null } });
      results.skipped += 1;
      continue;
    }
    const recipientEmail = normalizedRecipientEmail(contact.email);
    const preference = emailPreferences.get(recipientEmail);
    if (preference?.unsubscribed_at) {
      await saveRecipient({ businessId, communicationId: id, contact, status: 'SKIPPED', errorMessage: 'El contacto solicitó no recibir más comunicaciones.', userId, metadata: { ...consentMetadata, opted_out: true } });
      results.skipped += 1;
      results.opted_out += 1;
      continue;
    }
    const subject = personalize(communication.subject, contact);
    const richEmail = compileEmailContent(communication.metadata?.email_content, canonicalizePublicUrlsInText(personalize(communication.email_body, contact)), contact);
    const message = richEmail.text;
    const actionUrl = canonicalizePublicUrl(communication.metadata?.web_showcase_id ? communication.action_url : emailTrackingUrl || communication.action_url, env.publicAppUrl);
    const mediaAssets = normalizeMediaAssets(communication);
    const imageAttachments = makeEmailAttachments(mediaAssets);
    const fileAttachments = makeEmailFileAttachments(normalizeEmailAttachments(communication));
    const attachments = [...imageAttachments, ...fileAttachments];
    const unsubscribeUrl = preference?.unsubscribe_token
      ? publicCommunicationUrl(`/api/public/communications/unsubscribe/${preference.unsubscribe_token}`)
      : "";
    try {
      const provider = await sendBusinessCommunicationEmail({
        apiKey: sender.apiKey,
        from: sender.from,
        to: contact.email,
        replyTo: sender.replyTo,
        subject,
        text: messageWithActionUrl(message, actionUrl),
        html: buildEmailMarkup({ title: subject, body: message, emailContent: communication.metadata?.email_content, contact, hasInlineImage: Boolean(imageAttachments.length), actionUrl, unsubscribeUrl, brandName: sender.brandName }),
        attachments,
        headers: unsubscribeUrl ? { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
        idempotencyKey: options.idempotencyKey ? `${options.idempotencyKey}:${normalizedEmail}` : "",
      });
      await saveRecipient({ businessId, communicationId: id, contact, status: 'SENT', providerMessageId: provider.id, userId, metadata: { ...consentMetadata, unsubscribe_token: preference?.unsubscribe_token || null, channel: "EMAIL", delivery_status: "PENDING_CONFIRMATION", accepted_at: new Date().toISOString(), sender: sender.from, activation_id: communication.activation_id || null } });
      await logLeadCommunication({ businessId, contact, communication, status: 'SENT', message, userId });
      results.sent += 1;
      results.accepted += 1;
      results.pending_confirmation += 1;
    } catch (error) {
      await saveRecipient({ businessId, communicationId: id, contact, status: 'FAILED', errorMessage: error.message, userId, metadata: { ...consentMetadata, delivery_status: "FAILED", channel: "EMAIL", sender: sender.from, activation_id: communication.activation_id || null } });
      await logLeadCommunication({ businessId, contact, communication, status: 'FAILED', message, errorMessage: error.message, userId });
      results.failed += 1;
      const reason = String(error.publicMessage || "No se pudo entregar el correo. Revisa la configuración del envío.").slice(0, 280);
      const knownReason = results.failure_reasons.find((item) => item.message === reason);
      if (knownReason) knownReason.count += 1;
      else results.failure_reasons.push({ message: reason, count: 1 });
    }
  }
  const updated = await query("update business_communications set status = $3, updated_by = $4, updated_at = now() where id = $1 and business_id = $2 returning *", [id, businessId, results.sent ? 'SENT' : communication.status, userId]);
  if (results.sent > 0) {
    await recordUsage({
      business_id: businessId,
      user_id: userId,
      event_type: "communication_email",
      quantity: results.sent,
      metadata: { communication_id: id },
    });
  }
  await syncCommunicationChannelEffort(businessId, userId, updated.rows[0] || communication);
  return { results };
}

async function sendBusinessCommunication(businessId, userId, id, recipientRefs, consentConfirmed, connectedUserEmail = null, idempotencyKeyOrOptions) {
  const options = idempotencyKeyOrOptions && typeof idempotencyKeyOrOptions === "object"
    ? idempotencyKeyOrOptions
    : { idempotencyKey: idempotencyKeyOrOptions };
  const idempotencyKey = options.idempotencyKey;
  const dispatch = await beginCommunicationDispatch({ businessId, communicationId: id, idempotencyKey, channel: "EMAIL", userId, recipientCount: recipientRefs?.length || 0 });
  if (dispatch.replay) return dispatch.replay;
  try {
    const response = await sendBusinessCommunicationCore(businessId, userId, id, recipientRefs, consentConfirmed, connectedUserEmail, options);
    await completeCommunicationDispatch(dispatch.dispatchId, response);
    return response;
  } catch (error) {
    await failCommunicationDispatch(dispatch.dispatchId, error);
    throw error;
  }
}

async function rmsActivationDispatchSummary(businessId, communicationId) {
  const result = await query(
    `select count(*) filter (where status = 'SENT')::int as accepted,
            count(*) filter (where status = 'SENT' and metadata->>'delivery_status' = 'PENDING_CONFIRMATION')::int as pending_confirmation,
            count(*) filter (where metadata->>'delivery_status' = 'DELIVERED')::int as delivered,
            count(*) filter (where status = 'FAILED')::int as failed,
            count(*) filter (where status = 'SKIPPED')::int as skipped
       from business_communication_recipients
      where business_id = $1 and communication_id = $2`,
    [businessId, communicationId]
  );
  return {
    communication_id: communicationId,
    accepted: Number(result.rows[0]?.accepted || 0),
    pending_confirmation: Number(result.rows[0]?.pending_confirmation || 0),
    delivered: Number(result.rows[0]?.delivered || 0),
    failed: Number(result.rows[0]?.failed || 0),
    skipped: Number(result.rows[0]?.skipped || 0),
  };
}

async function getRmsActivationEmailSummary(businessId) {
  const result = await query(
    `select count(*) filter (where r.status = 'SENT')::int as accepted,
            count(*) filter (where r.status = 'SENT' and r.metadata->>'delivery_status' = 'PENDING_CONFIRMATION')::int as pending_confirmation,
            count(*) filter (where r.metadata->>'delivery_status' = 'DELIVERED')::int as delivered,
            count(*) filter (where r.status = 'FAILED')::int as failed,
            count(*) filter (where r.status = 'SKIPPED')::int as skipped
       from business_communication_recipients r
       join business_communications c on c.id = r.communication_id and c.business_id = r.business_id and c.metadata->>'source_module' = 'rms_activation_1'
       join rms_lead_state s on s.business_id = r.business_id and s.source_type = r.source_type and s.source_id = r.source_id and s.rms_phase = 'clasificacion'
      where r.business_id = $1`,
    [businessId]
  );
  return {
    accepted: Number(result.rows[0]?.accepted || 0), pending_confirmation: Number(result.rows[0]?.pending_confirmation || 0),
    delivered: Number(result.rows[0]?.delivered || 0), failed: Number(result.rows[0]?.failed || 0), skipped: Number(result.rows[0]?.skipped || 0),
  };
}

async function syncRmsActivationAcceptedRecipients(businessId, user, communication, activation) {
  const accepted = await query(
    `select r.id, r.source_type, r.source_id, r.lead_id, r.recipient_name, r.provider_message_id, r.sent_at,
            s.rms_phase, s.priority, s.revenue_potential
       from business_communication_recipients r
       join rms_lead_state s on s.business_id = r.business_id and s.source_type = r.source_type and s.source_id = r.source_id
      where r.business_id = $1 and r.communication_id = $2 and r.status = 'SENT'
        and s.rms_phase = 'clasificacion'
        and coalesce(r.metadata->>'rms_activation_state_registered_at', '') = ''`,
    [businessId, communication.id]
  );
  const results = { registered: 0, failed: 0, errors: [] };
  await runWithConcurrency(accepted.rows, 6, async (recipient) => {
    const contactedAt = recipient.sent_at ? new Date(recipient.sent_at) : new Date();
    const followUpAt = new Date(contactedAt.getTime() + 24 * 60 * 60 * 1000);
    const personalizedMessage = personalize(communication.email_body, {
      first_name: String(recipient.recipient_name || "").trim().split(/\s+/)[0],
      name: recipient.recipient_name,
    });
    try {
      await recordActivationDelivery(businessId, user, {
        source_id: recipient.source_id,
        source_type: recipient.source_type,
        attachment_asset_ids: [],
        ticket_url: communication.action_url || null,
        payment: { mode: "NONE" },
        message: personalizedMessage,
        channel: "email",
        delivery_state: "SENT",
        contacted_at: contactedAt.toISOString(),
        contact_consent_confirmed: true,
      });
      await moveRmsLeadPhase(businessId, user, {
        source_id: recipient.source_id,
        source_type: recipient.source_type,
        lead_id: recipient.lead_id || null,
        to_phase: recipient.rms_phase,
        priority: recipient.priority || "MEDIUM",
        recommended_action: "Medir la respuesta a la activación y acordar el siguiente paso comercial",
        last_operation: "activation_contact_confirmed",
        last_material_sent: activation.title,
        revenue_potential: Number(recipient.revenue_potential || 0),
        reason: `Activación enviada colectivamente por email: ${activation.title}.`,
        metadata: {
          source_module: "rms_machine",
          source_flow: "activation_offer_delivery",
          from_phase: recipient.rms_phase,
          activation_offer_sent_at: contactedAt.toISOString(),
          activation_first_contact_at: contactedAt.toISOString(),
          activation_contact_count: 1,
          activation_delivery_channel: "email",
          activation_offer_name: activation.title,
          activation_offer_note: `Activación ${activation.title} · Canal: email · Aceptado por Resend.`,
          activation_message: personalizedMessage,
          activation_ticket_url: communication.action_url || null,
          activation_follow_up_at: followUpAt.toISOString(),
          activation_outcome: "PENDING",
          activation_id: activation.id,
          business_communication_id: communication.id,
          resend_message_id: recipient.provider_message_id || null,
        },
      });
      await query(
        `update business_communication_recipients
            set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
              'rms_activation_state_registered_at', now()::text,
              'rms_activation_follow_up_at', $3::text
            ), updated_at = now()
          where id = $1 and business_id = $2`,
        [recipient.id, businessId, followUpAt.toISOString()]
      );
      results.registered += 1;
    } catch (error) {
      results.failed += 1;
      results.errors.push({ source_id: recipient.source_id, message: String(error.publicMessage || error.message || "No se pudo actualizar el estado RMS.").slice(0, 280) });
    }
  });
  return results;
}

async function sendRmsActivationBulkEmail(businessId, user, payload, connectedUserEmail = null) {
  const userId = user.id;
  const activation = await query(
    `select id, title, campaign_id from interactive_activations where id = $1 and company_id = $2 and status = 'active'`,
    [payload.activation_id, businessId]
  );
  if (!activation.rowCount) throw badRequest("Selecciona una activación activa que pertenezca a este negocio.");
  const connection = await getEmailConnectionStatus(businessId);
  const missing = [];
  if (!connection.sender_name) missing.push("Nombre del remitente");
  if (!connection.sender_email) missing.push("Correo remitente");
  if (!connection.api_key_configured) missing.push("Conexión de Resend");
  if (missing.length) {
    throw badRequest(`No se puede realizar el envío colectivo porque Resend no está configurado para este negocio.\n\nFalta configurar:\n${missing.map((item) => `• ${item}`).join("\n")}\n\nConfigura y prueba el remitente en Cuenta > Correo masivo y vuelve a intentarlo.`);
  }
  const sender = await businessCommunicationSender(businessId, connectedUserEmail);
  const recipientRefs = payload.recipients || [];
  if (!recipientRefs.length) throw badRequest("Selecciona al menos un lead con correo válido.");
  const audiencePreview = await listAudienceForSourceIds(businessId, [...new Set(recipientRefs.map((item) => item.source_id))]);
  if (!audiencePreview.contacts.some((contact) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedRecipientEmail(contact.email)))) {
    throw badRequest("Selecciona al menos un lead con correo válido.");
  }
  let communication;
  let reused = false;
  if (payload.retry_failed_only) {
    const found = await query(`select * from business_communications where id = $1 and business_id = $2 and activation_id = $3 and metadata->>'source_module' = 'rms_activation_1'`, [payload.communication_id, businessId, payload.activation_id]);
    if (!found.rowCount) throw notFound("No se encontró el envío de Activación 1 que quieres reintentar.");
    communication = found.rows[0];
  } else {
    const ensured = await withTransaction(async (client) => {
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [`rms-activation-email:${businessId}:${payload.idempotency_key}`]);
      const existing = await client.query(`select * from business_communications where business_id = $1 and metadata->>'rms_idempotency_key' = $2 limit 1`, [businessId, payload.idempotency_key]);
      if (existing.rowCount) return { communication: existing.rows[0], reused: true };
      const created = await client.query(
        `insert into business_communications (business_id, title, communication_type, status, campaign_id, activation_id, subject, email_body, action_url, audience_filters, metadata, created_by, updated_by)
         values ($1,$2,'EMAIL','READY',$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$10) returning *`,
        [businessId, `RMS Activación 1 · ${activation.rows[0].title}`, activation.rows[0].campaign_id || null, activation.rows[0].id, payload.subject, payload.message, payload.action_url || null, JSON.stringify({ source: "rms_activation_1", recipients: recipientRefs }), JSON.stringify({ source_module: "rms_activation_1", rms_idempotency_key: payload.idempotency_key }), userId]
      );
      return { communication: created.rows[0], reused: false };
    });
    communication = ensured.communication;
    reused = ensured.reused;
  }
  const sent = await sendBusinessCommunication(businessId, userId, communication.id, recipientRefs, true, connectedUserEmail, {
    rmsActivationBulk: true,
    retryFailedOnly: Boolean(payload.retry_failed_only),
    idempotencyKey: payload.idempotency_key,
  });
  const rmsRegistration = await syncRmsActivationAcceptedRecipients(businessId, user, communication, activation.rows[0]);
  return {
    idempotent_replay: reused,
    results: { ...(await rmsActivationDispatchSummary(businessId, communication.id)), attempted: sent.results.attempted, failure_reasons: sent.results.failure_reasons, rms_registered: rmsRegistration.registered, rms_registration_failed: rmsRegistration.failed, rms_registration_errors: rmsRegistration.errors },
    station_summary: await getRmsActivationEmailSummary(businessId),
  };
}

function normalizedWhatsAppPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length === 10 && digits.startsWith("3") ? `57${digits}` : digits;
}

async function selectedCommunicationAudience(businessId, recipientRefs = []) {
  const requested = [];
  const keys = new Set();
  for (const item of recipientRefs) {
    const sourceId = String(item?.source_id || "").trim();
    const sourceType = String(item?.source_type || "").trim().toUpperCase();
    const key = `${sourceType}:${sourceId}`;
    if (!sourceId || keys.has(key)) continue;
    keys.add(key);
    requested.push({ source_id: sourceId, source_type: sourceType });
  }
  if (!requested.length) throw badRequest("Selecciona al menos un contacto con el que comunicarte.");
  if (requested.length > 120) throw badRequest("Envía máximo 120 contactos por lote para mantener el control del envío.");
  const audience = await listAudience(businessId, { source_ids: [...new Set(requested.map((item) => item.source_id))] });
  const byTypedId = new Map(audience.contacts.map((contact) => [`${String(contact.source_type || "").toUpperCase()}:${contact.source_id}`, contact]));
  const selected = requested.map((recipient) => byTypedId.get(`${recipient.source_type}:${recipient.source_id}`)).filter(Boolean);
  if (selected.length !== requested.length) throw badRequest("Uno o más contactos ya no están disponibles para esta comunicación.");
  await require('./catalogOrderConsentService').assertOrderContactConsent({ query }, businessId, selected);
  return selected;
}

function whatsAppTemplateForDelivery(communication, suppliedTemplate = null) {
  const template = suppliedTemplate || communication.metadata?.whatsapp_template || {};
  const name = String(template.name || template.template_name || "").trim();
  const language = String(template.language || template.language_code || "es_CO").trim() || "es_CO";
  const parameters = Array.isArray(template.body_parameters) ? template.body_parameters : [];
  if (!/^[a-z0-9_]+$/.test(name)) throw badRequest("Elige una plantilla aprobada de Meta antes de enviar por WhatsApp.");
  return { name, language, body_parameters: parameters.map((value) => String(value || "").trim()).filter(Boolean) };
}

function whatsappTemplateParameters(template, contact, actionUrl) {
  return template.body_parameters.map((value) => personalize(value, contact).replace(/{{\s*(enlace|link)\s*}}/gi, String(actionUrl || "").trim()));
}

async function runWithConcurrency(items, limit, callback) {
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (items.length) await callback(items.shift());
  });
  await Promise.all(workers);
}

async function sendBusinessCommunicationWhatsAppCore(businessId, userId, id, recipientRefs, consentConfirmed, suppliedTemplate = null) {
  if (!consentConfirmed) throw badRequest("Confirma que los destinatarios aceptaron recibir esta comunicación antes de enviarla.");
  const found = await query("select * from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!found.rowCount) throw notFound("Comunicación no encontrada.");
  const communication = found.rows[0];
  if (communication.communication_type !== "WHATSAPP") throw badRequest("Esta comunicación no está configurada para WhatsApp.");
  await assertWebShowcaseIsActiveForDelivery(businessId, communication);
  const template = whatsAppTemplateForDelivery(communication, suppliedTemplate);
  const selected = await selectedCommunicationAudience(businessId, recipientRefs);
  const seenPhones = new Set();
  const duplicates = [];
  let invalidPhones = 0;
  const deliverable = [];
  for (const contact of selected) {
    const phone = normalizedWhatsAppPhone(contact.phone);
    if (!phone || phone.length < 7) {
      await saveRecipient({ businessId, communicationId: id, contact, status: "SKIPPED", errorMessage: "Sin teléfono válido para WhatsApp", userId, metadata: { channel: "WHATSAPP", delivery_status: "SKIPPED" } });
      invalidPhones += 1;
      continue;
    }
    if (seenPhones.has(phone)) { duplicates.push({ contact, phone }); continue; }
    seenPhones.add(phone);
    deliverable.push({ contact, phone });
  }
  const results = { attempted: selected.length, unique_phones: seenPhones.size, duplicate_phones: duplicates.length, sent: 0, failed: 0, skipped: invalidPhones, failure_reasons: [] };
  for (const { contact, phone } of duplicates) {
    await saveRecipient({ businessId, communicationId: id, contact, status: "SKIPPED", errorMessage: "Número de WhatsApp duplicado en la audiencia: se envió una sola copia.", userId, metadata: { channel: "WHATSAPP", phone, delivery_status: "DUPLICATE" } });
    results.skipped += 1;
  }
  const pending = [...deliverable];
  await runWithConcurrency(pending, 6, async ({ contact, phone }) => {
    const canonicalActionUrl = canonicalizePublicUrl(communication.action_url, env.publicAppUrl);
    const parameters = whatsappTemplateParameters(template, contact, canonicalActionUrl);
    const message = messageWithActionUrl(personalize(communication.whatsapp_body || "", contact), canonicalActionUrl);
    try {
      const provider = await sendWhatsAppTemplate(businessId, { to: phone, templateName: template.name, languageCode: template.language, bodyParameters: parameters });
      await saveRecipient({ businessId, communicationId: id, contact, status: "SENT", providerMessageId: provider.id, userId, metadata: { channel: "WHATSAPP", phone, template_name: template.name, template_language: template.language, template_parameters: parameters, delivery_status: "ACCEPTED_BY_META", consent_confirmed: true } });
      await logLeadCommunication({ businessId, contact, communication, status: "SENT", message, userId, channel: "whatsapp" });
      results.sent += 1;
    } catch (error) {
      await saveRecipient({ businessId, communicationId: id, contact, status: "FAILED", errorMessage: error.message, userId, metadata: { channel: "WHATSAPP", phone, template_name: template.name, template_language: template.language, delivery_status: "FAILED", consent_confirmed: true } });
      await logLeadCommunication({ businessId, contact, communication, status: "FAILED", message, errorMessage: error.message, userId, channel: "whatsapp" });
      results.failed += 1;
      const reason = String(error.publicMessage || "No se pudo entregar por WhatsApp. Revisa la plantilla y la conexión.").slice(0, 280);
      const known = results.failure_reasons.find((item) => item.message === reason);
      if (known) known.count += 1; else results.failure_reasons.push({ message: reason, count: 1 });
    }
  });
  const updated = await query("update business_communications set status = $3, updated_by = $4, updated_at = now() where id = $1 and business_id = $2 returning *", [id, businessId, results.sent ? "SENT" : communication.status, userId]);
  await syncCommunicationChannelEffort(businessId, userId, updated.rows[0] || communication);
  return { results };
}

async function sendBusinessCommunicationWhatsApp(businessId, userId, id, recipientRefs, consentConfirmed, suppliedTemplate = null, idempotencyKey) {
  const dispatch = await beginCommunicationDispatch({ businessId, communicationId: id, idempotencyKey, channel: "WHATSAPP", userId, recipientCount: recipientRefs?.length || 0 });
  if (dispatch.replay) return dispatch.replay;
  try {
    const response = await sendBusinessCommunicationWhatsAppCore(businessId, userId, id, recipientRefs, consentConfirmed, suppliedTemplate);
    await completeCommunicationDispatch(dispatch.dispatchId, response);
    return response;
  } catch (error) {
    await failCommunicationDispatch(dispatch.dispatchId, error);
    throw error;
  }
}

async function prepareBusinessCommunicationWhatsAppCore(businessId, userId, id, recipientRefs, consentConfirmed) {
  if (!consentConfirmed) throw badRequest("Confirma que los destinatarios aceptaron recibir esta comunicación antes de prepararla.");
  const found = await query("select * from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!found.rowCount) throw notFound("Comunicación no encontrada.");
  const communication = found.rows[0];
  if (communication.communication_type !== "WHATSAPP") throw badRequest("Esta comunicación no está configurada para WhatsApp.");
  if (!communication.whatsapp_body) throw badRequest("Completa el mensaje de WhatsApp antes de preparar el lote.");
  await assertWebShowcaseIsActiveForDelivery(businessId, communication);
  const selected = await selectedCommunicationAudience(businessId, recipientRefs);
  const results = { attempted: selected.length, queued: 0, skipped: 0 };
  for (const contact of selected) {
    const phone = normalizedWhatsAppPhone(contact.phone);
    if (phone.length < 7) {
      await saveRecipient({ businessId, communicationId: id, contact, status: "SKIPPED", errorMessage: "Sin teléfono válido para WhatsApp", userId, metadata: { channel: "WHATSAPP" } });
      results.skipped += 1;
      continue;
    }
    await saveRecipient({
      businessId, communicationId: id, contact, status: "QUEUED", userId,
      metadata: { channel: "WHATSAPP", phone, message: messageWithActionUrl(personalize(communication.whatsapp_body, contact), communication.action_url), delivery_status: "QUEUED_FOR_MANUAL_SEND", consent_confirmed: true, web_showcase_id: communication.metadata?.web_showcase_id || null },
    });
    results.queued += 1;
  }
  const updated = await query("update business_communications set status = case when $3 > 0 then 'READY' else status end, updated_by = $4, updated_at = now() where id = $1 and business_id = $2 returning *", [id, businessId, results.queued, userId]);
  await syncCommunicationChannelEffort(businessId, userId, updated.rows[0] || communication);
  return { results, queue: await listBusinessCommunicationWhatsAppQueue(businessId, id) };
}

async function prepareBusinessCommunicationWhatsApp(businessId, userId, id, recipientRefs, consentConfirmed, idempotencyKey) {
  const dispatch = await beginCommunicationDispatch({ businessId, communicationId: id, idempotencyKey, channel: "WHATSAPP", userId, recipientCount: recipientRefs?.length || 0 });
  if (dispatch.replay) return dispatch.replay;
  try {
    const response = await prepareBusinessCommunicationWhatsAppCore(businessId, userId, id, recipientRefs, consentConfirmed);
    await completeCommunicationDispatch(dispatch.dispatchId, response);
    return response;
  } catch (error) {
    await failCommunicationDispatch(dispatch.dispatchId, error);
    throw error;
  }
}

async function listBusinessCommunicationWhatsAppQueue(businessId, id) {
  const found = await query("select id, communication_type from business_communications where id = $1 and business_id = $2", [id, businessId]);
  if (!found.rowCount) throw notFound("Comunicación no encontrada.");
  if (found.rows[0].communication_type !== "WHATSAPP") throw badRequest("Esta comunicación no está configurada para WhatsApp.");
  const result = await query(
    `select source_id, source_type, recipient_name, status, metadata, created_at
     from business_communication_recipients
     where business_id = $1 and communication_id = $2 and metadata->>'channel' = 'WHATSAPP'
     order by case status when 'QUEUED' then 0 when 'PREPARED' then 1 else 2 end, created_at asc`,
    [businessId, id]
  );
  const queue = result.rows.map((row) => ({
    source_id: row.source_id,
    source_type: row.source_type,
    name: row.recipient_name || "Contacto",
    phone: row.metadata?.phone || "",
    message: row.metadata?.message || "",
    status: row.status,
    prepared_at: row.metadata?.opened_at || null,
  }));
  return { queue, queued: queue.filter((item) => item.status === "QUEUED").length, prepared: queue.filter((item) => item.status === "PREPARED").length };
}

async function markBusinessCommunicationWhatsAppOpened(businessId, userId, id, recipientRef) {
  await require('./catalogOrderConsentService').assertOrderContactConsent({ query }, businessId, [recipientRef]);
  const recipient = await query(
    `select r.*, bc.campaign_id, bc.activation_id
     from business_communication_recipients r
     join business_communications bc on bc.id = r.communication_id and bc.business_id = r.business_id
     where r.business_id = $1 and r.communication_id = $2 and r.source_id = $3 and r.source_type = $4 and r.metadata->>'channel' = 'WHATSAPP'`,
    [businessId, id, recipientRef.source_id, String(recipientRef.source_type || "PLAYER").toUpperCase()]
  );
  if (!recipient.rowCount) throw notFound("El contacto no pertenece a la cola de WhatsApp de esta comunicación.");
  const row = recipient.rows[0];
  if (row.status === "PREPARED") return { already_prepared: true, recipient: row };
  const updated = await query(
    `update business_communication_recipients
     set status = 'PREPARED', sent_at = now(), metadata = metadata || jsonb_build_object('delivery_status', 'OPENED_FOR_MANUAL_SEND', 'opened_at', now()::text)
     where id = $1 and business_id = $2 returning *`,
    [row.id, businessId]
  );
  const message = String(row.metadata?.message || "");
  const description = "WhatsApp abierto para envío manual desde una comunicación masiva; la entrega no se confirma automáticamente.";
  await query(
    `insert into lead_communications (business_id, lead_id, source_type, source_id, campaign_id, type, channel, subject, message, status, opened_at, metadata, created_by)
     values ($1,$2,$3,$4,$5,'BUSINESS_COMMUNICATION','whatsapp',$6,$7,'opened',now(),$8::jsonb,$9)`,
    [businessId, row.lead_id || null, row.source_type, row.source_id, row.campaign_id || null, "WhatsApp masivo preparado", message, JSON.stringify({ business_communication_id: id, delivery_status: "OPENED_FOR_MANUAL_SEND" }), userId]
  );
  await query(
    `insert into lead_events (business_id, lead_id, source_type, source_id, event_type, event_title, event_description, created_by, metadata)
     values ($1,$2,$3,$4,'whatsapp_opened_for_manual_send','WhatsApp abierto para envío manual',$5,$6,$7::jsonb)`,
    [businessId, row.lead_id || null, row.source_type, row.source_id, description, userId, JSON.stringify({ business_communication_id: id, channel: "WHATSAPP", phone: row.metadata?.phone || null, message, delivery_status: "OPENED_FOR_MANUAL_SEND" })]
  );
  return { recipient: updated.rows[0] };
}

async function sendEmailConnectionTest(businessId, userEmail, recipientEmail) {
  const sender = await businessCommunicationSender(businessId, userEmail);
  const recipient = normalizedRecipientEmail(recipientEmail);
  if (!recipient) throw badRequest("Escribe el correo donde quieres recibir la prueba.");
  const provider = await sendBusinessCommunicationEmail({
    apiKey: sender.apiKey,
    from: sender.from,
    to: recipient,
    replyTo: sender.replyTo,
    subject: "Prueba de correo masivo Qori",
    text: "La conexión de Resend quedó lista. Este correo confirma que Qori puede enviar desde el remitente configurado.",
    html: buildEmailMarkup({
      title: "Conexión lista",
      body: "La conexión de Resend quedó lista. Este correo confirma que Qori puede enviar desde el remitente configurado.",
      hasInlineImage: false,
      actionUrl: "",
      brandName: sender.brandName,
    }),
  });
  await query(
    `update businesses set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('communication_sender_verified_email', $2::text, 'communication_sender_verified_at', now()::text), updated_at = now() where id = $1`,
    [businessId, normalizedRecipientEmail(sender.from.match(/<([^>]+)>/)?.[1] || "")]
  );
  return { ok: true, provider_message_id: provider.id || null, recipient_email: recipient };
}

async function sendWhatsAppConnectionTest(businessId, payload) {
  const phone = normalizedWhatsAppPhone(payload.recipient_phone);
  if (phone.length < 7) throw badRequest("Escribe un número de WhatsApp válido con su prefijo de país.");
  const provider = await sendWhatsAppTemplate(businessId, {
    to: phone,
    templateName: payload.template_name,
    languageCode: payload.language_code,
    bodyParameters: payload.body_parameters,
  });
  return { ok: true, provider_message_id: provider.id || null, recipient_phone: phone };
}

module.exports = {
  buildEmailMarkup,
  createBusinessCommunication,
  deleteBusinessCommunication,
  getBusinessCommunication,
  getEmailConnectionStatus,
  getRmsActivationEmailSummary,
  getWhatsAppConnectionStatus,
  listAudience,
  listBusinessCommunications,
  publishBusinessCommunication,
  prepareBusinessCommunicationWhatsApp,
  listBusinessCommunicationWhatsAppQueue,
  markBusinessCommunicationWhatsAppOpened,
  sendBusinessCommunication,
  sendRmsActivationBulkEmail,
  sendBusinessCommunicationWhatsApp,
  saveEmailConnection,
  saveWhatsAppConnection,
  sendEmailConnectionTest,
  sendWhatsAppConnectionTest,
  listApprovedWhatsAppTemplates,
  updateBusinessCommunication,
};

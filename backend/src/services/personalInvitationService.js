const QRCode = require('qrcode');
const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const { query } = require('../config/db');
const { env } = require('../config/env');
const { notFound } = require('../utils/http');
const { createSecureToken } = require('../utils/token');
const { invitationAccess } = require('./privateInvitationPolicy');

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const escape = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
function invitationUrl(token) { return new URL('/invitacion/' + encodeURIComponent(token), env.publicAppUrl).toString(); }
function color(value, fallback) { return /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback; }

async function brandRaster(source) {
  if (!source || typeof source !== 'string' || source.length > 12 * 1024 * 1024) return null;
  try {
    const data = source.match(/^data:image\/(?:png|jpe?g|webp);base64,([A-Za-z0-9+/=\s]+)$/);
    let buffer;
    if (data) buffer = Buffer.from(data[1], 'base64');
    else {
      const url = new URL(source, env.publicAppUrl);
      if (url.origin !== new URL(env.publicAppUrl).origin) return null;
      if (!/^\/(img|uploads|empresa\/img|qori-web)\//.test(url.pathname)) return null;
      const root = path.resolve(__dirname, '../../..');
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep) || !/\.(png|jpe?g|webp)$/i.test(file)) return null;
      buffer = await fs.readFile(file);
    }
    if (buffer.length > 8 * 1024 * 1024) return null;
    return await sharp(buffer, { limitInputPixels: 30_000_000 }).rotate().resize({width:1080,height:1600,fit:'inside',withoutEnlargement:true}).png().toBuffer();
  } catch { return null; }
}

// Uploaded artwork already contains its headings, branding and QR window.
// Composite only a high-contrast QR, with its full quiet zone, inside that window.
async function invitationQrImage({url, settings={}, businessName='Qori', title='Tu invitación personal'}) {
  const frame = await brandRaster(settings.ticket_frame_data_url || settings.ticket_frame_url);
  let base, width=1080, height=1350, size=560, top=410;
  if (frame) {
    const dimensions = await sharp(frame).metadata();width=dimensions.width;height=dimensions.height;
    size=Math.round(Math.min(width*.42,height*.34));top=Math.round(height*.56-size/2);base=frame;
  } else {
    const primary=color(settings.brand_primary,'#052a6b');
    const logo=await brandRaster(settings.logo_data_url || settings.logo_url);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><rect width="1080" height="1350" fill="${primary}"/><rect x="44" y="44" width="992" height="1262" rx="40" fill="white"/>
      <text x="540" y="260" text-anchor="middle" font-family="Arial" font-size="32" font-weight="700" fill="${primary}">${escape(businessName.slice(0,44))}</text>
      <text x="540" y="330" text-anchor="middle" font-family="Arial" font-size="36" font-weight="700" fill="#142d4d">Tu invitación personal</text>
      <text x="540" y="1070" text-anchor="middle" font-family="Arial" font-size="25" fill="#344b63">Escanea para abrir tu invitación y acceder al evento</text>
      <text x="540" y="1130" text-anchor="middle" font-family="Arial" font-size="24" fill="#344b63">${escape(title.slice(0,65))}</text></svg>`;
    base=await sharp(Buffer.from(svg)).png().toBuffer();
    if(logo){const image=await sharp(logo).resize(280,120,{fit:'inside'}).toBuffer(),m=await sharp(image).metadata();base=await sharp(base).composite([{input:image,left:Math.round((width-m.width)/2),top:90}]).png().toBuffer();}
  }
  const qr=await QRCode.toBuffer(url,{type:'png',width:size,margin:4,errorCorrectionLevel:'M',color:{dark:'#10243d',light:'#ffffff'}});
  const png=await sharp(base).composite([{input:qr,left:Math.round((width-size)/2),top}]).png().toBuffer();
  return 'data:image/png;base64,'+png.toString('base64');
}

async function ensureInvitationReceipt(client, activation, participant) {
  if(activation.activation_type!=='PRIVATE_INVITATION')return undefined;
  const token=participant.game_session_token || createSecureToken();
  if(!participant.game_session_token)await client.query('update interactive_activation_participants set game_session_token=$2 where id=$1 and activation_id=$3',[participant.id,token,activation.id]);
  return invitationUrl(token);
}

const fields=`a.id as activation_id,a.title,a.public_slug,a.status as activation_status,a.interaction_config,
 p.name,p.status as participant_status,p.completed_at,p.metadata as participant_metadata,
 b.name as business_name,b.is_active as business_active,
 jsonb_build_object('brand_primary',b.settings->'brand_primary','logo_data_url',b.settings->'logo_data_url','logo_url',b.settings->'logo_url','ticket_frame_data_url',b.settings->'ticket_frame_data_url','ticket_frame_url',b.settings->'ticket_frame_url') as settings,
 q.status as qr_status,q.expires_at,q.token as qr_token,r.status as reward_status`;
async function getPersonalInvitation(token) {
  if(!tokenPattern.test(token || ''))throw notFound('Esta invitación no está disponible. Revisa tu enlace personal.');
  let row=(await query(`select ${fields} from qr_codes q
    join interactive_activation_rewards r on r.qr_code_id=q.id and r.company_id=q.business_id
    join interactive_activation_participants p on p.id=r.participant_id and p.company_id=r.company_id
    join interactive_activations a on a.id=p.activation_id and a.id=r.activation_id and a.company_id=q.business_id
    join businesses b on b.id=a.company_id
    where q.token=$1 and a.activation_type='PRIVATE_INVITATION' and p.completed_at is not null`,[token])).rows[0];
  if(!row)row=(await query(`select ${fields} from interactive_activation_participants p
    join interactive_activations a on a.id=p.activation_id and a.company_id=p.company_id
    join businesses b on b.id=a.company_id
    left join interactive_activation_rewards r on r.participant_id=p.id and r.company_id=p.company_id
    left join qr_codes q on q.id=r.qr_code_id and q.business_id=p.company_id
    where p.game_session_token=$1 and a.activation_type='PRIVATE_INVITATION' and p.completed_at is not null
    order by r.created_at desc nulls last limit 1`,[token])).rows[0];
  if(!row)throw notFound('Esta invitación no está disponible. Revisa tu enlace personal.');
  const expired=row.expires_at && new Date(row.expires_at)<=new Date();
  const cancelled=!row.business_active || row.activation_status==='archived' || ['cancelled','expired'].includes(row.reward_status) || ['CANCELLED','EXPIRED'].includes(row.qr_status) || row.participant_status==='disqualified';
  const active=!expired&&!cancelled;
  const url=invitationUrl(row.qr_token || token);
  const access=invitationAccess({activation_type:'PRIVATE_INVITATION',title:row.title,interaction_config:row.interaction_config},{answers:{visit_date:row.participant_metadata?.private_invitation_date || row.interaction_config?.schedule?.fixed_date}});
  return {status:expired?'EXPIRED':cancelled?'UNAVAILABLE':'ACTIVE',personal_invitation_url:url,
    title:row.title,attendee_name:row.name || 'Invitado',business:{name:row.business_name,logo_url:row.settings.logo_data_url || row.settings.logo_url || null,primary_color:color(row.settings.brand_primary,'#052a6b')},
    event:active?access:{...access,meeting_url:null,page_url:null},
    registration_url:new URL('/activacion/'+encodeURIComponent(row.public_slug)+'?nueva=1',env.publicAppUrl).toString(),
    activation_slug:row.public_slug,expires_at:row.expires_at || null,
    qr_image_data_url:active?await invitationQrImage({url,settings:row.settings,businessName:row.business_name,title:row.title}):null,
    message:expired?'Esta invitación venció. Consulta con el organizador.':cancelled?'Esta invitación ya no está disponible. Consulta con el organizador.':'Tu registro está confirmado. Conserva esta página para volver al evento.'};
}
module.exports={invitationUrl,invitationQrImage,ensureInvitationReceipt,getPersonalInvitation};

const sanitize = require('sanitize-html');
const cheerio = require('cheerio');
const juice = require('juice').default;
const { LinkifyIt: Linkify } = require('linkify-it');
const linkify = new Linkify({fuzzyLink:true});
const { convert } = require('html-to-text');
const { z } = require('zod');
const { badRequest } = require('../utils/http');
const { canonicalizePublicUrl } = require('../utils/publicUrl');

const emailContentSchema = z.object({
  version: z.literal(1).default(1), mode: z.enum(['visual', 'html']).default('visual'),
  html: z.string().max(100000, 'El HTML del correo puede tener hasta 100.000 caracteres.'),
  css: z.string().max(20000, 'El CSS puede tener hasta 20.000 caracteres.').default(''),
  preheader: z.string().max(180, 'El texto de vista previa puede tener hasta 180 caracteres.').default(''),
  action_label: z.string().trim().max(100, 'El texto del botón puede tener hasta 100 caracteres.').default('Ver información'),
});
const escape = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function safeUrl(value, image=false) {
  let raw=String(value || '').trim();
  if (/^www\./i.test(raw)) raw=`https://${raw}`;
  try {
    const url=new URL(raw);
    if (!(image ? ['https:','http:','cid:'] : ['https:','http:','mailto:','tel:']).includes(url.protocol)) return '';
    if (url.username || url.password) return '';
    return ['https:','http:'].includes(url.protocol) ? canonicalizePublicUrl(url.toString()) : url.toString();
  } catch { return ''; }
}
const length=/^(?:0|auto|normal|(?:-?\d+(?:\.\d+)?(?:px|pt|em|rem|%)?\s*){1,4})$/;
const color=/^(?:#[0-9a-f]{3,8}|[a-z]+|rgba?\([\d.,%\s]+\))$/i;
const styles={
  color:[color], 'background-color':[color], 'font-family':[/^[a-z0-9 ,"'-]+$/i],
  'font-size':[length], 'font-weight':[/^(?:normal|bold|[1-9]00)$/], 'font-style':[/^(?:normal|italic)$/],
  'text-decoration':[/^(?:none|underline|line-through|underline line-through)$/], 'text-align':[/^(?:left|right|center|justify)$/],
  'vertical-align':[/^(?:top|middle|bottom|baseline)$/], 'line-height':[length], 'letter-spacing':[length],
  width:[length], height:[length], 'max-width':[length], 'min-width':[length],
  margin:[length], padding:[length], 'border-radius':[length], 'border-collapse':[/^(?:collapse|separate)$/],
  border:[/^(?:0|none|\d+(?:px|pt)\s+(?:solid|dashed|dotted)\s+(?:#[0-9a-f]{3,8}|[a-z]+))$/i],
  display:[/^(?:block|inline|inline-block|table|table-row|table-cell)$/],
  'white-space':[/^(?:normal|pre-wrap)$/], 'word-break':[/^(?:normal|break-all|break-word)$/],
};
for(const prefix of ['padding','margin'])for(const side of ['top','right','bottom','left'])styles[`${prefix}-${side}`]=[length];
function cleanHtml(html) {
  return sanitize(String(html || ''),{
    allowedTags:['p','div','span','br','hr','strong','b','em','i','u','s','strike','h1','h2','h3','h4','h5','h6','blockquote','ul','ol','li','a','img','table','thead','tbody','tfoot','tr','th','td','caption','sub','sup','pre','code'],
    allowedAttributes:{'*':['style','class','id','align'],a:['href','title','target','rel'],img:['src','alt','width','height'],table:['width','cellpadding','cellspacing','border','role'],td:['width','height','colspan','rowspan','valign'],th:['width','colspan','rowspan','scope'],ol:['start','type'],li:['value']},
    allowedSchemes:['https','http','mailto','tel','cid'], allowProtocolRelative:false, allowedStyles:{'*':styles},
    transformTags:{
      a:(tag,attrs)=>({tagName:tag,attribs:{...attrs,href:safeUrl(attrs.href),target:'_blank',rel:'noopener noreferrer'}}),
      img:(tag,attrs)=>({tagName:tag,attribs:{...attrs,src:safeUrl(attrs.src,true)}}),
    },
  });
}
function linkedText(text) {
  let result='',last=0;
  for(const match of linkify.match(String(text)) || []) {
    result+=escape(text.slice(last,match.index));const href=safeUrl(match.url);
    result+=href ? `<a href="${escape(href)}" style="color:#1256ed;text-decoration:underline;">${escape(match.text)}</a>` : escape(match.text);
    last=match.lastIndex;
  }
  return result+escape(text.slice(last));
}
function plainToHtml(text) { return linkedText(String(text || '')).replace(/\r?\n/g,'<br>'); }
function autolinkHtml(html) {
  const $=cheerio.load(html,{},false);
  function walk(node,skip=false) {
    const excluded=skip || ['a','code','pre'].includes(node.name);
    if(node.type==='text'&&!excluded&&linkify.test(node.data))$(node).replaceWith(linkedText(node.data));
    else for(const child of [...(node.children || [])])walk(child,excluded);
  }
  walk($.root()[0]);return $.html();
}
function personalizeHtml(html,contact={}) {
  const first=contact.first_name || String(contact.name || '').trim().split(/\s+/)[0] || '';
  const values={nombre:first,contacto:contact.name || first,interes:contact.top_interest || 'nuestra oferta'};
  return html.replace(/{{\s*(nombre|contacto|interes)\s*}}/gi,(_,key)=>escape(values[key.toLowerCase()]));
}
const QUILL_CSS='.ql-align-center{text-align:center}.ql-align-right{text-align:right}.ql-align-justify{text-align:justify}.ql-size-small{font-size:12px}.ql-size-large{font-size:24px}.ql-size-huge{font-size:32px}.ql-font-serif{font-family:Georgia,serif}.ql-font-monospace{font-family:monospace}'+Array.from({length:9},(_,i)=>`.ql-indent-${i+1}{margin-left:${(i+1)*24}px}`).join('');
function normalizeEmailContent(value) {
  const parsed=emailContentSchema.safeParse(value);
  if(!parsed.success)throw badRequest(parsed.error.issues[0].message);
  const content=parsed.data;
  const $=cheerio.load(content.html);const embedded=$('style').map((_,el)=>$(el).text()).get().join('\n');
  content.css=[content.css,embedded].filter(Boolean).join('\n');
  if(content.css.length>20000)throw badRequest('El CSS puede tener hasta 20.000 caracteres.');
  if(/@import|url\s*\(|expression\s*\(|behavior\s*:|\\|<\/?style/i.test(content.css))throw badRequest('El CSS del correo debe usar estilos locales: colores, fuentes, espacios y tablas. Usa imágenes mediante etiquetas img con una dirección HTTPS.');
  content.html=cleanHtml($('body').html() || '');
  return content;
}
function compileEmailContent(value,plain='',contact=null) {
  const content=value ? normalizeEmailContent(value) : null;
  let html=content ? content.html : plainToHtml(plain);
  if(contact)html=personalizeHtml(html,contact);
  if(content) {
    try { html=juice.inlineContent(html,QUILL_CSS+'\n'+content.css,{applyAttributesTableElements:true,preserveMediaQueries:false,preserveFontFaces:false,preserveKeyFrames:false,inlinePseudoElements:false}); }
    catch { throw badRequest('No pudimos aplicar el CSS. Revisa las llaves, los selectores y los valores de tus estilos.'); }
  }
  html=cleanHtml(autolinkHtml(cleanHtml(html)));
  const text=convert(html,{wordwrap:false,selectors:[{selector:'a',options:{hideLinkHrefIfSameAsText:true}},{selector:'img',format:'skip'}]});
  if(Buffer.byteLength(html,'utf8')>250000)throw badRequest('El diseño del correo es demasiado grande. Simplifica el HTML o el CSS.');
  return {html,text,preheader:content?.preheader || '',actionLabel:content?.action_label || 'Ver información'};
}
function normalizeCommunicationEmail(payload) {
  if(!payload.metadata?.email_content)return payload;
  const content=normalizeEmailContent(payload.metadata.email_content);const compiled=compileEmailContent(content);
  if(!compiled.text.trim())throw badRequest('Escribe el contenido del mensaje antes de guardarlo.');
  if(compiled.text.length>12000)throw badRequest('El mensaje puede tener hasta 12.000 caracteres de texto.');
  return {...payload,email_body:compiled.text,metadata:{...payload.metadata,email_content:content}};
}
module.exports={emailContentSchema,cleanHtml,safeUrl,plainToHtml,compileEmailContent,normalizeEmailContent,normalizeCommunicationEmail};

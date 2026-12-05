const { z } = require('zod');
const text = (max=180) => z.string().trim().max(max);
const optional = (max=180) => text(max).default('');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa una fecha válida.').refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v, 'Revisa la fecha.');
const uuid = z.string().uuid();
const offerSchema = z.object({
  kind:z.enum(['PRODUCT','SERVICE']).default('PRODUCT'),name:text().min(2,'Escribe el nombre del producto o servicio.'),
  sku:optional(80),description:optional(1000),unit:text(40).min(1,'Indica la presentación o unidad de venta.'),
  price_mode:z.enum(['FIXED','ON_REQUEST']).default('FIXED'),unit_price:z.number().finite().min(0).max(1e12).optional(),
  tax_percent:z.number().min(0).max(100).default(0),min_quantity:z.number().min(0.001).max(1e6).default(1),
  lead_days:z.number().int().min(0).max(3650).default(0),valid_until:date.nullable().default(null),notes:optional(2000),active:z.boolean().default(true),
  comparison_name:optional(180),comparison_unit:optional(40),comparison_quantity:z.number().finite().min(0.000001).max(1e9).default(1)
}).refine(v=>Boolean(v.comparison_unit)||v.comparison_quantity===1,'Elige una unidad de comparación si indicas un contenido diferente de 1.')
  .refine(v=>v.price_mode==='ON_REQUEST'||v.unit_price!==undefined,'Indica el precio o selecciona «Requiere cotización».')
  .transform(v=>({...v,unit_price:v.price_mode==='ON_REQUEST'?0:v.unit_price}));
const profileSchema = z.object({
  name:text().min(2,'Escribe la razón social o el nombre del proveedor.'),
  tax_id:text(40).min(3,'Escribe el NIT o documento.').refine(v=>v.replace(/[^A-Za-z0-9]/g,'').length>=3,'Escribe un NIT o documento válido.'), document_type:z.enum(['NIT','CC','CE','OTHER']).default('NIT'),
  trade_name:optional(), contact_name:text().min(2,'Escribe el nombre de contacto.'),
  email:z.string().trim().email('Revisa el correo electrónico.').max(180), phone:text(40).min(7,'Escribe un teléfono de contacto.'),
  category:text(120).min(2,'Indica qué productos o servicios ofrece.'), products:optional(3000),
  city:optional(120), address:optional(300), website:optional(300).refine(v=>!v||/^https?:\/\/[^\s]+$/i.test(v),'Usa un enlace https:// válido.'),
  payment_terms:optional(1000), delivery_terms:optional(1000), notes:optional(4000),
  rating:z.number().int().min(0).max(5).default(0), owner:optional(180), next_review:date.nullable().default(null)
});
const applicationSchema = profileSchema.omit({notes:true,rating:true,owner:true,next_review:true}).extend({
  consent:z.literal(true,{error:'Debes autorizar el uso de tus datos para gestionar esta solicitud.'}),
  request_id:uuid, website_trap:z.string().max(0).optional(),
  offers:z.array(offerSchema).max(100,'Puedes registrar hasta 100 productos o servicios por inscripción.').default([]),
  portfolio:z.object({
    name:text(180).min(1).regex(/\.pdf$/i,'El portafolio debe ser un archivo PDF.'),
    mime:z.literal('application/pdf'),
    base64:z.string().min(4).max(6990508,'El portafolio debe pesar máximo 5 MB.').refine(v=>v.length<=6990508&&v.length%4===0&&Buffer.from(v,'base64').toString('base64')===v,'No pudimos leer el PDF. Vuelve a seleccionarlo.')
  }).optional()
});
const itemSchema = z.object({name:text().min(2),sku:optional(80),unit:text(40).default('unidad'),quantity:z.number().finite().min(0.001).max(1e6),
  unit_price:z.number().finite().min(0).max(1e12),discount_percent:z.number().min(0).max(100).default(0),tax_percent:z.number().min(0).max(100).default(0)});
const recordSchema = z.object({request_id:uuid,kind:z.enum(['PURCHASE','QUOTE','PROPOSAL','CONTRACT']),title:text().min(2),reference:optional(100),
  date, due_date:date.nullable().default(null),expected_date:date.nullable().default(null),valid_until:date.nullable().default(null),
  items:z.array(itemSchema).max(100).default([]),notes:optional(5000),terms:optional(3000)})
  .refine(v=>!['PURCHASE','QUOTE'].includes(v.kind)||v.items.length>0,'Agrega al menos un producto o servicio.');
const paymentSchema = z.object({request_id:uuid,amount:z.number().finite().positive().max(1e14),date,method:z.enum(['TRANSFER','CASH','CARD','OTHER']),reference:optional(180)});
const round = n => Math.round((n+Number.EPSILON)*100)/100;
function calculate(items){
  let subtotal=0,discount=0,tax=0;
  const lines=items.map(i=>{const base=round(i.quantity*i.unit_price),off=round(base*i.discount_percent/100),vat=round((base-off)*i.tax_percent/100);subtotal+=base;discount+=off;tax+=vat;return {...i,total:round(base-off+vat)};});
  const total=round(subtotal-discount+tax);
  if(total>1e14)throw new Error('El total supera el límite permitido. Divide el documento.');
  return {items:lines,subtotal:round(subtotal),discount:round(discount),tax:round(tax),total,currency:'COP'};
}
function canTransition(kind,from,to){
  const map=kind==='PURCHASE'?{DRAFT:['ORDERED','CANCELLED'],ORDERED:['RECEIVED','CANCELLED'],RECEIVED:[],CANCELLED:[]}:
    {RECEIVED:['ACCEPTED','REJECTED','ARCHIVED'],ACCEPTED:['ARCHIVED'],REJECTED:['ARCHIVED'],ARCHIVED:[]};
  return from===to||(map[from]||[]).includes(to);
}
module.exports={profileSchema,applicationSchema,offerSchema,recordSchema,paymentSchema,calculate,canTransition,uuid,date};

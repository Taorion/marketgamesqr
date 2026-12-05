const express=require('express');
const {z}=require('zod');
const {authRequired,requireRoles}=require('../middleware/auth');
const {requirePortalAccess}=require('../middleware/subscription');
const {rateLimit}=require('../middleware/rateLimit');
const {badRequest}=require('../utils/http');
const p=require('../services/supplierPolicy');
const svc=require('../services/supplierService');
const router=express.Router(),publicRouter=express.Router();
function parse(schema,value){const r=schema.safeParse(value);if(!r.success){const names={name:'nombre',tax_id:'NIT o documento',contact_name:'persona de contacto',email:'correo',phone:'teléfono',category:'categoría',unit:'unidad',unit_price:'precio',quantity:'cantidad',amount:'importe',title:'título',date:'fecha',items:'productos',status:'estado',introduction:'mensaje de invitación',consent:'autorización',reference:'referencia',reason:'motivo'};throw badRequest(r.error.issues.map(i=>{const key=i.path.at(-1),label=names[key]||'dato';if(i.code==='too_small')return `Completa ${label}; el mínimo es ${i.minimum}.`;if(i.code==='too_big')return `Reduce ${label}; el máximo es ${i.maximum}.`;if(/^(Invalid|Expected|Too )/.test(i.message))return `Revisa ${label} y usa un valor válido.`;return i.message;}).join(' '));}return r.data;}
const handle=fn=>async(req,res,next)=>{try{res.set('Cache-Control','private, no-store');res.json(await fn(req));}catch(e){next(e);}};
const id=req=>parse(p.uuid,req.params.id),sid=req=>parse(p.uuid,req.params.sid),bid=req=>req.user.business_id,uid=req=>req.user.id;
const status=z.enum(['PENDING','ACTIVE','REJECTED','PAUSED','ARCHIVED']);
const text=z.string().trim().max(180);
router.use(authRequired,requireRoles('BUSINESS_OWNER','BUSINESS_MANAGER','ADMIN','ADMIN_MARKET_GAMES'),requirePortalAccess);
router.use((req,res,next)=>bid(req)?next():next(badRequest('Selecciona una empresa para administrar proveedores.')));
router.get('/dashboard',handle(req=>{const today=new Date().toISOString().slice(0,10);const from=parse(p.date,req.query.from||today.slice(0,4)+'-01-01'),to=parse(p.date,req.query.to||today);if(from>to)throw badRequest('La fecha inicial debe ser anterior a la final.');return svc.dashboard(bid(req),from,to);}));
router.get('/intake',handle(req=>svc.intake(bid(req))));
router.put('/intake',handle(req=>svc.intake(bid(req),parse(z.object({enabled:z.boolean(),introduction:z.string().trim().min(10).max(2000)}),req.body))));
router.get('/compare',handle(req=>svc.compare(bid(req),parse(text,req.query.search||''),{
  kind:parse(z.enum(['','PRODUCT','SERVICE']),req.query.kind||''),status:parse(z.enum(['ACTIVE','PENDING','ALL']),req.query.status||'ACTIVE'),
  unit:parse(z.string().max(40),req.query.unit||''),offset:parse(z.coerce.number().int().min(0).max(1000000),req.query.offset||0),
  sort:parse(z.enum(['PRICE','PRICE_DESC','LEAD','NAME']),req.query.sort||'PRICE')
})));
router.get('/offers/:id/prices',handle(req=>svc.prices(bid(req),id(req))));
router.get('/records/:id',handle(req=>svc.recordDetail(bid(req),id(req))));
router.post('/records/:id/status',handle(req=>{const d=parse(z.object({status:z.enum(['DRAFT','ORDERED','RECEIVED','CANCELLED','ACCEPTED','REJECTED','ARCHIVED']),rating:z.number().int().min(0).max(5).default(0),reason:z.string().trim().max(1000).default('')}),req.body);return svc.recordStatus(bid(req),uid(req),id(req),d.status,d.rating,d.reason);}));
router.post('/records/:id/payments',handle(req=>svc.payment(bid(req),uid(req),id(req),parse(p.paymentSchema,req.body))));
router.get('/documents/:id',async(req,res,next)=>{try{const d=await svc.download(bid(req),id(req));res.set({'Content-Type':d.mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(d.name.replace(/[\r\n]/g,''))}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}).send(d.content);}catch(e){next(e);}});
router.get('/',handle(req=>svc.list(bid(req),{search:parse(text,req.query.search||''),status:req.query.status?parse(status,req.query.status):'',offset:parse(z.coerce.number().int().min(0).max(1000000),req.query.offset||0)})));
router.post('/',handle(req=>svc.save(bid(req),uid(req),parse(p.profileSchema,req.body))));
router.get('/:id',handle(req=>svc.detail(bid(req),id(req))));
router.get('/:id/library',handle(req=>svc.library(bid(req),id(req),parse(z.enum(['records','documents']),req.query.type),parse(text,req.query.search||''),parse(z.coerce.number().int().min(0).max(1000000),req.query.offset||0))));
router.put('/:id',handle(req=>svc.save(bid(req),uid(req),parse(p.profileSchema,req.body),id(req))));
router.post('/:id/status',handle(req=>{const d=parse(z.object({status,reason:z.string().trim().min(3,'Escribe el motivo de la decisión.').max(1000)}),req.body);return svc.status(bid(req),uid(req),id(req),d.status,d.reason);}));
router.post('/:sid/offers',handle(req=>svc.saveOffer(bid(req),uid(req),sid(req),parse(p.offerSchema,req.body))));
router.put('/:sid/offers/:id',handle(req=>svc.saveOffer(bid(req),uid(req),sid(req),parse(p.offerSchema,req.body),id(req))));
router.post('/:sid/records',handle(req=>svc.saveRecord(bid(req),uid(req),sid(req),parse(p.recordSchema,req.body))));
router.post('/:sid/documents',handle(req=>svc.upload(bid(req),uid(req),sid(req),parse(z.object({name:z.string().trim().min(1).max(180),mime:z.enum(['application/pdf','image/png','image/jpeg']),base64:z.string().min(4).max(6990510),record_id:p.uuid.nullable().default(null)}),req.body))));
publicRouter.use(rateLimit({keyPrefix:'supplier-public',max:80,windowMs:15*60000}),(_req,res,next)=>{res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});next();});
const token=req=>parse(z.string().regex(/^[a-f0-9]{48}$/),req.params.token);
publicRouter.get('/:token',handle(async req=>{const c=await svc.publicContext(token(req));return {name:c.name,introduction:c.introduction};}));
publicRouter.post('/:token',rateLimit({keyPrefix:'supplier-application',max:8,windowMs:60*60000}),handle(req=>svc.apply(token(req),parse(p.applicationSchema,req.body))));
module.exports={router,publicRouter};

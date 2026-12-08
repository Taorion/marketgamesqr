const express=require('express'),{z}=require('zod');
const {validate}=require('../utils/validators');
const portal=require('../services/customerPortalService'),commerce=require('../services/customerCommerceService'),receipts=require('../services/customerReceiptService');
const {authRequired,requireRoles}=require('../middleware/auth');
const {requirePortalAccess,requireBusinessFeature}=require('../middleware/subscription');
const {customerRequired}=require('../services/customerAuthService');
const publicRouter=express.Router(),router=express.Router(),businessRouter=express.Router();
const uuid=z.string().uuid(),text=(n)=>z.string().trim().max(n),money=z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).refine(v=>Number(v)>0);
const file=z.object({filename:text(180).min(1),mime_type:z.enum(['image/jpeg','image/png','image/webp','application/pdf']),base64:z.string().max(7000000),visibility:z.literal('SHARED')}).strict();
const image=text(200000).refine(v=>!v||/^https:\/\//.test(v)||/^\/(?!\/)/.test(v)||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),'Usa una imagen HTTPS o una imagen cargada.');
const configuration=z.object({name:text(160).min(2),description:text(2000).default(''),logo_url:image.default(''),cover_url:image.default(''),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),style:z.enum(['rounded','square']).default('rounded'),welcome:text(1000).default(''),hours:text(500).default(''),contact:text(300).default(''),featured:text(2000).default(''),modules:z.array(z.enum(Object.keys(portal.MODULES))).max(9)}).strict();
const handle=fn=>async(req,res,next)=>{try{res.set('Cache-Control','private, no-store').json(await fn(req));}catch(e){next(e);}};
for(const r of [publicRouter,router,businessRouter])r.param('id',(req,res,next)=>{try{validate(uuid,req.params.id);next();}catch(e){next(e);}});
publicRouter.get('/',handle(req=>portal.directory(validate(text(100).default(''),req.query.search),validate(z.coerce.number().int().min(0).max(10000).default(0),req.query.offset))));
publicRouter.get('/:slug',handle(req=>portal.publicPage(validate(text(160).min(1),req.params.slug))));
router.use(customerRequired);
router.get('/',handle(req=>portal.mine(req.customer)));
router.get('/businesses/:id',handle(req=>portal.detail(req.customer,req.params.id)));
router.put('/businesses/:id/membership',handle(req=>portal.subscribe(req.customer,req.params.id,validate(z.object({active:z.boolean()}).strict(),req.body).active)));
router.post('/orders/claim',handle(req=>portal.claimOrder(req.customer,validate(z.object({token:text(64).min(64)}).strict(),req.body).token)));
router.get('/sales/:id',handle(req=>commerce.detail(req.customer,req.params.id)));
router.post('/sales/:id/receipts',handle(req=>receipts.upload(req.customer,req.params.id,validate(file,req.body))));
router.post('/sales/:id/receipt-requests',handle(req=>receipts.request(req.customer,req.params.id)));
router.delete('/receipt-requests/:id',handle(req=>receipts.cancel(req.customer,req.params.id)));
router.put('/payments/:id/pockets',handle(req=>commerce.allocate(req.customer,req.params.id,validate(z.object({revision:z.number().int().min(0),parts:z.array(z.object({box_id:uuid,amount:money}).strict()).max(20)}).strict(),req.body))));
const download=business=>async(req,res,next)=>{try{const r=await receipts.download(business?req.user:req.customer,req.params.id,business);res.set({'Cache-Control':'private, no-store','Content-Type':r.mime_type,'X-Content-Type-Options':'nosniff','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(r.filename)}).send(r.bytes);}catch(e){next(e);}};
router.get('/receipts/:id/download',download(false));
// No response caches may retain receipts, identity or private payment assignments.
businessRouter.use(authRequired,requirePortalAccess,requireRoles('BUSINESS_OWNER','BUSINESS_MANAGER','VALIDATOR'));
businessRouter.get('/accounts',requireBusinessFeature('sales_tracker'),handle(req=>commerce.businessList(req.user,validate(z.object({offset:z.coerce.number().int().min(0).max(1000000).default(0),search:text(100).default('')}),req.query))));
businessRouter.get('/sales/:id',requireBusinessFeature('sales_tracker'),handle(async req=>{const s=await commerce.businessSale(req.user,req.params.id),d=await commerce.totals(s);return {sale:{...s,...d,products:[]}};}));
businessRouter.get('/receipts/:id/download',download(true));
businessRouter.get('/sales/:id/receipts',handle(async req=>{await commerce.businessSale(req.user,req.params.id);return {receipts:(await require('../config/db').query("select id,filename,mime_type,provenance,created_at from customer_receipts where sale_id=$1 and business_id=$2 and visibility='SHARED' order by created_at",[req.params.id,req.user.business_id])).rows};}));
businessRouter.post('/sales/:id/receipts',handle(req=>receipts.upload(req.user,req.params.id,validate(file,req.body),true)));
businessRouter.use(requireRoles('BUSINESS_OWNER','BUSINESS_MANAGER'));
businessRouter.get('/settings',handle(req=>portal.settings(req.user)));
businessRouter.put('/settings',handle(req=>portal.save(req.user,validate(z.object({config:configuration,revision:z.number().int().min(0),publish:z.boolean().default(false),unpublish:z.boolean().default(false)}).strict().refine(d=>!(d.publish&&d.unpublish)),req.body))));
businessRouter.get('/preview',handle(async req=>{const b=await portal.load(req.user.business_id);return {portal:portal.presentation(b,true),...await portal.content(b,true)};}));
businessRouter.get('/share',handle(req=>portal.share(req.user)));
businessRouter.post('/sales',requireBusinessFeature('sales_tracker'),(req,res,next)=>{
 // Reuse the complete CRM, inventory, referral and canonical-sale transaction.
 try{const body=validate(z.object({customer_name:text(160).min(2),customer_document_id:text(80).min(3),product_name:text(180).min(2),sale_amount:money,currency:z.string().regex(/^[A-Z]{3}$/),initial_paid:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),payment_method:text(80).min(1),payment_parts:z.array(z.object({amount:money,method:text(80).min(1)}).strict()).max(10).optional(),idempotency_key:uuid,branch_id:uuid.optional()}).strict(),req.body);
 req.body={...body,sale_amount:Number(body.sale_amount),acquisition_source:'OTHER'};
 require('../controllers/businessPortalController').createCustomerAcquisitionSale(req,res,next);
 }catch(e){next(e);}
});
businessRouter.post('/sales/:id/payments',requireBusinessFeature('sales_tracker'),handle(req=>commerce.payment(req.user,req.params.id,validate(z.object({request_id:uuid,amount:money,payment_method:text(80).min(1),reference:text(160).default(''),reason:text(1000).min(3),refund:z.boolean().default(false)}).strict(),req.body))));
businessRouter.post('/sales/:id/adjustments',requireBusinessFeature('sales_tracker'),handle(req=>commerce.adjust(req.user,req.params.id,validate(z.object({request_id:uuid,amount:money,reason:text(1000).min(3),increase:z.boolean().default(false)}).strict(),req.body))));
module.exports={publicRouter,router,businessRouter};

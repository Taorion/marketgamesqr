const {z}=require('zod');
const {validate}=require('../utils/validators');
const {forbidden,badRequest}=require('../utils/http');
const {query}=require('../config/db');
const templates=require('../services/communicationEmailTemplateService');
const {emailContentSchema,compileEmailContent,safeUrl}=require('../services/communicationEmailContent');
const {buildEmailMarkup}=require('../services/businessCommunicationService');
const designSchema=z.object({subject:z.string().trim().max(220).default('Vista previa de tu correo'),email_content:emailContentSchema,action_url:z.string().max(2048).optional().default('')});
const templateSchema=designSchema.extend({name:z.string().trim().min(2,'Escribe un nombre de al menos 2 caracteres para la plantilla.').max(120),revision:z.number().int().positive().optional()});
const idSchema=z.string().uuid();
function tenant(req){if(!req.user?.business_id)throw forbidden('Tu usuario no tiene una empresa asignada.');return req.user.business_id;}
const handle=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(error){next(error);}};
const preview=handle(async(req,res)=>{
 const businessId=tenant(req),body=validate(designSchema,req.body);
 const action=safeUrl(body.action_url);if(body.action_url&&!action)throw badRequest('Revisa el enlace del botón: usa una dirección completa que empiece por https://.');
 const brand=await query('select name from businesses where id=$1',[businessId]);
 const contact={name:'Ana Pérez',first_name:'Ana',top_interest:'tus productos'};
 const compiled=compileEmailContent(body.email_content,'',contact);
 const subject=body.subject.replace(/{{\s*nombre\s*}}/gi,'Ana').replace(/{{\s*contacto\s*}}/gi,'Ana Pérez');
 res.json({html:buildEmailMarkup({title:subject,emailContent:body.email_content,contact,body:compiled.text,brandName:brand.rows[0]?.name || 'Tu empresa',actionUrl:action,unsubscribeUrl:'https://gosqori.com/privacidad/'}),body_html:compiled.html,text:compiled.text,note:'Vista con datos de ejemplo. Las imágenes y fuentes pueden variar según el lector de correo.'});
});
module.exports={preview,
 list:handle(async(req,res)=>res.json(await templates.list(tenant(req)))),
 create:handle(async(req,res)=>res.status(201).json(await templates.create(tenant(req),req.user.id,validate(templateSchema,req.body)))),
 update:handle(async(req,res)=>res.json(await templates.update(tenant(req),req.user.id,validate(idSchema,req.params.templateId),validate(templateSchema.extend({revision:z.number().int().positive()}),req.body)))),
 remove:handle(async(req,res)=>res.json(await templates.remove(tenant(req),validate(idSchema,req.params.templateId)))),
};

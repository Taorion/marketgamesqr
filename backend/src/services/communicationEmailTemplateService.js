const {query}=require('../config/db');
const {notFound,badRequest}=require('../utils/http');
const {normalizeEmailContent,compileEmailContent,safeUrl}=require('./communicationEmailContent');
function normalized(payload){
  const content=normalizeEmailContent(payload.email_content),compiled=compileEmailContent(content);
  if(!compiled.text.trim())throw badRequest('Escribe el mensaje de la plantilla.');
  const action=payload.action_url ? safeUrl(payload.action_url) : '';
  if(payload.action_url&&!action)throw badRequest('El enlace del botón debe empezar por https://, http://, mailto: o tel:.');
  return {...payload,email_content:content,action_url:action};
}
async function list(businessId){return {templates:(await query('select id, name, subject, email_content, action_url, revision, updated_at from business_email_templates where business_id=$1 order by updated_at desc limit 200',[businessId])).rows};}
async function create(businessId,userId,payload){
  const p=normalized(payload);
  const result=await query('insert into business_email_templates (business_id,name,subject,email_content,action_url,created_by,updated_by) values ($1,$2,$3,$4::jsonb,$5,$6,$6) returning *',[businessId,p.name,p.subject,JSON.stringify(p.email_content),p.action_url,userId]);
  return {template:result.rows[0]};
}
async function update(businessId,userId,id,payload){
  const p=normalized(payload);
  const result=await query('update business_email_templates set name=$3,subject=$4,email_content=$5::jsonb,action_url=$6,updated_by=$7,updated_at=now(),revision=revision+1 where id=$1 and business_id=$2 and revision=$8 returning *',[id,businessId,p.name,p.subject,JSON.stringify(p.email_content),p.action_url,userId,p.revision]);
  if(!result.rowCount)throw notFound('La plantilla cambió o ya no está disponible. Actualiza la lista antes de guardar.');
  return {template:result.rows[0]};
}
async function remove(businessId,id){const result=await query('delete from business_email_templates where id=$1 and business_id=$2 returning id',[id,businessId]);if(!result.rowCount)throw notFound('Plantilla no encontrada.');return {ok:true};}
module.exports={list,create,update,remove};

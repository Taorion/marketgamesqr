const crypto=require('crypto');
const {query,withTransaction}=require('../config/db');
const {badRequest,notFound}=require('../utils/http');
const fields='id,filename,mime_type,created_at,provenance,visibility';
async function validateFile(data){
 if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data.base64))throw badRequest('El archivo no tiene una codificación válida.');
 const bytes=Buffer.from(data.base64,'base64');if(!bytes.length||bytes.length>5242880)throw badRequest('El archivo debe pesar como máximo 5 MB.');
 try{
 if(data.mime_type==='application/pdf'){
 if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error();
 await require('pdf-lib').PDFDocument.load(bytes,{ignoreEncryption:false});
 }else{
 const image=require('sharp')(bytes,{limitInputPixels:40000000});const info=await image.metadata();
 if(!['jpeg','png','webp'].includes(info.format)||'image/'+info.format!==data.mime_type)throw Error();
 await image.stats();
 }
 }catch{throw badRequest('El contenido no corresponde a una imagen o PDF válido.');}
 return {bytes,hash:crypto.createHash('sha256').update(bytes).digest('hex'),filename:data.filename.replace(/[\r\n\\/\x00-\x1f]/g,'_')};
}
async function owner(db,sale){
 const rows=(await db.query(`select distinct customer_id from (
 select customer_id from customer_sale_captures where sale_id=$1
 union select d.customer_id from customer_sale_deliveries d join customer_invitations i on i.id=d.invitation_id and i.state='ACCEPTED' where d.sale_id=$1
 union select customer_id from customer_relationships where business_id=$2 and state='ACCEPTED' and document_key=regexp_replace(lower($3),'[^a-z0-9]','','g')
 ) owners`,[sale.id,sale.business_id,sale.customer_document_id||''])).rows;
 const valid=[];for(const r of rows)try{await require('./customerService').ownSale(r.customer_id,sale.id,db);valid.push(r.customer_id);}catch(e){if(e.status!==404)throw e;}
 if(valid.length!==1)throw badRequest('Primero conecta esta compra con una cuenta Customer verificada y aceptada.');return valid[0];
}
async function upload(actor,id,data,business=false){
 const file=await validateFile(data);
 return withTransaction(async db=>{
 const sale=business?await require('./customerCommerceService').businessSale(actor,id,db,true):await require('./customerService').ownSale(actor.id,id,db);
 if(!business)await db.query('select id from business_sales where id=$1 for update',[id]);
 const customerId=business?await owner(db,sale):actor.id;
 let row=(await db.query('select '+fields+' from customer_receipts where sale_id=$1 and content_hash=$2 and provenance=$3',[id,file.hash,business?'BUSINESS':'CUSTOMER'])).rows[0];
 if(!row){
 if((await db.query('select count(*)::int n from customer_receipts where sale_id=$1',[id])).rows[0].n>=10)throw badRequest('Máximo diez soportes compartidos por compra.');
 row=(await db.query(`insert into customer_receipts(customer_id,sale_id,business_id,visibility,actor_id,provenance,filename,mime_type,bytes,content_hash)
 values($1,$2,$3,'SHARED',$4,$5,$6,$7,$8,$9) returning ${fields}`,[customerId,id,sale.business_id,business?actor.id:null,business?'BUSINESS':'CUSTOMER',file.filename,data.mime_type,file.bytes,file.hash])).rows[0];
 }
 if(business){await db.query("update customer_receipt_requests set state='FULFILLED',receipt_id=$2,updated_at=now() where sale_id=$1 and customer_id=$3 and state='PENDING'",[id,row.id,customerId]);
 await db.query(`insert into customer_benefit_notifications(customer_id,business_id,event_key,kind,title,body,resource_id) values($1,$2,$3,'SALE','Tu recibo está disponible','El negocio adjuntó un soporte a tu compra.',$4) on conflict do nothing`,[customerId,sale.business_id,'receipt:'+row.id,id]);}
 return {receipt:row};
 });
}
async function list(account,id){await require('./customerService').ownSale(account.id,id);return {receipts:(await query('select '+fields+' from customer_receipts where sale_id=$1 and customer_id=$2 order by created_at',[id,account.id])).rows,requests:(await query('select id,state,created_at from customer_receipt_requests where sale_id=$1 and customer_id=$2 order by created_at',[id,account.id])).rows};}
async function request(account,id){return withTransaction(async db=>{
 const s=await require('./customerService').ownSale(account.id,id,db);await db.query('select id from business_sales where id=$1 for update',[id]);
 const row=(await db.query(`insert into customer_receipt_requests(sale_id,customer_id,business_id) values($1,$2,$3)
 on conflict(sale_id,customer_id) where state='PENDING' do update set sale_id=excluded.sale_id returning id,state`,[id,account.id,s.business_id])).rows[0];return {request:row};
});}
async function cancel(account,id){const r=await query("update customer_receipt_requests set state='CANCELLED',updated_at=now() where id=$1 and customer_id=$2 and state='PENDING' returning id",[id,account.id]);if(!r.rowCount)throw notFound('Solicitud pendiente no encontrada.');return {ok:true};}
async function queue(user){return (await query(`select r.id,r.sale_id,r.state,r.created_at,s.customer_name,s.product_name from customer_receipt_requests r join business_sales s on s.id=r.sale_id and s.business_id=r.business_id where r.business_id=$1 and ($2::uuid is null or s.branch_id=$2) order by (r.state='PENDING') desc,r.created_at desc limit 100`,[user.business_id,user.branch_id||null])).rows;}
async function download(actor,id,business=false){
 const row=(await query('select * from customer_receipts where id=$1 and visibility=\'SHARED\'',[id])).rows[0];if(!row)throw notFound('Recibo no encontrado.');
 if(business)await require('./customerCommerceService').businessSale(actor,row.sale_id);else{if(row.customer_id!==actor.id)throw notFound('Recibo no encontrado.');await require('./customerService').ownSale(actor.id,row.sale_id);}
 return row;
}
module.exports={validateFile,upload,list,request,cancel,queue,download,owner};

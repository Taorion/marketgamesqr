const QRCode=require('qrcode');
const {query,withTransaction}=require('../config/db');
const {env}=require('../config/env');
const {badRequest,notFound}=require('../utils/http');
const {calculate,canTransition}=require('./supplierPolicy');
const taxKey=v=>v.toUpperCase().replace(/[^A-Z0-9]/g,'');
async function audit(db,bid,sid,uid,action,detail={}){await db.query('insert into supplier_events(business_id,supplier_id,actor_id,action,detail) values($1,$2,$3,$4,$5)',[bid,sid,uid,action,detail]);}
async function supplier(db,bid,id,lock=false){const s=(await db.query(`select * from business_suppliers where business_id=$1 and id=$2 ${lock?'for update':''}`,[bid,id])).rows[0];if(!s)throw notFound('Proveedor no encontrado.');return s;}
async function record(db,bid,id,lock=false){const r=(await db.query(`select * from supplier_records where business_id=$1 and id=$2 ${lock?'for update':''}`,[bid,id])).rows[0];if(!r)throw notFound('Documento no encontrado.');return r;}
async function save(bid,uid,data,id){return withTransaction(async db=>{
  if(id)await supplier(db,bid,id,true);
  let row;
  try{row=(await db.query(id?`update business_suppliers set name=$3,tax_key=$4,profile=$5,updated_at=now() where business_id=$1 and id=$2 returning *`:
    `insert into business_suppliers(business_id,id,name,tax_key,profile,status) values($1,coalesce($2,gen_random_uuid()),$3,$4,$5,'ACTIVE') returning *`,[bid,id||null,data.name,taxKey(data.tax_id),data])).rows[0];}
  catch(e){if(e.code==='23505')throw badRequest('Ya existe un proveedor o solicitud con ese NIT/documento. Búscalo en el directorio.');throw e;}
  await audit(db,bid,row.id,uid,id?'PROFILE_UPDATED':'SUPPLIER_CREATED');return row;
});}
async function status(bid,uid,id,status,reason){return withTransaction(async db=>{
  const s=await supplier(db,bid,id,true);
  const allowed={PENDING:['ACTIVE','REJECTED'],ACTIVE:['PAUSED','ARCHIVED'],PAUSED:['ACTIVE','ARCHIVED'],REJECTED:['ACTIVE','ARCHIVED'],ARCHIVED:['ACTIVE']};
  if(s.status===status)return s;
  if(!allowed[s.status].includes(status))throw badRequest('Ese cambio de estado no está disponible.');
  const row=(await db.query('update business_suppliers set status=$3,updated_at=now() where business_id=$1 and id=$2 returning *',[bid,id,status])).rows[0];
  await audit(db,bid,id,uid,'STATUS_CHANGED',{from:s.status,to:status,reason});return row;
});}
async function list(bid,{search='',status='',offset=0}={}){
  const args=[bid,`%${search}%`,status,offset];
  const where=`s.business_id=$1 and (s.name ilike $2 or s.profile->>'tax_id' ilike $2 or s.profile->>'category' ilike $2) and ($3='' or s.status=$3)`;
  const rows=(await query(`select s.*,exists(select 1 from supplier_documents d where d.business_id=s.business_id and d.supplier_id=s.id) has_documents,(select count(*)::int from supplier_offers o where o.business_id=s.business_id and o.supplier_id=s.id) offer_count,coalesce(p.spent,0) spent,coalesce(p.purchases,0) purchases,coalesce(p.balance,0) balance from business_suppliers s
    left join lateral(select sum(r.total) filter(where r.status='RECEIVED') spent,count(*) filter(where r.status='RECEIVED') purchases,
    sum(r.total-coalesce((select sum(amount) from supplier_payments p where p.record_id=r.id and p.business_id=r.business_id),0)) filter(where r.status in('ORDERED','RECEIVED')) balance
    from supplier_records r where r.business_id=s.business_id and r.supplier_id=s.id and r.kind='PURCHASE') p on true
    where ${where} order by s.created_at desc,s.id limit 40 offset $4`,args)).rows;
  return {rows,total:Number((await query(`select count(*) n from business_suppliers s where ${where}`,args.slice(0,3))).rows[0].n),offset};
}
async function detail(bid,id){const s=await supplier({query},bid,id);
  const [offers,records,events,documents]=await Promise.all([
    query('select * from supplier_offers where business_id=$1 and supplier_id=$2 order by updated_at desc limit 200',[bid,id]),
    query(`select r.*,coalesce((select sum(amount) from supplier_payments p where p.business_id=r.business_id and p.record_id=r.id),0) paid from supplier_records r where business_id=$1 and supplier_id=$2 order by date desc,created_at desc limit 200`,[bid,id]),
    query('select action,detail,created_at from supplier_events where business_id=$1 and supplier_id=$2 order by created_at desc limit 100',[bid,id]),
    query('select id,record_id,name,mime,octet_length(content) size,created_at from supplier_documents where business_id=$1 and supplier_id=$2 order by created_at desc limit 200',[bid,id])]);
  const metrics=(await query(`select count(*) filter(where status='RECEIVED') purchases,coalesce(sum(total) filter(where status='RECEIVED'),0) spent,
    max(date) filter(where status='RECEIVED') last_purchase,round(avg(rating) filter(where rating>0),1) rating,
    count(*) filter(where status='RECEIVED' and expected_date is not null) deliveries_measured,
    count(*) filter(where status='RECEIVED' and (received_at at time zone 'America/Bogota')::date<=expected_date) on_time
    from supplier_records where business_id=$1 and supplier_id=$2 and kind='PURCHASE'`,[bid,id])).rows[0];
  return {supplier:s,offers:offers.rows,records:records.rows,events:events.rows,documents:documents.rows,metrics};
}
async function saveOffer(bid,uid,sid,data,id){return withTransaction(async db=>{
  await supplier(db,bid,sid,true);
  let old;if(id){old=(await db.query('select * from supplier_offers where business_id=$1 and supplier_id=$2 and id=$3 for update',[bid,sid,id])).rows[0];if(!old)throw notFound('Producto no encontrado.');}
  const row=(await db.query(id?`update supplier_offers set data=$4,updated_at=now() where business_id=$1 and supplier_id=$2 and id=$3 returning *`:
    `insert into supplier_offers(business_id,supplier_id,id,data) values($1,$2,coalesce($3,gen_random_uuid()),$4) returning *`,[bid,sid,id||null,data])).rows[0];
  if(data.price_mode!=='ON_REQUEST'&&(!old||old.data.price_mode==='ON_REQUEST'||Number(old.data.unit_price)!==data.unit_price))await db.query('insert into supplier_prices(business_id,offer_id,unit_price) values($1,$2,$3)',[bid,row.id,data.unit_price]);
  await audit(db,bid,sid,uid,'OFFER_SAVED',{name:data.name,previous_price:old?.data.unit_price,price:data.unit_price});return row;
});}
async function prices(bid,id){return (await query('select unit_price,created_at from supplier_prices where business_id=$1 and offer_id=$2 order by created_at desc limit 100',[bid,id])).rows;}
async function compare(bid,search,{kind='',status='ACTIVE',unit='',offset=0,sort='PRICE'}={}){
  const normalize=sql=>`regexp_replace(translate(lower(trim(${sql})),'áéíóúüñ','aeiouun'),'\\s+',' ','g')`;
  const words=search.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().split(/\s+/).filter(Boolean).slice(0,30).map(w=>w.replace(/[\\%_]/g,'\\$&'));
  const sql=`with eligible as (
    select o.id,o.supplier_id,s.name supplier_name,s.status supplier_status,s.profile->>'city' city,o.data,
    coalesce(o.data->>'kind','PRODUCT') kind,
    ${normalize("coalesce(nullif(o.data->>'comparison_name',''),o.data->>'name')")} comparison_key,
    ${normalize("coalesce(nullif(o.data->>'comparison_unit',''),o.data->>'unit')")} comparison_unit,
    case when o.data->>'price_mode'='ON_REQUEST' then null else round((o.data->>'unit_price')::numeric*(1+coalesce((o.data->>'tax_percent')::numeric,0)/100),2) end total_price,
    coalesce((o.data->>'comparison_quantity')::numeric,1) comparison_quantity
    from supplier_offers o join business_suppliers s on s.business_id=o.business_id and s.id=o.supplier_id
    where o.business_id=$1 and s.status in('ACTIVE','PENDING') and ($3='ALL' or s.status=$3)
    and coalesce((o.data->>'active')::boolean,true) and ($4='' or coalesce(o.data->>'kind','PRODUCT')=$4)
    and (o.data->>'valid_until' is null or (o.data->>'valid_until')::date>=(now() at time zone 'America/Bogota')::date)
    and not exists(select 1 from unnest($2::text[]) w where ${normalize("concat_ws(' ',o.data->>'name',o.data->>'sku',o.data->>'description',o.data->>'comparison_name')")} not like '%'||w||'%')
  ), matched as (
    select *,round(total_price/nullif(comparison_quantity,0),4) normalized_price from eligible where $5='' or comparison_unit=$5
  ), groups as (
    select kind,comparison_key,comparison_unit,min(normalized_price) best_price,max(normalized_price) highest_price,count(distinct supplier_id) group_suppliers
    from matched group by kind,comparison_key,comparison_unit
  ), compared as (
    select m.*,g.best_price,g.highest_price,g.group_suppliers from matched m join groups g using(kind,comparison_key,comparison_unit)
  ) select
    coalesce((select jsonb_agg(page) from (select * from compared order by
      case when $7='PRICE_DESC' then normalized_price end desc nulls last,
      case when $7='LEAD' then (data->>'lead_days')::numeric end asc nulls last,
      case when $7='NAME' then supplier_name end asc,
      case when $7='PRICE' then normalized_price end asc nulls last,supplier_name,id limit 40 offset $6) page),'[]'::jsonb) rows,
    (select count(*)::int from matched) total,(select count(distinct supplier_id)::int from matched) suppliers,
    (select count(*)::int from matched where total_price is null) on_request,
    coalesce((select jsonb_agg(u.comparison_unit order by u.comparison_unit) from(select distinct comparison_unit from eligible)u),'[]'::jsonb) units`;
  return {...(await query(sql,[bid,words,status,kind,unit,offset,sort])).rows[0],offset};
}
async function saveRecord(bid,uid,sid,data){return withTransaction(async db=>{
  const s=await supplier(db,bid,sid,true);
  const old=(await db.query('select * from supplier_records where business_id=$1 and request_id=$2',[bid,data.request_id])).rows[0];if(old){if(old.supplier_id!==sid)throw badRequest('La solicitud ya pertenece a otro proveedor.');return old;}
  if(s.status!=='ACTIVE')throw badRequest('Aprueba o reactiva al proveedor antes de registrar documentos comerciales.');
  const totals=calculate(data.items);
  const row=(await db.query(`insert into supplier_records(business_id,supplier_id,request_id,kind,status,title,reference,date,due_date,expected_date,valid_until,total,data)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,[bid,sid,data.request_id,data.kind,data.kind==='PURCHASE'?'DRAFT':'RECEIVED',data.title,data.reference,data.date,data.due_date,data.expected_date,data.valid_until,totals.total,{...data,...totals}])).rows[0];
  await audit(db,bid,sid,uid,'RECORD_CREATED',{id:row.id,kind:row.kind,title:row.title,total:row.total});return row;
});}
async function recordStatus(bid,uid,id,status,rating,reason){return withTransaction(async db=>{
  const r=await record(db,bid,id,true);
  if(!canTransition(r.kind,r.status,status))throw badRequest('El documento no permite ese cambio de estado.');
  if(r.status===status)return r;
  if(status==='CANCELLED'&&(await db.query('select 1 from supplier_payments where business_id=$1 and record_id=$2 limit 1',[bid,id])).rowCount)throw badRequest('La compra tiene pagos registrados. Conserva el historial y registra la devolución en tus soportes contables.');
  const row=(await db.query(`update supplier_records set status=$3,rating=case when $3='RECEIVED' then $4 else rating end,
    received_at=case when kind='PURCHASE' and $3='RECEIVED' then now() else received_at end,updated_at=now() where business_id=$1 and id=$2 returning *`,[bid,id,status,rating])).rows[0];
  await audit(db,bid,r.supplier_id,uid,'RECORD_STATUS',{id,from:r.status,to:status,reason});return row;
});}
async function payment(bid,uid,id,data){return withTransaction(async db=>{
  const r=await record(db,bid,id,true);
  const previous=(await db.query('select * from supplier_payments where business_id=$1 and request_id=$2',[bid,data.request_id])).rows[0];
  if(previous){if(previous.record_id!==id)throw badRequest('Este pago ya corresponde a otra compra.');return previous;}
  if(r.kind!=='PURCHASE'||!['ORDERED','RECEIVED'].includes(r.status))throw badRequest('Confirma el pedido antes de registrar un pago.');
  const paid=Number((await db.query('select coalesce(sum(amount),0) n from supplier_payments where business_id=$1 and record_id=$2',[bid,id])).rows[0].n);
  const amount=Math.round(data.amount*100)/100;
  if(amount<=0||amount>Math.round((Number(r.total)-paid)*100)/100)throw badRequest('El pago debe ser mayor que cero y no superar el saldo pendiente.');
  const row=(await db.query('insert into supplier_payments(business_id,record_id,request_id,amount,date,method,reference) values($1,$2,$3,$4,$5,$6,$7) returning *',[bid,id,data.request_id,amount,data.date,data.method,data.reference])).rows[0];
  await audit(db,bid,r.supplier_id,uid,'PAYMENT_RECORDED',{id,amount,reference:data.reference});return row;
});}
async function recordDetail(bid,id){const r=await record({query},bid,id);return {...r,payments:(await query('select * from supplier_payments where business_id=$1 and record_id=$2 order by date,created_at',[bid,id])).rows};}
async function library(bid,sid,type,search,offset){
  await supplier({query},bid,sid);
  const table=type==='documents'?'supplier_documents':'supplier_records';
  const columns=type==='documents'?'id,name,mime,record_id,created_at,octet_length(content) size':'id,title,kind,status,reference,date,total,created_at';
  const predicate=type==='documents'?'name ilike $3':"(title ilike $3 or reference ilike $3)";
  const args=[bid,sid,`%${search}%`];
  const rows=(await query(`select ${columns} from ${table} where business_id=$1 and supplier_id=$2 and ${predicate} order by created_at desc,id limit 40 offset $4`,[...args,offset])).rows;
  const total=Number((await query(`select count(*) n from ${table} where business_id=$1 and supplier_id=$2 and ${predicate}`,args)).rows[0].n);
  return {rows,total,offset};
}
async function dashboard(bid,from,to){
  const period=[bid,from,to];
  const [summary,ranking,months,alerts,counts]=await Promise.all([
    query(`select count(*) purchases,coalesce(sum(total),0) spent,coalesce(avg(total),0) average from supplier_records where business_id=$1 and kind='PURCHASE' and status='RECEIVED' and date between $2 and $3`,period),
    query(`select s.id,s.name,count(*) purchases,sum(r.total) total from supplier_records r join business_suppliers s on s.id=r.supplier_id and s.business_id=r.business_id where r.business_id=$1 and r.kind='PURCHASE' and r.status='RECEIVED' and r.date between $2 and $3 group by s.id,s.name order by total desc limit 10`,period),
    query(`select to_char(date,'YYYY-MM') as month,sum(total) total from supplier_records where business_id=$1 and kind='PURCHASE' and status='RECEIVED' and date between $2 and $3 group by 1 order by 1`,period),
    query(`select r.id,r.supplier_id,r.title,r.kind,r.status,r.due_date,r.expected_date,r.valid_until,s.name supplier_name,r.total-coalesce((select sum(p.amount) from supplier_payments p where p.business_id=r.business_id and p.record_id=r.id),0) balance
    from supplier_records r join business_suppliers s on s.id=r.supplier_id and s.business_id=r.business_id where r.business_id=$1 and
    ((r.kind='PURCHASE' and r.status in('ORDERED','RECEIVED') and ((r.due_date<=(now() at time zone 'America/Bogota')::date and r.total>coalesce((select sum(amount) from supplier_payments p where p.business_id=r.business_id and p.record_id=r.id),0)) or (r.status='ORDERED' and r.expected_date<(now() at time zone 'America/Bogota')::date))) or (r.kind in('QUOTE','CONTRACT') and r.status in('RECEIVED','ACCEPTED') and r.valid_until<=(now() at time zone 'America/Bogota')::date+7)) order by r.due_date nulls last limit 50`,[bid]),
    query(`select status,count(*) n from business_suppliers where business_id=$1 group by status`,[bid])]);
  // Monetary balances are aggregated in SQL over the entire ledger, independent of display limits.
  const balances=(await query(`select coalesce(sum(r.total-coalesce(p.paid,0)),0) balance,coalesce(sum(r.total-coalesce(p.paid,0)) filter(where r.due_date<(now() at time zone 'America/Bogota')::date),0) overdue,
    coalesce(sum(r.total) filter(where r.status='ORDERED'),0) ordered from supplier_records r left join lateral(select sum(amount) paid from supplier_payments p where p.business_id=r.business_id and p.record_id=r.id)p on true
    where r.business_id=$1 and r.kind='PURCHASE' and r.status in('ORDERED','RECEIVED')`,[bid])).rows[0];
  return {summary:{...summary.rows[0],...balances},ranking:ranking.rows,months:months.rows,counts:counts.rows,
    alerts:alerts.rows,from,to};
}
async function intake(bid,change){
  await query('insert into supplier_intake(business_id) values($1) on conflict do nothing',[bid]);
  if(change)await query('update supplier_intake set enabled=$2,introduction=$3 where business_id=$1',[bid,change.enabled,change.introduction]);
  const r=(await query('select * from supplier_intake where business_id=$1',[bid])).rows[0];
  const url=`${env.publicAppUrl.replace(/\/$/,'')}/proveedores/#${r.token}`;
  return {...r,url,qr:await QRCode.toDataURL(url,{width:480,margin:2,errorCorrectionLevel:'M'})};
}
async function publicContext(token,db={query}){
  const r=(await db.query(`select i.business_id,i.introduction,b.name from supplier_intake i join businesses b on b.id=i.business_id where i.token=$1 and i.enabled and b.is_active`,[token])).rows[0];
  if(!r)throw notFound('La convocatoria no está disponible. Contacta a la empresa.');return r;
}
async function apply(token,data){return withTransaction(async db=>{
  const ctx=await publicContext(token,db);const profile={...data};delete profile.consent;delete profile.request_id;delete profile.website_trap;delete profile.portfolio;delete profile.offers;
  let content;
  if(data.portfolio){
    content=validateFile(data.portfolio);
    try{const pdf=await require('pdf-lib').PDFDocument.load(content,{updateMetadata:false});if(pdf.getPageCount()<1)throw new Error('PDF sin páginas.');}
    catch{throw badRequest('No pudimos abrir el portafolio. Adjunta un PDF válido, sin contraseña, de máximo 5 MB.');}
  }
  // Do not reveal whether a NIT already exists; never overwrite an approved supplier from a public form.
  const row=(await db.query(`insert into business_suppliers(business_id,name,tax_key,profile,status,source,consent_at,request_id)
    values($1,$2,$3,$4,'PENDING','PUBLIC',now(),$5) on conflict do nothing returning id`,[ctx.business_id,data.name,taxKey(data.tax_id),profile,data.request_id])).rows[0];
  if(row){
    await audit(db,ctx.business_id,row.id,null,'APPLICATION_RECEIVED',{consent_version:'supplier-intake-v1'});
    for(const input of data.offers||[]){
      const offer={...input,active:true};
      const saved=(await db.query('insert into supplier_offers(business_id,supplier_id,data) values($1,$2,$3) returning id',[ctx.business_id,row.id,offer])).rows[0];
      if(offer.price_mode!=='ON_REQUEST')await db.query('insert into supplier_prices(business_id,offer_id,unit_price) values($1,$2,$3)',[ctx.business_id,saved.id,offer.unit_price]);
    }
    if(data.offers?.length)await audit(db,ctx.business_id,row.id,null,'CATALOG_SUBMITTED',{count:data.offers.length});
    if(content){
      const file=(await db.query('insert into supplier_documents(business_id,supplier_id,name,mime,content) values($1,$2,$3,$4,$5) returning id',[ctx.business_id,row.id,data.portfolio.name,'application/pdf',content])).rows[0];
      await audit(db,ctx.business_id,row.id,null,'FILE_UPLOADED',{name:data.portfolio.name,id:file.id,source:'PUBLIC_APPLICATION',kind:'PORTFOLIO'});
    }
  }
  return {ok:true,message:'Recibimos tu información. La empresa revisará tu inscripción; si ya estabas registrado, conservará tu expediente existente.'};
});}
function validateFile(data){
  const content=Buffer.from(data.base64,'base64');if(!content.length||content.length>5*1024*1024)throw badRequest('El archivo debe pesar entre 1 byte y 5 MB.');
  const valid=data.mime==='application/pdf'?content.subarray(0,5).toString()==='%PDF-':data.mime==='image/png'?content.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):data.mime==='image/jpeg'?content[0]===255&&content[1]===216&&content[2]===255:false;
  if(!valid)throw badRequest('Adjunta un PDF, PNG o JPG válido.');return content;
}
async function upload(bid,uid,sid,data){const content=validateFile(data);return withTransaction(async db=>{
  await supplier(db,bid,sid,true);
  if(data.record_id){const r=await record(db,bid,data.record_id);if(r.supplier_id!==sid)throw badRequest('El documento pertenece a otro proveedor.');}
  const size=Number((await db.query('select coalesce(sum(octet_length(content)),0) n from supplier_documents where business_id=$1 and supplier_id=$2',[bid,sid])).rows[0].n);
  if(size+content.length>100*1024*1024)throw badRequest('Este expediente alcanzó 100 MB de soportes.');
  const row=(await db.query('insert into supplier_documents(business_id,supplier_id,record_id,name,mime,content) values($1,$2,$3,$4,$5,$6) returning id,name',[bid,sid,data.record_id||null,data.name,data.mime,content])).rows[0];
  await audit(db,bid,sid,uid,'FILE_UPLOADED',{name:data.name,id:row.id});return row;
});}
async function download(bid,id){const r=(await query('select name,mime,content from supplier_documents where business_id=$1 and id=$2',[bid,id])).rows[0];if(!r)throw notFound('Archivo no encontrado.');return r;}
module.exports={save,status,list,detail,saveOffer,prices,compare,saveRecord,recordStatus,payment,recordDetail,library,dashboard,intake,publicContext,apply,upload,download,validateFile};

const {query,withTransaction}=require('../config/db');
const {badRequest,notFound,forbidden}=require('../utils/http');
const finance=require('./customerFinance');
const minor=finance.minor;
const decimal=n=>(n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+String(Math.abs(n)%100).padStart(2,'0');
async function businessSale(user,id,db={query},lock=false){
 const row=(await db.query('select * from business_sales where id=$1 and business_id=$2'+(lock?' for update':''),[id,user.business_id])).rows[0];
 if(!row||(user.branch_id&&row.branch_id!==user.branch_id))throw notFound('Venta no disponible.');return row;
}
async function totals(sale,db={query}){
 const managed=(await db.query('select 1 from business_sale_settlements where sale_id=$1',[sale.id])).rowCount>0;
 const payments=managed?(await db.query('select id,amount,currency,payment_method,reference,reason,occurred_at from business_sale_payments where sale_id=$1 order by occurred_at,id',[sale.id])).rows:[];
 const charged=sale.sale_status==='VOIDED'?0:minor(sale.sale_amount),paid=managed?payments.reduce((n,p)=>n+minor(p.amount),0):(sale.sale_status==='PAID'?charged:0);
 return {managed,charged_minor:charged,paid_minor:paid,balance_minor:charged-paid,payment_state:sale.sale_status==='VOIDED'?'VOIDED':paid>=charged?'PAID':paid>0?'PARTIAL':'CREDIT',payments};
}
function safeSale(s,t){return {id:s.id,business_id:s.business_id,business_name:s.business_name,product_name:s.product_name,currency:s.currency,sale_amount:s.sale_amount,sale_status:s.sale_status,created_at:s.created_at,products:finance.salesMovement(s,'America/Bogota').products,...t};}
async function customerSales(account,businessId,db={query}){
 const sql=require('./customerService').saleSql;
 const rows=(await db.query(sql+' and s.business_id=$2 order by s.created_at desc',[account.id,businessId])).rows;
 return enrichedSales(rows,db);
}
async function enrichedSales(rows,db={query}){
 const ids=rows.map(s=>s.id),managed=new Set((await db.query('select sale_id from business_sale_settlements where sale_id=any($1::uuid[])',[ids])).rows.map(r=>r.sale_id));
 const payments=(await db.query('select * from business_sale_payments where sale_id=any($1::uuid[]) order by occurred_at,id',[ids])).rows;
 const grouped=new Map();for(const p of payments){if(!grouped.has(p.sale_id))grouped.set(p.sale_id,[]);grouped.get(p.sale_id).push(p);}
 return rows.map(s=>{const list=grouped.get(s.id)||[],charge=s.sale_status==='VOIDED'?0:minor(s.sale_amount),paid=managed.has(s.id)?list.reduce((n,p)=>n+minor(p.amount),0):s.sale_status==='PAID'?charge:0;return safeSale(s,{managed:managed.has(s.id),charged_minor:charge,paid_minor:paid,balance_minor:charge-paid,payment_state:s.sale_status==='VOIDED'?'VOIDED':paid>=charge?'PAID':paid>0?'PARTIAL':'CREDIT',payments:list.map(({id,amount,currency,payment_method,reference,reason,occurred_at})=>({id,amount,currency,payment_method,reference,reason,occurred_at}))});});
}
async function detail(account,id){const s=await require('./customerService').ownSale(account.id,id);const t=await totals(s);const receipts=await require('./customerReceiptService').list(account,id);const pockets=(await query('select payment_id,parts,revision from customer_payment_pockets where customer_id=$1 and payment_id=any($2::uuid[])',[account.id,t.payments.map(p=>p.id)])).rows;return {sale:safeSale(s,t),...receipts,pockets,adjustments:(await query('select id,amount,reason,increase,created_at from customer_sale_adjustments where sale_id=$1 order by created_at',[id])).rows};}
async function businessList(user,{offset=0,search=''}={}){
 const sales=(await query(`select s.*,b.name business_name from business_sales s join businesses b on b.id=s.business_id where s.business_id=$1 and ($2::uuid is null or s.branch_id=$2) and concat_ws(' ',s.customer_name,s.customer_document_id,s.product_name) ilike $3 order by s.created_at desc,s.id limit 101 offset $4`,[user.business_id,user.branch_id||null,'%'+search+'%',offset])).rows;
 const shown=sales.slice(0,100),reports=(await query(`select n.sale_id,n.report_reason,n.reported_at from customer_sale_notes n join business_sales s on s.id=n.sale_id where s.business_id=$1 and ($2::uuid is null or s.branch_id=$2) and n.reported_at is not null order by n.reported_at desc limit 100`,[user.business_id,user.branch_id||null])).rows;
 return {sales:(await enrichedSales(shown)).map((s,i)=>({...s,customer_name:shown[i].customer_name,customer_document_id:shown[i].customer_document_id})),reports,next_offset:sales.length>100?offset+100:null,requests:await require('./customerReceiptService').queue(user)};
}
// Called in the canonical checkout transaction, after the original sale and point events exist.
async function initialize(db,sale,user,initialPaid,parts=[]){
 if(initialPaid===undefined)return;
 const total=minor(sale.sale_amount),paid=minor(initialPaid);
 if(paid<0||paid>total)throw badRequest('El pago inicial debe estar entre cero y el total de la venta.');
 if(parts.length&&parts.reduce((n,p)=>n+minor(p.amount),0)!==paid)throw badRequest('Los medios de pago no suman el pago inicial.');
 const inserted=await db.query('insert into business_sale_settlements(sale_id,business_id,created_by) values($1,$2,$3) on conflict do nothing returning sale_id',[sale.id,sale.business_id,user.id]);
 if(!inserted.rowCount)return;
 for(const part of (parts.length?parts:paid?[{amount:decimal(paid),method:sale.payment_method||'OTHER'}]:[]))await db.query(`insert into business_sale_payments(sale_id,business_id,request_id,amount,currency,payment_method,actor_id,occurred_at) values($1,$2,gen_random_uuid(),$3,$4,$5,$6,$7)`,[sale.id,sale.business_id,part.amount,sale.currency,part.method,user.id,sale.paid_at||sale.created_at]);
 await db.query(`update business_sales set metadata=metadata||'{"commercial_account":true}'::jsonb,sale_status=$2,paid_at=case when $2='PAID' then now() else null end where id=$1`,[sale.id,paid===total?'PAID':'PENDING']);
 // The capture trigger initially saw a confirmed sale; existing financial consent is still required.
 await syncPoints(db,sale.id,user.id);
}
async function adopt(db,sale,user){
 if((await db.query('select 1 from business_sale_settlements where sale_id=$1',[sale.id])).rowCount)return;
 if(sale.sale_status==='VOIDED')throw badRequest('Esta venta anulada no tiene pagos conciliados. Revisa su historial original.');
 await initialize(db,sale,user,sale.sale_status==='PAID'?sale.sale_amount:'0');
 // Carry an existing private cash classification onto the adopted original payment.
 await db.query(`insert into customer_payment_pockets(customer_id,payment_id,parts) select a.customer_id,p.id,jsonb_build_array(jsonb_build_object('box_id',a.cash_box_id,'amount',p.amount::text)) from customer_cash_allocations a join business_sale_payments p on p.sale_id=a.source_id where a.kind='SALE' and a.source_id=$1 and a.cash_box_id is not null on conflict do nothing`,[sale.id]);
}
async function payment(user,id,data){return withTransaction(async db=>{
 const s=await businessSale(user,id,db,true);
 const prior=(await db.query('select * from business_sale_payments where business_id=$1 and request_id=$2',[user.business_id,data.request_id])).rows[0];
 const amount=minor(data.amount)*(data.refund?-1:1);
 if(prior){if(prior.sale_id!==id||minor(prior.amount)!==amount||prior.payment_method!==data.payment_method||prior.reference!==data.reference)throw badRequest('La solicitud ya se usó con otros datos.');return {payment:prior,duplicate:true};}
 await adopt(db,s,user);const t=await totals(s,db);
 if(amount>0&&(s.sale_status==='VOIDED'||amount>t.balance_minor))throw badRequest('El abono supera el saldo pendiente.');
 if(amount<0&&-amount>t.paid_minor)throw badRequest('La devolución supera el dinero recibido.');
 const p=(await db.query(`insert into business_sale_payments(sale_id,business_id,request_id,amount,currency,payment_method,reference,reason,actor_id) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,[id,user.business_id,data.request_id,decimal(amount),s.currency,data.payment_method,data.reference,data.reason,user.id])).rows[0];
 if(s.sale_status!=='VOIDED')await db.query("update business_sales set sale_status=$2,paid_at=case when $2='PAID' then coalesce(paid_at,now()) else null end where id=$1",[id,t.paid_minor+amount>=minor(s.sale_amount)?'PAID':'PENDING']);
 await syncPoints(db,id,user.id);
 await notice(db,id,'payment:'+p.id,'Movimiento en tu cuenta',amount>0?'El negocio registró un pago. Puedes asignarle un bolsillo privado.':'El negocio registró una devolución de dinero.');
 return {payment:p};
});}
async function syncPoints(db,id,actor){
 const s=(await db.query('select * from business_sales where id=$1',[id])).rows[0];if(!s.referred_affiliate_id)return;
 const original=s.metadata?.portal_point_basis;
 const basis=original||{amount:s.sale_amount,points:Number(s.referral_points_awarded||0)};
 // Reapply the original rule, including fixed referral rewards and ceiling rounding.
 // Later configuration changes must never rewrite an older purchase's rules.
 const m=s.metadata||{},rules={point_amount_cop:Number(m.affiliate_point_amount_cop),referral_rate:Number(m.referral_points_rate),referral_rounding:m.referral_points_rounding,referral_purchase_points:Number(m.referral_purchase_points||0)};
 const engine=require('./affiliatePointRulesService');
 const calculated=rules.point_amount_cop>0&&Number.isFinite(rules.referral_rate)?(m.affiliate_purchase?engine.affiliatePurchasePointsForAmount:engine.referralPointsForAmount)(s.sale_amount,rules):Math.floor(basis.points*minor(s.sale_amount)/Math.max(1,minor(basis.amount)));
 const target=s.sale_status==='PAID'&&minor(s.sale_amount)>0?Math.max(0,calculated):0;
 const delta=target-Number(s.referral_points_awarded||0);
 if(delta){await db.query('select id from affiliates where id=$1 and business_id=$2 for update',[s.referred_affiliate_id,s.business_id]);
 await db.query('update affiliates set points_total=greatest(0,points_total+$3),updated_at=now() where id=$1 and business_id=$2',[s.referred_affiliate_id,s.business_id,delta]);
 await db.query(`insert into affiliate_point_ledger(business_id,affiliate_id,created_by_user_id,amount,points_awarded,reason,metadata) values($1,$2,$3,$4,$5,'SALE_ACCOUNT_ADJUSTMENT',$6::jsonb)`,[s.business_id,s.referred_affiliate_id,actor,s.sale_amount,delta,JSON.stringify({sale_id:id})]);}
 await db.query("update business_sales set referral_points_awarded=$2,metadata=jsonb_set(metadata,'{portal_point_basis}',$3::jsonb) where id=$1",[id,target,JSON.stringify(basis)]);
}
async function adjust(user,id,data){return withTransaction(async db=>{
 const s=await businessSale(user,id,db,true),prior=(await db.query('select * from customer_sale_adjustments where business_id=$1 and request_id=$2',[user.business_id,data.request_id])).rows[0];
 if(prior){if(prior.sale_id!==id||prior.amount!==decimal(minor(data.amount))||prior.increase!==!!data.increase||prior.reason!==data.reason)throw badRequest('La solicitud ya se utilizó con otros datos.');return {ok:true,duplicate:true};}
 if(s.sale_status==='VOIDED'||(!data.increase&&minor(data.amount)>minor(s.sale_amount)))throw badRequest('El ajuste supera el valor de la compra.');
 await adopt(db,s,user);
 await db.query('insert into customer_sale_adjustments(sale_id,business_id,actor_id,request_id,amount,reason,increase) values($1,$2,$3,$4,$5,$6,$7)',[id,user.business_id,user.id,data.request_id,data.amount,data.reason,!!data.increase]);
 const next=minor(s.sale_amount)+minor(data.amount)*(data.increase?1:-1),paid=(await totals(s,db)).paid_minor;
 await db.query("update business_sales set sale_amount=$2,sale_status=$3,metadata=metadata||jsonb_build_object('last_adjustment_reason',$4::text) where id=$1",[id,decimal(next),next===0?'VOIDED':paid>=next?'PAID':'PENDING',data.reason]);
 // A changed basket requires review; the existing stamp event trigger recalculates cycles.
 await db.query("update stamp_events set voided_at=now(),void_reason=$2 where sale_id=$1 and voided_at is null",[id,'Devolución/corrección: '+data.reason]);
 await syncPoints(db,id,user.id);await notice(db,id,'adjustment:'+data.request_id,'Compra corregida',data.reason);
 return {ok:true};
});}
async function notice(db,id,key,title,body){await db.query(`insert into customer_benefit_notifications(customer_id,business_id,event_key,kind,title,body,resource_id)
 select c.customer_id,c.business_id,$2,'SALE',$3,$4,c.sale_id from customer_sale_captures c where c.sale_id=$1 on conflict do nothing`,[id,key,title,body]);}
async function allocate(account,id,data){return withTransaction(async db=>{
 const p=(await db.query('select * from business_sale_payments where id=$1',[id])).rows[0];if(!p)throw notFound('Pago no encontrado.');
 await require('./customerService').ownSale(account.id,p.sale_id,db);
 await db.query('select id from customer_accounts where id=$1 for update',[account.id]);
 if(data.parts.length&&data.parts.reduce((n,x)=>n+minor(x.amount),0)!==Math.abs(minor(p.amount)))throw badRequest('Los bolsillos deben sumar el importe del pago.');
 if(new Set(data.parts.map(x=>x.box_id)).size!==data.parts.length)throw badRequest('No repitas un bolsillo.');
 for(const part of data.parts){const b=(await db.query(`select c.id,f.currency from customer_cash_boxes c join customer_finance_books f on f.id=c.book_id where c.id=$1 and c.customer_id=$2`,[part.box_id,account.id])).rows[0];if(!b)throw notFound('Bolsillo no encontrado.');if(b.currency!==p.currency)throw badRequest('La moneda del bolsillo no coincide con el pago.');
 const bookId=await require('./customerFinanceBooks').sourceBook(account,'SALE',p.sale_id,db);
 if(!(await db.query('select 1 from customer_cash_boxes where id=$1 and book_id=$2',[part.box_id,bookId])).rowCount)throw badRequest('Elige un bolsillo de la contabilidad de esta compra.');}
 const old=(await db.query('select revision from customer_payment_pockets where customer_id=$1 and payment_id=$2',[account.id,id])).rows[0];if((old?.revision||0)!==data.revision)throw badRequest('La asignación cambió. Actualiza antes de guardar.');
 const result=(await db.query(`insert into customer_payment_pockets(customer_id,payment_id,parts) values($1,$2,$3::jsonb) on conflict(customer_id,payment_id) do update set parts=excluded.parts,revision=customer_payment_pockets.revision+1,updated_at=now() returning *`,[account.id,id,JSON.stringify(data.parts)])).rows[0];return {allocation:result};
});}
async function financialMovements(account,sales,from,to,db){
 const result=[],ids=sales.map(s=>s.id);
 const managed=new Set((await db.query('select sale_id from business_sale_settlements where sale_id=any($1::uuid[])',[ids])).rows.map(r=>r.sale_id));
 const payments=(await db.query('select * from business_sale_payments where sale_id=any($1::uuid[]) order by occurred_at,id',[ids])).rows;
 const allocations=(await db.query('select payment_id,parts,revision from customer_payment_pockets where customer_id=$1 and payment_id=any($2::uuid[])',[account.id,payments.map(p=>p.id)])).rows;
 for(const s of sales){const m=finance.salesMovement(s,account.timezone);
 if(!managed.has(s.id)){result.push(m);continue;}
 const ownedPayments=payments.filter(p=>p.sale_id===s.id),charged=s.sale_status==='VOIDED'?0:minor(s.sale_amount),paid=ownedPayments.reduce((n,p)=>n+minor(p.amount),0);
 const t={charged_minor:charged,balance_minor:charged-paid,payment_state:s.sale_status==='VOIDED'?'VOIDED':paid>=charged?'PAID':paid?'PARTIAL':'CREDIT',payments:ownedPayments};
 result.push({...m,status:s.sale_status==='VOIDED'?'VOIDED':'PAID',settlement_state:t.payment_state,amount_minor:t.charged_minor,cash_amount_minor:0,pending_minor:Math.max(0,t.balance_minor),occurred_at:s.created_at,date:finance.dateKey(s.created_at,account.timezone)});
 for(const p of t.payments){const date=finance.dateKey(p.occurred_at,account.timezone);if(date<from||date>to)continue;const n=minor(p.amount),allocation=allocations.find(a=>a.payment_id===p.id);result.push({id:'payment:'+p.id,payment_id:p.id,sale_id:s.id,business_id:s.business_id,source:'QORI',kind:n>0?'PAYMENT':'REFUND',status:'PAID',amount_minor:Math.abs(n),cash_amount_minor:Math.abs(n),cash_kind:n>0?'EXPENSE':'INCOME',purchase_minor:0,pending_minor:0,refunded_minor:0,currency:p.currency,merchant:s.business_name,occurred_at:p.occurred_at,date,category:'otros',priority:'UNSET',products:[],payment_method:p.payment_method,pocket_parts:allocation?.parts||[],pocket_revision:allocation?.revision||0});}
 }return result;
}
module.exports={businessSale,totals,customerSales,detail,businessList,initialize,payment,adjust,allocate,financialMovements,syncPoints,notice,decimal};

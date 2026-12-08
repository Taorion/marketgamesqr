const {query,withTransaction}=require('../config/db');
const {badRequest,notFound,forbidden}=require('../utils/http');
const {planFromBusiness}=require('./subscriptionService');
const {env}=require('../config/env');
const QRCode=require('qrcode');
const MODULES={home:null,products:'showcase',promotions:null,stamps:'stamp_cards',points:'affiliates',activities:'interactive_activations',purchases:null,orders:'showcase',account:null};
const labels={home:'Inicio',products:'Productos o menú',promotions:'Promociones y combos',stamps:'Sellos',points:'Puntos',activities:'Actividades',purchases:'Mis compras',orders:'Mis pedidos',account:'Mi cuenta'};
const base=`select b.*,p.draft,p.published_config,p.published,p.revision from businesses b left join customer_portal_settings p on p.business_id=b.id`;
function allowed(b){const p=planFromBusiness(b);return b.is_active&&p.portal_access_allowed;}
function config(b,preview=false){return (preview?b.draft:b.published_config)||{name:b.name,description:'',logo_url:b.settings?.logo_url||'',color:'#0341b3',modules:Object.keys(MODULES)};}
function presentation(b,preview=false){
 const c=config(b,preview),plan=planFromBusiness(b),available=allowed(b);
 const modules=Object.keys(MODULES).filter(k=>(c.modules||[]).includes(k)&&(!MODULES[k]||plan.features[MODULES[k]]));
 return {id:b.id,slug:b.slug,name:c.name||b.name,description:c.description||'',logo_url:c.logo_url||'',cover_url:c.cover_url||'',color:c.color||'#0341b3',style:c.style||'rounded',welcome:c.welcome||'',hours:c.hours||'',contact:c.contact||'',featured:c.featured||'',modules:available?modules:['home','purchases','account'],labels,revision:b.revision||0,published:!!b.published,available};
}
async function load(id,db={query}){const b=(await db.query(base+' where b.id=$1',[id])).rows[0];if(!b)throw notFound('Negocio no encontrado.');return b;}
async function publicPage(slug){const b=(await query(base+' where b.slug=$1',[slug])).rows[0];if(!b?.published||!allowed(b)||b.is_seller_demo)throw notFound('Este portal no está publicado.');return {portal:presentation(b),...await content(b)};}
async function directory(search='',offset=0){
 const rows=(await query(base+` where p.published and b.is_active and not b.is_seller_demo
 and (b.name ilike $1 or p.published_config->>'name' ilike $1) order by b.name,b.id limit 49 offset $2`,['%'+search+'%',offset])).rows;
 return {businesses:rows.slice(0,48).filter(allowed).map(b=>presentation(b)),next_offset:rows.length>48?offset+48:null};
}
async function settings(user){const b=await load(user.business_id);return {draft:config(b,true),portal:presentation(b),allowed_modules:Object.keys(MODULES).filter(k=>!MODULES[k]||planFromBusiness(b).features[MODULES[k]]),labels};}
async function save(user,data){return withTransaction(async db=>{
 await db.query('select id from businesses where id=$1 for update',[user.business_id]);const b=await load(user.business_id,db);
 if(data.publish&&!allowed(b))throw forbidden('El plan del negocio no permite publicar el portal.');
 const old=(await db.query('select * from customer_portal_settings where business_id=$1',[b.id])).rows[0];
 if((old?.revision||0)!==data.revision)throw badRequest('El portal cambió. Actualiza antes de guardar.');
 const c=data.config;
 for(const value of [c.logo_url,c.cover_url])if(value?.startsWith('data:')){
 const match=/^data:([^;]+);base64,(.+)$/.exec(value);
 await require('./customerReceiptService').validateFile({filename:'brand',mime_type:match[1],base64:match[2]});
 }
 if(!c.modules.includes('home'))c.modules.unshift('home');
 const denied=c.modules.filter(k=>MODULES[k]&&!planFromBusiness(b).features[MODULES[k]]);
 if(denied.length)throw forbidden('Tu plan no incluye: '+denied.map(k=>labels[k]).join(', '));
 await db.query(`insert into customer_portal_settings(business_id,draft,published_config,published,revision,updated_by)
 values($1,$2::jsonb,case when $3 then $2::jsonb end,$3,1,$4)
 on conflict(business_id) do update set draft=excluded.draft,
 published_config=case when $3 then excluded.draft else customer_portal_settings.published_config end,
 published=case when $5 then false when $3 then true else customer_portal_settings.published end,
 revision=customer_portal_settings.revision+1,updated_by=$4,updated_at=now()`,[b.id,JSON.stringify(c),data.publish,user.id,data.unpublish]);
 if(data.publish)await db.query(`insert into customer_directory(business_id,published,description) values($1,true,$2)
 on conflict(business_id) do update set published=true,description=excluded.description,updated_at=now()`,[b.id,c.description]);
 return {portal:presentation(await load(b.id,db)),saved:true};
});}
async function share(user){const b=await load(user.business_id),url=new URL('/customer/#business/'+encodeURIComponent(b.slug),env.publicAppUrl).href;return {url,qr_image:await QRCode.toDataURL(url)};}
async function subscribe(account,businessId,active){return withTransaction(async db=>{
 const b=await load(businessId,db);if(active&&(!b.published||!allowed(b)))throw notFound('Portal no disponible.');
 if(active&&(await db.query('select 1 from customer_business_blocks where customer_id=$1 and business_id=$2',[account.id,businessId])).rowCount)throw forbidden('Desbloquea este negocio antes de suscribirte.');
 const m=(await db.query(`insert into customer_portal_memberships(customer_id,business_id,state) values($1,$2,$3)
 on conflict(customer_id,business_id) do update set state=excluded.state,updated_at=now() returning *`,[account.id,businessId,active?'ACTIVE':'LEFT'])).rows[0];
 return {membership:m};
});}
async function mine(account){
 const rows=(await query(base+` join customer_portal_memberships m on m.business_id=b.id where m.customer_id=$1 order by b.name`,[account.id])).rows;
 const states=(await query('select business_id,state from customer_portal_memberships where customer_id=$1',[account.id])).rows;
 return {businesses:rows.map(b=>({...presentation(b),membership_state:states.find(m=>m.business_id===b.id).state})),legacy_connections:(await require('./customerService').relationships(account.id)).relationships};
}
async function content(b,preview=false){
 const p=presentation(b,preview);if(!p.available||(!b.published&&!preview))return {publications:[],catalogs:[]};
 const e=require('./customerExploreService');const feed=await e.feed({business:b.slug,limit:48});
 const kindModule={ACTIVITY:'activities',STAMP:'stamps',AFFILIATION:'points',GIFT:'promotions',PRODUCT:'products'};
 const publications=(feed.publications||feed.items||[]).filter(x=>p.modules.includes(kindModule[x.kind]));
 const catalogs=p.modules.includes('products')?(await query("select id,title as name,slug from smart_catalogs where business_id=$1 and status='ACTIVE' order by title limit 30",[b.id])).rows:[];
 return {publications,catalogs};
}
async function detail(account,id){
 const b=await load(id),membership=(await query('select id,state from customer_portal_memberships where customer_id=$1 and business_id=$2',[account.id,id])).rows[0];
 if(!membership)throw forbidden('Suscríbete al portal para abrir tu espacio con este negocio.');
 const portal=presentation(b),commerce=require('./customerCommerceService');
 const sales=await commerce.customerSales(account,id);
 const cards=membership.state==='ACTIVE'&&b.published?(await require('./customerWebService').overview(account)).cards.filter(c=>c.business_id===id&&portal.modules.includes({STAMP:'stamps',POINTS:'points',GIFT:'promotions',TICKET:'promotions'}[c.kind])):[];
 const orders=(await query(`select o.id,o.number,o.status,o.payment_status,o.total,o.sale_id,o.created_at from catalog_orders o join customer_order_claims c on c.order_id=o.id where c.customer_id=$1 and o.business_id=$2 order by o.created_at desc limit 100`,[account.id,id])).rows;
 return {portal,membership,...await content(b),cards,sales,orders,identity:(await require('./customerService').relationships(account.id)).relationships.filter(r=>r.business_id===id)};
}
async function claimOrder(account,token){
 if(!/^[a-f0-9]{64}$/.test(token))throw badRequest('Enlace de pedido inválido.');
 const hash=require('crypto').createHash('sha256').update(token).digest('hex');
 return withTransaction(async db=>{
 const o=(await db.query('select id,business_id from catalog_orders where access_hash=$1 for update',[hash])).rows[0];if(!o)throw notFound('Pedido no encontrado.');
 const claim=(await db.query('insert into customer_order_claims(order_id,customer_id) values($1,$2) on conflict(order_id) do update set order_id=excluded.order_id returning customer_id',[o.id,account.id])).rows[0];
 if(claim.customer_id!==account.id)throw forbidden('Este pedido ya pertenece a otra cuenta.');return {ok:true,business_id:o.business_id};
 });
}
module.exports={MODULES,labels,load,presentation,content,settings,save,share,publicPage,directory,subscribe,mine,detail,claimOrder};

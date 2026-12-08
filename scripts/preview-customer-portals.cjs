// Isolated local preview; test fixtures only. Never mounted by production app/server.
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_customer_qa';
process.env.DB_SSL='false';process.env.NODE_ENV='test';process.env.JWT_SECRET='customer-portals-preview-local';
process.env.PUBLIC_APP_URL='http://127.0.0.1:3053';process.env.AGENDA_PUSH_WORKER_ENABLED='false';process.env.CUSTOMER_LOCAL_MAILBOX='true';
const express=require('express'),crypto=require('crypto'),jwt=require('jsonwebtoken');
const {query}=require('../backend/src/config/db');
const wrapper=express();
wrapper.get('/__dev/customer',async(req,res,next)=>{try{
 const a=(await query("select a.* from customer_accounts a where a.email like '%@example.test' and a.full_name='Cliente Portales QA' and exists(select 1 from customer_portal_memberships m where m.customer_id=a.id) order by a.created_at desc limit 1")).rows[0];if(!a)throw Error('Run customerBusinessPortals.integration.test.js first.');
 const token=crypto.randomBytes(32).toString('base64url');await query("insert into customer_sessions(customer_id,token_hash,expires_at) values($1,$2,now()+interval '2 hours')",[a.id,crypto.createHash('sha256').update(token).digest('hex')]);
 res.cookie('qori_customer_session',token,{httpOnly:true,sameSite:'strict',path:'/'});res.redirect('/customer/#home');
 }catch(e){next(e);}});
wrapper.get('/__dev/business',async(req,res,next)=>{try{
 const u=(await query("select u.* from app_users u join customer_portal_settings p on p.business_id=u.business_id where u.email like '%@example.test' and u.full_name='Dueño QA' order by u.created_at desc limit 1")).rows[0];if(!u)throw Error('Run integration test first.');
 const token=jwt.sign({sub:u.id,password_version:0},process.env.JWT_SECRET,{expiresIn:'2h'});
 res.set('Cache-Control','no-store').type('html').send(`<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Empresa · Vista local de portales</title><link rel="stylesheet" href="/empresa/css/customer-network.css"><link rel="stylesheet" href="/empresa/css/customer-portal.css"><style>body{font:16px Arial;background:#f4f7fc;padding:20px;color:#012268}button{padding:10px}dialog{max-height:90vh;overflow:auto}input,textarea{font:inherit}</style><h1>Qori Empresa · Prueba local</h1><p>Datos ficticios. Estos accesos no existen en producción.</p><button onclick="QoriEnterprisePortal.open()">Portal para clientes</button><button onclick="QoriEnterprisePortal.accounts()">Cuentas por cobrar y recibos</button><script>window.authHeaders=()=>({'Authorization':'Bearer ${token}','Content-Type':'application/json'});window.api=async(url,options)=>{const r=await fetch(url,options);const d=await r.json();if(!r.ok)throw Error(d.error?.message||'Error');return d;};</script><script src="/empresa/js/customer-portal.js"></script></html>`);
 }catch(e){next(e);}});
wrapper.use(require('../backend/src/app').app);
wrapper.listen(3053,'127.0.0.1',()=>console.log('Local preview: http://127.0.0.1:3053/__dev/customer and /__dev/business'));

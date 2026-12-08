const crypto=require('crypto');
const {query,withTransaction}=require('../config/db');
const {env}=require('../config/env');
const {unauthorized}=require('../utils/http');
const passwords=require('./customerPasswordService');
const auth=require('./customerAuthService');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const message='Si el correo pertenece a una cuenta Qori Customer activa, recibirás un enlace para cambiar tu contraseña. Revisa también spam.';
const invalid=()=>unauthorized('Este enlace no es válido o ya venció. Solicita uno nuevo.');

async function request(email){
  email=email.trim().toLowerCase();
  await passwords.attempt('reset:'+email);
  const token=crypto.randomBytes(32).toString('base64url');
  const link=await withTransaction(async db=>{
    const account=(await db.query('select id,email from customer_accounts where email=$1 and is_active for update',[email])).rows[0];
    if(!account)return null;
    const credential=(await db.query('select password_hash from customer_password_credentials where customer_id=$1',[account.id])).rows[0];
    await db.query('update customer_password_reset_links set consumed_at=now() where customer_id=$1 and consumed_at is null',[account.id]);
    return (await db.query(`insert into customer_password_reset_links(customer_id,email,token_hash,credential_fingerprint,expires_at)
      values($1,$2,$3,$4,now()+interval '30 minutes') returning id`,[account.id,email,digest(token),digest(credential?.password_hash||'')])).rows[0];
  });
  if(link){
    const url=new URL('/customer/reset-password.html',env.publicAppUrl);url.hash='token='+token;
    try{await auth.deliverPasswordReset(email,url.toString(),link.id);}
    catch(error){await query('update customer_password_reset_links set consumed_at=now() where id=$1',[link.id]);throw error;}
  }
  return {ok:true,message};
}
async function candidate(token,db={query}){
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw invalid();
  const row=(await db.query(`select r.*,c.password_hash from customer_password_reset_links r
    join customer_accounts a on a.id=r.customer_id and a.email=r.email and a.is_active
    left join customer_password_credentials c on c.customer_id=r.customer_id
    where r.token_hash=$1 and r.consumed_at is null and r.expires_at>now()`,[digest(token)])).rows[0];
  if(!row||digest(row.password_hash||'')!==row.credential_fingerprint)throw invalid();
  return row;
}
async function inspect(token){await candidate(token);return {valid:true};}
async function complete(token,password,confirmation){
  passwords.validate(password,confirmation);
  await candidate(token); // Invalid links never reach the expensive password derivation.
  const encoded=await passwords.hash(password);
  await withTransaction(async db=>{
    const initial=await candidate(token,db);
    // Match the legacy verification lock order: challenges, then account.
    await db.query('update customer_challenges set consumed_at=now() where email=$1 and consumed_at is null',[initial.email]);
    await db.query('select id from customer_accounts where id=$1 for update',[initial.customer_id]);
    const current=await candidate(token,db);
    await db.query(`insert into customer_password_credentials(customer_id,password_hash) values($1,$2)
      on conflict(customer_id) do update set password_hash=excluded.password_hash,changed_at=now()`,[current.customer_id,encoded]);
    await db.query('update customer_password_reset_links set consumed_at=now() where customer_id=$1 and consumed_at is null',[current.customer_id]);
    await db.query('delete from customer_challenge_passwords where challenge_id in(select id from customer_challenges where email=$1)',[current.email]);
    await db.query('delete from customer_sessions where customer_id=$1',[current.customer_id]);
  });
  return {ok:true,message:'Tu contraseña fue actualizada. Inicia sesión con tu nueva contraseña.'};
}
module.exports={request,inspect,complete};

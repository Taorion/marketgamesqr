const {test,after}=require('node:test'),assert=require('node:assert/strict'),crypto=require('crypto'),fs=require('fs/promises');
process.env.DATABASE_URL='postgresql://postgres@127.0.0.1:55441/qori_customer_qa';process.env.DB_SSL='false';process.env.NODE_ENV='test';process.env.JWT_SECRET='reset-link-local-test';process.env.CUSTOMER_LOCAL_MAILBOX='true';process.env.AGENDA_PUSH_WORKER_ENABLED='false';process.env.PUBLIC_APP_URL='https://customer.example.test';
const {query,pool}=require('../backend/src/config/db'),{app}=require('../backend/src/app'),reset=require('../backend/src/services/customerPasswordResetService'),passwords=require('../backend/src/services/customerPasswordService'),auth=require('../backend/src/services/customerAuthService'),{env}=require('../backend/src/config/env');
const ids=[],email=crypto.randomUUID()+'@example.test',oldPassword='Mi contraseña anterior 2026',newPassword='Mi contraseña nueva segura 2026';let server,base,account,session;
async function api(action,body,origin=true){const r=await fetch(base+'/api/customer/auth/web/password/reset/'+action,{method:'POST',headers:{'Content-Type':'application/json',...(origin?{'X-Qori-Web':'1',Origin:base}:{})},body:JSON.stringify(body)});return {status:r.status,headers:r.headers,body:await r.json()};}
async function delivered(){const row=(await query('select * from customer_password_reset_links where customer_id=$1 order by created_at desc,id limit 1',[account.id])).rows[0];const mail=JSON.parse(await fs.readFile('.local-customer/mailbox/'+row.id+'.json','utf8'));return {row,mail,token:new URLSearchParams(new URL(mail.url).hash.slice(1)).get('token')};}
test('email first recovery preserves accounts and finance and authorizes one password change per link',async t=>{
 assert.equal((await query('select current_database() n')).rows[0].n,'qori_customer_qa');
 server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;env.corsOrigins.push(base);
 account=(await query("insert into customer_accounts(email,full_name,declared_document_key,finance_setup_state) values($1,'QA recuperación',$2,'LEGACY') returning *",[email,crypto.randomUUID()])).rows[0];ids.push(account.id);
 await query('insert into customer_password_credentials(customer_id,password_hash) values($1,$2)',[account.id,await passwords.hash(oldPassword)]);
 session=await passwords.login(email,oldPassword);
 const books=await require('../backend/src/services/customerFinanceBooks').list(account);
 const book=books.books[0];await query("update customer_finance_books set opening_amount=12345,opening_date=current_date where id=$1",[book.id]);
 let link;
 await t.test('unknown email gets neutral response without account, link or mail; known email does not change password',async()=>{
  const unknown=crypto.randomUUID()+'@example.test';const no=await api('request',{email:unknown}),yes=await api('request',{email:email.toUpperCase()});
  assert.equal(yes.status,200);assert.deepEqual(yes.body,no.body);assert.equal(yes.headers.get('set-cookie'),null);assert.match(yes.headers.get('cache-control'),/no-store/);
  assert.equal((await query('select 1 from customer_accounts where email=$1',[unknown])).rowCount,0);
  assert.equal((await query('select 1 from customer_password_reset_links where email=$1',[unknown])).rowCount,0);
  link=await delivered();assert.equal(link.mail.email,email);assert.equal(link.mail.type,'PASSWORD_RESET');assert.equal(new URL(link.mail.url).origin,'https://customer.example.test');assert.equal(new URL(link.mail.url).search,'');assert.notEqual(link.row.token_hash,link.token);assert.equal(link.row.token_hash,crypto.createHash('sha256').update(link.token).digest('hex'));
  assert.ok(await passwords.matches(oldPassword,(await query('select password_hash from customer_password_credentials where customer_id=$1',[account.id])).rows[0].password_hash));
  assert.equal((await query('select 1 from customer_sessions where id=$1',[session.session.id])).rowCount,1);
 });
 await t.test('inspection requires same-origin proof, rejects invalid links and does not consume a valid link',async()=>{
  assert.equal((await api('inspect',{token:link.token},false)).status,403);
  assert.equal((await api('inspect',{token:'invalid'})).status,400);
  assert.equal((await api('inspect',{token:crypto.randomBytes(32).toString('base64url')})).status,401);
  for(let i=0;i<2;i++)assert.deepEqual((await api('inspect',{token:link.token})).body,{valid:true});
  assert.equal((await api('complete',{token:link.token,password:newPassword,confirmation:'different'})).status,400);
  assert.equal((await query('select consumed_at from customer_password_reset_links where id=$1',[link.row.id])).rows[0].consumed_at,null);
 });
 await t.test('expiry and replacement links cannot change passwords',async()=>{
  await query("update customer_password_reset_links set expires_at=now()-interval '1 second' where id=$1",[link.row.id]);assert.equal((await api('inspect',{token:link.token})).status,401);
  await reset.request(email);const replaced=await delivered();await reset.request(email);link=await delivered();
  await assert.rejects(reset.complete(replaced.token,newPassword,newPassword),e=>e.status===401);assert.deepEqual(await reset.inspect(link.token),{valid:true});
 });
 await t.test('concurrent use changes only the token owner once, revokes old sessions and preserves finances',async()=>{
  const responses=await Promise.all([api('complete',{token:link.token,password:newPassword,confirmation:newPassword}),api('complete',{token:link.token,password:newPassword,confirmation:newPassword})]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,401]);assert.ok(responses.find(r=>r.status===200).headers.get('set-cookie').includes('Expires=Thu, 01 Jan 1970'));
  assert.equal((await query('select 1 from customer_sessions where customer_id=$1',[account.id])).rowCount,0);
  await assert.rejects(passwords.login(email,oldPassword),e=>e.status===401);assert.equal((await passwords.login(email,newPassword)).account.id,account.id);
  await assert.rejects(reset.complete(link.token,newPassword,newPassword),e=>e.status===401);
  assert.equal((await query('select opening_amount from customer_finance_books where id=$1 and customer_id=$2',[book.id,account.id])).rows[0].opening_amount,'12345.00');
 });
 await t.test('a different password change invalidates outstanding links; suspended accounts get no link',async()=>{
  await reset.request(email);const stale=await delivered();await query('update customer_password_credentials set password_hash=$2 where customer_id=$1',[account.id,await passwords.hash(oldPassword)]);await assert.rejects(reset.inspect(stale.token),e=>e.status===401);
  const before=(await query('select count(*)::int n from customer_password_reset_links where customer_id=$1',[account.id])).rows[0].n;await query('update customer_accounts set is_active=false where id=$1',[account.id]);await reset.request(email);assert.equal((await query('select count(*)::int n from customer_password_reset_links where customer_id=$1',[account.id])).rows[0].n,before);await query('update customer_accounts set is_active=true where id=$1',[account.id]);
 });
 await t.test('failed mail invalidates its link; delivery uses the configured Resend transport without leaking credentials',async()=>{
  const send=auth.deliverPasswordReset;auth.deliverPasswordReset=async()=>{throw Object.assign(Error('Mail failed'),{status:503});};
  try{await assert.rejects(reset.request(email),e=>e.status===503);assert.equal((await query('select 1 from customer_password_reset_links where customer_id=$1 and consumed_at is null',[account.id])).rowCount,0);}finally{auth.deliverPasswordReset=send;}
  const original=global.fetch,key=env.resendApiKey,from=env.contactMailFrom;let outbound;
  process.env.CUSTOMER_LOCAL_MAILBOX='false';env.resendApiKey='qa-only';env.contactMailFrom='Qori <qa@example.test>';global.fetch=async(url,options)=>{outbound={url,...options};return {ok:true};};
  try{await auth.deliverPasswordReset(email,'https://customer.example.test/customer/reset-password.html#token=qa','test-mail');assert.equal(outbound.url,'https://api.resend.com/emails');const body=JSON.parse(outbound.body);assert.deepEqual(body.to,[email]);assert.match(body.text,/30 minutos/);assert.match(body.text,/#token=qa/);assert.equal(body.from,env.contactMailFrom);assert.equal(outbound.headers['Idempotency-Key'],'customer-password-reset:test-mail');}
  finally{global.fetch=original;env.resendApiKey=key;env.contactMailFrom=from;process.env.CUSTOMER_LOCAL_MAILBOX='true';}
 });
 await t.test('private reset records have RLS and no direct public read grants',async()=>{
  assert.equal((await query("select relrowsecurity from pg_class where oid='customer_password_reset_links'::regclass")).rows[0].relrowsecurity,true);
  for(const role of ['anon','authenticated'])assert.equal((await query("select has_table_privilege($1,'customer_password_reset_links','SELECT') allowed",[role])).rows[0].allowed,false);
 });
});
after(async()=>{if(server)await new Promise(r=>server.close(r));for(const id of ids)await query('delete from customer_accounts where id=$1',[id]);await pool.end();});

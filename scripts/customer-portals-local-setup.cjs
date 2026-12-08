// Local development only. Never reads .env or connects to a hosted database.
const fs=require('fs'),path=require('path'),{Client}=require('pg');
const db=new Client({connectionString:'postgresql://postgres@127.0.0.1:55441/qori_customer_qa',ssl:false});
(async()=>{
 await db.connect();if((await db.query('select current_database() db')).rows[0].db!=='qori_customer_qa')throw Error('Wrong database');
 if(!(await db.query("select to_regclass('public.businesses') t")).rows[0].t){
 const schema=fs.readFileSync('database/schema.sql','utf8');
 await db.query(schema.slice(0,schema.indexOf('create table if not exists businesses')));
 const sources=[schema,...fs.readdirSync('database/migrations').filter(f=>f.endsWith('.sql')&&!f.includes('customer_business_portals')).map(f=>fs.readFileSync(path.join('database/migrations',f),'utf8'))];
 const pending=sources.flatMap(s=>[...s.matchAll(/create table if not exists [\s\S]*?\n\);/g)].map(m=>m[0]));
 while(pending.length){let progress=false;for(let i=pending.length-1;i>=0;i--)try{await db.query(pending[i]);pending.splice(i,1);progress=true;}catch(e){if(!['42P01','42703','42704','42830'].includes(e.code))throw e;}if(!progress)break;}
 await db.query(schema);
 }
 await db.query('create table if not exists schema_migrations(id text primary key,applied_at timestamptz default now())');
 const applied=new Set((await db.query('select id from schema_migrations')).rows.map(x=>x.id));
 let pending=fs.readdirSync('database/migrations').filter(f=>f.endsWith('.sql')&&!applied.has(f.slice(0,-4))).sort();
 const errors={};
 for(let pass=0;pass<8&&pending.length;pass++){
 const next=[];
 for(const file of pending)try{await db.query('begin');await db.query(fs.readFileSync(path.join('database/migrations',file),'utf8'));await db.query('insert into schema_migrations(id) values($1)',[file.slice(0,-4)]);await db.query('commit');}catch(e){await db.query('rollback');next.push(file);errors[file]=e.message;}
 console.log(JSON.stringify({pass,pending:next.length}));pending=next;
 }
 if(pending.length)throw Error(JSON.stringify(Object.fromEntries(pending.map(f=>[f,errors[f]]))));
 await db.query(fs.readFileSync('database/schema.sql','utf8'));console.log('Local Customer schema ready');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.end());

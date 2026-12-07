const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { z } = require('zod');
const validators = require('../backend/src/utils/validators');
const { validate } = validators;
const { fieldLabel } = require('../backend/src/utils/validationMessages');
const { errorHandler } = require('../backend/src/middleware/errorHandler');

function failure(schema, value) {
  try { validate(schema, value); } catch (error) {
    assert.equal(error.status, 400);
    assert.equal(error.details.code, 'VALIDATION_ERROR');
    assert.doesNotMatch(error.message, /Invalid|Too small|Too big|expected|received|undefined|NaN/);
    return error;
  }
  assert.fail('Expected rejected input');
}

test('text, numbers, decimals, required fields and consent report the actual rule', () => {
  for (const [schema, input, expected] of [
    [z.object({password:z.string().min(8)}), {password:'1234567'}, /Contraseña: usa al menos 8 caracteres/],
    [z.object({name:z.string().max(3)}), {name:'Largo'}, /Nombre: usa como máximo 3 caracteres/],
    [z.object({name:z.string()}), {}, /Nombre: completa este dato/],
    [z.object({quantity:z.number().positive()}), {quantity:0}, /Cantidad: el valor debe ser mayor que 0/],
    [z.object({quantity:z.number().min(2)}), {quantity:1}, /mayor o igual a 2/],
    [z.object({quantity:z.number().max(5)}), {quantity:6}, /menor o igual a 5/],
    [z.object({quantity:z.number().lt(5)}), {quantity:5}, /menor que 5/],
    [z.object({quantity:z.number().int()}), {quantity:1.5}, /número entero, sin decimales/],
    [z.object({amount:z.number().multipleOf(0.01)}), {amount:1.234}, /máximo 2 decimales/],
    [z.object({terms_accepted:z.literal(true)}), {terms_accepted:false}, /Aceptación de los términos: marca la casilla/],
    [z.object({amount:z.number()}), {amount:'abc'}, /Importe: escribe un número válido/],
    [z.object({role:z.enum(['OWNER','SELLER'])}), {role:'HACK'}, /Permisos del usuario: selecciona/],
  ]) assert.match(failure(schema,input).message,expected);
});

test('formats give understandable corrections and never echo submitted secrets', () => {
  for (const [field, schema, value, expected] of [
    ['owner_email',z.string().email(),'private-secret',/Correo de contacto: escribe un correo completo/],
    ['url',z.string().url(),'private-secret',/https:\/\/tusitio.com/],
    ['starts_at',z.string().datetime(),'private-secret',/Fecha de inicio: elige una fecha u hora válida/],
    ['paid_on',z.string().date(),'2026-02-31',/Fecha del pago: elige una fecha válida/],
    ['product_id',z.string().uuid(),'private-secret',/Producto: vuelve a seleccionar/],
    ['slug',z.string().regex(/^[a-z0-9-]+$/),'private secret',/sin espacios ni tildes/],
    ['code',z.string().regex(/^\d{6}$/),'private-secret',/los 6 números/],
    ['code',z.string().regex(/^[A-Z2-9]{6}$/),'bad',/6 caracteres.*A a la Z/],
    ['documentId',z.string().regex(/^[0-9]{6,12}$/),'bad',/Documento de identidad: escribe entre 6 y 12 dígitos/],
    ['file_name',z.string().regex(/\.(csv|xlsx)$/i),'file.pdf',/archivo CSV o Excel/],
    ['amount',z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),'private-secret',/hasta 10 cifras.*2 decimales/],
    ['request_id',z.string().uuid(),'private-secret',/Actualiza la página/],
  ]) {
    const error = failure(z.object({[field]:schema}),{[field]:value});
    assert.match(error.message,expected);
    assert.doesNotMatch(JSON.stringify(error.details),/private-secret/);
  }
});

test('nested fields identify their row and retain structured paths for highlighting', () => {
  const error = failure(z.object({items:z.array(z.object({quantity:z.number().min(1)}))}),{items:[{quantity:1},{quantity:0}]});
  assert.match(error.message,/Productos · elemento 2 · Cantidad:.*1/);
  assert.deepEqual(error.details.issues[0].path,['items',1,'quantity']);
  assert.deepEqual(error.details.fieldErrors.items,[error.message]);
  assert.match(failure(z.object({items:z.array(z.string()).min(1)}),{items:[]}).message,/Productos: agrega al menos 1 elemento/);
  assert.equal(fieldLabel('constructor'),'Dato del formulario');
  assert.equal(fieldLabel('__proto__'),'Dato del formulario');
});

test('Spanish business rules stay specific; branch errors identify a matching union type', () => {
  const rule = 'La fecha de cierre debe ser posterior a la fecha de inicio.';
  assert.equal(failure(z.object({starts_at:z.number(),ends_at:z.number()}).refine(v=>v.ends_at>v.starts_at,rule),{starts_at:5,ends_at:1}).message,rule);
  const e = failure(z.object({name:z.union([z.string().min(2),z.number().min(1)])}),{name:''});
  assert.match(e.message,/Nombre: usa al menos 2 caracteres/);
  assert.match(failure(z.object({name:z.string()}).strict(),{name:'QA',secret:'private-secret'}).message,/Actualiza la página/);
});

test('successful validation preserves transformations, defaults and optional fields', () => {
  const input = {name:'  QA  ',quantity:'2'};
  assert.deepEqual(validate(z.object({name:z.string().trim(),quantity:z.coerce.number(),enabled:z.boolean().default(true),note:z.string().optional()}),input),{name:'QA',quantity:2,enabled:true});
  assert.deepEqual(input,{name:'  QA  ',quantity:'2'});
  assert.deepEqual(validate(validators.loginSchema,{email:'qa@example.test',password:'12345678'}),{email:'qa@example.test',password:'12345678'});
});

test('exported application schemas no longer emit generic validation errors', () => {
  for (const [name,schema] of Object.entries(validators)) {
    if (!schema?.safeParse || schema.safeParse({}).success) continue;
    const e = failure(schema,{});
    assert.ok(e.message.length,name);
    assert.doesNotMatch(e.message,/Dato del formulario/,name);
  }
});

test('error middleware distinguishes malformed requests and server faults from user mistakes', t => {
  t.mock.method(console,'error',()=>{});
  function response(error,body={}) {
    let status, data;
    errorHandler(error,{body},{status(v){status=v;return this;},json(v){data=v;}},()=>{});
    return {status,data};
  }
  const raw = z.object({email:z.string().email()}).safeParse({email:'bad'}).error;
  const result = response(raw,{email:'bad'});
  assert.equal(result.status,400);assert.match(result.data.error.message,/Correo electrónico/);
  const server = response(Object.assign(new Error('database password secret'),{details:{secret:'never show'}}));
  assert.equal(server.status,500);assert.match(server.data.error.message,/problema del sistema/);
  assert.equal(server.data.error.details,undefined);assert.doesNotMatch(JSON.stringify(server),/password|secret/);
  assert.match(response(Object.assign(new Error('Unexpected token'),{type:'entity.parse.failed'})).data.error.message,/No pudimos leer/);
  assert.equal(response(Object.assign(new Error('too large'),{type:'entity.too.large'})).status,413);
});

test('Empresa displays the translated error once, without internal field names', () => {
  const source = fs.readFileSync('empresa/js/app.js','utf8');
  const start = source.indexOf('function apiErrorMessage('),end=source.indexOf('\n}',start)+2;
  const context=vm.createContext({httpErrorMessage:()=> 'Error'});
  vm.runInContext(source.slice(start,end),context);
  const message='Contraseña del administrador: usa al menos 8 caracteres.';
  assert.equal(context.apiErrorMessage({error:{message,details:{code:'VALIDATION_ERROR',fieldErrors:{owner_password:[message]}}}},{}),message);
});

function sourceFiles(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sourceFiles(path.join(dir,e.name)):[path.join(dir,e.name)]);
}
test('all statically declared validation fields have a user-facing name', () => {
  const missing = new Set();
  for (const file of sourceFiles('backend/src').filter(f=>f.endsWith('.js'))) {
    const source=fs.readFileSync(file,'utf8');
    if (!/require\(['"]zod['"]\)/.test(source)) continue;
    for(const match of source.matchAll(/\b(\w+)\s*:\s*(?:z\.|text\(|money\b|amount\b|uuid\b|date\b|positive\b)/g)) {
      if(fieldLabel(match[1])==='Dato del formulario')missing.add(match[1]);
    }
  }
  assert.deepEqual([...missing],[]);
});

test('the independent route validators use the shared messages before calling services', async () => {
  const cases = [
    ['customerDebtRoutes.js','/simulate',{principal:'0',rate_percent:0,rate_type:'EA',months:1},/Saldo del crédito: El importe debe ser mayor/],
    ['customerGroceryRoutes.js','/',{request_id:crypto.randomUUID(),title:'x',items:[]},/Título: usa al menos 2/],
    ['customerPurchaseRoutes.js','/',{request_id:crypto.randomUUID(),title:'x',category:'otros',currency:'COP',estimated_amount:'10'},/Título: usa al menos 2/],
    ['customerDreamRoutes.js','/',{name:'x'},/Nombre: usa al menos 2/],
    ['customerBenefitRecoveryRoutes.js','/code',{document_id:'123',email:'bad',consent:true},/Correo electrónico: escribe un correo completo/],
    ['customerFinanceBookRoutes.js','/finance-books',{request_id:crypto.randomUUID(),name:'QA',currency:'COP',opening_amount:'1'},/Completa el saldo inicial y su fecha/],
    ['customerPaymentAgendaRoutes.js','/:id/payment',{},/selecciona una de las opciones/],
    ['quoteRoutes.js','/',{},/completa este dato/],
    ['stampCardRoutes.js','/programs',{},/completa este dato/],
  ];
  for (const [file,route,body,expected] of cases) {
    const routes=[];
    const router=new Proxy({}, {get:(_t,method)=>(...args)=>{routes.push({method,args});return router;}});
    const service=new Proxy({}, {get:(_t,key)=>key==='CATEGORIES'?['otros']:key==='creditTypes'?{personal:{}}:key==='minor'?value=>Number(value)*100:()=>{throw new Error('Unexpected service call');}});
    const context=vm.createContext({module:{exports:{}},require:id=>{
      if(id==='express')return {Router:()=>router};
      if(id==='zod')return {z};
      if(id.endsWith('/validators'))return validators;
      if(id.endsWith('/http'))return require('../backend/src/utils/http');
      if(id.includes('/middleware/'))return new Proxy({}, {get:()=>()=>()=>{}});
      if(id==='crypto')return require('node:crypto');
      return service;
    }});
    vm.runInContext(fs.readFileSync('backend/src/routes/'+file,'utf8'),context,{filename:file});
    const selected=routes.find(r=>r.method==='post'&&r.args[0]===route);
    assert.ok(selected,`${file} POST ${route}`);
    let error;
    await selected.args.at(-1)({body,params:{id:crypto.randomUUID()},customer:{},user:{business_id:'qa',id:'qa'}},{set(){return this;},status(){return this;},json(){}},e=>{error=e;});
    assert.ok(error, file);
    assert.equal(error.status,400,file+': '+error.message);
    assert.match(error.message,expected,file);
  }
});

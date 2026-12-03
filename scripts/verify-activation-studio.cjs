const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || '../../points-visual-tools/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'docs/qa/activation-studio-20261203'); fs.mkdirSync(out, {recursive:true});
const server = http.createServer((req,res) => {
  let pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/') pathname='/qori-web/index.html';
  if(pathname.endsWith('/')) pathname+='index.html';
  if(pathname.startsWith('/cotizacion/')) pathname=pathname.replace('/cotizacion/','/quote-public/');
  let file = path.resolve(root, '.'+pathname);
  if(!file.startsWith(root+path.sep)) { res.writeHead(403).end(); return; }
  if(!fs.existsSync(file) && pathname.startsWith('/img/')) file=path.join(root,'qori-web',pathname);
  if(!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json'}[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
let browser;
(async()=>{
  await new Promise(r=>server.listen(3157,'127.0.0.1',r));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[], requests=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('request', r=>{if(r.url().includes('/api/'))requests.push({url:r.url(),method:r.method()});});
  page.on('console',m=>{if(m.type()==='debug'&&m.text().includes('preview')) console.log(m.text());});
  await page.goto('http://127.0.0.1:3157/empresa/?studio=demo');
  await page.waitForTimeout(4500);
  await page.locator('#triviaTitleInput').fill('Juega con Café Aurora');
  await page.locator('#triviaBenefitLabelInput').evaluate(el=>{el.value='Un café de regalo';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.waitForTimeout(400);
  await page.locator('.studio-settings').evaluate(el=>el.scrollTop=0);
  await page.screenshot({path:path.join(out,'desktop.png')});
  const types=await page.locator('[data-studio-card]').evaluateAll(items=>items.map(el=>el.dataset.studioCard));
  const checks=[];
  for(const type of types){
    await page.locator(`[data-studio-card="${type}"]`).click();
    await page.waitForTimeout(600);
    const preview=page.frames().find(f=>f.url().includes('studio=preview'));
    if(process.argv.includes('--thumbnails')) {
      const target=preview.locator(type==='QORI_CHASE'?'#studioChaseCanvas':type==='QORI_SUMMIT'?'.cumbre-screen':await preview.locator('#gameCanvas').count()?'#gameCanvas':'#experienceBody');
      const thumbs=path.join(root,'empresa/img/activation-studio');fs.mkdirSync(thumbs,{recursive:true});
      await target.screenshot({path:path.join(thumbs,type+'.jpg'),type:'jpeg',quality:75});
    }
    checks.push({type,text:(await preview.locator('#experienceBody').innerText()).slice(0,150),screen:await page.locator('[data-studio-screen="game"]').getAttribute('aria-pressed')});
    assert.equal(checks.at(-1).screen,'true',type+' game screen');
    assert.equal(await preview.locator('#experienceStage').isVisible(),true,type+' visible experience');
    assert.ok(!checks.at(-1).text.includes('[object Object]'),type+' readable preview');
  }
  assert.equal(types.length,20);
  await page.locator('[data-studio-card="WHACK_A_MOLE"]').dragTo(page.locator('#studioDropzone'));
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#activationTypeInput').inputValue(),'WHACK_A_MOLE');
  await page.locator('[data-gaming-wizard-step="0"]').click();
  await page.locator('#studioPrimary').fill('#863e61');
  await page.locator('#studioFont').selectOption('Georgia');
  await page.waitForTimeout(400);
  let preview=page.frames().find(f=>f.url().includes('studio=preview'));
  assert.equal(await preview.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--activation-primary').trim()),'#863e61');
  assert.match(await preview.locator('body').evaluate(el=>getComputedStyle(el).fontFamily),/Georgia/);
  await page.locator('[data-gaming-wizard-step="2"]').click();
  await page.locator('[data-activation-form-label]').first().fill('¿Qué café prefieres?');
  await page.waitForTimeout(400);
  assert.match(await preview.locator('#participantForm').innerText(),/Qué café prefieres/);
  await page.locator('[data-gaming-wizard-step="1"]').click();
  await page.locator('#activationCollectParticipantDataInput').uncheck();
  await page.locator('[data-studio-screen="capture"]').click();
  await page.waitForTimeout(400);
  assert.match(await preview.locator('#experienceTitle').innerText(),/Acceso directo/);
  await page.locator('#activationCollectParticipantDataInput').check();
  await page.locator('[data-gaming-wizard-step="3"]').click();
  await page.locator('#minigameDurationInput').fill('75');
  await page.locator('select[data-minigame-config="board_layout"]').selectOption('2x3');
  await page.locator('[data-gaming-wizard-save-draft]').click();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('qori:activation-studio:design:v1')));
  assert.ok(before.fields.some(f=>f.id==='studioPrimary'&&f.value==='#863e61'));
  await page.reload();await page.waitForTimeout(2500);
  assert.equal(await page.locator('#activationTypeInput').inputValue(),'WHACK_A_MOLE');
  assert.equal(await page.locator('#studioPrimary').inputValue(),'#863e61');
  assert.equal(await page.locator('#minigameDurationInput').inputValue(),'75');
  assert.equal(await page.locator('select[data-minigame-config="board_layout"]').inputValue(),'2x3');
  await page.locator('[data-studio-screen="result"]').click();await page.waitForTimeout(400);
  preview=page.frames().find(f=>f.url().includes('studio=preview'));
  assert.match(await preview.locator('#ticketResult').innerText(),/Un café de regalo/);
  await page.locator('[data-studio-screen="game"]').click();await page.waitForTimeout(400);
  await page.locator('.studio-catalog').evaluate(el=>el.scrollTop=0);
  await page.screenshot({path:path.join(out,'desktop.png')});
  const layouts=[];
  for(const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    await page.locator('[data-studio-panel="catalog"]').click();
    await page.locator('#studioSearch').fill('naval');
    assert.equal(await page.locator('[data-studio-card]:visible').count(),1);
    await page.locator('[data-studio-card="BATTLESHIP_COORDS"]').click();await page.waitForTimeout(400);
    assert.equal(await page.locator('.studio-canvas').isVisible(),true);
    await page.screenshot({path:path.join(out,`mobile-${width}.png`)});
    await page.locator('[data-studio-panel="settings"]').click();
    await page.locator('[data-gaming-wizard-step="3"]').click();
    await page.locator('.studio-settings').evaluate(el=>el.scrollTop=el.scrollHeight);
    assert.equal(await page.locator('[data-gaming-wizard-next]').isVisible(),true);
    const layout=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,internal:document.querySelector('.studio-settings').scrollHeight>document.querySelector('.studio-settings').clientHeight,buttonBottom:document.querySelector('[data-gaming-wizard-next]').getBoundingClientRect().bottom,height:innerHeight}));
    assert.equal(layout.overflow,false);assert.ok(layout.internal);assert.ok(layout.buttonBottom<=layout.height);
    layouts.push(layout);
    await page.screenshot({path:path.join(out,`settings-${width}.png`)});
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(300);
  await page.screenshot({path:path.join(out,'mobile.png')});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  const editor=await browser.newPage({viewport:{width:1440,height:960}});
  let published,patched;
  await editor.route('**/api/**',async route=>{
    const req=route.request();
    if(req.method()==='POST'&&req.url().endsWith('/api/business/interactive-activations')) {
      published=req.postDataJSON();
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({activation:{...published,id:'11111111-1111-4111-8111-111111111111',public_url:'http://127.0.0.1:3157/activacion/test-contract'}})});
    } else if(req.method()==='PATCH'&&req.url().includes('/api/business/interactive-activations/')) {
      patched=req.postDataJSON();
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({activation:{...patched,id:'11111111-1111-4111-8111-111111111111',public_url:'http://127.0.0.1:3157/activacion/test-contract'}})});
    } else await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({branches:[],channels:[],assets:[],activations:[],trivias:[]})});
  });
  await editor.goto('http://127.0.0.1:3157/empresa/');await editor.waitForTimeout(1500);
  await editor.evaluate(()=>{
    session={token:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.test',user:{id:'22222222-2222-4222-8222-222222222222',business_id:'33333333-3333-4333-8333-333333333333',role:'BUSINESS_OWNER'}};
    ensureGamingCenterUx();openGamingActivationBuilderModal();
  });
  await editor.locator('[data-studio-card="WHACK_A_MOLE"]').click();
  await editor.locator('[data-gaming-wizard-step="0"]').click();
  await editor.locator('#triviaTitleInput').fill('Prueba contractual del estudio');
  await editor.locator('#studioPrimary').fill('#123456');
  await editor.locator('[data-gaming-wizard-step="1"]').click();
  await editor.locator('#triviaBenefitLabelInput').fill('Café de cortesía');
  await editor.locator('#triviaBenefitAmountInput').fill('10');
  await editor.locator('#activationCollectParticipantDataInput').uncheck();
  await editor.locator('[data-gaming-wizard-step="4"]').click();
  await editor.locator('[data-gaming-wizard-next]').click();
  await editor.waitForTimeout(1200);
  assert.ok(published,'Publishing should reach the canonical API: '+await editor.locator('#triviaLauncherMessage').innerText());
  assert.equal(published.visual_config.appearance.primary,'#123456');
  assert.equal(published.visual_config.builder_draft.version,1);
  assert.equal(published.activation_type,'WHACK_A_MOLE');
  const {interactiveActivationCreateSchema}=require(path.join(root,'backend/src/utils/validators'));
  assert.equal(interactiveActivationCreateSchema.safeParse(published).success,true,JSON.stringify(interactiveActivationCreateSchema.safeParse(published).error));
  await editor.evaluate(async activation=>{
    state.triviaLaunchers=[{...activation,id:'11111111-1111-4111-8111-111111111111',status:'paused'}];
    await editInteractiveActivation('11111111-1111-4111-8111-111111111111');
  },published);
  await editor.locator('#studioPrimary').fill('#345678');
  await editor.locator('[data-gaming-wizard-step="4"]').click();
  await editor.locator('[data-gaming-wizard-next]').click();await editor.waitForTimeout(600);
  assert.ok(patched,'Editing must update the same activation');assert.equal(patched.status,'paused');assert.equal(patched.visual_config.appearance.primary,'#345678');
  const landing=await browser.newPage({viewport:{width:390,height:844}});
  let participants=0;
  await landing.route('**/api/public/activations/**',async route=>{
    if(route.request().method()==='POST'){participants++;await route.fulfill({json:{participant:{id:'test'},game_session_token:'test-local'}});}
    else await route.fulfill({json:{activation:{...published,public_slug:'test-local',active:true,business:{name:'Negocio de prueba'}}}});
  });
  await landing.goto('http://127.0.0.1:3157/activacion/index.html');await landing.waitForTimeout(500);
  assert.equal(participants,0);assert.equal(await landing.locator('#activationWelcome').isVisible(),true);
  assert.equal(await landing.locator('.activation-head').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(18, 52, 86)');
  await landing.locator('#activationWelcome button').click();await landing.waitForTimeout(400);
  assert.equal(participants,1);assert.equal(await landing.locator('#experienceStage').isVisible(),true);
  const evidence={catalog:checks,layouts,errors,requests,draftRestored:true,dragAndDrop:true,appearanceUpdated:true,captureUpdated:true,publishingContract:true,editingPreservesStatus:true,publicLandingAppearance:true};
  fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify(evidence,null,2));
  console.log(JSON.stringify({passed:true,catalog:checks.length,layouts,errors,apiRequests:requests.length,publishingContract:true}));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});

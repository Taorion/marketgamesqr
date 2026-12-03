const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('../../points-visual-tools/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/activation-studio-20261203');
const server=http.createServer((req,res)=>{
 let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname); if(url.endsWith('/'))url+='index.html';
 if(url.startsWith('/cotizacion/'))url=url.replace('/cotizacion/','/quote-public/');
 let file=path.resolve(root,'.'+url);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(!fs.existsSync(file)&&url.startsWith('/img/'))file=path.join(root,'qori-web',url);
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
let browser;
(async()=>{
 await new Promise(r=>server.listen(3158,'127.0.0.1',r));browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:3158/empresa/?studio=demo');
 await page.locator('[data-studio-card="WHACK_A_MOLE"]').waitFor();
 if(process.argv.includes('--portal'))await page.evaluate(()=>document.body.dataset.currentView='strategic-qr');
 const types=await page.locator('[data-studio-card]').evaluateAll(es=>es.map(e=>e.dataset.studioCard));
 assert.equal(types.length,20);
 for(const width of [1440,1024,390,320]){
  await page.setViewportSize({width,height:960});
  for(const type of types){
   if(width<=860)await page.locator('[data-studio-panel="catalog"]').click();
   await page.locator(`[data-studio-card="${type}"]`).click();
   if(width<=860)await page.locator('[data-studio-panel="settings"]').click();
   for(const step of (type==='WHACK_A_MOLE'?[0,1,2,3,4]:[3])){
    await page.locator(`[data-gaming-wizard-step="${step}"]`).click();
    await page.waitForTimeout(180);
    await page.locator('.studio-settings').evaluate(e=>e.scrollTop=0);
    const layout=await page.locator('.studio-settings').evaluate(panel=>{
     const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
     const box=panel.getBoundingClientRect();
     const heads=[...panel.querySelectorAll('.activation-config-head')].filter(visible).map(e=>({text:e.innerText,width:e.clientWidth,columns:getComputedStyle(e).gridTemplateColumns,parts:[...e.children].map(c=>({text:c.innerText,width:c.getBoundingClientRect().width,height:c.clientHeight}))}));
     const overflow=[...panel.querySelectorAll('input,select,textarea,button,label,.activation-config-head,.activation-form-field-row,.connector-pair-row,.order-step-row')].filter(visible).filter(e=>{const r=e.getBoundingClientRect();return r.right>box.right+2||r.left<box.left-2;}).map(e=>({tag:e.tagName,id:e.id,class:e.className,text:e.textContent.slice(0,60)}));
     const incorrectlyVisible=[...panel.querySelectorAll('.hidden,[hidden],.is-gaming-wizard-hidden')].filter(visible).map(e=>({id:e.id,class:e.className}));
     return {heads,overflow,incorrectlyVisible,scrollWidth:panel.scrollWidth,clientWidth:panel.clientWidth};
    });checks.push({width,type,step,...layout});
    if(type==='WHACK_A_MOLE'&&[0,2,3].includes(step)||width===1440&&['CONNECTORS','ORDER_OPTIONS','ROULETTE_SPIN','QORI_SUMMIT'].includes(type))await page.screenshot({path:path.join(out,`layout-${width}-${type}-${step}${process.argv.includes('--before')?'-before':''}.png`)});
   }
  }
 }
 fs.writeFileSync(path.join(out,'layout-checks'+(process.argv.includes('--before')?'-before':process.argv.includes('--portal')?'-portal':'-demo')+'.json'),JSON.stringify({checks,errors},null,2));
 if(!process.argv.includes('--before')){
  for(const c of checks){assert.deepEqual(c.incorrectlyVisible,[],`${c.type} ${c.width} hidden fields should stay hidden`);assert.deepEqual(c.overflow,[],JSON.stringify({width:c.width,type:c.type,step:c.step,overflow:c.overflow}));assert.ok(c.scrollWidth<=c.clientWidth+2,`${c.type} ${c.width} internal overflow`);for(const h of c.heads)for(const p of h.parts)assert.ok(p.width>=h.width*.9,`${c.type} ${c.width} compressed heading: ${p.text}`);}
  assert.deepEqual(errors,[]);
 }
 console.log(JSON.stringify({checks:checks.length,overflows:checks.filter(c=>c.overflow.length).length,errors}));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});

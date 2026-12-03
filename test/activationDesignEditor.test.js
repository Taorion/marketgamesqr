const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const M=require('../activacion/design-model');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('designs reject unsafe images and normalize every editable property',()=>{
 const d=M.normalize({enabled:true,logo:'javascript:alert(1)',theme:{bodySize:2,headingFont:'url(evil)'},pages:{welcome:{height:99999,background:'url(evil)',layers:[{id:'one',type:'text',x:300,y:-20,w:200,h:20,size:999,color:'red;display:none',font:'evil',src:'data:image/svg+xml,<svg onload=alert(1)>'},{id:'one',text:'duplicate'}]}}});
 assert.equal(d.logo,'');assert.equal(d.theme.bodySize,14);assert.equal(d.theme.headingFont,'Inter');assert.equal(d.pages.welcome.height,640);
 const l=d.pages.welcome.layers[0];assert.equal(l.x,0);assert.equal(l.y,0);assert.equal(l.w,100);assert.equal(l.src,'');assert.equal(l.color,'#183653');assert.equal(d.pages.welcome.layers.length,1);
 for(const url of ['javascript:evil()','data:text/html,hi','//untrusted.test/x','https://user:pass@host.test/x','/\\evil'])assert.equal(M.image(url),'');
 assert.equal(M.image('https://images.example.test/logo.png'),'https://images.example.test/logo.png');
});
test('templates cover all four screens and copies never share mutable layers',()=>{
 for(const template of M.templates){const doc=M.create(template.id);assert.equal(Object.keys(doc.pages).length,4);for(const page of Object.values(doc.pages))assert.ok(page.layers.some(l=>l.type==='logo'));doc.pages.welcome.layers[0].text='Independent';assert.notEqual(doc.pages.capture.layers[0].text,'Independent');assert.deepEqual(M.normalize(JSON.parse(JSON.stringify(doc))),doc);}
});
test('public renderer displays a stored logo, text and typography without interpreting markup',()=>{
 const dom=new JSDOM('<div class="activation-card"><header class="activation-head"></header></div>',{runScripts:'outside-only',url:'https://example.test/activacion/test'});
 dom.window.eval(read('activacion/design-model.js'));dom.window.eval(read('activacion/design-renderer.js'));
 const design=M.create();design.logo='data:image/png;base64,AAAA';design.pages.welcome.layers.find(l=>l.id==='title').font='Georgia';
 dom.window.QoriActivationDesign.apply({title:'<img src=x onerror=alert(1)>',business:{name:'Marca'},visual_config:{design}});
 assert.equal(dom.window.document.querySelector('[data-design-layer=logo] img').src,design.logo);
 assert.equal(dom.window.document.querySelector('[data-design-layer=title]').textContent,'<img src=x onerror=alert(1)>');
 assert.equal(dom.window.document.querySelector('[data-design-layer=title] img'),null);
 assert.match(dom.window.document.querySelector('[data-design-layer=title]').style.fontFamily,/Georgia/);
 dom.window.QoriActivationDesign.screen('result');assert.equal(dom.window.document.querySelector('[data-design-layer=title]').textContent,'Tu beneficio');
 dom.window.QoriActivationDesign.apply({visual_config:{}});assert.equal(dom.window.document.getElementById('activationDesignSurface'),null);assert.equal(dom.window.document.body.classList.contains('has-activation-design'),false);
});
test('private drafts restore the design while public data excludes builder answers',()=>{
 const source=read('backend/src/services/interactiveActivationService.js');const start=source.indexOf('function publicActivation('),end=source.indexOf('\nfunction redactScratchRewardConfig',start);
 const scope={mapActivation:row=>({...row}),brandStyle:()=>({}),invitationPolicy:{publicInteraction:(_,config)=>config},mapScoreRule:r=>r,mapTouchZone:z=>z};vm.createContext(scope);vm.runInContext(source.slice(start,end),scope);
 const design=M.create('noir'),row={status:'active',activation_type:'TRIVIA_QUIZ',visual_config:{design,builder_draft:{design,fields:[{value:'PRIVATE CORRECT ANSWER'}]}}};
 const result=scope.publicActivation(row);assert.deepEqual(result.visual_config.design,design);assert.equal(result.visual_config.builder_draft,undefined);
 const app=read('empresa/js/app.js');assert.match(app,/design: window\.QoriDesignEditor\?\.get\(\)/);assert.match(app,/QoriDesignEditor\?\.restore\(snapshot.design\)/);
});
test('an old preview response cannot undo the screen the editor just requested',()=>{
 const source=read('empresa/js/activation-visual-studio.js'),start=source.indexOf("if (event.data?.source === 'qori-studio-preview-screen') {"),end=source.indexOf('\n    });',start);
 const c={previewRevision:7,screen:'game',event:{data:{source:'qori-studio-preview-screen',revision:6,screen:'welcome'}},window:{},modal:{querySelectorAll:()=>[]}};
 vm.createContext(c);vm.runInContext('function receive(){'+source.slice(start,end)+'}',c);
 c.receive();assert.equal(c.screen,'game');c.event.data.revision=7;c.event.data.screen='capture';c.receive();assert.equal(c.screen,'capture');
});

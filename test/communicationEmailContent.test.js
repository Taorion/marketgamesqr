const {test}=require('node:test');const assert=require('node:assert/strict');const cheerio=require('cheerio');
const {compileEmailContent,normalizeCommunicationEmail,safeUrl}=require('../backend/src/services/communicationEmailContent');
const content=(html,css='')=>({version:1,mode:'html',html,css,preheader:'Una novedad para ti',action_label:'Ver catálogo'});
test('legacy plain messages gain clickable URLs without treating markup as HTML',()=>{
 const result=compileEmailContent(null,'Visita https://example.com/producto?a=1&b=2.\nEscribe a hola@example.com\n<strong>Texto</strong>');const $=cheerio.load(result.html);
 assert.equal($('a').length,2);assert.equal($('a').first().attr('href'),'https://example.com/producto?a=1&b=2');assert.equal($('strong').length,0);assert.match(result.text,/<strong>Texto<\/strong>/);
});
test('formatted links retain custom labels, query parameters and plain-text destinations',()=>{
 const result=compileEmailContent(content('<h2>Hola</h2><p><strong>Oferta</strong> <a href="https://example.com/?a=1&amp;b=2">Ver mi catálogo</a></p>'));
 const $=cheerio.load(result.html);assert.equal($('a').text(),'Ver mi catálogo');assert.equal($('a').attr('href'),'https://example.com/?a=1&b=2');assert.equal($('strong').text(),'Oferta');assert.match(result.text,/Ver mi catálogo.*https:\/\/example.com/);
});
test('CSS and Quill formatting become email-compatible inline styles',()=>{
 const result=compileEmailContent(content('<h2 class="offer">Oferta</h2><p class="ql-align-center ql-size-large">Centrada</p><table><tr><td>Una celda</td></tr></table>','.offer{color:#1256ed;padding:12px} td{background-color:#eeeeee}'));
 const $=cheerio.load(result.html);assert.match($('h2').attr('style'),/color:#1256ed/);assert.match($('p').attr('style'),/text-align:center/);assert.match($('p').attr('style'),/font-size:24px/);assert.match($('td').attr('style'),/background-color:#eeeeee/);assert.equal($('style').length,0);
});
test('HTML documents preserve body content and inline embedded CSS',()=>{
 const result=compileEmailContent(content('<html><head><style>.offer{color:red}</style></head><body><p class="offer">Oferta</p></body></html>'));assert.match(result.html,/color:red/);assert.match(result.text,/Oferta/);
});
test('personalized values cannot inject HTML, links, styles or scripts',()=>{
 const result=compileEmailContent(content('<p>Hola {{nombre}} / {{contacto}}</p><a href="https://example.com/?name={{nombre}}">Ver</a>'),'',{first_name:'<img src=x onerror=alert(1)>',name:'" onclick="alert(1)'});
 const $=cheerio.load(result.html);assert.equal($('img,script').length,0);assert.equal($('[onclick],[onerror]').length,0);assert.match(result.text,/<img/);
});
test('untrusted exports cannot introduce executable markup or CSS',()=>{
 const html='<script>alert(1)</script><iframe src="https://example.com"></iframe><form action="https://example.com"><input></form><img src="javascript:alert(1)" onerror="alert(1)"><a href="java&#x73;cript:alert(1)">Mal enlace</a><svg onload="alert(1)"></svg><p style="position:fixed;background-image:url(https://tracker.example);color:red">Seguro</p>';
 const result=compileEmailContent(content(html));const $=cheerio.load(result.html);assert.equal($('script,iframe,form,input,svg,[onerror],[onload]').length,0);assert.ok(!$('a').attr('href'));assert.doesNotMatch(result.html,/position:|background-image|javascript:/);
 assert.throws(()=>compileEmailContent(content('<p>Hola</p>','@import "https://example.com/x.css";')),/estilos locales/);
});
test('nested custom links are not linkified twice and naked URLs become links',()=>{
 const result=compileEmailContent(content('<a href="https://example.com"><strong>https://example.com</strong></a><p>www.example.org y https://example.net.</p>'));const $=cheerio.load(result.html);assert.equal($('a').length,3);assert.equal($('a a').length,0);
});
test('saving derives the legacy plain body from sanitized design and enforces limits',()=>{
 const result=normalizeCommunicationEmail({email_body:'stale',metadata:{other:'kept',email_content:content('<p>Hola <b>Ana</b></p>')}});assert.equal(result.email_body,'Hola Ana');assert.equal(result.metadata.other,'kept');assert.throws(()=>normalizeCommunicationEmail({metadata:{email_content:content('<script>x</script>')}}),/Escribe el contenido/);
 assert.throws(()=>compileEmailContent(content('a'.repeat(100001))),/100.000/);assert.equal(safeUrl('https://marketgamesqr.com/paquetes/'),'https://gosqori.com/paquetes/');assert.equal(safeUrl('javascript:alert(1)'),'');
});
test('actual delivery markup includes formatted content, custom button, preheader and unsubscribe',()=>{
 const {buildEmailMarkup}=require('../backend/src/services/businessCommunicationService');
 const html=buildEmailMarkup({title:'Hola Ana',emailContent:content('<p><b>Hola {{nombre}}</b>. <a href="https://example.com/catalogo">Descubre más</a></p>'),contact:{name:'Ana Pérez'},actionUrl:'https://example.com/oferta',unsubscribeUrl:'https://gosqori.com/unsubscribe/test',brandName:'Negocio de prueba'});
 const $=cheerio.load(html);assert.equal($('b').text(),'Hola Ana');assert.ok($('a').toArray().some(el=>$(el).text().includes('Ver catálogo')));assert.ok($('a[href="https://gosqori.com/unsubscribe/test"]').length);assert.match(html,/Una novedad para ti/);
});

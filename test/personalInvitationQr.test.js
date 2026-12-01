const {test}=require('node:test'),assert=require('node:assert/strict'),sharp=require('sharp'),jsQR=require('jsqr');
const {invitationQrImage}=require('../backend/src/services/personalInvitationService');
test('uploaded portrait artwork keeps its ratio and all pixels outside its QR window',async()=>{
 const frame=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1035" height="1350"><rect width="1035" height="1350" fill="white"/><rect x="0" y="0" width="1035" height="480" fill="#063571"/><rect x="0" y="1020" width="1035" height="330" fill="#10bfd4"/><text x="80" y="200" font-size="60" fill="white">MARCA Y TITULO EXISTENTES</text></svg>')).png().toBuffer();
 const url='https://gosqori.com/invitacion/'+'x'.repeat(43),result=await invitationQrImage({url,settings:{ticket_frame_data_url:'data:image/png;base64,'+frame.toString('base64'),logo_data_url:'data:image/png;base64,'+frame.toString('base64')}});
 const output=Buffer.from(result.split(',')[1],'base64'),m=await sharp(output).metadata();assert.equal(m.width,1035);assert.equal(m.height,1350);
 for(const area of [{left:0,top:0,width:1035,height:500},{left:0,top:1000,width:1035,height:350}])assert.deepEqual(await sharp(output).extract(area).raw().toBuffer(),await sharp(frame).extract(area).raw().toBuffer(),'Brand artwork must not be overlaid with additional logos, borders or text');
 const {data,info}=await sharp(output).ensureAlpha().raw().toBuffer({resolveWithObject:true});assert.equal(jsQR(new Uint8ClampedArray(data),info.width,info.height).data,url);
});

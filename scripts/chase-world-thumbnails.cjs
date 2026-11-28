// Regenerate the atlas from the actual game renderer; no external image service.
// Optional QA dependency: npm install --prefix tmp/chase-art-tools @napi-rs/canvas@1.2.1
const fs=require('node:fs'),path=require('node:path');
const {fixture}=require('../test/helpers/chaseArtFixture');
const C=require('../activacion/policias-core');
const out=path.join(__dirname,'../activacion/chase-worlds');fs.mkdirSync(out,{recursive:true});
const f=fixture({width:600,height:388,reduced:true});
for(const world of C.WORLDS){f.view.draw({scenario_id:world.id,players:[]},null,6100,true);fs.writeFileSync(path.join(out,world.id+'.webp'),f.canvas.toBuffer('image/webp',82));}
console.log('20 thumbnails generated from the game renderer.');

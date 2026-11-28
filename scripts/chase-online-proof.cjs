// Native renderer evidence. These images are not browser screenshots.
const fs=require('node:fs'),path=require('node:path'),C=require('../activacion/policias-core'),{fixture}=require('../test/helpers/chaseArtFixture');
const folder=path.resolve(__dirname,'../docs/qa/policias-online');fs.mkdirSync(folder,{recursive:true});
for(const [name,width,height]of [['desktop',1280,720],['mobile',390,520]]){
 const f=fixture({width,height,reduced:true});C.place(f.state);f.state.players.forEach(p=>{p.captured=false;p.moving=false;});Object.assign(f.state.players[0],{x:36,y:20,z:0});Object.assign(f.state.players[1],{x:35.5,y:19.5,z:0});
 f.view.draw(f.state,'0',6240);fs.writeFileSync(path.join(folder,name+'-wide-camera.png'),f.canvas.toBuffer('image/png'));
 if(name==='desktop'){f.view.draw({...f.state,spectator:true,camera_target:''},null,6240);fs.writeFileSync(path.join(folder,'spectator-overview.png'),f.canvas.toBuffer('image/png'));}
}
console.log('Three native renderer images saved. Browser visual QA is separate.');

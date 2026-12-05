const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{buildChaterVentShaft}=require('../app/chater-vent-shafts.ts');
let roofSamples=0,ventContacts=0;
for(const id of [97646,97654]){
 const model=buildChaterVentShaft(id);model.updateMatrixWorld(true);
 const h=id===97654?20.465:14.665,fall=id===97654?1:.9,sign=id===97654?1:-1,y=x=>h-fall*(.5+sign*x/11.1),ray=new T.Raycaster();
 // Test actual upward roof faces: the inset finish and both continuous coping
 // edges must follow one plane, with opposing slopes and closed corners.
 for(let x=-5;x<=5;x+=.5)for(const z of [0,-2.23,2.23]){
  ray.set(new T.Vector3(x,h+2,z),new T.Vector3(0,-1,0));const hit=ray.intersectObject(model,true)[0];assert(hit);
  const expected=y(x)-(z===0?.148:0);assert(Math.abs(hit.point.y-expected)<.001,JSON.stringify({id,x,z,expected,actual:hit.point.y}));roofSamples++;
 }
 model.traverse(o=>{
  if(!o.isMesh)return;const p=o.geometry.attributes.position;
  if(o.material.name==='Chater_shaft_vertical_vent_blades')for(let i=0;i<p.count;i++){
   const height=p.getY(i),wall=h-(id===97654?3.55:3.05);
   // Each vent cap is cut to the underside, rather than protruding through it.
   if(height>wall+1.6){assert(Math.abs(height-(y(p.getX(i))-.24))<.001);ventContacts++;}
  }
 });
 const bounds=new T.Box3().setFromObject(model);assert(Math.abs(bounds.max.y-h)<.001);assert(Math.abs(bounds.min.y)<.000001);
 model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
}
console.log(JSON.stringify({opposingShaftRoofs:'passed',roofSamples,ventContacts}));

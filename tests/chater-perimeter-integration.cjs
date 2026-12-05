const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createChaterGarden,chaterWorld}=require('../app/chater-garden.ts'),{perimeterSection,perimeterLength,perimeterDeck}=require('../app/chater-perimeter.ts'),{murrayDeck}=require('../app/chater-murray.ts');
const garden=createChaterGarden(()=>4.035);garden.root.updateMatrixWorld(true);
const failures=[],counts={height:0,walk:0,visible:0};
const {createRenderedRoadSurface}=require('../app/road-surface.ts'),layers=[];
garden.root.traverse(o=>{
 if(!(o instanceof T.Mesh)||!['Chater_warm_granite_paths','Chater_Murray_stone_deck'].includes(o.name))return;
 const a=o.geometry.attributes.position,data=[];
 for(let i=0;i<a.count;i+=3){const p=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(a,i+k).applyMatrix4(o.matrixWorld)),normal=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));if(normal.y>.00001)data.push(...p.flatMap(v=>v.toArray()));}
 layers.push({name:'deck',p:data});
});
const rendered=createRenderedRoadSurface(layers,4,['deck']);
function sample(u,v,expected,reference,section){
 const[x,z]=chaterWorld(u,v),actual=garden.height(x,z,reference);
 counts.height++;if(actual===undefined||Math.abs(actual-expected)>.025)failures.push({section,kind:'height',u,v,expected,actual,reference});
 counts.walk++;if(!garden.canWalk(x,z,expected+.85))failures.push({section,kind:'blocked',u,v,expected});
 const visible=rendered.height(x,z,expected);
 counts.visible++;if(visible===undefined||Math.abs(visible-expected)>.04)failures.push({section,kind:'mesh',u,v,expected,actual:visible});
}
// Follow both directions and the usable middle of the curved staircase. Pass
// previous feet height into ground queries, and feet + .85 into collision.
for(const direction of [1,-1])for(const offset of [-.4,0,.4]){
 let previous=direction===1?12.25:5.65;
 const n=Math.ceil(perimeterLength/.27);
 for(let i=0;i<=n;i++){
  const s=direction===1?perimeterLength*i/n:perimeterLength*(1-i/n),p=perimeterSection(s),y=perimeterDeck(s),u=p.u+(p.outer[0]-p.u)*offset,v=p.v+(p.outer[1]-p.v)*offset;
  sample(u,v,y,previous,'perimeter '+direction+' / '+offset);previous=y;
 }
}
// Close the loop through the existing east gallery and northern colonnade.
for(let v=40.96;v>=-37.59;v-=.21){const u=v>37?46+(40.96-v)/3.96*1.5:47.5;sample(u,v,murrayDeck(v),murrayDeck(v+.21),'Murray return');}
for(let v=-37.59;v>=-39.6;v-=.19)sample(47.5,v,12.25,12.25,'north-east joint');
for(let u=47.5;u>=-69.98;u-=.23)sample(u,-39.6,12.25,12.25,'north return');
let entranceChecks=0;
function groundEntry(u,v,section){const[x,z]=chaterWorld(u,v),y=garden.height(x,z,5.65);entranceChecks++;if(y===undefined||y>6.3||!garden.canWalk(x,z,y+.85))failures.push({section,kind:'ground entrance',u,v,height:y});}
for(const v of [27.5,31.5,35])for(let u=-73;u<=-61.7;u+=.18)groundEntry(u,v,'court underpass');
for(const u of [-48,-31.5])for(let v=-47.6;v<=-37.8;v+=.17)groundEntry(u,v,'north entrance');
for(let v=54.5;v<=63.5;v+=.17)groundEntry(-30.4,v,'south ramp underpass');
console.log(JSON.stringify({counts,entranceChecks,failures:failures.slice(0,24),failureCount:failures.length}));
assert.equal(failures.length,0,'Full garden perimeter integration failed');

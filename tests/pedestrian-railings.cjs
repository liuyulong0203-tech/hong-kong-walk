const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{planPedestrianRailings}=require('../app/pedestrian-railing-layout.ts'),{createPedestrianRailings}=require('../app/pedestrian-railings.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts');
const flat=()=>2,rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const street=()=>({crossings:[],stops:[],grates:[],trees:[],shrubs:[],poles:[],beacons:[],wireSpans:[],crossingBases:[],grassFiles:[],grassArea:0,streetTreeCount:0});
function triangles(polygon,ground=flat,lift=.17){const p=[];for(let i=1;i<polygon.length-1;i++)for(const q of [polygon[0],polygon[i],polygon[i+1]])p.push(q[0],ground(...q)+lift,q[1]);return p;}
const layer=(name,polygons,ground=flat)=>({name,p:new Float32Array(polygons.flatMap(p=>triangles(p,ground)))});
function fixture({ground=flat,width=8,pavement=4,length=300,z=0}={}){
  const environment={n:2,step:1000,heights:[2,2,2,2],land:[[rect(-500,-500,500,500)]],roads:[{t:'Main Road',width:8,p:[[-length/2,ground(-length/2,z),z],[length/2,ground(length/2,z),z]]}]};
  return {environment,ground,layers:[layer('asphalt',[rect(-length/2,z-width/2,length/2,z+width/2)],ground),layer('sidewalk',[rect(-length/2,z-width/2-pavement,length/2,z-width/2),rect(-length/2,z+width/2,length/2,z+width/2+pavement)],ground)],street:street(),junctions:{junctions:[]}};
}
const checks={surfaceSamples:0,collisionSamples:0,scenarios:[]};
function validate(options,result,label){
  const asphalt=createRenderedRoadSurface(options.layers),pavement=createRenderedRoadSurface(options.layers,25,['sidewalk']);
  for(const placement of result.placements){
    assert([placement.a,placement.b].every(p=>p.length===3&&p.every(Number.isFinite)),label+' finite placement');
    const dx=placement.b[0]-placement.a[0],dz=placement.b[2]-placement.a[2],length=Math.hypot(dx,dz);assert(length>.3&&length<2.3,label+' uses short panels');assert([-1,1].includes(placement.side));assert(Number.isInteger(placement.roadId)&&Number.isInteger(placement.run));
    for(const t of [0,.25,.5,.75,1]){const p=mix(placement.a,placement.b,t),h=pavement.height(p[0],p[2],p[1]);assert(h!==undefined,label+' stays on rendered pavement');assert.equal(asphalt.height(p[0],p[2],p[1]),undefined,label+' never enters rendered asphalt');assert(Math.abs(h-p[1])<.045,label+' feet follow actual pavement without floating');checks.surfaceSamples++;}
  }
  checks.scenarios.push({label,panels:result.placements.length});
}
const basicOptions=fixture(),basic=planPedestrianRailings(basicOptions);validate(basicOptions,basic,'straight');assert(basic.placements.length>120,'a clear straight road has both sides of railings');
assert.deepEqual(planPedestrianRailings(basicOptions).placements,basic.placements,'planning is deterministic');
const runGroups=new Map();for(const p of basic.placements){const key=p.side+'/'+p.run;let group=runGroups.get(key);if(!group)runGroups.set(key,group=[]);group.push(p);}
for(const group of runGroups.values()){const xs=group.flatMap(p=>[p.a[0],p.b[0]]);assert(Math.max(...xs)-Math.min(...xs)<=12.1,'continuous railing runs are limited to twelve metres');}
const positive=Array.from(runGroups.values()).filter(g=>g[0].side===1).map(g=>({min:Math.min(...g.flatMap(p=>[p.a[0],p.b[0]])),max:Math.max(...g.flatMap(p=>[p.a[0],p.b[0]]))})).sort((a,b)=>a.min-b.min);
assert(positive.length>10);let periodicGaps=0;for(let i=1;i<positive.length;i++){const gap=positive[i].min-positive[i-1].max;assert(gap>=2.85,'each run leaves a real walking gap');if(gap<3.25)periodicGaps++;}assert(periodicGaps>8,'regular three-metre gaps remain visible');

const zebraOptions=fixture();zebraOptions.street.crossings.push({kind:'zebra',p:triangles(rect(-3,-7,3,7)).reduce((points,_,i,a)=>i%3===0?(points.push(a.slice(i,i+3)),points):points,[])});
const zebra=planPedestrianRailings(zebraOptions);validate(zebraOptions,zebra,'midblock zebra');assert(zebra.placements.length<basic.placements.length&&zebra.placements.length>basic.placements.length*.7);
for(const p of zebra.placements)for(const t of [0,.5,1])assert(Math.abs(mix(p.a,p.b,t)[0])>=5-1e-5,'the full zebra plus its approaches stay unobstructed');
function intersection(kind){const options=fixture();const from=kind==='X'?-100:0;
  options.environment.roads.push({t:'Secondary Road',width:8,p:[[0,2,from],[0,2,100]]});
  options.layers.push(layer('asphalt',[rect(-4,from,4,100)]),layer('sidewalk',[rect(-8,from,-4,100),rect(4,from,8,100)]));
  const directions=[[1,0],[-1,0],[0,1],...(kind==='X'?[[0,-1]]:[])];
  options.junctions.junctions.push({id:1,center:[0,2,0],signal:true,arms:directions.map(out=>({point:[out[0]*12,2,out[1]*12],out,width:8,name:'junction',type:'Main'}))});return options;
}
for(const kind of ['X','T']){const options=intersection(kind),result=planPedestrianRailings(options);validate(options,result,kind+' junction');assert(result.placements.length>60);
  for(const p of result.placements)for(const t of [0,.5,1]){const q=mix(p.a,p.b,t);assert(Math.hypot(q[0],q[2])>=15-1e-5,'intersection turning area stays open');for(const a of options.junctions.junctions[0].arms){const dx=q[0]-a.point[0],dz=q[2]-a.point[2];assert(!(Math.abs(dx*a.out[0]+dz*a.out[1])<3.8&&Math.abs(dx*a.out[1]-dz*a.out[0])<6.5),'junction crossing approach stays open');}}
}

const stopOptions=fixture();stopOptions.street.stops=[[45,2.17,4.5,0,1]];stopOptions.street.grates=[[-45,2.17,4.5,0,1]];
const stopped=planPedestrianRailings(stopOptions);validate(stopOptions,stopped,'bus stop and tree pit');assert(stopped.placements.length<basic.placements.length);
for(const p of stopped.placements)for(const t of [0,.5,1]){const q=mix(p.a,p.b,t);assert(Math.hypot(q[0]-45,q[2]-4.5)>=8-1e-5,'bus boarding area is open');assert(Math.hypot(q[0]+45,q[2]-4.5)>=.9-1e-5,'no posts in tree pits');}
let blockedChecks=0;const blockedOptions=fixture();blockedOptions.blocked=(x,y,z)=>{blockedChecks++;assert(y>2.5&&y<3.1,'building checks occur above pavement');return x>65&&x<88&&z>0;};
const obstructed=planPedestrianRailings(blockedOptions);validate(blockedOptions,obstructed,'building obstruction');assert(blockedChecks>0&&obstructed.placements.length<basic.placements.length);
for(const p of obstructed.placements)for(const t of [0,.5,1]){const q=mix(p.a,p.b,t);assert(!(q[0]>65&&q[0]<88&&q[2]>0));}

const wideOptions=fixture({width:12}),wide=planPedestrianRailings(wideOptions);validate(wideOptions,wide,'rendered road wider than metadata');assert(wide.placements.length>50);for(const p of wide.placements)assert(Math.min(Math.abs(p.a[2]),Math.abs(p.b[2]))>6.2,'find the real asphalt edge, not width/2 metadata');
const narrowOptions=fixture({pavement:.95});assert.equal(planPedestrianRailings(narrowOptions).placements.length,0,'narrow sidewalk cannot lose its walking clearance');
const missingOptions=fixture();missingOptions.layers=missingOptions.layers.filter(l=>l.name==='asphalt');assert.equal(planPedestrianRailings(missingOptions).placements.length,0,'grass is not assumed to be sidewalk');
const islandOptions=fixture();islandOptions.environment.roads.push({t:'Main Road',width:8,p:[[-150,2,10],[150,2,10]]});islandOptions.layers=[layer('asphalt',[rect(-150,-4,150,4),rect(-150,6,150,14)]),layer('sidewalk',[rect(-150,-8,150,-4),rect(-150,4,150,6),rect(-150,14,150,18)])];
const island=planPedestrianRailings(islandOptions);validate(islandOptions,island,'narrow central island');assert(island.placements.length>50);assert(island.placements.every(p=>[p.a,p.b].every(q=>q[2]<4||q[2]>6)),'do not fence a narrow traffic island');

const gradedOptions=fixture({ground:(x,z)=>12+.065*x+.018*z}),graded=planPedestrianRailings(gradedOptions);validate(gradedOptions,graded,'sloping street');assert(graded.placements.some(p=>Math.abs(p.a[1]-p.b[1])>.05),'slope is represented in endpoint heights');
assert.equal(planPedestrianRailings(fixture({ground:(x,z)=>80+.35*x})).placements.length,0,'reject steep grades instead of floating or tilted barriers');
const curvedOptions=fixture();const curve=[];for(let i=0;i<=24;i++){const angle=-.7+i*1.4/24;curve.push([100*Math.sin(angle),2,100*Math.cos(angle)]);}curvedOptions.environment.roads[0].p=curve;
const ringBand=(inner,outer)=>{const polys=[];for(let i=1;i<curve.length;i++){const a=-.7+(i-1)*1.4/24,b=-.7+i*1.4/24;polys.push([[inner*Math.sin(a),inner*Math.cos(a)],[outer*Math.sin(a),outer*Math.cos(a)],[outer*Math.sin(b),outer*Math.cos(b)],[inner*Math.sin(b),inner*Math.cos(b)]]);}return polys;};
curvedOptions.layers=[layer('asphalt',ringBand(96,104)),layer('sidewalk',[...ringBand(92,96),...ringBand(104,108)])];const curved=planPedestrianRailings(curvedOptions);validate(curvedOptions,curved,'curved street');assert(curved.placements.length>50);assert(curved.placements.some(p=>Math.abs(p.b[2]-p.a[2])>.3),'curved placements turn with the road');
const approachOptions=fixture();approachOptions.approaches=[{p:[[35,2.17,-12],[35,2.17,12]],width:3}];const approach=planPedestrianRailings(approachOptions);validate(approachOptions,approach,'ground-level footbridge approach');assert(approach.placements.length<basic.placements.length);
for(const p of approach.placements)for(const t of [0,.5,1])assert(Math.abs(mix(p.a,p.b,t)[0]-35)>=3.7-1e-5,'stairs and bridge approaches have a clear entrance');

// A thousand panels in one spatial cell still require one draw per LOD, not
// one draw per post or panel. Verify actual transforms, not renderer counters.
const many=Array.from({length:1000},(_,i)=>{const x=10+(i%40)*2.5,z=10+Math.floor(i/40)*2.5;return {a:[x,2+.03*x,z],b:[x+2,2+.03*(x+2),z],roadId:0,side:1,run:i};});
const rendered=createPedestrianRailings(many),instances=rendered.root.children;assert.equal(instances.length,2);assert(instances.every(m=>m.isInstancedMesh&&m.count===1000));assert.equal(new Set(instances.map(m=>m.material)).size,1);assert.equal(new Set(instances.map(m=>m.geometry)).size,2);
const matrices=instances.map(m=>Array.from(m.instanceMatrix.array)),versions=instances.map(m=>m.instanceMatrix.version),identities=instances.slice(),matrix=new T.Matrix4();
for(const mesh of instances){assert.equal(mesh.instanceMatrix.usage,T.StaticDrawUsage);assert.equal(mesh.castShadow,false);for(let i=0;i<many.length;i+=23){mesh.getMatrixAt(i,matrix);const a=new T.Vector3(0,0,0).applyMatrix4(matrix),b=new T.Vector3(2,0,0).applyMatrix4(matrix),up=new T.Vector3(0,1,0).applyMatrix4(matrix).sub(a);assert(a.distanceTo(new T.Vector3(...many[i].a))<.00002);assert(b.distanceTo(new T.Vector3(...many[i].b))<.00002);assert(up.distanceTo(new T.Vector3(0,1,0))<.000001,'uprights stay vertical on slopes');}}
const sphere=instances[0].boundingSphere,center=sphere.center;
function lod(distance,exporting=false){const view=center.clone();view.z+=sphere.radius+distance;rendered.update(view,exporting);const visible=instances.filter(m=>m.visible);assert(visible.length<=1,'never render both LODs for the same cell');return visible;}
assert.equal(lod(0).length,1);assert(rendered.stats().nearPanels===1000);const nearTriangles=lod(0)[0].geometry.index.count/3;
assert.equal(lod(150).length,1);assert.equal(rendered.stats().farPanels,1000);const farTriangles=lod(150)[0].geometry.index.count/3;assert(farTriangles<nearTriangles*.6,'far representation reduces geometry');
assert.equal(lod(400).length,0);assert.equal(lod(400,true).length,1);assert.equal(rendered.stats().nearPanels,1000,'exporting includes detailed panels');
for(let i=0;i<30;i++)lod(i%2?50:160);assert.deepEqual(rendered.root.children,identities);assert.deepEqual(instances.map(m=>Array.from(m.instanceMatrix.array)),matrices,'LOD never moves or repacks static railings');assert.deepEqual(instances.map(m=>m.instanceMatrix.version),versions,'LOD switches need no GPU matrix uploads');assert.equal(rendered.stats().extraLights,0);
let disposedGeometry=0,disposedMaterial=0;for(const g of new Set(instances.map(m=>m.geometry)))g.addEventListener('dispose',()=>disposedGeometry++);instances[0].material.addEventListener('dispose',()=>disposedMaterial++);rendered.dispose();assert.equal(disposedGeometry,2);assert.equal(disposedMaterial,1);assert.equal(rendered.root.children.length,0);

// Exercise the real guard-cell integration after finish(), including passable
// zebra gaps. Canvas drawing alone is stubbed; collision/layout remain real.
const ctx=new Proxy({measureText:t=>({width:t.length*10}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>k in o?o[k]:()=>{}});global.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
const {createCentralDetail}=require('../app/central-detail.ts');
const detail=createCentralDetail({radius:3000,center:[0,0],bridges:[],sources:[],limitations:[]},zebraOptions.environment,zebraOptions.street,{walks:[]},undefined,{roadLayers:zebraOptions.layers,junctions:zebraOptions.junctions});detail.finish();
assert.equal(detail.stats().pedestrianRailings.panels,zebra.placements.length,'finish installs the actual layout exactly once');
for(const p of zebra.placements.filter((_,i)=>i%7===0)){const q=mix(p.a,p.b,.5);assert.equal(detail.canWalk(q[0],q[2],q[1]+.6),false,'railing is present in guard collision cells');assert.equal(detail.canWalk(q[0],q[2],q[1]+3),true,'ground railing does not block an elevated path');checks.collisionSamples++;}
for(const z of [-4.4,4.4])assert.equal(detail.canWalk(0,z,2.77),true,'zebra entrance stays walkable');
const railingRoots=()=>{const out=[];detail.root.traverse(o=>{if(o.name==='Hong_Kong_segmented_pedestrian_railings')out.push(o);});return out;};assert.equal(railingRoots().length,1);const originalRailing=railingRoots()[0];detail.finish();assert.equal(railingRoots().length,1);assert.strictEqual(railingRoots()[0],originalRailing);assert.equal(detail.stats().pedestrianRailings.panels,zebra.placements.length);detail.dispose();
console.log(JSON.stringify({status:'passed',...checks,periodicGaps,renderer:{instances:many.length,batches:2,visibleDrawsPerCell:1,nearTriangles,farTriangles,staticTransforms:true}}));

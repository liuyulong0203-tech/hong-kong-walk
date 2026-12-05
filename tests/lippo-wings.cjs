const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{lippoWings,lippoWingGeometry,lippoWingPoint,lippoWingProfile}=require('../app/lippo-wings.ts'),{buildLippo,lippoColumnLevelBlocked}=require('../app/lippo-reconstruction.ts');
const key=p=>p.map(v=>Math.round(v*1e4)).join(','),triangleKey=t=>t.map(key).sort().join('|');
const results=[],projections=[],dx=38.29,dz=31.69,distance=Math.hypot(dx,dz),yaw=-.67;
for(const height of [172,186]){
 const modules=lippoWings(height);assert.equal(modules.length,12);assert.deepEqual([...new Set(modules.map(w=>w.stage))],[0,1,2]);
 const allTriangles=new Set();let volume=0,closedEdges=0;
 for(const wing of modules){
  const parts=lippoWingGeometry(wing),edges=new Map();let signedVolume=0,triangles=0;
  for(const g of Object.values(parts)){
   const p=g.attributes.position;
   for(let i=0;i<p.count;i+=3){const t=[0,1,2].map(j=>[p.getX(i+j),p.getY(i+j),p.getZ(i+j)]),id=triangleKey(t);assert(!allTriangles.has(id),'Repeated shell triangle');allTriangles.add(id);triangles++;
    const[a,b,c]=t,A=new T.Vector3(...a),B=new T.Vector3(...b),C=new T.Vector3(...c),normal=B.clone().sub(A).cross(C.clone().sub(A));assert(normal.length()>1e-7,'Zero-area shell face');signedVolume+=A.dot(B.cross(C))/6;
    for(let j=0;j<3;j++){const a=key(t[j]),b=key(t[(j+1)%3]),id=[a,b].sort().join('|'),edge=edges.get(id)||{count:0,balance:0};edge.count++;edge.balance+=a<b?1:-1;edges.set(id,edge);}
   }g.dispose();
  }
  for(const [id,e]of edges){assert.equal(e.count,2,'Open or nonmanifold shell edge '+id);assert.equal(e.balance,0,'Inconsistent face orientation '+id);}assert(signedVolume>1000,'Negative or implausible module volume');volume+=signedVolume;closedEdges+=edges.size;
  assert(wing.y>=25);assert(wing.y+wing.height<=height-17.99);
  // Broad face stays whole. The corner return is absent in its middle and is
  // occupied by each full-depth upper/lower arm; test actual rendered triangles.
  const glass=lippoWingGeometry(wing),group=new T.Group();for(const [kind,g]of Object.entries(glass))group.add(new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide})));group.updateMatrixWorld(true);
  const direction=new T.Vector3(Math.sin(wing.angle),0,Math.cos(wing.angle)).negate(),ray=new T.Raycaster();
  const main=lippoWingPoint(wing,0,wing.height*.5,30);ray.set(new T.Vector3(...main),direction);assert(ray.intersectObject(group,true).length>=2,'Main facade was split into separate bands');
  const profile=[lippoWingProfile.outer[1],lippoWingProfile.outer[2],lippoWingProfile.inner[2],lippoWingProfile.inner[1]],armCenter=[0,1].map(axis=>profile.reduce((n,p)=>n+p[axis],0)/4),point=lippoWingPoint(wing,armCenter[0],0,armCenter[1]);ray.set(new T.Vector3(point[0],wing.y+wing.height+2,point[2]),new T.Vector3(0,-1,0));const hits=ray.intersectObject(group,true);const levels=[...new Set(hits.map(h=>Math.round(h.point.y*1000)))].sort((a,b)=>a-b);assert.equal(levels.length,4,'A C return must expose four distinct cap levels');
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 }
 for(let stage=0;stage<3;stage++){const a=modules.find(w=>w.stage===stage&&w.side===0),b=modules.find(w=>w.stage===stage&&w.side===1);assert(a.y>b.y+b.arm,'Lower arms collide');assert(a.y+a.height-a.arm>b.y+b.height,'Upper arms collide');if(stage<2){const next=modules.find(w=>w.stage===stage+1&&w.side===1);assert(next.y>a.y+a.height,'Adjacent tier bands collide');}}
 const model=buildLippo(height),box=new T.Box3().setFromObject(model),modelTriangles=new Set();let total=0,duplicates=0,meshes=0;
 let projectionMin=Infinity,projectionMax=-Infinity;
 model.traverse(o=>{if(!o.isMesh)return;meshes++;const p=o.geometry.attributes.position;total+=p.count/3;for(let i=0;i<p.count;i+=3){const t=[0,1,2].map(j=>[p.getX(i+j),p.getY(i+j),p.getZ(i+j)]),id=triangleKey(t);if(modelTriangles.has(id))duplicates++;modelTriangles.add(id);for(const v of t){const x=v[0]*Math.cos(yaw)+v[2]*Math.sin(yaw),z=-v[0]*Math.sin(yaw)+v[2]*Math.cos(yaw),d=(x*dx+z*dz)/distance;projectionMin=Math.min(projectionMin,d);projectionMax=Math.max(projectionMax,d);}}});
 projections.push({min:projectionMin,max:projectionMax});
 assert(total<14000,'Tower exceeded geometry budget: '+total);assert(meshes<=10);assert(duplicates===0,'Coincident duplicate render triangles: '+duplicates);assert(box.max.y<=height+.001);assert(box.max.x<25.5&&box.min.x>-25.5&&box.max.z<25.5&&box.min.z>-25.5);
 assert.equal(lippoColumnLevelBlocked(13,16.8,12),true);assert.equal(lippoColumnLevelBlocked(5,17,12),false);
 results.push({height,stages:3,closedModules:modules.length,closedEdges,shellVolume:+volume.toFixed(2),triangles:total,meshes,duplicates,bounds:{min:box.min.toArray(),max:box.max.toArray()}});
}
const minimumTowerGap=distance+projections[1].min-projections[0].max;assert(minimumTowerGap>1.8,'The twin towers overlap or leave insufficient corner clearance');
console.log(JSON.stringify({lippo:results,minimumTowerGap}));

const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{removedTriangleTrees,triangleTrees,removeMarkedTriangleTrees,createChaterTrianglePlanting,northFrontageTree}=require('../app/chater-triangle-planting.ts'),{createStreetscape}=require('../app/streetscape.ts'),{terrainHeight}=require('../app/city-model.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{inFrontageBed,frontageHeight}=require('../app/chater-frontage.ts');
const source=JSON.parse(fs.readFileSync(root+'/public/city/streetscape.json')),environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),ground=(x,z)=>terrainHeight(environment,x,z),data={...source,trees:source.trees.slice(),grates:source.grates.slice()};
const isRemoved=p=>removedTriangleTrees.some(([x,z])=>Math.hypot(p[0]-x,p[2]-z)<.025),removed=removeMarkedTriangleTrees(data);assert.deepEqual(removed,{trees:4,grates:4});
assert.deepEqual(data.trees,source.trees.filter(p=>!isRemoved(p)));assert.deepEqual(data.grates,source.grates.filter(p=>!isRemoved(p)));assert.deepEqual(removeMarkedTriangleTrees(data),{trees:0,grates:0});
const planting=createChaterTrianglePlanting(ground);planting.root.updateMatrixWorld(true);assert.equal(planting.placements.length,5);
const catalogue=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json'));
for(const l of catalogue.layers){const b=fs.readFileSync(root+'/public/city/'+l.file);l.p=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
const paved=createRenderedRoadSurface(catalogue.layers,4,['asphalt','sidewalk','curb']),bridges=JSON.parse(fs.readFileSync(root+'/public/city/central-detail.json')).bridges.filter(b=>b.p.some(p=>p[0]>175&&p[0]<205&&p[2]>619&&p[2]<645));
function distance(x,z,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);}
let projectedGrassVertices=0,bridgeClearVertices=0,triangleCount=0,northTriangles=0,northGroundVertices=0,lowLeafVertices=0,leafMinY=Infinity,lowMinV=Infinity,lowMaxV=-Infinity;
const C=Math.cos(.278),S=Math.sin(.278),local=p=>[(p[0]-206)*C+(p[2]-535)*S,p[1],-(p[0]-206)*S+(p[2]-535)*C];
// Clip complete triangles, including edges spanning the roof height, to the
// conservative solids enclosing the north deck/rails and the glazed link.
function intersectsBox(triangle,lo,hi){let poly=triangle;for(let k=0;k<3;k++)for(const side of[0,1]){
 const sign=side?-1:1,bound=side?hi[k]:lo[k],out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[k]-bound)*sign,db=(b[k]-bound)*sign;if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((x,j)=>x+(b[j]-x)*t));}}poly=out;if(!poly.length)return false;
 }return poly.length>=3;}
planting.root.children.forEach((tree,index)=>tree.traverse(o=>{
 if(!o.isMesh)return;const p=o.geometry.attributes.position,v=new T.Vector3();triangleCount+=p.count/3;
 if(index<4){for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert.equal(paved.height(v.x,v.z,ground(v.x,v.z)),undefined,JSON.stringify({canopyOverPavement:{index,point:v.toArray()}}));projectedGrassVertices++;
  for(const b of bridges)for(let j=1;j<b.p.length;j++)assert(distance(v.x,v.z,b.p[j-1],b.p[j])>b.width/2+.1,JSON.stringify({treeBridgeClash:{index,point:v.toArray()}}));bridgeClearVertices++;
 }}else for(let i=0;i<p.count;i+=3){const triangle=[0,1,2].map(k=>{v.fromBufferAttribute(p,i+k).applyMatrix4(o.matrixWorld);return local(v.toArray());});
  assert(!intersectsBox(triangle,[-70,11.75,-41.78],[49.2,13.5,-37.5]),'The tall tree must stay outside the north slab/rail');
  assert(!intersectsBox(triangle,[42.3,8,-76],[47.8,15.45,-41.4]),'The tall tree must stay outside the glazed bridge below its roof');northTriangles++;
  assert(!intersectsBox(triangle,[42.3,14.8,-41.8],[49.5,15.5,-37.3]),'The tall tree must stay outside the new tapered junction roof');
  for(const[u,y,w]of triangle){if(o.material.name==='tropical-leaf'){leafMinY=Math.min(leafMinY,y);if(y<14.5){lowLeafVertices++;lowMinV=Math.min(lowMinV,w);lowMaxV=Math.max(lowMaxV,w);}}else if(y<planting.placements.at(-1).base+.5){assert(inFrontageBed(u,w),JSON.stringify({trunkOutsideSoil:{u,y,v:w}}));northGroundVertices++;}}
 }
}));
assert(triangleCount<55000,'Five trees must reuse compact models');
for(const p of planting.placements){assert(!planting.canWalk(p.x,p.z,p.base+.85));assert(planting.canWalk(p.x+5,p.z,p.base+.85));}
for(const[x,z]of removedTriangleTrees)assert(planting.canWalk(x,z,ground(x,z)+.85),'Removed trees must not leave invisible collision');
for(const [i,p]of triangleTrees.entries())assert(Math.abs(planting.placements[i].base-ground(p.x,p.z)-.012)<1e-9);
const north=planting.placements.at(-1),N=northFrontageTree;assert(inFrontageBed(N.u,N.v));assert.equal(north.base,frontageHeight(N.u,N.v)+.02);assert(north.bounds.max[1]>19&&north.bounds.max[1]>15.3+4);
assert.equal(N.u,49.5);assert.equal(N.v,-41.7);assert(northGroundVertices>50);assert(leafMinY-north.base<4.2,'The crown must start below the bridge, not at the top of a bare pole');assert(lowLeafVertices>2500);assert(lowMaxV-lowMinV>5,'The lower crown keeps a broad natural front/rear silhouette');

// Exercise the actual streetscape integration and all nearby LOD batches. Keep
// original indices so removing a tree cannot change another tree's variant.
const targets=source.trees.filter(isRemoved),kept=source.trees.filter(p=>!isRemoved(p)&&p[0]>120&&p[0]<230&&p[2]>600&&p[2]<650).slice(0,8),rows=[targets[0],...kept.slice(0,2),targets[1],...kept.slice(2,4),targets[2],...kept.slice(4,6),targets[3],...kept.slice(6)];
const small={...source,trees:rows.slice(),grates:source.grates.filter(isRemoved),shrubs:[],stops:[],poles:[],wireSpans:[],crossingBases:[],crossings:[],beacons:[]},street=createStreetscape(small,[],undefined,undefined,ground);street.setExporting(true);let survivorChecks=0;
for(const row of kept){const variant=rows.indexOf(row)%3,meshes=street.root.children.filter(o=>o.isInstancedMesh&&o.name==='Fine_leaf_trees_'+variant);assert(meshes.length);const matrix=new T.Matrix4(),p=new T.Vector3();for(const mesh of meshes){let found=false;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);if(Math.hypot(p.x-row[0],p.z-row[2])<.0001){found=true;break;}}assert(found,'Every unmarked tree must retain its original variant and transform');}survivorChecks++;}
assert.equal(street.stats().trees,kept.length+5);assert.equal(street.stats().markedTreeChanges.removed.grates,4);assert.equal(street.root.getObjectByName('Tree_pit_grilles'),undefined);
assert(!street.canWalk(193,625.8,ground(193,625.8)+.85));
console.log(JSON.stringify({markedPlanting:'passed',removed,added:planting.placements.length,projectedGrassVertices,bridgeClearVertices,northTriangles,triangleCount,survivorChecks,northGroundVertices,lowLeafVertices,leafStartAboveSoil:leafMinY-north.base,lowerCrownWidth:lowMaxV-lowMinV,northTree:north}));

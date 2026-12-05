const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{PhotoGeometry}=require('../app/photo-geometry.ts'),{lippoWings,buildLippoWing,lippoWingPoint}=require('../app/lippo-wings.ts');
const {landmarkModel}=require('../app/city-model.ts'),{createCityGlazing}=require('../app/city-glazing.ts'),{createNightLighting}=require('../app/night-lighting.ts');
const manifest=JSON.parse(fs.readFileSync(root+'/public/city/manifest.json','utf8'));
const meshes=(model,fn=()=>true)=>{const found=[];model.traverse(o=>{if(o.isMesh&&fn(o))found.push(o);});return found;};
const release=model=>{const materials=new Set();model.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material);});materials.forEach(m=>m.dispose());};
const close=(actual,expected,label,tolerance=.0015)=>assert(Math.abs(actual-expected)<tolerance,`${label}: ${actual} != ${expected}`);
const shader=material=>{const s={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};material.onBeforeCompile(s,{});return s;};
const point=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i);
function nearestSurface(ray,position,normal,targets){
  const hits=[];
  for(const sign of [-1,1]){ray.set(position.clone().addScaledVector(normal,sign*.12),normal.clone().multiplyScalar(-sign));ray.far=.24;hits.push(...ray.intersectObjects(targets,false));}
  return hits.sort((a,b)=>a.point.distanceToSquared(position)-b.point.distanceToSquared(position))[0];
}
const counts={wings:0,wingVertical:0,wingHorizontal:0,coreVertical:0,coreHorizontal:0,podiumVertical:0,podiumHorizontal:0,bandContinuity:0};

// The actual metal-strip centers must lie on integer pane coordinates. Each
// wing is isolated so another interlocking wing cannot intercept the ray.
for(const height of [172,186])for(const wing of lippoWings(height)){
  const glassMaterial=new T.MeshPhysicalMaterial({name:'test_Lippo_Glass',side:T.DoubleSide});glassMaterial.userData.architecturalPaneGrid=true;
  const materials={glass:glassMaterial,frame:new T.MeshStandardMaterial({name:'test_Lippo_frames',side:T.DoubleSide}),silver:new T.MeshStandardMaterial(),dark:new T.MeshStandardMaterial()};
  const builder=new PhotoGeometry();buildLippoWing(builder,wing,materials);const model=builder.finish('isolated-Lippo-wing');model.updateMatrixWorld(true);
  const glass=meshes(model,o=>o.material===glassMaterial),frame=meshes(model,o=>o.material===materials.frame)[0],ray=new T.Raycaster();
  assert.equal(glass.length,1,'wing glass stays one material batch');assert.equal(meshes(model).length,4,'glass, frame, slab nose and soffit remain four batches');
  assert(glass[0].geometry.attributes.uv,'merged wing glass must retain pane UV');
  const positions=frame.geometry.attributes.position;let vertical=0,horizontal=0;
  for(let i=0;i<positions.count;i+=6){
    const a=point(positions,i),b=point(positions,i+1),c=point(positions,i+2),d=point(positions,i+5),corners=[a,b,c,d];
    const dy=Math.max(...corners.map(p=>p.y))-Math.min(...corners.map(p=>p.y));
    const width=Math.hypot(Math.max(...corners.map(p=>p.x))-Math.min(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.z))-Math.min(...corners.map(p=>p.z)));
    const axis=dy>.5?'x':'y';
    // End strips are clipped to half width; their centers intentionally sit
    // half a strip inside the glass rather than on the outer pane boundary.
    if(axis==='x'?width<.045:dy<.05)continue;
    const center=a.clone().add(c).multiplyScalar(.5),normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const hit=nearestSurface(ray,center,normal,glass);assert(hit?.uv,'frame ray must reach UV-bearing glass');
    assert(hit.point.distanceTo(center)<.05,'nearest pane belongs to this exposed frame');
    close(hit.uv[axis],Math.round(hit.uv[axis]),`${height}m wing ${wing.stage}/${wing.side} ${axis} frame`);
    axis==='x'?vertical++:horizontal++;
  }
  assert(vertical>25&&horizontal>25,'sample both outer faces and short C-shaped returns');
  counts.wingVertical+=vertical;counts.wingHorizontal+=horizontal;counts.wings++;
  // One broad face crosses all three shell bands. Neither a mirrored wing
  // nor a new upper/lower arm may reset the horizontal phase or floor origin.
  const samples=[wing.arm-.08,wing.arm+.08,wing.height-wing.arm-.08,wing.height-wing.arm+.08].map(y=>{
    const at=new T.Vector3(...lippoWingPoint(wing,2.37,y,21.12)),normal=new T.Vector3(Math.sin(wing.angle),0,Math.cos(wing.angle));
    const hit=nearestSurface(ray,at,normal,glass);assert(hit?.uv);return {y:wing.y+y,uv:hit.uv};
  });
  const pitch=1.96*(wing.height/37);
  for(const sample of samples){close(sample.uv.x,samples[0].uv.x,'unbroken broad-face column phase');close(sample.uv.y,sample.y/pitch,'absolute tower floor phase');counts.bandContinuity++;}
  release(model);
}

// Independently run the inverse check on real core/podium glass triangles:
// integer UV lines must hit the physical frames generated by facade(). This
// checks actual geometry, not a copy of the facade's rounding formula.
function checkFacadeFrames(model,glass,label){
  model.updateMatrixWorld(true);const frames=meshes(model,o=>o.material.name==='Lippo_curtain_wall_rebates'),ray=new T.Raycaster();let vertical=0,horizontal=0;
  assert(frames.length===1,'real Lippo frames remain material-batched');
  for(const mesh of glass){const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry,p=geometry.attributes.position,uv=geometry.attributes.uv;assert(uv);
    for(let i=0;i<p.count;i+=3){
      const a=new T.Vector3(uv.getX(i),uv.getY(i),0),b=new T.Vector3(uv.getX(i+1),uv.getY(i+1),0),c=new T.Vector3(uv.getX(i+2),uv.getY(i+2),0);
      if(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<.1)continue;
      const pa=point(p,i),pb=point(p,i+1),pc=point(p,i+2),normal=pb.clone().sub(pa).cross(pc.clone().sub(pa)).normalize().transformDirection(mesh.matrixWorld);
      for(const axis of ['x','y']){
        const other=axis==='x'?'y':'x',lo=Math.ceil(Math.min(a[axis],b[axis],c[axis])+.1),hi=Math.floor(Math.max(a[axis],b[axis],c[axis])-.1);
        for(let value=lo;value<=hi;value+=axis==='x'?2:5){
          const target=new T.Vector3();target[axis]=value;target[other]=Math.floor((a[other]+b[other]+c[other])/3)+.417;
          const weights=new T.Vector3();T.Triangle.getBarycoord(target,a,b,c,weights);if(Math.min(weights.x,weights.y,weights.z)<.001)continue;
          const position=pa.clone().multiplyScalar(weights.x).addScaledVector(pb,weights.y).addScaledVector(pc,weights.z).applyMatrix4(mesh.matrixWorld);
          const hit=nearestSurface(ray,position,normal,frames);assert(hit&&hit.point.distanceTo(position)<.06,`${label} integer ${axis} line must hit an actual metal frame`);
          axis==='x'?vertical++:horizontal++;
        }
      }
    }
    if(geometry!==mesh.geometry)geometry.dispose();
  }
  assert(vertical>25&&horizontal>(label==='core'?30:5),label+' covers multiple elevations and faces');
  counts[label+'Vertical']+=vertical;counts[label+'Horizontal']+=horizontal;
}

let checkedShaders=0,occupancyShader,sharedClock;const models=[];
for(const kind of ['lippo-low','lippo-high','lippo-base']){
  const record=manifest.landmarks.find(b=>b.kind===kind);assert(record,'actual city contains '+kind);
  const model=landmarkModel(record);model.userData.cityBuilding=true;const city=new T.Group();city.add(model);
  const before=meshes(model),glass=before.filter(o=>/Glass/i.test(o.material.name));
  assert.equal(glass.length,kind==='lippo-base'?1:2,'one shared glass batch, plus tower core glass only');
  assert(before.length<=10,'window lighting must not create per-window draw calls');
  for(const mesh of glass){
    assert(mesh.material.userData.architecturalPaneGrid,kind+' glass opts into exact pane lighting');
    const uv=mesh.geometry.attributes.uv;assert(uv&&uv.count===mesh.geometry.attributes.position.count);assert(uv.array.every(Number.isFinite));assert(uv.array.some(x=>Math.abs(x)>.5),'UVs must not be zero-filled');
  }
  if(kind==='lippo-base')checkFacadeFrames(model,glass,'podium');
  else checkFacadeFrames(model,glass.filter(o=>o.material.name==='Lippo_recessed_blue_gray_Glass'),'core');
  const originals=before.map(o=>({mesh:o,geometry:o.geometry,material:o.material,count:o.geometry.attributes.position.count}));
  const glazing=createCityGlazing({},new T.Scene(),city);glazing.upgrade(city);const night=createNightLighting(city);
  assert.deepEqual(meshes(model),before,'PBR and night setup preserve original batches');assert.equal(night.stats().extraLights,0);assert.equal(night.stats().extraPasses,0);assert.equal(night.stats().targetWindowOccupancy,.4);
  for(const item of originals){assert.strictEqual(item.mesh.geometry,item.geometry);assert.equal(item.mesh.geometry.attributes.position.count,item.count);assert.strictEqual(item.mesh.material,item.material,'photo optics remain intact through PBR upgrade');}
  const keys=glass.map(o=>o.material.customProgramCacheKey()),versions=glass.map(o=>o.material.version);
  for(const mesh of glass){
    const s=shader(mesh.material);assert(mesh.material.customProgramCacheKey().endsWith('/pane-grid'));
    assert(s.vertexShader.includes('cityNightCell=uv;'),'light windows use real pane coordinates');
    assert(s.fragmentShader.includes('float nightPane=cityNightRectangle'),'each lit pane has a bounded aperture');
    assert(!s.fragmentShader.includes('nightBlend')&&!s.fragmentShader.includes('cityNightRegionOccupied'),'Lippo must never use the blurry 9m-wide fallback');
    if(!sharedClock)sharedClock=s.uniforms.cityNightFactor;assert(s.uniforms.cityNightFactor);occupancyShader??=s.fragmentShader;checkedShaders++;
  }
  for(const factor of [0,1,.4,1])night.update(factor);
  assert.deepEqual(glass.map(o=>o.material.customProgramCacheKey()),keys);assert.deepEqual(glass.map(o=>o.material.version),versions,'clock changes reuse the compiled pane shader');
  models.push({kind,batches:before.length,glassBatches:glass.length,triangles:before.reduce((n,o)=>n+o.geometry.attributes.position.count/3,0)});
  night.dispose();glazing.dispose();release(model);
}

// Read selection thresholds from the actual Lippo shader. Stable binary
// occupancy should leave the majority of room interiors completely dark.
const roomThreshold=Number(/step\(([-.\d]+),nightRoom\)/.exec(occupancyShader)[1]),officeThreshold=Number(/nightOffice=step\(([-.\d]+),/.exec(occupancyShader)[1]),officeWidth=Number(/floor\(nightIndex.x\/([.\d]+)\)/.exec(occupancyShader)[1]);
const fract=x=>x-Math.floor(x),hash=(x,y)=>{let a=fract(x*.1031),b=fract(y*.1031),c=a;const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fract((a+b)*c);};
let occupied=0,total=0;for(let row=-100;row<100;row++)for(let column=-300;column<300;column++){
  occupied+=+(hash(Math.floor(column/officeWidth)+83.1,row+41.7)>=officeThreshold||hash(column+19.7,row+7.3)>=roomThreshold);total++;
}
assert(Math.abs(occupied/total-.4)<.015,'approximately 40% of Lippo rooms are lit');
console.log(JSON.stringify({status:'passed',...counts,checkedShaders,occupancy:occupied/total,sampledRooms:total,models,scenarios:['actual outer/return frame centers','mirrored wings and all three C bands','core and terraced podium UV boundaries','PBR metadata preservation','bounded 40% pane lighting without soft regions','unchanged material batching']}));

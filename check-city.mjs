import fs from 'node:fs';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){try{return next(spec,context);}catch(e){if(spec.startsWith('.')&&!/\.[a-z]+$/i.test(spec))return next(spec+'.ts',context);throw e;}}});
const T=await import('three');const M=await import('./app/city-model.ts');
const manifest=JSON.parse(fs.readFileSync('public/city/manifest.json')),environment=JSON.parse(fs.readFileSync('public/city/environment.json'));
assert.equal(manifest.radius,5000);const materials=M.palette.map(color=>new T.MeshStandardMaterial({color}));let records=[],triangles=0,meshes=0;
const floats=f=>new Float32Array(Uint8Array.from(fs.readFileSync('public/city/'+f)).buffer);const terrain=M.makeTerrain(environment,{p:floats('terrain-surface.bin'),edge:floats('terrain-coast.bin')});let landMin=Infinity;const surface=terrain.children[0].geometry;for(let i=0;i<surface.attributes.position.count;i++)landMin=Math.min(landMin,surface.attributes.position.getY(i));assert(landMin>=2);assert.equal(terrain.children[1].position.y,0);const scene=new T.Group();scene.add(terrain,M.makeRoads(environment,(()=>{const r=JSON.parse(fs.readFileSync('public/city/road-surfaces.json'));r.layers.forEach(l=>l.p=floats(l.file));return r;})()));
for(const tile of manifest.tiles){const rows=JSON.parse(fs.readFileSync('public/city/'+tile.key+'.json'));for(const b of rows){assert(Math.hypot(b.x,b.z)<=5000.1);assert(b.h>0&&b.h<600);assert(b.b>=-10&&b.b<700);assert(b.r.length);if(b.q!=='official')b.b=M.terrainHeight(environment,b.x,b.z);}records.push(...rows);scene.add(M.buildingsMesh(rows,materials));}
assert.equal(records.length,manifest.buildings);assert.equal(new Set(records.map(b=>b.id)).size,records.length);
for(const b of manifest.landmarks)scene.add(M.landmarkModel(b));
scene.traverse(o=>{if(o.isMesh){meshes++;const p=o.geometry.attributes.position;for(const n of p.array)assert(Number.isFinite(n));triangles+=(o.geometry.index?.count||p.count)/3;}});
// Verify generated base and roof elevations for a representative measured footprint.
const sample=records.find(b=>b.q==='official'&&b.r.length===1);const g=M.footprintGeometry(sample)[0];g.computeBoundingBox();assert(Math.abs(g.boundingBox.min.y-sample.b)<.001);assert(Math.abs(g.boundingBox.max.y-(sample.b+sample.h))<.01);
globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.();});}readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result=`data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;this.onloadend?.();});}};
const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const data=await new GLTFExporter().parseAsync(scene,{binary:true});const loaded=await new GLTFLoader().parseAsync(data,'');assert(loaded.scene.children.length>0);fs.writeFileSync('../hong-kong-central-5000m.glb',Buffer.from(data));
console.log(JSON.stringify({buildings:records.length,landmarks:manifest.landmarks.length,roadSegments:environment.roads.length,triangles,meshes,glbMB:+(data.byteLength/1e6).toFixed(1),exportRoundTrip:'PASS',radiusAndHeights:'PASS'}));




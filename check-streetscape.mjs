import fs from 'node:fs';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,c,next){try{return next(spec,c);}catch(e){if(spec.startsWith('.')&&!/\.[a-z]+$/i.test(spec))return next(spec+'.ts',c);throw e;}}});
const T=await import('three');const {createStreetscape,surfaceMesh}=await import('./app/streetscape.ts');
const data=JSON.parse(fs.readFileSync('public/city/streetscape.json'));const grass=data.grassFiles.map(f=>{const b=fs.readFileSync('public/city/'+f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));});
for(const k of ['trees','shrubs','stops','poles','grates']){assert(data[k].length>0);for(const p of data[k]){assert(p.slice(0,5).every(Number.isFinite));assert(Math.hypot(p[0],p[2])<=5000);assert(p[1]>=2);}}
assert.equal(data.crossings.length,36);assert.equal(new Set(data.crossings.map(c=>c.referenceId)).size,36);for(const c of data.crossings){assert(c.p.length>0);assert(c.placementError<6);}
const street=createStreetscape(data,grass);const view=new T.Vector3(0,6,0);street.update(view,true);
function count(prefix){let n=0;street.root.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith(prefix))n+=o.count;});return n;}
const near=count('Broadleaf'),distant=count('Distant');assert(near>0);assert(distant>0);street.update(new T.Vector3(0,1800,0),true);assert.equal(count('Broadleaf'),0);assert(count('Distant')>distant);
street.setExporting(true);assert.equal(count('Distant'),0);assert.equal(count('Broadleaf'),data.trees.length*4);let totalInstances=0;
street.root.traverse(o=>{if(o.geometry){for(const v of o.geometry.attributes.position.array)assert(Number.isFinite(v));}if(o.isInstancedMesh){assert(o.count<=o.instanceMatrix.count);for(const v of o.instanceMatrix.array)assert(Number.isFinite(v));totalInstances+=o.count;}});
const sample=surfaceMesh(new Float32Array([0,2,0,1.2,2,0,0,2,1.2]),'UV check');assert.deepEqual([...sample.geometry.attributes.uv.array],[0,0,1,0,0,1]);for(const name of ['paving','grass','asphalt'])assert(fs.statSync('public/city/materials/'+name+'.png').size>1000);
globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.();});}readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result=`data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;this.onloadend?.();});}};
const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const bytes=await new GLTFExporter().parseAsync(street.root,{binary:true});const parsed=await new GLTFLoader().parseAsync(bytes,'');let instances=0;parsed.scene.traverse(o=>{if(o.isInstancedMesh)instances+=o.count;});assert.equal(instances,totalInstances);street.setExporting(false);
console.log(JSON.stringify({...street.stats(),visibleNearTreeMaterialInstances:near,exportMB:Math.round(bytes.byteLength/10000)/100,instanceRoundTrip:'PASS',finiteGeometry:'PASS',lod:'PASS',crossingDeduplication:'PASS',pavingUV:'PASS'}));

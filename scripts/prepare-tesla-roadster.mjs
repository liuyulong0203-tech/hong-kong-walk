// Offline asset preparation. Run with: node scripts/prepare-tesla-roadster.mjs <source.glb> <python>
// The user-supplied file remains untouched. Runtime uses indexed UV-preserving LODs.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {MeshoptSimplifier} from '../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js';

const input=process.argv[2],python=process.argv[3];
if(!input||!python)throw Error('Pass the source GLB and a Python executable with Pillow.');
const out=fileURLToPath(new URL('../public/vehicles/',import.meta.url));fs.mkdirSync(out,{recursive:true});
const original=fs.readFileSync(input),jsonLength=original.readUInt32LE(12),source=JSON.parse(original.subarray(20,20+jsonLength).toString()),binary=original.subarray(28+jsonLength);
if(source.meshes.length!==1||source.meshes[0].primitives.length!==1)throw Error('Unexpected source structure');
const primitive=source.meshes[0].primitives[0];
function access(id){const a=source.accessors[id],v=source.bufferViews[a.bufferView],offset=v.byteOffset+(a.byteOffset||0),dimensions={VEC3:3,VEC2:2,SCALAR:1}[a.type],bytes=binary.subarray(offset,offset+a.count*dimensions*(a.componentType===5123?2:4));return a.componentType===5126?new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)):a.componentType===5123?new Uint16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)):new Uint32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));}
const sourceP=access(primitive.attributes.POSITION),sourceN=access(primitive.attributes.NORMAL),uv=access(primitive.attributes.TEXCOORD_0),sourceI=access(primitive.indices),scale=4.7;
// Audited front is source +X; rotate Y=-90 degrees to match the city's +Z convention.
const positions=new Float32Array(sourceP.length),normals=new Float32Array(sourceN.length),attributes=new Float32Array(sourceP.length/3*5);
for(let i=0;i<sourceP.length/3;i++){
 positions.set([-sourceP[i*3+2]*scale,sourceP[i*3+1]*scale,sourceP[i*3]*scale],i*3);
 normals.set([-sourceN[i*3+2],sourceN[i*3+1],sourceN[i*3]],i*3);
 attributes.set([uv[i*2],uv[i*2+1],normals[i*3],normals[i*3+1],normals[i*3+2]],i*5);
}
// This scan has a single fused mesh. Partition only the tyre/rim cylinders,
// retaining the original texture, and keep the exterior arch on the body.
const wheels=[
 {name:'wheel-lf',x:-.194*scale,y:.076*scale,z:.258*scale,radius:.076*scale},
 {name:'wheel-rf',x:.194*scale,y:.076*scale,z:.258*scale,radius:.076*scale},
 {name:'wheel-lr',x:-.194*scale,y:.076*scale,z:-.344*scale,radius:.076*scale},
 {name:'wheel-rr',x:.194*scale,y:.076*scale,z:-.344*scale,radius:.076*scale},
];
const parts=[{name:'body',x:0,y:0,z:0,radius:0,indices:[]},...wheels.map(w=>({...w,indices:[]}))];
for(let i=0;i<sourceI.length;i+=3){let x=0,y=0,z=0;for(let k=0;k<3;k++){const a=sourceI[i+k]*3;x+=positions[a]/3;y+=positions[a+1]/3;z+=positions[a+2]/3;}
 const wheel=parts.slice(1).find(w=>Math.sign(x)===Math.sign(w.x)&&Math.abs(x)>.162*scale&&Math.hypot(y-w.y,z-w.z)<.080*scale);
 (wheel??parts[0]).indices.push(sourceI[i],sourceI[i+1],sourceI[i+2]);
}
const image=source.images[0],imageView=source.bufferViews[image.bufferView],imageBytes=binary.subarray(imageView.byteOffset,imageView.byteOffset+imageView.byteLength);
const texturePath=path.join(out,'tesla-roadster-basecolor.jpg');
// JPEG resizing only changes texture resolution; UVs and colours are retained.
const resize=spawnSync(python,['-c','import sys,io;from PIL import Image;im=Image.open(io.BytesIO(sys.stdin.buffer.read()));im.resize((2048,2048),Image.Resampling.LANCZOS).save(sys.argv[1],quality=92,subsampling=0)',texturePath],{input:imageBytes});
if(resize.status!==0)throw Error(resize.stderr.toString());
await MeshoptSimplifier.ready;
const results=[];
for(const [level,budget,error] of [['near',70000,.004],['far',13000,.018]]){
 const doc={asset:{version:'2.0',generator:'User-supplied Tripo Roadster; meshoptimizer UV/normal-aware LOD'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Tesla_Roadster',children:[],extras:{kind:'teslaroadster',forward:'+Z',nominalBodyLength:4.7,nominalBodyWidth:2.134,nominalRoofHeight:1.154,preserveUV:true}}],meshes:[],materials:[{name:'tesla-roadster-original-pbr',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:.34,roughnessFactor:.39}}],textures:[{sampler:0,source:0}],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],images:[{uri:'tesla-roadster-basecolor.jpg'}],bufferViews:[],accessors:[],buffers:[{byteLength:0}]};
 const buffers=[];let size=0;const resultParts=[];
 function attribute(array,type,componentType,target){const padding=(4-size%4)%4;if(padding){buffers.push(Buffer.alloc(padding));size+=padding;}const raw=Buffer.from(array.buffer,array.byteOffset,array.byteLength),view=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:raw.length,target});buffers.push(raw);size+=raw.length;const n={SCALAR:1,VEC2:2,VEC3:3}[type],accessor={bufferView:view,componentType,count:array.length/n,type};if(type==='VEC3'&&componentType===5126){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<array.length;i++) {min[i%3]=Math.min(min[i%3],array[i]);max[i%3]=Math.max(max[i%3],array[i]);}accessor.min=min;accessor.max=max;}doc.accessors.push(accessor);return doc.accessors.length-1;}
 for(const part of parts){
  // The scan's tyres contain fused arch fragments and a flattened contact patch.
  // Keep their measured pivots, but let runtime build clean round running gear.
  if(part.radius){doc.nodes[0].children.push(doc.nodes.length);doc.nodes.push({name:part.name,translation:[part.x,part.y,part.z],extras:{radius:part.radius}});resultParts.push({name:part.name,sourceTriangles:part.indices.length/3,triangles:0,error:0,replaced:'round five-spoke running gear'});continue;}
  const originalIndices=Uint32Array.from(part.indices),target=Math.max(9000,Math.floor(budget*part.indices.length/sourceI.length))*3;
  const [indices,measuredError]=MeshoptSimplifier.simplifyWithAttributes(originalIndices,positions,3,attributes,5,[1,1,.14,.14,.14],null,Math.min(originalIndices.length,target),error,['LockBorder']);
  const vertexMap=new Map(),newP=[],newN=[],newUV=[],newI=[];
  for(const index of indices){let mapped=vertexMap.get(index);if(mapped===undefined){mapped=vertexMap.size;vertexMap.set(index,mapped);newP.push(positions[index*3]-part.x,positions[index*3+1]-part.y,positions[index*3+2]-part.z);newN.push(...normals.subarray(index*3,index*3+3));newUV.push(...uv.subarray(index*2,index*2+2));}newI.push(mapped);}
  const pos=attribute(Float32Array.from(newP),'VEC3',5126,34962),normal=attribute(Float32Array.from(newN),'VEC3',5126,34962),uvAccessor=attribute(Float32Array.from(newUV),'VEC2',5126,34962),index=attribute(vertexMap.size<65536?Uint16Array.from(newI):Uint32Array.from(newI),'SCALAR',vertexMap.size<65536?5123:5125,34963);
  const mesh=doc.meshes.length;doc.meshes.push({name:part.name+'-surface',primitives:[{attributes:{POSITION:pos,NORMAL:normal,TEXCOORD_0:uvAccessor},indices:index,material:0,mode:4}]});
  const pivot=doc.nodes.length;doc.nodes[0].children.push(pivot);doc.nodes.push({name:part.name,translation:[part.x,part.y,part.z],children:[pivot+1],extras:{radius:part.radius}});doc.nodes.push({name:part.name+'-surface',mesh});
  resultParts.push({name:part.name,sourceTriangles:originalIndices.length/3,triangles:indices.length/3,error:measuredError});
 }
 doc.buffers[0].byteLength=size;const json=Buffer.from(JSON.stringify(doc)),jsonPad=(4-json.length%4)%4,binPad=(4-size%4)%4,jsonChunk=Buffer.concat([json,Buffer.alloc(jsonPad,32)]),binChunk=Buffer.concat([...buffers,Buffer.alloc(binPad)]),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
 header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+jsonChunk.length+binChunk.length,8);jh.writeUInt32LE(jsonChunk.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(binChunk.length);bh.writeUInt32LE(0x004e4942,4);
 const output=Buffer.concat([header,jh,jsonChunk,bh,binChunk]),file='tesla-roadster'+(level==='far'?'-far':'')+'.glb';fs.writeFileSync(path.join(out,file),output);results.push({level,file,bytes:output.length,triangles:resultParts.reduce((s,p)=>s+p.triangles,0),parts:resultParts});
}
const report={sourceName:path.basename(input),sourceBytes:original.length,sourceSHA256:createHash('sha256').update(original).digest('hex'),sourceTriangles:sourceI.length/3,sourceNodes:source.nodes.length,sourceTextureSize:4096,textureSize:2048,textureBytes:fs.statSync(texturePath).size,length:4.7,width:2.133273315,roofHeight:1.153413391,wheelbase:(.258+.344)*scale,wheels,levels:results};
fs.writeFileSync(path.join(out,'tesla-roadster.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));

import fs from 'node:fs';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import {buildIFC,defaults,validate} from './app/ifc-model.ts';
globalThis.FileReader=class {readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.();});}readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result=`data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;this.onloadend?.();});}};
const model=buildIFC(defaults),binary=await new GLTFExporter().parseAsync(model,{binary:true});
const loaded=await new GLTFLoader().parseAsync(binary,'');const size=new Box3().setFromObject(loaded.scene).getSize(new Vector3());
if(Math.abs(size.y-412)>1)throw Error('Unexpected exported height '+size.y);
try{validate({height:-1});throw Error('Invalid input accepted');}catch(e){if(e.message==='Invalid input accepted')throw e;}
const changed=buildIFC(validate({...defaults,height:430}));if(Math.abs(new Box3().setFromObject(changed).getSize(new Vector3()).y-430)>1)throw Error('Height parameter did not apply');
fs.mkdirSync('public/downloads',{recursive:true});fs.writeFileSync('public/downloads/two-ifc-parametric.glb',Buffer.from(binary));console.log(JSON.stringify({bytes:binary.byteLength,exportedBounds:size,roundTrip:'PASS',parameterValidation:'PASS'}));

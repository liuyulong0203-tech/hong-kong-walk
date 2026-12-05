const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {cutChaterGarden}=require('../app/chater-garden.ts');
const roads=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json'));
const street=JSON.parse(fs.readFileSync(root+'/public/city/streetscape.json'));
const files=['terrain-surface.bin',...street.grassFiles,...roads.layers.filter(l=>['sidewalk','curb'].includes(l.name)).map(l=>l.file)];
const results=[];
for(const file of files){const bytes=fs.readFileSync(root+'/public/city/'+file),input=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),start=performance.now(),out=cutChaterGarden(input);assert(out.length%9===0);assert(out.every(Number.isFinite));assert(out.length<input.length*8+500000,`Clipping fragment explosion: ${file}`);results.push({file,inputTriangles:input.length/9,outputTriangles:out.length/9,ms:Math.round(performance.now()-start)});}
console.log(JSON.stringify({clipping:'passed',results}));

const fs=require('fs'),assert=require('assert'),path=require('path'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f));
const data=read('central-detail.json'),env=read('environment.json'),activity=read('activity-paths.json');
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});
require('../app/garden-road-flyover.ts').configureGardenRoadFlyover(data,env,activity,layers);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=require('../app/central-detail.ts').createCentralDetail({...data,bridges:[data.bridges[785]]},{...env,roads:[]},street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
function clip(poly,fn){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=fn(a),db=fn(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;}
let triangles=0,segmentChecks=0;
// Expand the 3.6 m white bridge by 60 cm each side, including its full roof
// and floor depth. This catches the former guard intrusion at (221.5,615.4).
const segments=data.bridges[623].p.slice(1).map((b,i)=>{const a=data.bridges[623].p[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),S=p=>((p[0]-a[0])*dx+(p[2]-a[2])*dz)/len,L=p=>((p[0]-a[0])*-dz+(p[2]-a[2])*dx)/len,H=p=>p[1]-a[1]-(b[1]-a[1])*S(p)/len;return[p=>S(p),p=>len-S(p),p=>L(p)+2.4,p=>2.4-L(p),p=>H(p)+.6,p=>3.15-H(p)];});
detail.root.traverse(o=>{if(!o.isMesh||!['Bridge_concrete','Bridge_surface_asphalt','Anodised_aluminium','Worn_white_paint'].includes(o.material.name))return;const p=o.geometry.attributes.position,idx=o.geometry.index,n=idx?idx.count:p.count;for(let i=0;i<n;i+=3){const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,idx?idx.getX(i+j):i+j).applyMatrix4(o.matrixWorld).toArray());triangles++;for(const [segment,planes]of segments.entries()){let polygon=tri;for(const plane of planes){polygon=clip(polygon,plane);if(!polygon.length)break;}segmentChecks++;assert(!polygon.length,JSON.stringify({material:o.material.name,segment:segment+1,tri,overlap:polygon}));}}});
assert(triangles>5000);console.log(JSON.stringify({whiteBridgeClearance:'passed',triangles,segmentChecks,footbridge:623,roadBridge:785,extraLateralClearance:.6}));

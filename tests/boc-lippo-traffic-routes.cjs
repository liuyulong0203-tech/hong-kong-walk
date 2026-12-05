const fs=require('fs'),assert=require('assert'),root=require('path').resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);const T=require(root+'/node_modules/three');const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),env=read('environment.json'),data=read('central-detail.json'),act=read('activity-paths.json'),layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});require(root+'/app/garden-road-flyover.ts').configureGardenRoadFlyover(data,env,act,layers);const config=require(root+'/app/boc-lippo-flyover.ts').configureBocLippoFlyover(data,env,act,layers);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};const detail=require(root+'/app/central-detail.ts').createCentralDetail(data,env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();const road=require(root+'/app/road-surface.ts').createRenderedRoadSurface(layers);const surface=(x,z,y)=>{const r=road.height(x,z,y),f=detail.drivableHeight(x,z,y);if(f!==undefined&&(r===undefined||f>=r-.08))return f;if(r!==undefined&&Math.abs(r-y)<2)return r+.025;return null;};
const contact=require(root+'/app/vehicle-surface-contact.ts').vehicleSurfaceContact;const footprint=(x,z,y,yaw,w,l)=>contact(x,z,y,yaw,w+.5,l+.5,surface,(X,Z,H)=>detail.canWalk(X,Z,H+.8)&&detail.vehicleHeadroomClear(X,Z,H,1.9));const roaming=require(root+'/app/city-roaming.ts').createCityRoaming(env.roads,[],{junctions:[]},(x,z,y,h,w,l)=>footprint(x,z,surface(x,z,y)??y,h,w,l,true),()=>true);

// Exercise the planned journey, including its actual centred tangent, rather
// than checking isolated bridge centreline points that cars never follow.
let plans=0,poses=0;const exits=new Set(),cases=[];
for(const route of config.trafficRoutes)for(let seed=1;seed<=3;seed++){
 let rng=seed,random=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296),p=route.p[2],next=route.p[3],yaw=Math.atan2(next[0]-p[0],next[2]-p[2]),prior,progress=0,merged=false,exited=false;
 // Keep chaining plans after the flyovers have emptied into ordinary streets.
 // A short lookahead used to accept a downstream dead end on the sixth plan.
 for(let part=0;part<12;part++){
  const j=roaming.plan(p,yaw,2.08,4.7,random,false,prior);assert(j,JSON.stringify({reason:'continuation failed',route:route.name,seed,part,progress}));plans++;
  if(prior)assert.deepEqual(j.p[0],prior.p.at(-1),'Continuation must begin at the previous endpoint');
  const dist=[0];for(let i=1;i<j.p.length;i++)dist.push(dist.at(-1)+Math.hypot(...j.p[i].map((v,k)=>v-j.p[i-1][k])));
  const sample=s=>{s=Math.max(0,Math.min(s,dist.at(-1)));let i=1;while(i<dist.length-1&&dist[i]<s)i++;const t=(s-dist[i-1])/(dist[i]-dist[i-1]);return j.p[i-1].map((v,k)=>v+t*(j.p[i][k]-v));};
  for(let s=.25;s<dist.at(-1)-.25;s+=.25){const a=sample(s-.2),b=sample(s+.2),q=sample(s),heading=Math.atan2(b[0]-a[0],b[2]-a[2]),h=surface(q[0],q[2],q[1]);assert(h!==null&&footprint(q[0],q[2],h,heading,2.08,4.7),JSON.stringify({route:route.name,seed,part,s,q,heading}));poses++;
   if(Math.hypot(q[0]-400.64,q[2]-597.793)<10)merged=true;
   for(const [name,x,z]of[['branch',208.87,621.04],['continuation',233.05,757.04]])if(Math.hypot(q[0]-x,q[2]-z)<8){exited=true;exits.add(name);}
  }
  progress+=j.length;prior=j;p=j.p.at(-1);const before=j.p.at(-2);yaw=Math.atan2(p[0]-before[0],p[2]-before[2]);
 }
 assert(merged&&exited&&progress>390,JSON.stringify({route:route.name,seed,merged,exited,progress}));cases.push({route:route.name,seed,progress});
}
assert.deepEqual([...exits].sort(),['branch','continuation']);
// The source bridge order is one-way. Compression must retain the surveyed
// curve while removing artificial intersections at every mesh sample.
const curve=Array.from({length:151},(_,i)=>[Math.sin(i/20)*4,0,i*.7]);
const directed=require(root+'/app/city-roaming.ts').createCityRoaming([{p:curve,width:5.8,nodeSnapTolerance:.01,oneWay:true}],[],{junctions:[]},()=>true,()=>true);
for(const heading of[0,Math.PI])assert.equal(directed.plan(curve[4],heading,2.08,4.7,()=>.5),undefined,'A one-way path without an exit must not receive a traffic plan');
const longDeadEnd=require(root+'/app/city-roaming.ts').createCityRoaming(Array.from({length:10},(_,i)=>({p:[[0,0,i*90],[0,0,(i+1)*90]],width:i%2?6:5.8,oneWay:true})),[],{junctions:[]},()=>true,()=>true);
assert.equal(longDeadEnd.plan([.5,0,10],0,2.08,4.7,()=>.5),undefined,'A dead end beyond the old 150 m lookahead must not receive a traffic plan');
for(const route of config.trafficRoutes)assert(env.roads.some(r=>r.name===route.name&&r.oneWay&&r.nodeSnapTolerance===.01));
// An obstructed continuation on a wide two-way street has a real turning
// area. The swept body must stay on pavement and the turn must retain radius.
const wideClear=(x,z,y,yaw,w,l)=>[-.5,.5].every(side=>[-.5,.5].every(along=>Math.abs(x+Math.cos(yaw)*side*(w+.5)+Math.sin(yaw)*along*(l+.5))<5.5&&z-Math.sin(yaw)*side*(w+.5)+Math.cos(yaw)*along*(l+.5)>-10&&z-Math.sin(yaw)*side*(w+.5)+Math.cos(yaw)*along*(l+.5)<80));
const turning=require(root+'/app/city-roaming.ts').createCityRoaming([{p:[[0,0,0],[0,0,70],[0,0,140]],width:11}],[],{junctions:[]},wideClear,()=>true),turn=turning.plan([2.42,0,45],0,2.08,4.7,()=>.5);
assert(turn&&turn.length>150,'Wide street must permit a forward-moving turn before the blocked exit');let minRadius=Infinity,reverse=false;
for(let i=1;i<turn.p.length-1;i++){const a=turn.p[i-1],b=turn.p[i],c=turn.p[i+1],u=[b[0]-a[0],b[2]-a[2]],v=[c[0]-b[0],c[2]-b[2]],angle=Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]));if(angle>.0001)minRadius=Math.min(minRadius,(Math.hypot(...u)+Math.hypot(...v))/(2*angle));if(v[1]<0)reverse=true;assert(wideClear(b[0],b[2],0,Math.atan2(v[0],v[1]),2.08,4.7));}
assert(reverse&&minRadius>3.05,JSON.stringify({reverse,minRadius}));
console.log(JSON.stringify({bocLippoTrafficRoutes:'passed',plans,poses,exits:[...exits],cases}));

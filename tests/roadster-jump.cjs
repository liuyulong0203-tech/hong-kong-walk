const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createRoadsterJump,ROADSTER_JUMP}=require('../app/roadster-jump.ts');
const body=()=>({id:1,kind:'teslaroadster',position:{x:0,y:0,z:0},yaw:0,pitch:0,speed:0,length:4.7,width:2.1333,wheelbase:2.8294,s:0});
const crossed=(y,from,to)=>y<=from+.001&&y>=to-.001;
const flat=(_x,_z,from,to)=>crossed(0,from,to)?0:null;
const support={ground:flat,clear:()=>true};
const peaks=[];
for(const fps of[10,30,60,120]){
 const v=body(),jump=createRoadsterJump(support);let maximum=0,launched=0,landed=0,steps=0;
 for(let i=0;i<8*fps;i++){const r=jump.update(v,{pressed:true,turn:0},1/fps);maximum=Math.max(maximum,v.position.y);launched+=+r.launched;landed+=+r.landed;steps++;assert(v.position.y>=-.001);assert(v.jetThrust>=0&&v.jetThrust<=1);if(i/fps>.3)assert.equal(v.jetThrust,0,'thrust cannot continue throughout flight');}
 assert(maximum>2.45&&maximum<=2.501,'jump remains around 2.5 metres at every frame rate');assert.equal(launched,1,'holding E cannot auto-repeat after cooldown');assert.equal(landed,1);assert.equal(v.position.y,0);assert.equal(jump.snapshot().jetReady,true);
 jump.update(v,{pressed:false,turn:0},1/fps);assert.equal(jump.update(v,{pressed:true,turn:0},1/fps).launched,true,'a fresh press after cooldown launches');
 assert.equal(jump.abort(),true);assert.equal(v.jetActive,false);assert.equal(v.position.y,0);assert(v.jetCooldown>3.8,'cancel does not remove cooldown');peaks.push({fps,height:+maximum.toFixed(4)});
}
{
 const v=body(),jump=createRoadsterJump(support);jump.update(v,{pressed:true,turn:0},.1);const saved={y:v.position.y,cooldown:v.jetCooldown,s:v.s};
 for(let i=0;i<20;i++)jump.update(v,{pressed:true,turn:1,paused:true},.1);
 assert.equal(v.position.y,saved.y);assert.equal(v.jetCooldown,saved.cooldown);assert.equal(v.s,saved.s,'paused flight cannot advance');
 jump.update(v,{pressed:false,turn:0},.1);assert(v.position.y>saved.y,'resume continues existing arc');
 for(let i=0;i<20;i++)jump.update(v,{pressed:false,turn:0},.1);
 assert.equal(v.jetActive,false);assert(v.jetCooldown>0);assert.equal(jump.update(v,{pressed:true,turn:0},.1).launched,false,'early repeated key press is rejected');
}
{
 const v=body(),jump=createRoadsterJump({ground:flat,clear:(_v,_x,y)=>y+1.153<3.2});
 const r=jump.update(v,{pressed:true,turn:0},.1);assert(r.blocked&&!r.launched);assert.equal(v.position.y,0);assert(!v.jetActive,'insufficient bridge headroom refuses launch');assert.equal(v.jetCooldown,0);
}
{
 const v=body();v.speed=50;let previousZ=0,maxSweep=0;
 const jump=createRoadsterJump({ground:flat,clear:(_v,_x,_y,z)=>{if(z!==previousZ){maxSweep=Math.max(maxSweep,Math.abs(z-previousZ));previousZ=z;}return z<2;}});
 const r=jump.update(v,{pressed:true,turn:0},.1);assert(r.blocked);assert(v.position.z<2,'high-speed jump cannot tunnel through thin forward obstruction');assert.equal(v.speed,0);assert(v.damage>0);assert(maxSweep<=ROADSTER_JUMP.maxSweep+.001);
 for(let i=0;i<20;i++)jump.update(v,{pressed:false,turn:0},.1);assert.equal(v.position.y,0);assert.equal(v.jetActive,false);
}
{
 const v=body();v.speed=5;const jump=createRoadsterJump({ground:flat,clear:(_v,_x,y,z)=>z<.3||y<.75});let max=0;
 for(let i=0;i<30;i++){jump.update(v,{pressed:i===0,turn:0},.05);max=Math.max(max,v.position.y);}
 assert(max<.76,'ceiling encountered after takeoff stops ascent');assert.equal(v.position.y,0);assert.equal(v.jetActive,false);
}
{
 const v=body();v.speed=10;const jump=createRoadsterJump({ground:(_x,z,a,b)=>{for(const y of z>6?[1,0]:[0])if(crossed(y,a,b))return y;return null;},clear:()=>true});
 for(let i=0;i<90;i++)jump.update(v,{pressed:i===0,turn:0},1/60);assert.equal(v.position.y,1,'descending sweep lands on the highest crossed platform, not the road underneath');assert.equal(v.jetActive,false);
}
{
 const v=body();v.speed=10;const jump=createRoadsterJump({ground:(x,z,a,b)=>Math.abs(x)<1&&Math.abs(z)<1&&crossed(0,a,b)?0:null,clear:()=>true});
 for(let i=0;i<70;i++)jump.update(v,{pressed:i===0,turn:0},.05);assert.equal(v.jetActive,false);assert.equal(v.position.y,0);assert.equal(v.position.z,0,'leaving all drivable supports returns to the launch support instead of falling indefinitely');
}
{
 const v=body();let occupy=false;const jump=createRoadsterJump({ground:flat,clear:(_v,x,_y,z)=>!occupy||Math.hypot(x,z)>2});jump.update(v,{pressed:true,turn:0},.1);occupy=true;
 assert(jump.abort());assert.equal(v.position.y,0);assert(Math.hypot(v.position.x,v.position.z)>2,'abort searches a nearby supported clear recovery position');
 const saved=v.jetCooldown;v.position.y=0;jump.reset(v);assert.equal(v.jetActive,false);assert.equal(v.jetHeight,0);assert.equal(v.jetCooldown,saved,'teleport reset clears the old arc without refunding cooldown');
}
{
 const v=body();v.kind='sedan';const before=JSON.stringify(v),jump=createRoadsterJump(support);assert.equal(jump.update(v,{pressed:true,turn:0},.1).handled,false);assert.equal(JSON.stringify(v),before,'other car types retain all existing fields and physics');
 const roadster=body(),noSupport=createRoadsterJump();assert.equal(noSupport.update(roadster,{pressed:true,turn:0},.1).launched,false);assert.equal(noSupport.snapshot().jetReady,false,'absence of world clearance disables the feature safely');
}
console.log(JSON.stringify({status:'passed',peaks,scenarios:['bounded parabola','hold edge','cooldown','pause/resume','ceiling rejection','thin wall sweep','in-flight ceiling','raised landing','gap recovery','abort alternate support','teleport reset','other vehicles unchanged','missing support']}));

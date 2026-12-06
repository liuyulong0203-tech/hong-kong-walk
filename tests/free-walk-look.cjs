const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
class Events{
 constructor(){this.listeners=new Map();}
 addEventListener(type,fn,capture=false){const list=this.listeners.get(type)||[];list.push({fn,capture});this.listeners.set(type,list);}
 removeEventListener(type,fn,capture=false){this.listeners.set(type,(this.listeners.get(type)||[]).filter(l=>l.fn!==fn||l.capture!==capture));}
 send(type,data={}){const e={target:this,...data};for(const capture of [true,false])for(const l of this.listeners.get(type)||[])if(l.capture===capture)l.fn(e);}
 count(){return [...this.listeners.values()].reduce((n,a)=>n+a.length,0);}
}
global.window=new Events();global.document=new Events();document.hidden=false;document.activeElement=null;document.pointerLockElement=null;
const canvas=new Events(),captured=new Set();canvas.setPointerCapture=id=>captured.add(id);canvas.hasPointerCapture=id=>captured.has(id);canvas.releasePointerCapture=id=>captured.delete(id);
canvas.getBoundingClientRect=()=>({left:0,width:1920});
let clock=0,frameId=0;
const frames=new Map();
global.performance={now:()=>clock};
global.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId;};
global.cancelAnimationFrame=id=>frames.delete(id);
function tick(count){
 for(let i=0;i<count;i++){clock+=1000/60;const current=[...frames.values()];frames.clear();current.forEach(fn=>fn(clock));}
}
const deltas=[];let active=true;const controls=require('../app/free-walk-look.ts').bindFreeWalkLook(canvas,()=>active,(dx,dy)=>deltas.push([dx,dy]));
const move=(x,y=100,target=canvas)=>document.send('mousemove',{clientX:x,clientY:y,target,buttons:0});
move(100);move(140,90);assert.deepEqual(deltas,[[40,-10]],'unpressed mouse movement starts looking without a click');
let total=()=>deltas.reduce((n,[dx])=>n+dx,0),before=total();for(let i=0;i<120;i++){move(900);move(140);}assert.equal(total(),before,'rapid left/right changes preserve every delta without drift');
move(600,200,{});before=deltas.length;move(700,200);assert.equal(deltas.length,before,'return from menu hover starts with a fresh origin');move(710,200);assert.deepEqual(deltas.at(-1),[10,0]);
canvas.send('pointerleave');before=deltas.length;move(1200,300);assert.equal(deltas.length,before,'leaving the viewport resets the absolute origin');
active=false;controls.suspend();before=deltas.length;move(10);move(90);assert.equal(deltas.length,before,'open menu/map disables look');active=true;controls.resume();move(900);assert.equal(deltas.length,before);move(910);assert.deepEqual(deltas.at(-1),[10,0]);
document.activeElement={closest:()=>true};document.send('focusin',{target:document.activeElement});before=deltas.length;move(920);move(940);assert.equal(deltas.length,before,'focused text fields and controls do not move the view');document.activeElement=null;document.send('focusout');move(100);assert.equal(deltas.length,before);move(110);assert.deepEqual(deltas.at(-1),[10,0]);
// A focused start-menu button must not require another viewport click.
document.activeElement={closest:()=>false};controls.resume();move(100);before=deltas.length;move(120);assert.equal(deltas.length,before+1);document.activeElement=null;
document.exitPointerLock=()=>{document.pointerLockElement=null;document.send('pointerlockchange');};
document.pointerLockElement=canvas;document.send('pointerlockchange');before=deltas.length;document.send('mousemove',{target:canvas,clientX:5000,clientY:5000,movementX:12,movementY:-4});assert.deepEqual(deltas.at(-1),[12,-4]);assert.equal(deltas.length,before+1,'pointer lock uses only movement deltas, never the client-coordinate jump');
document.exitPointerLock();before=deltas.length;move(0);move(100);assert.equal(deltas.length,before,'browser Escape/unexpected unlock releases view even without a key event');controls.resume();move(800);assert.equal(deltas.length,before);move(810);assert.deepEqual(deltas.at(-1),[10,0]);
window.send('keydown',{code:'Escape'});before=deltas.length;move(100);move(120);assert.equal(deltas.length,before,'Escape also releases plain mouse look');controls.resume();move(200);move(210);assert.deepEqual(deltas.at(-1),[10,0]);
window.send('blur');before=deltas.length;move(500);move(600);assert.equal(deltas.length,before);window.send('focus');move(1500);assert.equal(deltas.length,before,'refocusing cannot use a stale cursor position');move(1510);assert.deepEqual(deltas.at(-1),[10,0]);
document.hidden=true;document.send('visibilitychange');before=deltas.length;move(800);assert.equal(deltas.length,before);document.hidden=false;document.send('visibilitychange');move(900);assert.equal(deltas.length,before);move(910);assert.deepEqual(deltas.at(-1),[10,0]);
canvas.send('pointerdown',{pointerType:'touch',pointerId:7,button:0,clientX:100,clientY:200});assert(captured.has(7));canvas.send('pointerdown',{pointerType:'touch',pointerId:8,button:0,clientX:500,clientY:800});assert.deepEqual([...captured],[7],'a second finger cannot steal the current drag');canvas.send('pointermove',{pointerType:'touch',pointerId:7,clientX:130,clientY:210});assert.deepEqual(deltas.at(-1),[30,10]);before=deltas.length;move(50);assert.equal(deltas.length,before,'touch-generated compatibility mouse input never doubles rotation');canvas.send('pointerup',{pointerId:7});assert.equal(captured.size,0);move(140);assert.equal(deltas.length,before);move(150);assert.deepEqual(deltas.at(-1),[10,0]);
// With one ordinary viewport width, the walking sensitivity at 1x only
// covers 286 degrees. Keep the physical pointer stationary for two full turns.
for(const direction of [-1,1]){
 move(960);move(direction<0?0:1919);
 const start=total();
 tick(400);
 assert((total()-start)*direction*.0026>4*Math.PI,'unlocked edge crosses two revolutions without more mouse events');
 move(960);const stopped=total();tick(10);assert.equal(total(),stopped,'return to middle stops immediately');
}
move(0);window.send('keydown',{code:'Escape'});assert.equal(frames.size,0);controls.resume();
canvas.send('pointerdown',{pointerType:'mouse',pointerId:1,button:0,clientX:200,clientY:90});
for(const position of [250,300]){
 canvas.send('pointermove',{pointerId:1,pointerType:'mouse',clientX:position,clientY:90});
 move(position,90);assert.deepEqual(deltas.at(-1),[50,0],'compatibility mousemove preserves the drag origin');
}
canvas.send('pointermove',{pointerId:1,pointerType:'mouse',clientX:1,clientY:90});
canvas.send('pointerup',{pointerId:1});assert.equal(frames.size,0);
move(1919);document.pointerLockElement=canvas;document.send('pointerlockchange');
assert.equal(frames.size,0,'native lock cancels edge drive');
for(const direction of [1,-1]){
 const start=total();
 for(let i=0;i<100;i++)document.send('mousemove',{target:canvas,clientX:300,clientY:90,movementX:direction*55,movementY:0});
 assert((total()-start)*direction*.0026>4*Math.PI,'native relative motion crosses two revolutions at a fixed screen coordinate');
}
document.exitPointerLock();controls.resume();
// Reproduce a browser error event with an unresolved pointer-lock Promise.
// Its later rejection must not clear a newer in-flight retry.
const attempts=[];canvas.requestPointerLock=()=>{const job={};attempts.push(job);return {then(resolve){job.resolve=resolve;return {catch(reject){job.reject=reject;}};}};};
controls.resume();controls.capture();controls.capture();assert.equal(attempts.length,1,'in-flight lock requests are not stacked');
document.send('pointerlockerror');controls.capture();assert.equal(attempts.length,2,'pointerlockerror permits retry even if the first Promise never settled');
attempts[0].reject();controls.capture();assert.equal(attempts.length,2,'stale rejection cannot clear the newer pending request');
attempts[1].reject();controls.capture();assert.equal(attempts.length,3,'ordinary Promise rejection also permits another click');
controls.dispose();assert.equal(window.count()+document.count()+canvas.count(),0);assert.equal(captured.size,0);
document.pointerLockElement=canvas;attempts[2].resolve();assert.equal(document.pointerLockElement,null,'late success after disposal releases capture');
console.log(JSON.stringify({status:'passed',rapidDirectionChanges:240,scenarios:['no-click mouse','UI hover','menu/map','focused input','start button focus','pointer-lock transitions','Escape','blur/focus','visibility','touch drag','error event retry','stale rejection','late capture cleanup','cleanup']}));

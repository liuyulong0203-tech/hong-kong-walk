const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three');
class Events{
 constructor(){this.events=new Map();}
 addEventListener(k,fn,capture=false){const list=this.events.get(k)||[];list.push({fn,capture:!!capture});this.events.set(k,list);}
 removeEventListener(k,fn,capture=false){this.events.set(k,(this.events.get(k)||[]).filter(l=>l.fn!==fn||l.capture!==!!capture));}
 send(k,data={}){let stopped=false;const event={preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){stopped=true;},...data};for(const capture of [true,false])for(const l of [...this.events.get(k)||[]]){if(stopped)break;if(l.capture===capture)l.fn(event);}return event;}
 count(){return[...this.events.values()].reduce((n,l)=>n+l.length,0);}
}
global.window=new Events();global.document=new Events();document.hidden=false;document.pointerLockElement=null;
const canvas=new Events();let captures=0,requests=0,exits=0;canvas.setPointerCapture=()=>captures++;
const grant=()=>{document.pointerLockElement=canvas;document.send('pointerlockchange');};
canvas.requestPointerLock=()=>{requests++;grant();};document.exitPointerLock=()=>{exits++;document.pointerLockElement=null;document.send('pointerlockchange');};
const avatarFile=require.resolve('../app/player-tripo.ts');require.cache[avatarFile]={id:avatarFile,filename:avatarFile,loaded:true,exports:{createPlayerHeroine:()=>({root:new T.Group(),ready:Promise.resolve(),setEquipmentVisible(){},setWaterAim(){},animate(){},aimEquipment(){},waterNozzle(out){return out.set(0,1.3,-.3);},dispose(){}})}};
const {createThirdPerson}=require('../app/third-person.ts'),{createPistolPlay}=require('../app/pistol-play.ts'),{createPistolAim}=require('../app/pistol-aim.ts');
const camera=new T.PerspectiveCamera(),player=createThirdPerson(camera,canvas,new Set(),()=>0,()=>true);player.enter(new T.Scene(),new T.Vector3(),new T.Vector3(0,0,-1));
let enabled=false,rounds=20;const pistol=createPistolPlay({canvas,camera,player,enabled:()=>enabled,consumeRound:()=>rounds-->0,trace:()=>undefined,hit:()=>false,empty(){}});
const heading=()=>{player.update(0);return player.info().heading;};const down=button=>canvas.send('pointerdown',{pointerType:'mouse',pointerId:1,button,buttons:button===2?2:1,clientX:100,clientY:100});
// Ordinary walking follows mouse motion before any click, including across
// frames where the unselected pistol updates its disabled state.
let before=heading();document.send('mousemove',{target:canvas,clientX:100,clientY:100,buttons:0});pistol.update(.016);document.send('mousemove',{target:canvas,clientX:120,clientY:100,buttons:0});assert(Math.abs(heading()-before+20*.0026)<1e-9);assert.equal(captures,0);
enabled=true;down(2);assert(pistol.state().aiming);assert.equal(requests,1);assert.equal(captures,0,'right-click aiming never begins camera drag');
before=heading();document.send('mousemove',{movementX:40,movementY:-12,buttons:0});assert(Math.abs(heading()-before+40*.0026)<1e-9,'locked mouse motion changes the view exactly once without holding a button');
before=heading();canvas.send('pointermove',{pointerType:'mouse',pointerId:1,buttons:0,clientX:500,clientY:500});assert.equal(heading(),before,'client-coordinate drag cannot apply a second rotation');
const ammo=rounds;down(0);pistol.update(.016);assert.equal(rounds,ammo-1);assert.equal(captures,0,'left shooting does not capture a drag');window.send('pointerup');assert(!pistol.state().shooting);
const frames=n=>{for(let i=0;i<n;i++)pistol.update(.05);};
frames(7);let savedRounds=rounds;down(0);window.send('pointerup');pistol.update(.016);assert.equal(rounds,savedRounds-1,'a complete down/up between rendered frames fires once');
savedRounds=rounds;for(let i=0;i<12;i++){down(0);window.send('pointerup');}pistol.update(.05);assert.equal(rounds,savedRounds,'quick clicks cannot bypass cooldown');frames(5);assert.equal(rounds,savedRounds-1,'rapid clicks queue at most one next shot');frames(10);assert.equal(rounds,savedRounds-1,'queued clicks never produce a delayed burst');
savedRounds=rounds;down(0);window.send('pointerup');window.send('keydown',{code:'Escape'});frames(7);assert.equal(rounds,savedRounds,'Escape clears a released but still queued click');
down(2);pistol.setFiring(true);pistol.setFiring(false);pistol.update(.016);assert.equal(rounds,savedRounds-1,'quick touch-button taps also preserve one down edge');frames(7);
down(0);down(2);assert(!pistol.state().aiming&&!pistol.state().shooting);assert.equal(document.pointerLockElement,null,'second right click releases aiming');
for(const release of [()=>{enabled=false;pistol.update(.016);enabled=true;},()=>window.send('keydown',{code:'Escape'}),()=>window.send('blur'),()=>{document.hidden=true;document.send('visibilitychange');document.hidden=false;},()=>document.exitPointerLock()]){
 down(2);down(0);release();assert(!pistol.state().aiming&&!pistol.state().shooting,'every exit path releases lock and held trigger');assert.equal(document.pointerLockElement,null);const old=rounds;for(let i=0;i<10;i++)pistol.update(.05);assert.equal(rounds,old,'leaving aim cannot leave residual automatic fire');
}
window.send('focus');
down(2);pistol.stop();document.send('mousemove',{target:canvas,clientX:900,clientY:400});before=heading();document.send('mousemove',{target:canvas,clientX:920,clientY:400});assert(Math.abs(heading()-before+20*.0026)<1e-9,'holstering/exiting the tool immediately returns ordinary free look');
player.setInputEnabled(false);enabled=false;pistol.stop();before=heading();document.send('mousemove',{target:canvas,clientX:940,clientY:400});assert.equal(heading(),before,'the world menu/map input gate disables the actual player');player.setInputEnabled(true);document.send('mousemove',{target:canvas,clientX:40,clientY:400});assert.equal(heading(),before,'closing UI resets the cursor origin');pistol.update(.016);document.send('mousemove',{target:canvas,clientX:60,clientY:400});assert(Math.abs(heading()-before+20*.0026)<1e-9,'closing UI resumes without a click and disabled pistol updates do not interrupt it');enabled=true;
before=heading();document.send('mousemove',{movementX:100,movementY:50});assert.equal(heading(),before,'unlocked mouse motion does not rotate the view');
// Browser unlock notification is asynchronous. Exercise both an asynchronously
// changed pointerLockElement and a synchronous element change with a late event.
const immediateExit=document.exitPointerLock;
for(const elementChangesEarly of [false,true]){
 const unlockEvents=[];
 document.exitPointerLock=()=>{exits++;if(elementChangesEarly)document.pointerLockElement=null;unlockEvents.push(()=>{document.pointerLockElement=null;document.send('pointerlockchange');});};
 const flushUnlock=()=>{while(unlockEvents.length)unlockEvents.shift()();};
 const expectFreeLook=label=>{const saved=heading();document.send('mousemove',{target:canvas,clientX:1200,clientY:800,buttons:0});assert.equal(heading(),saved,label+' resets the origin');document.send('mousemove',{target:canvas,clientX:1220,clientY:800,buttons:0});assert(Math.abs(heading()-saved+20*.0026)<1e-9,label+' resumes without a new click');};
 const expectReleased=label=>{const saved=heading();document.send('mousemove',{target:canvas,clientX:1300,clientY:800,buttons:0});document.send('mousemove',{target:canvas,clientX:1320,clientY:800,buttons:0});assert.equal(heading(),saved,label);};
 for(const release of [()=>down(2),()=>pistol.stop()]){down(2);assert(pistol.state().aiming);release();assert(!pistol.state().aiming);assert(unlockEvents.length);flushUnlock();expectFreeLook('intentional asynchronous unlock');}
 down(2);pistol.stop();window.send('keydown',{code:'Escape'});flushUnlock();expectReleased('Escape revokes a pending intentional resume');
 player.setInputEnabled(true);down(2);document.exitPointerLock();flushUnlock();expectReleased('browser-driven unlock still pauses free look after previous intentional resumes');
 player.setInputEnabled(true);down(2);pistol.stop();player.setInputEnabled(false);flushUnlock();expectReleased('opening a menu revokes a pending intentional resume');player.setInputEnabled(true);expectFreeLook('closing the menu after asynchronous unlock');
}
document.exitPointerLock=immediateExit;
const oldRequests=requests;canvas.send('pointerdown',{pointerType:'touch',pointerId:2,button:0,buttons:1,clientX:0,clientY:0});assert.equal(requests,oldRequests,'touch controls never request pointer lock');canvas.send('pointerup',{pointerId:2});
// A delayed browser acquisition after opening UI must release immediately.
const timers=new Map();let timerId=0;const nativeSetTimeout=global.setTimeout,nativeClearTimeout=global.clearTimeout;global.setTimeout=fn=>{timers.set(++timerId,fn);return timerId;};global.clearTimeout=id=>timers.delete(id);
canvas.requestPointerLock=()=>{requests++;};down(2);assert(pistol.state().aimPending);pistol.stop();grant();assert.equal(document.pointerLockElement,null);assert(!pistol.state().aiming);
// Silent legacy implementations must still give immediate usable mouse look,
// and must stop advertising a pending request after the bounded watchdog.
down(2);assert(pistol.state().aiming&&pistol.state().aimFallback&&pistol.state().aimPending);before=heading();document.send('mousemove',{target:canvas,clientX:140,clientY:104,buttons:0});assert(Math.abs(heading()-before+40*.0026)<1e-9,'fallback mouse look needs no held button and rotates exactly once');
for(const [id,fn]of [...timers]){timers.delete(id);fn();}assert(!pistol.state().aimPending&&pistol.state().aimError&&pistol.state().aimFallback,'a silent lock request cannot leave the UI permanently pending');
before=heading();document.send('mousemove',{target:{},clientX:900,clientY:400});assert.equal(heading(),before,'HUD motion cannot rotate the camera');document.send('mousemove',{target:canvas,clientX:900,clientY:400});assert.equal(heading(),before,'returning from HUD does not jump the camera');document.send('mousemove',{target:canvas,clientX:920,clientY:400});assert(heading()!==before);
before=heading();enabled=false;document.send('mousemove',{target:canvas,clientX:940,clientY:400});assert.equal(heading(),before);assert(!pistol.state().aiming);enabled=true;grant();assert.equal(document.pointerLockElement,null,'late grant after disabling fallback is rejected');
canvas.requestPointerLock=()=>{throw Error('denied');};down(2);assert(pistol.state().aimError&&pistol.state().aiming&&pistol.state().aimFallback);assert(!pistol.state().shooting);before=heading();document.send('mousemove',{target:canvas,clientX:125,clientY:100});assert(heading()!==before,'explicit lock rejection retains working screen-local aim');window.send('keydown',{code:'Escape'});before=heading();document.send('mousemove',{target:canvas,clientX:150,clientY:100});assert.equal(heading(),before,'Escape also releases fallback mouse look');
pistol.dispose();player.dispose();assert.equal(window.count()+document.count()+canvas.count(),0,'normal disposal removes all input listeners');
// Keep only the completion listeners needed to reject a legacy delayed request
// after disposal; remove those listeners as soon as the browser answers.
canvas.requestPointerLock=()=>{};const delayed=createPistolAim(canvas,()=>true,()=>assert.fail('disposed look'),()=>{});delayed.toggle();delayed.dispose();grant();assert.equal(document.pointerLockElement,null);assert.equal(document.count(),0);
global.setTimeout=nativeSetTimeout;global.clearTimeout=nativeClearTimeout;assert.equal(timers.size,0);
console.log(JSON.stringify({status:'passed',scenarios:38,asyncUnlockTimingVariants:2,requests,exits,rounds}));

const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts'),forward=new T.Vector3(0,0,1);
function fixture(walks=[{loop:false,p:[[1000,0,1000],[1400,0,1000]]}]){
 const life=createCityLife({roads:[],walks,trams:[],tracks:[]},[]);life.setPedestrianGround((_x,y)=>y);life.setPedestrianClear(()=>true);
 return life;
}
const state=(life,id)=>life.debugSnapshot()[id];
const source=(life,id)=>new T.Vector3(...state(life,id).position).add(new T.Vector3(0,0,-1.6));
function tick(life,seconds,player){for(let i=0;i<Math.ceil(seconds/.05);i++)life.update(.05,new T.Vector3(player.x,player.y+2,player.z),player);}
function punch(life,id,strike){const p=source(life,id);return life.hitPedestrianMelee(id,p,forward,strike);}

const life=fixture(),target=life.debugSnapshot().find(a=>a.kind==='person'&&a.id%3!==0),id=target.id,origin=source(life,id);
const candidates=life.meleeCandidates(origin,forward,2.2);assert.equal(candidates[0].id,id);assert(candidates.length<=4&&life.stats().lastMeleeCandidates<=96);
assert(!life.meleeCandidates(origin,forward.clone().negate(),2.2).some(a=>a.id===id),'actors behind the player are not melee targets');
assert(!life.meleeCandidates(origin.clone().add(new T.Vector3(0,3,0)),forward,2.2).some(a=>a.id===id),'another floor is not a melee target');
assert.deepEqual(life.meleeCandidates(origin,new T.Vector3(),2.2),[]);assert.deepEqual(life.meleeCandidates(origin,forward,NaN),[]);
assert.equal(life.hitPedestrianMelee(id,origin.clone().add(new T.Vector3(0,0,-10)),forward,'left').hit,false,'public hit also rejects remote targets');
assert.equal(life.hitPedestrianMelee(id,origin,forward.clone().negate(),'left').hit,false,'public hit also rejects rear targets');
let result=punch(life,id,'left');assert.deepEqual(result,{hit:true,killed:false,reaction:'flee'});assert.equal(state(life,id).healthPoints,80);assert(state(life,id).panic&&state(life,id).flinching);
assert.equal(punch(life,id,'left').hit,false,'one contact cannot deal damage repeatedly in the same frame');assert.equal(state(life,id).healthPoints,80);
for(const [strike,hp]of [['right',60],['kick',28],['left',8]]){tick(life,.2,source(life,id));result=punch(life,id,strike);assert(result.hit&&!result.killed&&!result.drop);assert.equal(state(life,id).healthPoints,hp);}
tick(life,.2,source(life,id));result=punch(life,id,'right');assert(result.killed&&result.drop);assert(result.drop.money>=20&&result.drop.money<=150);assert.equal(state(life,id).healthPoints,0);assert.equal(punch(life,id,'kick').hit,false);assert.equal(life.shootPedestrian(id,forward).hit,false);assert(!life.meleeCandidates(source(life,id),forward,2.2).some(a=>a.id===id));assert.equal(life.stats().deaths,1);
const mixed=fixture(),mixedId=mixed.debugSnapshot()[0].id;punch(mixed,mixedId,'left');tick(mixed,.2,source(mixed,mixedId));punch(mixed,mixedId,'kick');assert.equal(state(mixed,mixedId).healthPoints,48);assert(mixed.shootPedestrian(mixedId,forward).killed,'gun and melee share health and one death transition');

function fighting(){
 const crowd=fixture();let enabled=true,clear=true,damage=0,contacts=0;
 crowd.setPedestrianCounterattack({enabled:()=>enabled,clear:()=>{contacts++;return clear;},damage:value=>{damage+=value;}});
 const id=crowd.debugSnapshot().find(a=>a.kind==='person'&&a.id%3===0).id,player=source(crowd,id);
 return {crowd,id,player,get damage(){return damage;},get contacts(){return contacts;},setEnabled(value){enabled=value;},setClear(value){clear=value;}};
}
const fight=fighting();assert.equal(punch(fight.crowd,fight.id,'left').reaction,'retaliate');tick(fight.crowd,.5,fight.player);assert.equal(fight.damage,0,'visible wind-up precedes damage');tick(fight.crowd,.55,fight.player);assert.equal(fight.damage,6);tick(fight.crowd,.3,fight.player);assert.equal(fight.damage,6,'a swing applies only one damage event');
fight.setEnabled(false);tick(fight.crowd,2,fight.player);assert.equal(fight.damage,6);assert.equal(state(fight.crowd,fight.id).retaliation,null,'menus/death cancel the attack rather than queueing damage');fight.setEnabled(true);tick(fight.crowd,1,fight.player);assert.equal(fight.damage,6,'resuming cannot deliver a delayed strike');
const dodge=fighting();punch(dodge.crowd,dodge.id,'right');tick(dodge.crowd,.75,dodge.player);assert(state(dodge.crowd,dodge.id).retaliation.started!==undefined);dodge.player.z-=1.2;tick(dodge.crowd,.5,dodge.player);assert.equal(dodge.damage,0,'walking out of reach during the wind-up dodges the punch');
const wall=fighting();wall.setClear(false);punch(wall.crowd,wall.id,'left');tick(wall.crowd,2,wall.player);assert(wall.contacts>0);assert.equal(wall.damage,0,'a wall blocks NPC retaliation');
const dead=fighting();punch(dead.crowd,dead.id,'left');tick(dead.crowd,.65,dead.player);dead.crowd.shootPedestrian(dead.id,forward);dead.crowd.shootPedestrian(dead.id,forward);tick(dead.crowd,2,dead.player);assert.equal(dead.damage,0);assert.equal(dead.crowd.stats().retaliatingPedestrians,0,'death immediately removes the counterattacker');
const frightened=fighting();punch(frightened.crowd,frightened.id,'left');frightened.crowd.alertGunshot(frightened.player);assert.equal(state(frightened.crowd,frightened.id).retaliation,null,'gunfire interrupts a fistfight and triggers flight');
const budget=fighting();for(const actor of budget.crowd.debugSnapshot())punch(budget.crowd,actor.id,'left');assert(budget.crowd.stats().retaliatingPedestrians<=4);assert(budget.crowd.debugSnapshot().filter(a=>a.panic||a.retaliation).length<=8,'melee reactions stay bounded across different victims');

console.log(JSON.stringify({pedestrianMelee:'passed',damage:{left:20,right:20,kick:32,bullet:50,counterattack:6},health:100,maxCounterattackers:4,maxMeleeReactions:8,scenarios:['local cone and height','same-frame deduplication','shared health and single drop','wind-up and cooldown','menu/death cancellation','dodge','wall obstruction','gunfire interrupts','bounded reaction population']}));

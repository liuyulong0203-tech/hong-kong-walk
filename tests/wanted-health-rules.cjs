const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createArcadeState,registerPedestrianShot,registerPoliceKilled,damagePlayer,collectArcadePickup}=require('../app/arcade-state.ts');
const s=createArcadeState();assert.equal(s.health,100);registerPedestrianShot(s,false);assert.equal(s.danger,0);registerPedestrianShot(s,true);assert.equal(s.danger,1);registerPedestrianShot(s,true);assert.equal(s.danger,1);registerPoliceKilled(s);assert.equal(s.danger,3);registerPedestrianShot(s,true);assert.equal(s.danger,3);
for(const hp of [80,60,40,20,0]){assert.equal(damagePlayer(s,20),20);assert.equal(s.health,hp);}assert.equal(damagePlayer(s,20),0);assert.equal(s.health,0);collectArcadePickup(s,'star');assert.equal(s.danger,0);
console.log('Wanted and health rules passed: civilian 1 star; police 3 stars; 5 unarmoured hits of 20 HP');

const fs=require('fs'),path=require('path'),assert=require('assert'),project=path.resolve(__dirname,'..'),ts=require(project+'/node_modules/typescript');
const options={module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:options}).outputText,f);
const {createStaticBodyClearCache}=require(project+'/app/static-body-clear-cache.ts');
const body={x:14.1234567890123,y:4,z:31,yaw:.125,width:2.4,length:5.5,height:1.9};
let calls=0,allowed=true;const evaluate=b=>{calls++;return allowed&&b.width<3;},cache=createStaticBodyClearCache(evaluate,2048);
assert.equal(cache.check(body),true);for(let i=0;i<1000;i++)assert.equal(cache.check({...body}),true);assert.equal(calls,1);
for(const field of ['x','y','z','yaw','width','length','height']){const before=calls,changed={...body,[field]:body[field]+1e-10};assert.equal(cache.check(changed),true);assert.equal(calls,before+1,field+' must participate without quantization');assert.equal(cache.check({...changed}),true);assert.equal(calls,before+1);}
const beforeRound=calls;cache.check({...body,round:true});assert.equal(calls,beforeRound+1);
cache.check({...body,width:3.5});const rejectedCalls=calls;assert.equal(cache.check({...body,width:3.5}),false);assert.equal(calls,rejectedCalls,'negative results must be cached too');
allowed=false;cache.invalidate();assert.equal(cache.check(body),false);const afterInvalidation=calls;cache.check(body);assert.equal(calls,afterInvalidation);
cache.setCheck(()=>true);assert.equal(cache.check(body),true);assert.equal(cache.stats().revision,2);
const bounded=createStaticBodyClearCache(b=>b.x%2===0,3);for(let i=0;i<100;i++)bounded.check({...body,x:i});assert.equal(bounded.stats().entries,3);
const beforeEviction=bounded.stats().misses;bounded.check({...body,x:0});assert.equal(bounded.stats().misses,beforeEviction+1);assert.equal(bounded.stats().entries,3);
let invalidCalls=0;const invalid=createStaticBodyClearCache(()=>{invalidCalls++;return false;});for(let i=0;i<2;i++)invalid.check({...body,x:NaN});assert.equal(invalidCalls,2);assert.equal(invalid.stats().entries,0);
let reentrantCalls=0;const reentrant=createStaticBodyClearCache(()=>{reentrantCalls++;reentrant.invalidate();return true;});reentrant.check(body);reentrant.check(body);assert.equal(reentrantCalls,2);assert.equal(reentrant.stats().entries,0);
let throws=true,throwCalls=0;const failed=createStaticBodyClearCache(()=>{throwCalls++;if(throws)throw Error('rebuild');return true;});assert.throws(()=>failed.check(body),/rebuild/);throws=false;assert.equal(failed.check(body),true);assert.equal(throwCalls,2);

// Exercise the actual world layout callback and district-exit function. Their
// invalidation must prevent stale static results after the underlying scene changes.
const world=fs.readFileSync(project+'/app/world.ts','utf8'),source=ts.createSourceFile('world.ts',world,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
let layoutCallback,leaveNode;function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(source)==='createBuildingTransforms')layoutCallback=node.arguments[2];if(ts.isFunctionDeclaration(node)&&node.name?.text==='leaveDistrict')leaveNode=node;ts.forEachChild(node,visit);}visit(source);assert(layoutCallback&&leaveNode);
function bind(text,context,returned){const js=ts.transpileModule(text,{compilerOptions:options}).outputText;return new Function(...Object.keys(context),js+'\nreturn '+returned+';')(...Object.values(context));}
let sceneAllows=true,worldCalls=0;const staticWorld=createStaticBodyClearCache(()=>{worldCalls++;return sceneAllows;});
const onLayout=bind('const callback='+layoutCallback.getText(source),{invalidateTrafficGeometry:staticWorld.invalidate,invalidateRoutes(){},detail:{refreshBuildingBounds(){}},cells:{clear(){}},records:[],indexBuilding(){},glazing:{invalidate(){}},navigation:{destinations:[],invalidate(){}}},'callback');
assert.equal(staticWorld.check(body),true);sceneAllows=false;onLayout({committed:false,meshes:[],record:{},id:1});assert.equal(staticWorld.check(body),false,'uncommitted live building drags must invalidate');
sceneAllows=true;onLayout({committed:true,meshes:[],record:{},id:1});assert.equal(staticWorld.check(body),true,'committed layout changes must invalidate');
const leave=bind(leaveNode.getText(source),{toys:{exit(){}},stopDriving(){},player:{leave(){}},districtRequest:0,districts:{leave(){sceneAllows=false;}},invalidateTrafficGeometry:staticWorld.invalidate,camera:{updateProjectionMatrix(){}},controls:{}},'leaveDistrict');
leave();assert.equal(staticWorld.check(body),false,'district exit must invalidate its previous collision context');assert.equal(worldCalls,4);
console.log(JSON.stringify({repeatQueries:1000,exactNumericFields:7,roundField:true,blockedResults:true,boundedEntries:3,layoutDragAndCommit:true,districtExit:true,callbackReplacement:true,reentrantInvalidation:true,failedQueryRetry:true}));

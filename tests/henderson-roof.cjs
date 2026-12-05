const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{hendersonPlan,buildHenderson}=require('../app/henderson-model.ts'),{buildHendersonRoof,hendersonRoofEnvelope}=require('../app/henderson-roof.ts');
const curve=hendersonPlan(),plan=u=>curve.getPointAt(((u%1)+1)%1),roof=buildHendersonRoof(plan);roof.updateMatrixWorld(true);
const parts=name=>roof.children.filter(m=>m.name===name),box=m=>new T.Box3().setFromObject(m),near=(a,b)=>assert(Math.abs(a-b)<2e-4,`${a} differs from ${b}`);
assert(roof.userData.solarPanels>180,'photovoltaic field must occupy the long rear roof');
assert(roof.userData.terraceArea>90&&roof.userData.terraceArea<180,'front corner terrace must remain legible');
const solar=parts('Henderson_roof_photovoltaic_module');
for(const m of solar){const b=box(m);assert(b.max.z<-6.7&&b.min.y>189.5&&b.max.y<190);}
const band=parts('Henderson_roof_continuous_green_belt');assert.equal(band.length,1);const bandBox=box(band[0]);assert(bandBox.max.x-bandBox.min.x>35);assert(bandBox.max.z-bandBox.min.z>1.8);
const screen=parts('Henderson_roof_transparent_screen_upright');assert(screen.length>30);assert(screen.every(m=>box(m).max.y-box(m).min.y>6.8));assert(!roof.children.some(m=>m.name.includes('screen')&&m.geometry.type==='PlaneGeometry'),'open screen cannot become an opaque sheet');
const ray=new T.Raycaster(),cast=(x,z,meshes)=>{ray.set(new T.Vector3(x,194,z),new T.Vector3(0,-1,0));ray.far=20;return ray.intersectObjects(meshes,false);};
const glazing=parts('Henderson_roof_lower_curved_glazing');assert.equal(glazing.length,2);
for(const [x,z]of[[0,4],[8,9],[-12,4],[10,15]]){const h=cast(x,z,glazing);assert(h.length,'front glass roof has a gap');assert(h[0].point.y>181.4&&h[0].point.y<183.4);}
assert.equal(cast(-12,13,glazing).length,0,'new glazing must leave the terrace open');
const terrace=cast(-12,13,parts('Henderson_roof_exposed_white_front_terrace'));assert(terrace.length);near(terrace[0].point.y,178.6);
assert(hendersonRoofEnvelope({x:0,z:-15})>hendersonRoofEnvelope({x:0,z:15})+7,'rear roof needs its distinct raised profile');
near(hendersonRoofEnvelope({x:-12,z:13}),178.6);
let vertices=0;for(const m of roof.children){for(const key of['position','normal']){const a=m.geometry.getAttribute(key);assert(a);for(const n of a.array)assert(Number.isFinite(n),'invalid roof geometry');}vertices+=m.geometry.getAttribute('position').count;}
const assembled=buildHenderson();assembled.updateMatrixWorld(true);
assert(assembled.userData.roof.solarPanels===roof.userData.solarPanels);
assert(assembled.children.some(m=>m.name==='Henderson_roof_dark_photovoltaic_cells'),'roof lost in material batching');
assert(!assembled.children.some(m=>m.name==='Henderson_recessed_roof_platform'||m.name==='Henderson_rooftop_fan'),'old exposed flat roof remains');
const renderedGlass=assembled.children.filter(m=>m.material?.name==='Architectural_Glass_Henderson_curved_roof');assert(cast(8,9,renderedGlass).length,'roof lost after production merge');
console.log(JSON.stringify({hendersonSteppedRoof:'passed',solarPanels:solar.length,terraceArea:roof.userData.terraceArea,screenUprights:screen.length,roofVertices:vertices,levels:roof.userData.levels,productionMerge:'passed'}));

const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {HK_SHOP_CATALOG:catalog,HK_SHOP_ATLAS_LAYOUT:layout,createHKShopAssets,hkShopSignUV,hkShopFrontUV}=require('../app/hk-shop-signs.ts');
assert.equal(catalog.length,20);assert.equal(new Set(catalog.map(s=>s.name)).size,20);assert.equal(new Set(catalog.map(s=>s.english)).size,20);
for(const kind of ['convenience','cafe','pharmacy','produce','display','shutter'])assert(catalog.some(s=>s.front===kind));
assert(new Set(catalog.map(s=>s.background)).size>=16);
function overlap(a,b){return a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];}
const signs=[],fronts=[];
for(let i=0;i<20;i++){
 for(const v of [false,true])signs.push(hkShopSignUV(i,v));fronts.push(hkShopFrontUV(i));
 for(const getter of [j=>hkShopSignUV(j),j=>hkShopSignUV(j,true),hkShopFrontUV]){
  const uv=getter(i);assert(uv.every(Number.isFinite));assert(uv.every(n=>n>0&&n<1));assert(uv[0]<uv[2]&&uv[1]<uv[3]);
  assert.deepEqual(getter(i+20),uv);assert.deepEqual(getter(i-20),uv);
 }
}
for(const rects of [signs,fronts])for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)assert(!overlap(rects[i],rects[j]),'atlas rectangles must not overlap');
assert.deepEqual(hkShopSignUV(NaN),hkShopSignUV(0));assert.deepEqual(hkShopFrontUV(Infinity),hkShopFrontUV(0));
// No DOM is required for city generation, export tests, or server-side imports.
const headless=createHKShopAssets();assert(headless.signMaterial.map.isDataTexture);assert(headless.frontMaterial.map.isDataTexture);
assert.equal(headless.signMaterial.userData.nightLighting,false);assert.equal(headless.frontMaterial.userData.nightLighting,false);
assert.equal(headless.signMaterial.map,headless.signMaterial.emissiveMap);
assert.notEqual(headless.frontMaterial.map,headless.frontMaterial.emissiveMap,'shutters and frames must not glow with window interiors');
const textures=[headless.signMaterial.map,headless.frontMaterial.map,headless.frontMaterial.emissiveMap],materials=[headless.signMaterial,headless.frontMaterial];let freed=0;
for(const asset of [...textures,...materials])asset.addEventListener('dispose',()=>freed++);
headless.updateNight(1);const night=headless.signMaterial.emissiveIntensity;assert(night>.8&&night<=1);assert(headless.frontMaterial.emissiveIntensity<.5);
headless.updateNight(99);assert.equal(headless.signMaterial.emissiveIntensity,night);headless.updateNight(-1);assert(headless.signMaterial.emissiveIntensity<.15);
headless.updateNight(NaN);assert(Number.isFinite(headless.frontMaterial.emissiveIntensity));headless.dispose();headless.dispose();assert.equal(freed,5);
// Exercise the production canvas drawing branch, capturing painted labels and
// atlas dimensions. Geometry and UV checks above use the actual Three assets.
const text=[],canvases=[];
global.document={createElement(tag){assert.equal(tag,'canvas');const context=new Proxy({fillText(value){text.push(value);}},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});const c={width:0,height:0,getContext:()=>context};canvases.push(c);return c;}};
const browser=createHKShopAssets();assert.equal(canvases.length,3);assert.deepEqual(canvases.map(c=>[c.width,c.height]),[[layout.signSize,layout.signSize],[layout.frontSize,layout.frontSize],[layout.frontSize,layout.frontSize]]);
for(const shop of catalog){assert(text.includes(shop.name));assert(text.includes(shop.english));}
assert(browser.signMaterial.map.isCanvasTexture);assert(browser.frontMaterial.map.isCanvasTexture);browser.dispose();delete global.document;
console.log(JSON.stringify({status:'passed',shops:catalog.length,horizontalSigns:20,verticalSigns:20,storefronts:20,materials:2,textures:3,realTimeLights:0,scenarios:['unique original catalogue','disjoint atlas UVs and index wrapping','headless fallback','night emission mask and bounds','resource disposal','production canvas drawing branch']}));

const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
const legacy=process.argv.includes('--legacy-frames');
// A mutation run can reconstruct the old bar extent in memory, without ever
// writing production source, to prove this geometric regression catches it.
require.extensions['.ts']=(m,f)=>{let source=fs.readFileSync(f,'utf8');if(legacy&&f===path.join(root,'app','central-detail.ts')){const current='if(reliefTop>upperFrameBottom+.001)for(let j=0;j<=bayCount;j++){const p=at(j*bay,(upperFrameBottom+reliefTop)/2,.11);box(p[0],p[1],p[2],.13,reliefTop-upperFrameBottom,.22,metal,yaw);}';assert(source.includes(current),'Legacy sensitivity fixture requires the exact current bar builder');source=source.replace(current,'for(let j=0;j<=bayCount;j++){const p=at(j*bay,(reliefBottom+reliefTop)/2,.11);box(p[0],p[1],p[2],.13,reliefTop-reliefBottom,.22,metal,yaw);}');}m._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);};
const T=require('three'),{createCentralDetail}=require('../app/central-detail.ts'),{terrainHeight}=require('../app/city-model.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),manifest=read('manifest.json'),rows=manifest.tiles.flatMap(t=>read(t.key+'.json')),env=read('environment.json');
const detail=createCentralDetail(read('central-detail.json'),env,read('streetscape.json'),read('activity-paths.json'),new T.Texture());detail.ingest(manifest.landmarks);detail.ingest(rows);detail.addBuildings(rows);detail.finish();
const fronts=[],bars=new Map(),jambs=new Map(),fascias=[],up=new T.Vector3(0,1,0);let barFaces=0;
const add=(map,id,face)=>{let list=map.get(id);if(!list)map.set(id,list=[]);list.push(face);};
detail.root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.architectureId)return;const name=o.material.name;if(!['HK_shared_shopfront_atlas','Anodised_aluminium','Dark_window_reveals','HK_shared_shop_sign_atlas'].includes(name))return;
 const p=o.geometry.attributes.position,ids=o.geometry.attributes.architectureId;
 for(let i=0;i<p.count;i+=6){const a=new T.Vector3().fromBufferAttribute(p,i),b=new T.Vector3().fromBufferAttribute(p,i+1),c=new T.Vector3().fromBufferAttribute(p,i+2),edge=b.clone().sub(a),rise=c.clone().sub(a),width=edge.length(),height=rise.length();if(Math.abs(edge.y)>.002||Math.hypot(rise.x,rise.z)>.002||rise.y<=.001)continue;
  const normal=new T.Vector3().crossVectors(edge,rise).normalize(),mid=a.clone().add(b).multiplyScalar(.5),f={id:ids.getX(i),a,b,c,mid,width,height,low:a.y,high:c.y,normal,right:edge.clone().normalize()};
  if(name==='HK_shared_shopfront_atlas'){assert(Math.abs(height-2.9)<.001);fronts.push(f);}
  else if(name==='Anodised_aluminium'&&Math.abs(width-.13)<.001&&height>.01){add(bars,f.id,f);barFaces++;}
  else if(name==='Dark_window_reveals'&&Math.abs(width-.12)<.001&&Math.abs(height-3.1)<.001)add(jambs,f.id,f);
  else if(name==='HK_shared_shop_sign_atlas'&&width>2.5)fascias.push(f);
 }
});
const overlaps=[],missingJambs=[],normalGroups=new Map();let slopeFronts=0,shopsWithUpperBars=0;
for(const shop of fronts){
 const uphill=Math.abs(terrainHeight(env,shop.a.x,shop.a.z)-terrainHeight(env,shop.b.x,shop.b.z));if(uphill>.015)slopeFronts++;
 let directions=normalGroups.get(shop.id);if(!directions)normalGroups.set(shop.id,directions=[]);if(!directions.some(n=>n.dot(shop.normal)>.98))directions.push(shop.normal);
 let matchingUpper=false;
 for(const bar of bars.get(shop.id)||[]){
  // Only front faces of the 13 cm decorative mullions. Their 22 cm extrusion
  // reaches behind the 13 cm recessed display; unrelated door jambs differ.
  if(bar.normal.dot(shop.normal)<.995)continue;const delta=bar.mid.clone().sub(shop.mid),frontGap=delta.dot(shop.normal),u=delta.dot(shop.right);
  if(frontGap<-.001||frontGap>.22||Math.abs(u)>shop.width*.5-.035)continue;
  if(bar.low>=shop.high-.002&&bar.high>shop.high+.3)matchingUpper=true;
  const overlap=Math.min(shop.high,bar.high)-Math.max(shop.low,bar.low);if(overlap>.025)overlaps.push({building:shop.id,display:shop.mid.toArray(),bar:bar.mid.toArray(),overlap:+overlap.toFixed(3),slope:+uphill.toFixed(3)});
 }
 if(matchingUpper)shopsWithUpperBars++;
 // Both independent dark perimeter jambs remain at the display edges.
 const matches=(jambs.get(shop.id)||[]).filter(j=>{if(j.normal.dot(shop.normal)<.995)return false;const d=j.mid.clone().sub(shop.mid),u=d.dot(shop.right);return Math.abs(d.dot(shop.normal)-.415)<.004&&Math.abs(Math.abs(u)-(shop.width/2+.08))<.004&&Math.abs(j.low-(shop.low-.08))<.004;});
 if(!matches.some(j=>j.mid.clone().sub(shop.mid).dot(shop.right)<0)||!matches.some(j=>j.mid.clone().sub(shop.mid).dot(shop.right)>0))missingJambs.push(shop.id);
}
const stats=detail.stats(),corners=[...normalGroups.values()].filter(n=>n.length>1).length;
const result={status:overlaps.length?'failed':'passed',legacyFrames:legacy,sourceRows:rows.length,commercialFronts:fronts.length,fascias:fascias.length,decorativeBarFaces:barFaces,shopsWithUpperBars,slopeFronts,cornerBuildings:corners,obstructedFronts:new Set(overlaps.map(q=>JSON.stringify(q.display))).size,collisions:overlaps.length,missingPerimeterJambs:missingJambs.length,samples:overlaps.slice(0,8)};
console.log(JSON.stringify(result));
assert.equal(fronts.length,4168,'Retain every previously placed commercial frontage');assert.equal(fronts.length,stats.shopfronts);assert.equal(fascias.length,fronts.length,'Every storefront retains its fascia');assert.equal(stats.shopTypes,20);assert.equal(stats.projectingSigns,1994);assert.equal(stats.verticalSigns,1011);
assert.equal(missingJambs.length,0,'Preserve the shop-specific perimeter door/display frames');assert(slopeFronts>100&&corners>100,'The city-wide sample includes sloped streets and corners');assert.equal(overlaps.length,0,'Upper-facade silver mullions must not cross ground-floor shop displays');assert(barFaces>10000&&shopsWithUpperBars>2000,'Keep upper-storey architectural relief');detail.dispose();

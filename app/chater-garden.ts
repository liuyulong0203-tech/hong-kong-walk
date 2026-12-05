import {buildChaterEntryPlanting,inWorldEntryPlanting,cutEntryPlanting,cutLocalEntryPlanting} from './chater-entry-planting';
import {buildChaterPerimeter} from './chater-perimeter';
import {cutCourtApproach,cutLocalCourtApproach,inCourtApproach,courtApproachHeight,buildCourtApproach,buildGardenUndercroft,buildClosedGardenEdge} from './chater-court-approach';
import {buildRoundedStreetCorner,cutStreetCorner,cornerGround} from './chater-street-corner';
import {cascadeHeight,cascadeBlocks} from './chater-cascade-access';
import {plazaBelt,plazaBeltBoundary,plazaStair,plazaStairBoundary,buildPlazaStair} from './chater-plaza-edge';
import {poolEdgeHeight,cutPoolEdgeFloor,buildPoolEdge,plazaGardenPlan,refinePoolPlazaSurface,levelWestPlaza,westPlazaPlan} from './chater-pool-edge';
import {createChaterPavers} from './chater-pavers';
import {buildChaterFrontage,inFrontageBed,frontageHeight,cutFrontageBed} from './chater-frontage';
import {parkBoundary,gardenBoundary,pavementBoundary,pavementOuter,pavementInner,pavementLawnEdge,parkPlan,gardenPlan,pavementPlan,planRegion,planFloor,planBorder} from './chater-site-plan';
import {buildChaterEntrance,entranceGround,CHATER_ENTRANCE,cutEntranceFloor} from './chater-entrance';
import {buildChaterCascade} from './chater-cascade';
import {buildMurrayColonnade} from './chater-murray';
import {chaterPoolRing,westPoolRing,chaterPoolRings,inChaterPool,cascadeBank,cascadeBankShrubs,gardenBeds,inGardenBed} from './chater-water-layout';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {createTropicalTree} from './tropical-landscape';
import {leafCanopy} from './leaf-canopy';
import type {RouteData} from './city-life';
import {createPoolCoping} from './pool-coping';

// Photo reconstruction, in metres. Road alignment is taken from the city survey;
// individual planting positions and pool dimensions are photo-derived estimates.
// Sources: user photographs; HK Film Office location 86 (Chater Garden).
const C=Math.cos(.278),S=Math.sin(.278),CX=206,CZ=535;
export function chaterLocal(x:number,z:number){const dx=x-CX,dz=z-CZ;return{u:dx*C+dz*S,v:-dx*S+dz*C};}
export function chaterWorld(u:number,v:number):[number,number]{return[CX+u*C-v*S,CZ+u*S+v*C];}
const entranceRegion=planRegion([[CHATER_ENTRANCE.left,-48],[CHATER_ENTRANCE.right,-48],[CHATER_ENTRANCE.right,CHATER_ENTRANCE.landing],[CHATER_ENTRANCE.left,CHATER_ENTRANCE.landing]].map(([u,v])=>chaterWorld(u,v)));
const region=planRegion(parkBoundary.map(([u,v])=>chaterWorld(u,v))),pavementRegion=planRegion(pavementBoundary.map(([u,v])=>chaterWorld(u,v))),stairRegion=planRegion(plazaStairBoundary.map(([u,v])=>chaterWorld(u,v)));
export const inChaterGarden=(x:number,z:number,margin=0)=>inWorldEntryPlanting(x,z,margin+.25)||entranceRegion.contains(x,z,margin)||region.contains(x,z,margin)||pavementRegion.contains(x,z,margin)||stairRegion.contains(x,z,margin);
export const cutChaterGarden=(p:Float32Array)=>cutEntryPlanting(cutCourtApproach(cutStreetCorner(entranceRegion.cut(stairRegion.cut(pavementRegion.cut(region.cut(p)))))));
export const cutChaterPavement=pavementRegion.cut;
 const cutCourtAndPlanting=(p:Float32Array)=>cutLocalEntryPlanting(cutLocalCourtApproach(p));
const mainPool=chaterPoolRing;
// Refine only curved grade transitions, after cutting replacement entrances.
// Re-evaluating cut vertices is essential: clipping a coarse triangle otherwise
// leaves its old interpolated height at a precisely modelled landing edge.
type PlazaRefinementStats={inputTriangles:number;nondegenerateTriangles:number;refinedInputTriangles:number;outputTriangles:number};
function refinePlazaSurface(p:Float32Array,height:(u:number,v:number)=>number,stats:PlazaRefinementStats){
 const out:number[]=[],at=(u:number,v:number):Point=>[u,height(u,v),v],mid=(a:Point,b:Point)=>at((a[0]+b[0])/2,(a[2]+b[2])/2);
 function triangle(a:Point,b:Point,c:Point,depth=0){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a),centre=at((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3),error=Math.max(Math.abs(ab[1]-(a[1]+b[1])/2),Math.abs(bc[1]-(b[1]+c[1])/2),Math.abs(ca[1]-(c[1]+a[1])/2),Math.abs(centre[1]-(a[1]+b[1]+c[1])/3));if(error>.0012&&depth<8){triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);}else out.push(...a,...b,...c);}
 for(let i=0;i<p.length;i+=9){
  stats.inputTriangles++;
  const a:Point=[p[i],p[i+1],p[i+2]],b:Point=[p[i+3],p[i+4],p[i+5]],c:Point=[p[i+6],p[i+7],p[i+8]],area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  // planFloor represents triangles as quads(a,b,c,c); clipping can retain the
  // second zero-area triangle. Never subdivide a line into more line triangles.
  if(Math.abs(area)<1e-9)continue;stats.nondegenerateTriangles++;
  const court=Math.max(a[0],b[0],c[0])>=-62&&Math.min(a[0],b[0],c[0])<=-59&&Math.max(a[2],b[2],c[2])>=25&&Math.min(a[2],b[2],c[2])<=38;
  if(court){stats.refinedInputTriangles++;triangle(at(a[0],a[2]),at(b[0],b[2]),at(c[0],c[2]));}else out.push(...a,...b,...c);
 }
 stats.outputTriangles+=out.length/9;return new Float32Array(out);
}
export function createChaterGarden(ground:(x:number,z:number)=>number,env?:T.Texture){
 const root=new T.Group();root.name='Chater_Garden_photo_reconstruction';root.position.set(CX,0,CZ);root.rotation.y=-.278;
 const g=new PhotoGeometry(),obstacles:{u:number;v:number;w:number;d:number;top:number}[]=[];
 // The park collision path bypasses generic building collisions, so retain
 // the two surveyed service-shaft footprints here at both ground/deck levels.
 for(const [x,z,top]of [[198.12,485.55,18.7],[212.37,489.64,24.5]]){const{u,v}=chaterLocal(x,z);obstacles.push({u,v,w:10.82,d:4.38,top});}
 const material=(name:string,color:number,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({name:'Chater_'+name,color,roughness,metalness,envMapIntensity:.12});
 const stone=material('warm_granite_paths',0x999d95),coping=material('ivory_pool_coping',0xc9cfc5,.55),brown=material('brown_aggregate_cascade',0x826653),soil=material('planting_soil',0x655749),grass=material('garden_lawn',0x405a36),rail=material('green_metal_rail',0x315a50,.4,.5),steel=material('stainless_steel',0xc2cbc8,.24,.78),wood=material('boardwalk_timber',0x8a7560),dark=material('pool_tile',0x25545d,.5),seam=material('paving_joints',0x9b9d92);
 const glass=new T.MeshPhysicalMaterial({name:'Chater_glass_balustrade',color:0x9bc7c0,roughness:.15,metalness:.15,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide,envMap:env});

 const pavementHeight=(u:number,v:number)=>{const[x,z]=chaterWorld(u,v);return ground(x,z)+.115;};
 const localGround=(u:number,v:number)=>{const stairs=entranceGround(u,v);if(stairs!==undefined)return stairs;const[x,z]=chaterWorld(u,v),edge=Math.max(0,parkPlan.distance(u,v));return levelWestPlaza(u,v,T.MathUtils.lerp(ground(x,z)+.035,5.65,Math.min(1,edge/4)));};
 const courtTerrainGround=(x:number,z:number)=>{const{u,v}=chaterLocal(x,z);return T.MathUtils.lerp(ground(x,z),5.53,T.MathUtils.smoothstep(westPlazaPlan.distance(u,v),-.75,0));};
 const beltHeight=(u:number,v:number)=>localGround(u,v)+.13+.13*T.MathUtils.smoothstep(plazaBelt.distance(u,v),0,1.25);
 const courtPlazaGround=(u:number,v:number)=>plazaBelt.contains(u,v)?beltHeight(u,v):localGround(u,v);
 const plazaRefinement:PlazaRefinementStats={inputTriangles:0,nondegenerateTriangles:0,refinedInputTriangles:0,outputTriangles:0};
 const plaza=createChaterPavers(),pavement=createChaterPavers(),edgeStone=material('site_boundary_granite',0xc2c5b8,.9);
 pavement.name='Chater_curved_sidewalk_pavers';pavement.color.set(0x999d95);
 // The pool-side triangular patch is part of the continuous plaza paving.
 planFloor(g,parkBoundary,[gardenBoundary],localGround,plaza);
 planFloor(g,gardenBoundary,chaterPoolRings,localGround,plaza);
 planFloor(g,pavementBoundary,[],pavementHeight,pavement);
 buildRoundedStreetCorner(g,root,ground,pavement,edgeStone);
 const pavementPositions=new Float32Array((g.bins.get(pavement)||[]).flatMap(geo=>Array.from(geo.attributes.position.array)));
 for(let i=0;i<pavementPositions.length;i+=3){const[x,z]=chaterWorld(pavementPositions[i],pavementPositions[i+2]);pavementPositions[i]=x;pavementPositions[i+2]=z;}
 planBorder(g,parkBoundary,.18,localGround,edgeStone);
 // No decorative boundary through the walkable pool-side plaza.
 planBorder(g,pavementOuter,.26,pavementHeight,edgeStone,false);
 planBorder(g,pavementLawnEdge,.16,pavementHeight,edgeStone,false);
 // Remove the sloping apron below the new flight, including its crossing kerbs.
 // The exact same footprint also cuts the city's terrain/grass and drives walking.
 for(const [m,parts]of g.bins){const clipped:T.BufferGeometry[]=[];for(const part of parts){let p=cutEntranceFloor(cutCourtAndPlanting(cutFrontageBed(plazaStair.cut(part.attributes.position.array as Float32Array))));if(m===plaza)p=refinePoolPlazaSurface(refinePlazaSurface(cutPoolEdgeFloor(plazaBelt.cut(p)),localGround,plazaRefinement),localGround);if(p.length){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.computeVertexNormals();clipped.push(geo);}part.dispose();}g.bins.set(m,clipped);}
 const plazaSurface=new Float32Array((g.bins.get(plaza)||[]).flatMap(part=>Array.from(part.attributes.position.array)));
 buildCourtApproach(g,courtTerrainGround,plaza,material('court_approach_steps',0xc2c5b8,.9),courtPlazaGround);
 const rampAdjoiningHeight=(u:number,v:number)=>plazaBelt.contains(u,v)?beltHeight(u,v):parkPlan.contains(u,v)?localGround(u,v):pavementHeight(u,v);
 const plazaSteps=buildPlazaStair(g,pavementHeight,plaza,edgeStone,(u,v)=>poolEdgeHeight(u,v,localGround)??localGround(u,v),rampAdjoiningHeight);
 buildPoolEdge(g,localGround,plazaSurface,plaza);
 const beltMaterial=material('plaza_belt_groundcover',0x354d31);
 planFloor(g,plazaBeltBoundary,[],beltHeight,beltMaterial);
 // The rounded end's coarse soil triangles meet at different interpolated
 // heights. Give those existing faces buried side walls: this closes the thin
 // oblique opening without shifting their tops, the coping or either path.
 const soilClosure=beltMaterial.clone();soilClosure.name='Chater_planter_tip_closed_soil_edges';
 for(const part of g.bins.get(beltMaterial)??[]){const p=part.attributes.position.array;for(let i=0;i<p.length;i+=9){const a:Point=[p[i],p[i+1],p[i+2]],b:Point=[p[i+3],p[i+4],p[i+5]],c:Point=[p[i+6],p[i+7],p[i+8]];if(Math.max(a[0],b[0],c[0])< -42||Math.max(a[2],b[2],c[2])<55||Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-8)continue;const low=Math.min(a[1],b[1],c[1],ground(...chaterWorld(a[0],a[2])),ground(...chaterWorld(b[0],b[2])),ground(...chaterWorld(c[0],c[2])))-.38;for(const [A,B]of [[a,b],[b,c],[c,a]]){g.quad([A[0],low,A[2]],A,B,[B[0],low,B[2]],soilClosure);g.quad([B[0],low,B[2]],B,A,[A[0],low,A[2]],soilClosure);}g.quad([a[0],low,a[2]],[b[0],low,b[2]],[c[0],low,c[2]],[c[0],low,c[2]],soilClosure);}}
 const closedEdgeStone=edgeStone.clone();closedEdgeStone.name='Chater_continuous_grounded_paving_edges';
 buildClosedGardenEdge(g,plazaBeltBoundary,(u,v)=>ground(...chaterWorld(u,v)),(u,v)=>beltHeight(u,v)+.028,closedEdgeStone);
 // The terrain is cut exactly at the park outline. Close its south edge below
 // the suspended decorative fascia; otherwise oblique rays pass under the
 // surface and expose the sea. The ramp remains an uninterrupted opening.
 for(let i=0;i<parkBoundary.length;i++){const a=parkBoundary[i],b=parkBoundary[(i+1)%parkBoundary.length];if(Math.min(a[1],b[1])<37)continue;const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.12);for(let j=0;j<n;j++){const p:[number,number]=[T.MathUtils.lerp(a[0],b[0],j/n),T.MathUtils.lerp(a[1],b[1],j/n)],q:[number,number]=[T.MathUtils.lerp(a[0],b[0],(j+1)/n),T.MathUtils.lerp(a[1],b[1],(j+1)/n)];if(plazaStair.contains((p[0]+q[0])/2,(p[1]+q[1])/2,.13))continue;buildClosedGardenEdge(g,[p,q],(u,v)=>ground(...chaterWorld(u,v)),(u,v)=>localGround(u,v)+.025,closedEdgeStone,false,.12);}}
 // A continuous graded flower bed fills the southern garden edge inside white.
 const bankRing:Ring=[[-22,44],[42,41],[46,44.8],[20.5,49],[-5,52.8],[-23.5,55]];
 const bank=planRegion(bankRing);
 const bankHeight=(u:number,v:number)=>localGround(u,v)+.10+.68*T.MathUtils.smoothstep(bank.distance(u,v),0,2.1);
 planFloor(g,bankRing,[],bankHeight,soil);planBorder(g,bankRing,.22,(u,v)=>localGround(u,v)+.11,edgeStone);
 // Paver joints follow the curved sidewalk, never continue across the asphalt.
 for(let i=1;i<pavementOuter.length;i++){const a=pavementOuter[i-1],b=pavementOuter[i],A=pavementInner[i-1],B=pavementInner[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.25);for(let j=0;j<n;j++){const t=j/n,p:[number,number]=[T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t)],q:[number,number]=[T.MathUtils.lerp(A[0],B[0],t),T.MathUtils.lerp(A[1],B[1],t)];planBorder(g,[p,q],.018,(u,v)=>pavementHeight(u,v)+.004,seam,false);}}
 function beam(a:Point,b:Point,r:number,m:T.Material){const d=new T.Vector3(...b).sub(new T.Vector3(...a)),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),matrix=new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(d,.5),q,new T.Vector3(1,1,1));g.put(new T.CylinderGeometry(r,r,d.length(),6),m,matrix);}
 function railing(a:number[],b:number[],y=5.7,glassRail=false){const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/2),at=(t:number,h:number):Point=>[T.MathUtils.lerp(a[0],b[0],t),h,T.MathUtils.lerp(a[1],b[1],t)];beam(at(0,y+.84),at(1,y+.84),.035,glassRail?steel:rail);if(glassRail){g.quad(at(0,y+.06),at(0,y+.82),at(1,y+.82),at(1,y+.06),glass);}else beam(at(0,y+.12),at(1,y+.12),.027,rail);for(let i=0;i<=n;i++){beam(at(i/n,y),at(i/n,y+.88),.037,glassRail?steel:rail);if(i<n&&!glassRail){beam(at(i/n,y+.15),at((i+1)/n,y+.81),.019,rail);beam(at(i/n,y+.81),at((i+1)/n,y+.15),.019,rail);}}}
 const water=new T.MeshStandardMaterial({name:'Chater_water',color:0x59a6b6,roughness:.15,metalness:.52,envMap:env,envMapIntensity:.8});
 const poolCopings=chaterPoolRings.map(r=>createPoolCoping(r)),whiteCoping=material('white_rounded_pool_coping',0xf4f1e7,.72);
 for(const rim of poolCopings){g.put(rim.geometry,whiteCoping);rim.seams.traverse(o=>{if(o instanceof T.Mesh)g.put(o.geometry,o.material as T.Material);});}
 function pool(ring:Ring,name:string){g.prism(ring,5.05,.25,dark);const shape=new T.Shape(ring.map(([u,v])=>new T.Vector2(u,-v))),geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);const m=new T.Mesh(geo,water);m.position.y=5.55;m.name=name;m.receiveShadow=true;root.add(m);}
 pool(mainPool,'Chater_Garden_reflective_water');pool(westPoolRing,'Chater_Garden_west_water');
 // Individual nozzles and narrow streams, not a solid fountain primitive.
 const jet=new T.MeshBasicMaterial({name:'Chater_fountain_streams',color:0xd2f3ee,transparent:true,opacity:.7,depthWrite:false});
 const northCascade=buildChaterCascade();root.add(northCascade.root);
 const fountain=new PhotoGeometry();const jetPoints:Point[]=[];
 // Fountain rows follow the connected pool instead of crossing reclaimed land.
 for(let v=-17;v<=-5;v+=2.8)for(const u of [30.2,33.3,37.5])if(inChaterPool(u,v)&&inChaterPool(u-.7,v)&&inChaterPool(u+.7,v))jetPoints.push([u,5.56,v]);
 for(let u=28;u<=40;u+=3)jetPoints.push([u,5.56,6.8]);
 for(let v=-33;v<=-8;v+=3.5)for(const u of [-39.8,-35.3])if(Math.hypot(u+37.6,v+19)>1.9)jetPoints.push([u,5.56,v]);
 for(let u=-17;u<=23;u+=5)jetPoints.push([u,5.56,-35.2]);
 for(let i=jetPoints.length-1;i>=0;i--)if(northCascade.blocked(jetPoints[i][0],jetPoints[i][2]))jetPoints.splice(i,1);
 jetPoints.forEach(([u,y,v],i)=>{g.cylinder(u,5.3,v,.045,.4,dark);const h=.52+(i%5)*.19;fountain.cylinder(u,y+.1,v,.016,h,jet,.03);const halo=new T.TorusGeometry(.18,.013,3,14);halo.rotateX(-Math.PI/2);halo.translate(u,y+.015,v);fountain.put(halo,jet);});root.add(fountain.finish('Chater_Garden_fountains'));
 // A shallow upper sheet spills over the brown trapezoidal walls into the blue basin.
 const inner:Ring=[[28.5,-.7],[38.5,-.7],[38.5,4.7],[28.5,4.7]],outer:Ring=[[27.7,-1.5],[39.3,-1.5],[39.3,5.5],[27.7,5.5]];
 g.prism(inner,5.32,1.82,brown);for(let i=0;i<4;i++){const a=inner[i],b=inner[(i+1)%4],c=outer[(i+1)%4],d=outer[i];g.quad([a[0],7.2,a[1]],[b[0],7.2,b[1]],[c[0],6.4,c[1]],[d[0],6.4,d[1]],brown);}g.prism([[28.75,-.45],[38.25,-.45],[38.25,4.45],[28.75,4.45]],7.16,.03,water);
 const fallMaterial=new T.ShaderMaterial({name:'Chater_animated_waterfall',transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform float time;void main(){float stripe=.5+.5*sin((p.x+p.z)*48.+sin(p.y*12.-time*5.));float drop=.5+.5*sin(p.y*27.+time*9.+p.x*3.);gl_FragColor=vec4(.76,.91,.89,.15+stripe*.26+drop*.12);}'});
 const falls=new PhotoGeometry();for(let i=0;i<4;i++){const a=outer[i],b=outer[(i+1)%4];falls.quad([a[0],6.41,a[1]],[b[0],6.41,b[1]],[b[0],5.56,b[1]],[a[0],5.56,a[1]],fallMaterial);const A=inner[i],B=inner[(i+1)%4];falls.quad([A[0],7.215,A[1]],[B[0],7.215,B[1]],[b[0],6.42,b[1]],[a[0],6.42,a[1]],fallMaterial);}root.add(falls.finish('Chater_sheet_waterfalls'));
 // Natural planting groups: dark mature foliage, fresh green, yellow-green and
 // cooler grey-green; retain the existing burgundy understory separately.
 const shrubPalette=[0x42663c,0x5e7f42,0x7d904b,0x577365,0x4b723b,0x80574e];
 const shrubTone=(p:{u:number;v:number;red?:boolean})=>p.red?5:Math.abs(Math.imul(Math.floor(p.u/5),17)+Math.imul(Math.floor(p.v/6),13))%5;
 const foliageMaterials=shrubPalette.map((color,i)=>{const m=material(i===5?'burgundy_planting':'hedge_leaves_'+i,color);m.vertexColors=true;m.side=T.DoubleSide;return m;});
 const shrubGeometries=[leafCanopy(819,360),leafCanopy(819,90),leafCanopy(819,24)],shrubs:{u:number;v:number;y:number;w:number;h:number;d:number;red?:boolean}[]=[];
 // The white line bounds the inner garden, not the separate frontage flower bed.
 const shrub=(u:number,v:number,w=1.1,h=.65,d=w,red=false,y=5.68)=>{if(gardenPlan.contains(u,v)||inFrontageBed(u,v))shrubs.push({u,v,w,h,d,red,y});};
 // Overlapping shrubs and a lower planted edge form one continuous ribbon.
 const beltPlants:{u:number;v:number}[]=[];
 for(let row=0,v=-39;v<63;v+=1.05,row++)for(let u=-78+(row%2)*.52;u<-32;u+=1.05){
  if(inCourtApproach(u,v)||plazaBelt.distance(u,v)<.76||plazaStair.contains(u,v,1))continue;
  const variation=(Math.sin(u*31.7+v*73.1)+1)/2;
  shrubs.push({u,v,y:beltHeight(u,v),w:.85+variation*.12,h:.55+variation*.43,d:.87+variation*.10});beltPlants.push({u,v});
 }
 for(let row=0,v=-39;v<63;v+=.8,row++)for(let u=-78+(row%2)*.4;u<-32;u+=.8){const inset=plazaBelt.distance(u,v);if(inCourtApproach(u,v)||inset<.3||inset>.78||plazaStair.contains(u,v,.65))continue;shrubs.push({u,v,y:beltHeight(u,v),w:.57,h:.28,d:.57});beltPlants.push({u,v});}
 // Dense low planting follows the tapered inner shore in the new aerial reference.
 g.prism(cascadeBank,5.65,.18,stone);g.prism(cascadeBank,5.835,.012,soil);
 for(const[u,v]of cascadeBankShrubs){shrub(u,v,.67,.5,.83,false,5.85);obstacles.push({u,v,w:1.35,d:1.6,top:6.8});}
 // Potted topiary follows the plaza side of the white garden boundary.
 for(const [u,v] of [[-50.2,-34],[-52,-23],[-54,-9],[-44,7],[-33,22],[-32,34],[-33,46],[-36.5,53]]){const y=localGround(u,v);g.cylinder(u,y,v,.7,.43,stone,.78);g.cylinder(u,y+.425,v,.61,.025,soil);shrubs.push({u,v,w:.64,h:.77,d:.64,y:y+.47});obstacles.push({u,v,w:1.45,d:1.45,top:y+1.9});}
 for(const ring of gardenBeds){const bed=new PhotoGeometry();bed.prism(ring,5.65,.06,soil);bed.prism(ring,5.712,.015,grass);for(const[m,parts]of bed.bins)for(const part of parts){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(gardenPlan.clip(part.attributes.position.array as Float32Array),3));geo.computeVertexNormals();g.put(geo,m);part.dispose();}for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(dx,dv);for(let t=0;t<len;t+=1.3){const n=Math.min(len,t+1.3),u=a[0]+dx*t/len,v=a[1]+dv*t/len,U=a[0]+dx*n/len,V=a[1]+dv*n/len;if(gardenPlan.contains(u,v,.01)&&gardenPlan.contains(U,V,.01))railing([u,v],[U,V]);const x=u-dv/len*.7,z=v+dx/len*.7;if(inGardenBed(x,z))shrub(x,z,.79,.67);}}}
 for(let u=-23;u<46;u+=1.15)for(let v=41;v<55;v+=1.15)if(bank.contains(u,v)&&gardenPlan.contains(u,v))shrub(u,v,.72,.3+.08*(Math.round(u+v)%3),.72,Math.round(u-v)%19===0,bankHeight(u,v));
 // Understory fills the user-marked planted islands, with open paths between.
 for(let i=0;i<130;i++){const u=-40+(i*11.71%79),v=-29+(i*7.37%69);if(inGardenBed(u,v)&&!inChaterPool(u,v))shrub(u,v,1.1+i%3*.3,.7+i%4*.2,1.25,i%8===0);}
 const shrubBatches:{rows:typeof shrubs;transforms:Float32Array;meshes:T.InstancedMesh[];selected:number[][];coreTransforms:Float32Array;cores:T.InstancedMesh[];coreSelected:number[][]}[]=[];
 function batchShrubs(tone:number){
  const rows=shrubs.filter(p=>shrubTone(p)===tone),dummy=new T.Object3D(),transforms=new Float32Array(rows.length*16),coreTransforms=new Float32Array(rows.length*16);
  const coreMaterial=material('clipped_hedge_core_'+tone,shrubPalette[tone]);coreMaterial.color.multiplyScalar(.72);
  const cores=new T.InstancedMesh(hedgeCore,coreMaterial,rows.length);
  rows.forEach((p,i)=>{dummy.position.set(p.u,p.y+p.h,p.v);dummy.scale.set(p.w,p.h,p.d);dummy.rotation.y=i*2.4;dummy.updateMatrix();dummy.matrix.toArray(transforms,i*16);dummy.rotation.y=0;dummy.scale.set(p.w*.84,p.h*.86,p.d*.84);dummy.updateMatrix();cores.setMatrixAt(i,dummy.matrix);dummy.matrix.toArray(coreTransforms,i*16);});
  const meshes=shrubGeometries.map((geometry,level)=>{const mesh=new T.InstancedMesh(geometry,foliageMaterials[tone],rows.length);mesh.name='Chater_shrub_leaf_geometry_LOD_'+level;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);(mesh.instanceMatrix.array as Float32Array).set(transforms);mesh.computeBoundingSphere();mesh.count=level===0?rows.length:0;mesh.castShadow=level===0;mesh.receiveShadow=true;root.add(mesh);return mesh;});
  cores.name='Chater_clipped_hedges';cores.castShadow=cores.receiveShadow=true;root.add(cores);
  const farMaterial=material('distant_hedge_crown_'+tone,shrubPalette[tone]);farMaterial.color.multiplyScalar(.9);
  const farCores=new T.InstancedMesh(hedgeFarCore,farMaterial,rows.length);farCores.name='Chater_clipped_hedges_distant';farCores.count=0;farCores.receiveShadow=true;root.add(farCores);
  for(const mesh of [cores,farCores]){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);(mesh.instanceMatrix.array as Float32Array).set(coreTransforms);mesh.count=rows.length;mesh.computeBoundingSphere();}farCores.count=0;
  shrubBatches.push({rows,transforms,meshes,selected:[rows.map((_,i)=>i),[],[]],coreTransforms,cores:[cores,farCores],coreSelected:[rows.map((_,i)=>i),[]]});
 }
 const shrubView=new T.Vector3(Infinity,Infinity,Infinity),localView=new T.Vector3(),inverseRoot=new T.Matrix4();let shrubTime=-Infinity,shrubZoom=0;
 function updateShrubs(time:number,camera?:T.Camera){
  if(!camera)return;
  const zoom=(camera as T.PerspectiveCamera).isPerspectiveCamera?Math.max(.35,camera.projectionMatrix.elements[5]/1.73):1;
  if(zoom===shrubZoom&&time-shrubTime<.2&&shrubView.distanceToSquared(camera.position)<16)return;
  if(zoom===shrubZoom&&shrubView.distanceToSquared(camera.position)<1)return;
  shrubTime=time;shrubZoom=zoom;shrubView.copy(camera.position);root.updateWorldMatrix(true,false);localView.copy(camera.position).applyMatrix4(inverseRoot.copy(root.matrixWorld).invert());
  const orthographic=(camera as T.OrthographicCamera).isOrthographicCamera;
  for(const b of shrubBatches){const selected:number[][]=[[],[],[]],coreSelected:number[][]=[[],[]];
   b.rows.forEach((p,i)=>{const distance=Math.hypot(p.u-localView.x,p.y+p.h-localView.y,p.v-localView.z)/zoom;coreSelected[orthographic||distance<100?0:1].push(i);if(orthographic||distance<300)selected[orthographic?1:distance<36?0:distance<100?1:2].push(i);});
   for(let level=0;level<3;level++){const ids=selected[level],old=b.selected[level];if(ids.length===old.length&&ids.every((id,i)=>id===old[i]))continue;
    const mesh=b.meshes[level],array=mesh.instanceMatrix.array as Float32Array;ids.forEach((id,i)=>array.set(b.transforms.subarray(id*16,id*16+16),i*16));mesh.count=ids.length;
    if(ids.length){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,ids.length*16);mesh.instanceMatrix.needsUpdate=true;}
   }b.selected=selected;
   // Fine leaf blades are subpixel in aerial views. Keep every plant and its
   // colour with a coarse crown; nearby cores and foliage retain their geometry.
   for(let level=0;level<2;level++){const ids=coreSelected[level],old=b.coreSelected[level];if(ids.length===old.length&&ids.every((id,i)=>id===old[i]))continue;
    const mesh=b.cores[level],array=mesh.instanceMatrix.array as Float32Array;ids.forEach((id,i)=>array.set(b.coreTransforms.subarray(id*16,id*16+16),i*16));mesh.count=ids.length;
    if(ids.length){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,ids.length*16);mesh.instanceMatrix.needsUpdate=true;}
   }b.coreSelected=coreSelected;
  }
 }
 const treeBins=new Map<T.Material,T.BufferGeometry[]>(),parkTreeMaterials=new Map<T.Material,T.MeshStandardMaterial>();let palmCount=0;
 function tree(u:number,v:number,kind:'fanPalm'|'royalPalm'|'banyan',scale=1,tall=0,y=5.7){if(!gardenPlan.contains(u,v,.05)&&!inFrontageBed(u,v))return;const model=createTropicalTree(kind,1+Math.abs(Math.round(u*13+v))%3);model.position.set(u,y,v);model.rotation.y=(u+v)*.61;model.scale.set(scale*(kind==='banyan'?1.5:1.6),scale,scale*(kind==='banyan'?1.5:1.6));model.updateMatrixWorld(true);model.traverse(o=>{if(!(o instanceof T.Mesh))return;const geo=o.geometry.clone();
 // Start from each species' original leaf colours; vary whole crowns subtly,
 // without a uniform dark-green multiplier or changing shared city-tree assets.
 const leafColors=geo.getAttribute('color');if(leafColors){const color=new T.Color(),variation=.9+(Math.sin(u*2.13+v*1.7)+1)*.15;for(let i=0;i<leafColors.count;i++){color.fromBufferAttribute(leafColors,i).multiplyScalar(variation);color.offsetHSL(kind==='fanPalm'?.012:kind==='royalPalm'?-.012:0,kind==='fanPalm'?-.065:0,kind==='royalPalm'?.012:0);leafColors.setXYZ(i,color.r,color.g,color.b);}}
 if(tall){const p=geo.getAttribute('position');for(let i=0;i<p.count;i++){const yy=p.getY(i);p.setY(i,yy+Math.min(1,Math.max(0,yy/(kind==='fanPalm'?4.4:7)))*tall);}geo.computeVertexNormals();}geo.applyMatrix4(o.matrixWorld);const source=o.material as T.MeshStandardMaterial;let m=parkTreeMaterials.get(source);if(!m){m=source.clone();m.envMap=null;m.envMapIntensity=.08;if(!m.name.includes('leaf'))m.color.multiplyScalar(.9);parkTreeMaterials.set(source,m);}const arr=treeBins.get(m)||[];arr.push(geo);if(kind!=='banyan'&&m.name.includes('leaf')){const more=geo.clone(),center=new T.Vector3(u,y+(kind==='fanPalm'?6.2:9.8)*scale+tall*scale,v),mat=new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z);more.applyMatrix4(mat);more.rotateY(.65);more.scale(.92,.9,.92);more.translate(center.x,center.y-.4,center.z);arr.push(more);}treeBins.set(m,arr);});if(kind!=='banyan')palmCount++;obstacles.push({u,v,w:.65,d:.65,top:y+15});}
 [[-27,9],[-24,12],[-21,10],[-38,18],[-29,21],[-20,21],[-3,2],[0,1],[4,12],[-5,13],[15,-26],[17,-16],[15,-10],[-4,-26.7],[0,-22],[-31,34],[-20,35]].forEach(([u,v],i)=>tree(u,v,i%5===0?'royalPalm':'fanPalm',1+(i%3)*.08,7+(i%4)*1.2));
 [[30.2,.5],[36.8,3.1]].forEach(([u,v])=>{g.box(u,7.19,v,1.8,.25,1.8,coping);g.box(u,7.45,v,1.5,.03,1.5,soil);tree(u,v,'royalPalm',.63,0,7.5);});
 [[-22,-26],[-11,35],[6,-28.2],[-42,29],[17,5],[-21,-8]].forEach(([u,v],i)=>tree(u,v,'banyan',1.05+i%3*.25));
 [[-23,3],[-23,26],[7,10],[3,26],[-37,36],[15,8],[-2,-14]].forEach(([u,v])=>tree(u,v,'royalPalm',.38));
 [[-22,5],[-33,17],[-23,4],[-25,25],[-5,8],[4,10],[16,-26],[15,-11],[-2,-27],[-36,35],[-5,-27.5],[19,-19]].forEach(([u,v],i)=>tree(u,v,'banyan',.68+(i%3)*.12));
 [[-28,35],[-14,36],[8,35],[24,35],[35,23],[29,17]].forEach(([u,v],i)=>tree(u,v,'banyan',.85+i%2*.15));
 // Keep the widened court-side plaza open; trees root only inside the garden.
 for(const[u,v]of [[-17,47],[-5,46],[11,45],[28,44],[39,43]])tree(u,v,'banyan',.8,0,bankHeight(u,v));
 const frontage=buildChaterFrontage(g,shrub,tree);
 const entrance=buildChaterEntrance(g,{stone,coping,steel,rail,soil,grass},shrub,tree);
 const deckY=CHATER_ENTRANCE.deck,murray=buildMurrayColonnade(g,shrub,tree);
 const perimeter=buildChaterPerimeter(g,{stone,coping,steel,rail,soil,grass},localGround,(u,v,w,h,d,red,y)=>shrubs.push({u,v,w,h,d,red,y}));
 for(const[m,parts]of treeBins){const geo=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());const mesh=new T.Mesh(geo,m);mesh.name='Chater_tropical_'+m.name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);}
 // Benches, lamp posts and bins; the west pool sculpture was removed per markup.
 for(const[u,v,yaw]of [[28.5,13.5,Math.PI],[33.5,13.5,Math.PI],[37.5,13.5,Math.PI],[-44.6,-2,Math.PI/2],[-14.4,27,Math.PI/2],[-45.1,-33,Math.PI/2],[1,28,0]]){
  const matrix=new T.Matrix4().makeRotationY(yaw);matrix.setPosition(u,localGround(u,v)-5.65,v);
  const part=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>{const geo=new T.BoxGeometry(w,h,d);geo.translate(x,y+h/2,z);g.put(geo,m,matrix);};
  for(let i=0;i<5;i++)part(0,6.06,-.28+i*.14,2.1,.06,.11,wood);for(const x of [-.8,.8])part(x,5.65,0,.10,.41,.5,rail);part(0,6.28,-.34,2.1,.48,.08,wood);
  obstacles.push({u,v,w:Math.abs(Math.sin(yaw))>.5?.8:2.1,d:Math.abs(Math.sin(yaw))>.5?2.1:.8,top:localGround(u,v)+1.11});
 }
 for(const[u,v]of [[-45,0],[-11,31.8],[23,-28],[21,19.5],[-9,-41.2]]){const y=localGround(u,v);g.cylinder(u,y,v,.065,3.1,rail);g.box(u,y+3.1,v,.42,.08,.42,rail);g.box(u,y+2.85,v,.25,.25,.25,coping);g.cylinder(u+1,localGround(u+1,v),v,.27,.82,rail);}
 // Paving joint lines stop at planted beds and pools.
 for(let u=-47;u<49;u+=3)for(let v=-39;v<40;v+=3){if(!plazaGardenPlan.contains(u,v)||inChaterPool(u,v)||inGardenBed(u,v)||bank.contains(u,v))continue;g.box(u,5.661,v,2.9,.004,.018,seam);}
 const entryPlanting=buildChaterEntryPlanting(g,ground,courtPlazaGround,(u,v,w,h,d,red,y)=>shrubs.push({u,v,w,h,d,red,y}));root.add(entryPlanting.root);
 // Match the sphere's axis-aligned extent instead of shrinking distant crowns
 // to the inscribed icosahedron's 0.85 radius along each principal axis.
 const hedgeCore=new T.SphereGeometry(1,12,8),hedgeFarCore=new T.IcosahedronGeometry(1/Math.sqrt((5+Math.sqrt(5))/10),0);for(let tone=0;tone<shrubPalette.length;tone++)batchShrubs(tone);
 for(const m of [...g.bins.keys()])if(m.name.includes('plaza_belt_groundcover')||m===edgeStone){const parts=g.bins.get(m)!;g.bins.set(m,parts.map(part=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(cutCourtAndPlanting(part.attributes.position.array as Float32Array),3));geo.computeVertexNormals();part.dispose();return geo;}));}
 buildGardenUndercroft(g,ground);root.add(g.finish('Chater_Garden_built_details'));root.userData={photoReconstruction:true,palms:palmCount,hedgePlants:shrubs.length,plantingPalette:shrubPalette.map(c=>'#'+c.toString(16)),fountainNozzles:jetPoints.length,entrance:entrance.stats,frontage,plazaStair:plazaSteps.stats,plazaBelt:{boundary:plazaBeltBoundary,plants:beltPlants.length,width:3.77},plazaPavers:plaza.userData,plazaRefinement,sitePlan:{parkBoundary,gardenBoundary,pavementOuter,pavementInner:pavementLawnEdge,plaza:'outside white / inside red'},murray:murray.stats,perimeter:perimeter.stats,entryPlanting:entryPlanting.stats,waterLayout:'two-independent-pools-with-southern-groves',source:'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=86',estimatedDimensions:true};
 function height(x:number,z:number,reference=5.65){const approachUV=chaterLocal(x,z),perimeterY=perimeter.height(approachUV.u,approachUV.v,reference);if(perimeterY!==undefined)return perimeterY;const entryY=entryPlanting.height(approachUV.u,approachUV.v);if(entryY!==undefined)return entrance.height(approachUV.u,approachUV.v,reference)??entryY;const approachY=courtApproachHeight(approachUV.u,approachUV.v,courtTerrainGround,courtPlazaGround);if(approachY!==undefined)return approachY;const corner=cornerGround(x,z,ground);if(corner!==undefined)return corner;if(!inChaterGarden(x,z))return undefined;const{u,v}=chaterLocal(x,z);const plazaStep=plazaSteps.height(u,v);if(plazaStep!==undefined)return plazaStep;if(pavementPlan.contains(u,v))return pavementHeight(u,v);if(plazaBelt.contains(u,v))return beltHeight(u,v);const shore=poolEdgeHeight(u,v,localGround);if(shore!==undefined)return shore;const entry=entrance.height(u,v,reference);if(entry!==undefined)return entry;if(inFrontageBed(u,v))return murray.height(u,v,reference)??frontageHeight(u,v);if(bank.contains(u,v))return bankHeight(u,v);const cascade=cascadeHeight(u,v,reference);if(cascade!==undefined)return cascade;const elevated=murray.height(u,v,reference);if(elevated!==undefined)return elevated;for(const coping of poolCopings){const rim=coping.height(u,v);if(rim!==undefined)return rim;}if(inChaterPool(u,v))return 5.32;return localGround(u,v);}
 function canWalk(x:number,z:number,y:number){const uv=chaterLocal(x,z);if(perimeter.blocked(uv.u,uv.v,y))return false;if(perimeter.height(uv.u,uv.v,y-.85)!==undefined)return true;if(entryPlanting.blocked(uv.u,uv.v,y))return false;if(inCourtApproach(uv.u,uv.v))return true;if(!inChaterGarden(x,z))return true;const{u,v}=chaterLocal(x,z);if(plazaStair.contains(u,v)||poolEdgeHeight(u,v,localGround)!==undefined)return true;if(pavementPlan.contains(u,v))return true;if(plazaBelt.contains(u,v,.2)&&y<beltHeight(u,v)+2.3)return false;if(murray.blocked(u,v,y)||entrance.blocked(u,v,y))return false;if(entrance.onDeck(u,v)&&y>deckY+.1)return !obstacles.some(o=>o.top>12&&Math.abs(u-o.u)<o.w/2+.25&&Math.abs(v-o.v)<o.d/2+.25&&y<o.top+.2);if(murray.height(u,v,y-.85)!==undefined)return true;if(inFrontageBed(u,v)&&y<frontageHeight(u,v)+1.4)return false;if(cascadeBlocks(u,v,y)||bank.contains(u,v)&&y<bankHeight(u,v)+1.0||inGardenBed(u,v)&&y<6.9)return false;return !obstacles.some(o=>Math.abs(u-o.u)<o.w/2+.25&&Math.abs(v-o.v)<o.d/2+.25&&y<o.top+.2);}
 const lines:number[][][]=[
 [[-30.4,63.7],[-30.4,54],[-39,47],[-47,40]],
 [[-58,-40],[-58,14],[-55,30],[-47,30],[-47,28]],
 [[-71,-7],[-58,-7],[-58,-4],[-47,-4]],
 [[-58,-40],[-47,-40],[-47,-4]],
 [[-47,-4],[-47,12],[-44,12],[-45,28],[-11,30],[-11,-28]],
 [[-11,-3],[21.8,-3],[21.8,10.8],[40.5,10.8],[41.4,10.8]],
 [[-11,22],[22.5,22],[22.5,10.8]],
 [[-47,28],[-47,40]],
 [[-47,-40],[-47,-39.9],[23.6,-39.9],...Array.from({length:9},(_,i)=>{const a=-Math.PI/2+i*Math.PI/16;return [40.2+3.28*Math.cos(a),-36.7+3.28*Math.sin(a)];}),[43.8,-35.5],[43.8,-18]],
 [[-48,-48],[-48,-40]],[[-31.5,-48],[-31.5,-40]],
 [[-47,28],[-47,30],[-52,30]],
 [[-11,-28],[-11,-29],[-20.5,-29],[-20.5,-39.9]]
 ];
 const walks:RouteData[]=lines.map(line=>{const p:number[][]=[];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let j=i===1?0:1;j<=n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),[x,z]=chaterWorld(u,v);p.push([x,height(x,z,5.65)??localGround(u,v),z]);}}return{name:'遮打花园步道',width:2,loop:false,p};});
 walks.push({name:'遮打花园观景平台',width:2,loop:false,p:Array.from({length:166},(_,i)=>-18+i/3).map(v=>{const[x,z]=chaterWorld(44.5,v);return[x,height(x,z,v<=-17?5.65:12)??5.65,z];})});
 function canDrive(x:number,z:number,y:number){const{u,v}=chaterLocal(x,z);
  if(inChaterPool(u,v)||perimeter.blocked(u,v,y)||entryPlanting.blocked(u,v,y)||murray.blocked(u,v,y)||entrance.blocked(u,v,y)||cascadeBlocks(u,v,y))return false;
  // Enclosed beds retain their metal guards. Open planted banks, however,
  // are terrain: tyres judge their real slope and kerb instead of an invisible wall.
  if(inGardenBed(u,v)&&y<6.9)return false;
  return !obstacles.some(o=>Math.abs(u-o.u)<o.w/2+.12&&Math.abs(v-o.v)<o.d/2+.12&&y<o.top+.2);
 }
 return{root,walks,height,canWalk,canDrive,pavementPositions,update(time:number,camera?:T.Camera){updateShrubs(time,camera);fallMaterial.uniforms.time.value=time;northCascade.update(time);},dispose(){fallMaterial.dispose();northCascade.dispose();}};
}

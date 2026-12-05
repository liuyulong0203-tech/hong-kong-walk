import * as T from 'three';
import {PhotoGeometry,type Ring} from './photo-geometry';
import {planFloor,planBorder,planRegion,plazaWestEdge,parkPlan} from './chater-site-plan';
const C=Math.cos(.278),S=Math.sin(.278),world=(u:number,v:number):[number,number]=>[206+u*C-v*S,535+u*S+v*C];
const local=(x:number,z:number):[number,number]=>[(x-206)*C+(z-535)*S,-(x-206)*S+(z-535)*C];
const apron:Ring=[[-87.3,-39],[-77.7,-39],[-77.7,18],[-69.5,18],[-69.5,25],[-61.5,25],[-61.5,37],[-68.3,44],[-76.1,37.5],[-86.6,31.1],[-87.3,29]];
const lawn:Ring=[[-85,-36.7],[-80,-36.7],[-80,17.8],[-85,17.8]];
const stair:Ring=[[-73.4,26],[-61.5,26],[-61.5,37],[-73.4,37]];
const lawnPlan=planRegion(lawn),apronPlan=planRegion(apron),stairPlan=planRegion(stair);
const apronWorld=planRegion(apron.map(p=>world(...p))),stairWorld=planRegion(stair.map(p=>world(...p)));
type Ground=(x:number,z:number)=>number;
type PlazaGround=(u:number,v:number)=>number;
function apronHeight(u:number,v:number,ground:Ground,plaza:PlazaGround){
 const base=ground(...world(u,v))+.12;
 if(lawnPlan.contains(u,v))return base-.075;
 if(!parkPlan.contains(u,v))return base;
 // The apron replaces part of the park's surface, not merely the survey
 // terrain. Join the park at the exact cut edge to avoid an open blue wedge.
 return T.MathUtils.lerp(base,plaza(u,v),1-T.MathUtils.smoothstep(apronPlan.distance(u,v),0,2.4));
}
const upperLandingHeight=(u:number,v:number,plaza:PlazaGround)=>T.MathUtils.lerp(5.65,plaza(-61.5,v),T.MathUtils.clamp((u+65)/3.5,0,1));
// Meet the surveyed forecourt at the lower landing's west edge, then reach the
// common first-riser datum. Geometry and walking use this same gentle blend.
function lowerLandingHeight(u:number,v:number,ground:Ground){
 const base=ground(...world(-69.2,31.5))+.12,edge=ground(...world(-73.4,v))+.12;
 return T.MathUtils.lerp(edge,base,T.MathUtils.clamp((u+73.4)/4.2,0,1));
}
export const cutCourtApproach=(p:Float32Array)=>stairWorld.cut(apronWorld.cut(p));
export const cutLocalCourtApproach=(p:Float32Array)=>stairPlan.cut(apronPlan.cut(p));
export const inCourtApproach=(u:number,v:number)=>stairPlan.contains(u,v)||apronPlan.contains(u,v);
export function courtApproachHeight(u:number,v:number,ground:(x:number,z:number)=>number,plaza:PlazaGround=()=>5.65){
 if(stairPlan.contains(u,v)){
  const base=ground(...world(-69.2,31.5))+.12;
  if(u< -69.2)return lowerLandingHeight(u,v,ground);if(u> -65)return upperLandingHeight(u,v,plaza);
  return base+(5.65-base)/7*Math.min(7,Math.floor((u+69.2)/.6)+1);
 }
 if(apronPlan.contains(u,v))return apronHeight(u,v,ground,plaza);
 return undefined;
}
export function buildCourtApproach(g:PhotoGeometry,ground:(x:number,z:number)=>number,paving:T.Material,stone:T.Material,plaza:PlazaGround=()=>5.65){
 const at=(u:number,v:number)=>ground(...world(u,v))+.12;
 const grass=new T.MeshStandardMaterial({name:'Court_entry_rectangular_lawn',color:0x607843,roughness:1});
 const apronGeo=new PhotoGeometry();planFloor(apronGeo,apron,[lawn],(u,v)=>apronHeight(u,v,ground,plaza),paving,.45);planFloor(apronGeo,lawn,[],(u,v)=>at(u,v)-.075,grass);planBorder(apronGeo,lawn,.14,at,stone);for(const [m,parts]of apronGeo.bins)for(const part of parts){
  let positions=part.attributes.position.array as Float32Array;
  if(m===paving){
   const refined:number[]=[];type P=[number,number,number];
   const mid=(a:P,b:P):P=>{const u=(a[0]+b[0])/2,v=(a[2]+b[2])/2;return[u,apronHeight(u,v,ground,plaza),v];};
   function triangle(a:P,b:P,c:P,depth=0){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a),error=Math.max(Math.abs(ab[1]-(a[1]+b[1])/2),Math.abs(bc[1]-(b[1]+c[1])/2),Math.abs(ca[1]-(c[1]+a[1])/2));if(error>.006&&depth<5){triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);}else refined.push(...a,...b,...c);}
   for(let i=0;i<positions.length;i+=9){const a:P=[positions[i],positions[i+1],positions[i+2]],b:P=[positions[i+3],positions[i+4],positions[i+5]],c:P=[positions[i+6],positions[i+7],positions[i+8]];if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))>1e-9)triangle(a,b,c);}positions=new Float32Array(refined);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(stairPlan.cut(positions),3));geo.computeVertexNormals();g.put(geo,m);part.dispose();
 }
 // Close the whole replaced footprint below both adjoining grades. The outer
 // forecourt is also 12 cm above the old terrain, so it needs a short skirt.
 for(let i=0;i<apron.length;i++){const a=apron[i],b=apron[(i+1)%apron.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);for(let j=0;j<n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),U=T.MathUtils.lerp(a[0],b[0],(j+1)/n),V=T.MathUtils.lerp(a[1],b[1],(j+1)/n),y=apronHeight(u,v,ground,plaza),Y=apronHeight(U,V,ground,plaza),low=Math.min(y,Y,at(u,v),at(U,V))-.35;g.quad([u,low,v],[u,y,v],[U,Y,V],[U,low,V],stone);}}
 const base=ground(...world(-69.2,31.5))+.12,rise=(5.65-base)/7,foundation=Math.min(base,...stair.map(([u,v])=>at(u,v)))-.2;
 function landing(left:number,right:number,height:(u:number,v:number)=>number){
  const ring:Ring=[[left,26],[right,26],[right,37],[left,37]];
  planFloor(g,ring,[],height,paving,.45);
  // Close every exposed edge down below the adjoining forecourt, with outward
  // winding. The former surface-only landings exposed the blue sea below them.
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let j=0;j<n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),U=T.MathUtils.lerp(a[0],b[0],(j+1)/n),V=T.MathUtils.lerp(a[1],b[1],(j+1)/n);g.quad([u,foundation,v],[u,height(u,v),v],[U,height(U,V),V],[U,foundation,V],stone);}}
  g.quad([left,foundation,26],[right,foundation,26],[right,foundation,37],[left,foundation,37],stone);
 }
 landing(-73.4,-69.2,(u,v)=>lowerLandingHeight(u,v,ground));
 landing(-65,-61.5,(u,v)=>upperLandingHeight(u,v,plaza));
 // Closed blocks provide outward-facing risers, side cheeks and an underside.
 // The old riser quads faced uphill and disappeared when viewed from below.
 for(let i=0;i<7;i++){const u=-69.2+i*.6,y=base+(i+1)*rise;g.box(u+.3,foundation,31.5,.6,y-foundation,11,stone);}
 // Slim handrails flank the wide seven-rise entrance without narrowing its centre.
 const metal=new T.MeshStandardMaterial({name:'Court_entry_stair_rail',color:0x738782,metalness:.65,roughness:.35});
 for(const v of [26.15,36.85]){const pts:T.Vector3[]=[];for(let i=0;i<=7;i++){const u=-69.2+i*.6,y=base+i*rise;g.cylinder(u,y,v,.027,.92,metal);pts.push(new T.Vector3(u,y+.92,v));}const rail=new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.032,5,false);g.put(rail,metal);}
}
// The roadside garden edge has a stone fascia with open space below and inset
// piers. It follows the curved planted edge rather than forming a freestanding wall.
export function buildGardenUndercroft(g:PhotoGeometry,ground:(x:number,z:number)=>number){
 const fascia=new T.MeshStandardMaterial({name:'Chater_raised_edge_granite_fascia',color:0x8b918b,roughness:.92}),soffit=new T.MeshStandardMaterial({name:'Chater_raised_edge_soffit',color:0x59675e,roughness:1});
 const lines:Ring[]=[plazaWestEdge.filter(p=>p[1]>=37),[[-27,59.2],[-5,56.3],[22,52.5],[49,48.3]]];
 for(const line of lines){let distance=0;
 for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv),nx=-dv/len*.72,nz=du/len*.72;
  g.quad([a[0],5.34,a[1]],[b[0],5.34,b[1]],[b[0],6.07,b[1]],[a[0],6.07,a[1]],fascia);
  g.quad([a[0],5.34,a[1]],[a[0]+nx,5.34,a[1]+nz],[b[0]+nx,5.34,b[1]+nz],[b[0],5.34,b[1]],soffit);
  for(let along=4.5-distance;along<=len;along+=4.5){const u=a[0]+du*along/len+nx*.55,v=a[1]+dv*along/len+nz*.55,y=ground(...world(u,v));if(y<5.34)g.box(u,y,v,.30,5.35-y,.38,fascia);}distance=(distance+len)%4.5;
}
}
}

/** A capped, two-sided stone strip joining a raised surface to the real ground.
 * Dense samples are important around the graded flower-bed end: metre-long
 * side faces interpolated below the bed, leaving a visible blue slit. */
export function buildClosedGardenEdge(g:PhotoGeometry,line:Ring,ground:(u:number,v:number)=>number,top:(u:number,v:number)=>number,stone:T.Material,closed=true,width=.18){
 for(let i=0;i<(closed?line.length:line.length-1);i++){
  const a=line[i],b=line[(i+1)%line.length],du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv);if(length<1e-7)continue;
  const nu=-dv/length*width/2,nv=du/length*width/2,n=Math.ceil(length/.12);
  for(let j=0;j<n;j++){
   const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),U=T.MathUtils.lerp(a[0],b[0],(j+1)/n),V=T.MathUtils.lerp(a[1],b[1],(j+1)/n),y=top(u,v),Y=top(U,V),lo=Math.min(ground(u,v),ground(U,V),y,Y)-.38;
   const am:[number,number,number]=[u-nu,y,v-nv],ap:[number,number,number]=[u+nu,y,v+nv],bm:[number,number,number]=[U-nu,Y,V-nv],bp:[number,number,number]=[U+nu,Y,V+nv];
   g.quad([am[0],lo,am[2]],am,bm,[bm[0],lo,bm[2]],stone);
   g.quad([bp[0],lo,bp[2]],bp,ap,[ap[0],lo,ap[2]],stone);
   g.quad(am,ap,bp,bm,stone);
   if(j===0)g.quad([ap[0],lo,ap[2]],ap,am,[am[0],lo,am[2]],stone);
   if(j===n-1)g.quad([bm[0],lo,bm[2]],bm,bp,[bp[0],lo,bp[2]],stone);
  }
 }
}

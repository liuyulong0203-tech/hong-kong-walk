import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Existing CSDI record anchors the building. Local +X follows its long north/south edge. */
export const HONG_KONG_CLUB={id:248430,x:181.26,z:431.51,base:4,height:87.9,yaw:-1.842620851071423};
type P=[number,number,number];
const WORLD_RING:number[][]=[[181.6,407.5],[194.8,411.3],[190.7,414.6],[191.1,414.9],[198.1,412],[203.4,412.3],[190.3,459.3],[184.1,455.3],[181,450.7],[180.5,450.6],[181.9,455.7],[169.4,452.2],[164,452],[159.9,450.8],[160.2,449.6],[158.4,449.2],[158.9,447.7],[161.5,445.3],[162.2,443.4],[163.1,443.7],[163.6,442.2],[163.5,440.5],[161.9,437.9],[161.5,435.9],[166.4,428.4],[167.2,424.2],[166.8,418.2],[168.3,416.1],[170.8,415],[172.2,413.3],[172.3,411.7],[171.2,411.3],[171.8,409.4],[170.9,406.1],[171.1,404.4],[172.8,404.9],[173.1,403.9],[175.3,404.5]];

/** Reference reconstruction: 34m structural facade, 17m internal span and four-storey club podium
 * are documented by Harry Seidler. Surface profiles, core radii and floor spacing are photo estimates.
 * The geometry is parameter-built and batched by material; there are no per-frame updates. */
export function buildHongKongClub(height=HONG_KONG_CLUB.height){
 const root=new T.Group();root.name='Hong_Kong_Club_Building_detailed';
 const stone=new T.MeshStandardMaterial({name:'HKClub_warm_white_fine_grained_stone',color:0xd3cbbb,roughness:.89});
 const ribs=new T.MeshStandardMaterial({name:'HKClub_warm_stone_curved_spandrels',color:0xd0c7b7,roughness:.86});
 // Fine mineral grain is mapped at metre scale, including the curved spandrels.
 // Use data textures so this material also works in model/export verification.
 const size=128,grain=new Uint8Array(size*size*4),relief=new Uint8Array(size*size*4);let seed=248430;
 for(let i=0;i<size*size;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=(seed>>>24)/255,v=Math.round(241+(noise-.5)*20),b=Math.round(128+(noise-.5)*95);grain.set([v,v,v,255],i*4);relief.set([b,b,b,255],i*4);}
 const grainMap=new T.DataTexture(grain,size,size),bumpMap=new T.DataTexture(relief,size,size);grainMap.colorSpace=T.SRGBColorSpace;
 for(const map of [grainMap,bumpMap]){map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;}
 for(const m of [stone,ribs]){m.map=grainMap;m.bumpMap=bumpMap;m.bumpScale=.018;m.metalness=0;}
 const reveal=new T.MeshStandardMaterial({name:'HKClub_deep_shadow_reveals',color:0x363b3a,roughness:.84});
 const glass=new T.MeshStandardMaterial({name:'Architectural_Glass_HKClub_bronze',color:0x253737,metalness:.44,roughness:.19});
 const joints=new T.MeshStandardMaterial({name:'HKClub_granite_panel_joints',color:0x9e9b91,roughness:1});
 const metal=new T.MeshStandardMaterial({name:'HKClub_dark_bronze_frames',color:0x484b44,metalness:.48,roughness:.44});
 const foliage=new T.MeshStandardMaterial({name:'HKClub_terrace_planting',color:0x36492b,roughness:1});
 glass.userData.preserveOptics=true;glass.envMapIntensity=.85;
 const bins=new Map<T.Material,T.BufferGeometry[]>();
 function put(g:T.BufferGeometry,m:T.Material,name?:string){const geo=g.index?g.toNonIndexed():g;if(geo!==g)g.dispose();if(!geo.attributes.normal)geo.computeVertexNormals();if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));if(m===stone||m===ribs){const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));uv.setXY(i,(ax>az?p.getZ(i):p.getX(i))*1.8,(ay>.7?p.getZ(i):p.getY(i))*1.8);}}const list=bins.get(m)||[];list.push(geo);bins.set(m,list);}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,angle=0){const g=new T.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y+h/2,z);put(g,m);}
 function quad(a:P,b:P,c:P,d:P,m:T.Material){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...b,...c,...d],3));g.computeVertexNormals();put(g,m);}
 function shaped(points:number[][],y:number,h:number,m:T.Material){const s=new T.Shape(points.map(p=>new T.Vector2(p[0],-p[1])));const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,steps:1,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,y,0);put(g,m);}
 const angle=-HONG_KONG_CLUB.yaw,co=Math.cos(angle),si=Math.sin(angle),local=WORLD_RING.map(([x,z])=>[(x-HONG_KONG_CLUB.x)*co+(z-HONG_KONG_CLUB.z)*si,-(x-HONG_KONG_CLUB.x)*si+(z-HONG_KONG_CLUB.z)*co]);
 const sy=height/HONG_KONG_CLUB.height,podium=16.4,office=25.6,roof=86.4,floors=17,pitch=(roof-office)/floors;
 // Full legal footprint, with no enlargement into the surrounding roads.
 shaped(local,0,podium,stone);shaped(local,podium,.34,ribs);
 for(let i=0;i<local.length;i++){
  const a=local[i],b=local[(i+1)%local.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.8)continue;
  const nx=dz/len,nz=-dx/len,at=(u:number,y:number,off=.026):P=>[a[0]+dx*(len-u)/len+nx*off,y,a[1]+dz*(len-u)/len+nz*off];
  // Narrow inset window ribbons and staggered stone-panel joints reproduce the heavy podium.
  quad(at(0,11.45),at(len,11.45),at(len,13.15),at(0,13.15),glass);
  const panel=1.25,rows=8;
  for(let row=0;row<rows;row++){const y=row*2.05;quad(at(0,y),at(len,y),at(len,y+.028),at(0,y+.028),joints);for(let u=(row%2)*panel/2;u<len;u+=panel){if(y<13.15&&y+2.05>11.45)continue;quad(at(u,y),at(Math.min(len,u+.024),y),at(Math.min(len,u+.024),Math.min(podium,y+2.05)),at(u,Math.min(podium,y+2.05)),joints);}}
 }
 // Recessed garden/club lounge; tall perimeter supports carry the office block above it.
 box(0,podium+.35,0,30,7.8,12,glass);
 for(const side of [-1,1]){box(0,podium+.38,side*8.6,32,.65,1.1,stone);for(let i=0;i<16;i++)box(-15+i*2,podium+1.03,side*8.6,1.85,.48+(i%3)*.13,.9,foliage);}
 // Rectangular structural piers with gently rounded outer faces.
 for(const x of [-17.55,17.55])for(const z of [-10.15,10.15]){
  box(x,0,z,1.3,roof+.3,1.32,stone);
  const g=new T.CylinderGeometry(.67,.67,roof+.3,10);g.scale(1,1,.45);g.translate(x,(roof+.3)/2,z+(z>0?.65:-.65));put(g,stone);
  for(let y=0;y<roof;y+=2.05)box(x,y,z+(z>0?.98:-.98),1.29,.028,.018,joints);
 }
 // Two rounded service-core ends; vertical grooves and narrow horizontal window slots remain legible.
 function core(cx:number){const half=5.9,depth=8.4,segments=20,outline:number[][]=[];for(let i=0;i<=segments;i++){const t=i/segments*Math.PI*2;outline.push([cx+Math.cos(t)*half,Math.sin(t)*depth]);}shaped(outline,podium+.25,roof-podium-.25,stone);
  for(let i=0;i<segments;i++){
   const a=outline[i],b=outline[i+1],px=(a[0]+b[0])/2,pz=(a[1]+b[1])/2,ex=(px-cx)/half,ez=pz/depth,normal=Math.hypot(ex,ez),nx=ex/normal,nz=ez/normal;
   const at=(t:number,y:number,off=.045):P=>[T.MathUtils.lerp(b[0],a[0],t)+nx*off,y,T.MathUtils.lerp(b[1],a[1],t)+nz*off];
   // Core slots are restricted to the outward half, matching the curved solid end walls in the photo.
   if((cx<0?px<cx:px>cx)&&Math.abs(pz)<depth*.97)for(let floor=0;floor<floors;floor++){const y=office+floor*pitch+1.1;quad(at(.05,y),at(.95,y),at(.95,y+1.0),at(.05,y+1.0),glass);}
   quad(at(.49,podium+.28),at(.51,podium+.28),at(.51,roof),at(.49,roof),joints);
   for(let y=podium+2;y<roof;y+=2.05)quad(at(0,y),at(1,y),at(1,y+.025),at(0,y+.025),joints);
  }
 }
 core(-18.0);core(18.0);
 // Clear-span office glazing sits behind the deeply projecting curved floor spandrels.
 for(const side of [-1,1]){
  box(0,office,side*8.5,34,roof-office,.12,glass);
  for(let x=-16.5;x<=16.5;x+=1.5)box(x,office,side*8.61,.052,roof-office,.08,metal);
  for(let floor=0;floor<=floors;floor++){
   const y=office+floor*pitch,z=side*9.8,N=28;
   // In elevation, a shallow catenary-like underside turns upward into the end supports.
   const edge=(u:number)=>{const t=Math.abs(u/17);return y+.12+.84*t*t*t*t;};
   for(let k=0;k<N;k++){
    const a=-17+34*k/N,b=-17+34*(k+1)/N,za=z+side*(.45+.3*(1-(a/17)**2)),zb=z+side*(.45+.3*(1-(b/17)**2)),ya=edge(a),yb=edge(b);
    if(side>0){quad([a,ya,za],[b,yb,zb],[b,yb+1.35,zb],[a,ya+1.35,za],ribs);quad([a,ya,side*8.55],[a,ya,za],[b,yb,zb],[b,yb,side*8.55],ribs);quad([a,ya+1.35,za],[a,ya+1.35,side*8.55],[b,yb+1.35,side*8.55],[b,yb+1.35,zb],ribs);}
    else {quad([b,yb,zb],[a,ya,za],[a,ya+1.35,za],[b,yb+1.35,zb],ribs);quad([b,yb,side*8.55],[b,yb,zb],[a,ya,za],[a,ya,side*8.55],ribs);quad([b,yb+1.35,zb],[b,yb+1.35,side*8.55],[a,ya+1.35,side*8.55],[a,ya+1.35,za],ribs);}
   }
   if(floor<floors){box(0,y+1.43,side*8.65,34,.38,.13,reveal);for(let x=-14.5;x<15;x+=3.6)box(x,y+1.43,side*9.15,1.25,.18,.46,stone);}
  }
 }
 // Main entrance and small curved porte-cochere on the Jackson Road side.
 const entryYaw=-Math.atan2(2.71,8.54),entry=(u:number,v:number)=>[5+u*Math.cos(entryYaw)+v*Math.sin(entryYaw),16.43-u*Math.sin(entryYaw)+v*Math.cos(entryYaw)];
 const door=entry(0,.12);box(door[0],0,door[1],7.5,4.15,.08,glass,entryYaw);for(let u=-3.5;u<=3.6;u+=1.75){const p=entry(u,.18);box(p[0],0,p[1],.08,4.15,.10,metal,entryYaw);}
 const canopy:number[][]=[];for(let i=0;i<=20;i++){const t=Math.PI*i/20;canopy.push(entry(Math.cos(t)*4.1,Math.sin(t)*.7));}shaped(canopy,4.25,.42,ribs);
 // Photo: the solid end walls sweep above the central roof, producing a concave crown.
 for(const side of [-1,1])for(let i=0;i<48;i++){
  const a=-23.7+i*47.4/48,b=-23.7+(i+1)*47.4/48,top=(x:number)=>roof+1+5.2*Math.pow(Math.abs(x)/23.7,3);
  quad([a,roof,side*8.6],[b,roof,side*8.6],[b,top(b),side*8.6],[a,top(a),side*8.6],stone);
  quad([b,roof,side*8.25],[a,roof,side*8.25],[a,top(a),side*8.25],[b,top(b),side*8.25],stone);
  quad([a,top(a),side*8.25],[a,top(a),side*8.6],[b,top(b),side*8.6],[b,top(b),side*8.25],stone);
 }
 // Restrained rooftop plant behind the parapet, no invented signage or aerials.
 box(0,roof-.5,0,16,2.0,10,stone);for(let i=-3;i<=3;i++)box(i*2,roof+1.3,0,.75,.12,7,metal);
 for(const [material,parts]of bins){const geo=mergeGeometries(parts,false)!;parts.forEach(g=>g.dispose());geo.scale(1,sy,1);geo.computeBoundingSphere();const mesh=new T.Mesh(geo,material);mesh.name=material.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
 root.rotation.y=HONG_KONG_CLUB.yaw;
 root.userData={sourceBuildingId:HONG_KONG_CLUB.id,sourceFootprint:'public/city/0_0.json',officialStructure:{facadeSpan:34,internalSpan:17,podiumFloors:4},officeBands:17,detailBasis:'Reference photograph; radii, panel module and minor facade details estimated. Legal footprint and height retained.',sources:['https://www.seidler.com.au/?id=24','https://hkapi.lib.cuhk.edu.hk/items/138e61fa-326f-477d-acc0-0d89aa894f0b','https://www.mplus.org.hk/en/collection/objects/rendering-exterior-view-the-hong-kong-club-building-19801984-central-hong-kong-ca69-1/']};
 return root;
}

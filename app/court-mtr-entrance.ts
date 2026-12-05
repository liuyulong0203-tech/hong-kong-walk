import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {roundPoolCorners} from './pool-coping';
import {landscapeRegion} from './landscape-region';

// Photo-fitted to the existing surveyed site, not measured from the photograph.
// Looking toward the Court, local -X is the short side on the viewer's right.
export const COURT_MTR_IDS=[91136,97328];
export const COURT_MTR={x:129.35,z:460.75,base:4,yaw:-Math.atan2(3.6,12.5),width:17.5,depth:4.25,height:3.34};
export const COURT_MTR_STAIR={start:-6.6,tread:.34,rise:.14,count:8,landing:.025,left:-1.39,right:1.39};
const c=Math.cos(COURT_MTR.yaw),s=Math.sin(COURT_MTR.yaw),E=COURT_MTR_STAIR;
export function courtMtrWorld(u:number,v:number):[number,number]{return[COURT_MTR.x+u*c+v*s,COURT_MTR.z-u*s+v*c];}
export function courtMtrLocal(x:number,z:number){const dx=x-COURT_MTR.x,dz=z-COURT_MTR.z;return{u:dx*c-dz*s,v:dx*s+dz*c};}
const floorEnd=E.start+E.count*E.tread,bottom=E.landing-E.count*E.rise;
const cutRegion=landscapeRegion(([[-8.06,-1.47],[8.06,-1.47],[8.06,1.47],[-8.06,1.47]] as Ring).map(([u,v])=>courtMtrWorld(u,v)));
/** Remove the terrain under the enclosed stairwell; all replacement floor and
 * retaining faces are emitted below. Apply to terrain, grass and pavement. */
export const cutCourtMtrEntrance=cutRegion.cut;
function floor(u:number){return E.landing-Math.max(0,Math.min(E.count,Math.floor((u-E.start+1e-7)/E.tread)+1))*E.rise;}
export function courtMtrHeight(x:number,z:number,reference:number){
 const{u,v}=courtMtrLocal(x,z);
 if(reference>COURT_MTR.base+2.5||u< -8.86||u>8.02||Math.abs(v)>1.46)return;
 // The short outer landing aligns with the existing pavement (~3.97 m).
 if(u< -8.06&&(v< -.35||v>1.39))return;
 return COURT_MTR.base+(Math.abs(v)>1.39?E.landing:floor(u));
}
function blockedLocal(u:number,v:number,y:number){
 if(y>3.4||y<bottom-.25)return false;
 if(y>=3.12&&Math.abs(u)<=8.75&&Math.abs(v)<=2.125)return true;
 if(Math.abs(u)>8.15||Math.abs(v)>1.7)return false;
 // Elliptical stainless piers and slender rear jambs. Keep the -X side open.
 for(const x of [-7.36,7.36])if(((u-x)/.48)**2+((v+1.08)/.67)**2<=1)return true;
 if(Math.abs(u+8.02)<.075&&Math.abs(v-1.46)<.075)return true;
 if(Math.abs(v+1.55)<.105&&u>=-8.1&&u<=8.1)return true;
 if(Math.abs(v-1.55)<.105&&u>=-8.1&&u<=8.1)return true;
 if(Math.abs(u-8.04)<.105&&v>=-1.55&&v<=1.55)return true;
 // Solid granite stair cheeks and the below-ground end retaining wall.
 if(y<.025&&Math.abs(v)>1.39&&u>=-8.1&&u<=8.1)return true;
 if(u>=E.start-.55&&u<=floorEnd+.55&&Math.abs(Math.abs(v)-1.19)<.04){const rail=E.landing+.91-Math.max(0,Math.min(E.count,(u-E.start)/E.tread))*E.rise;if(y>=floor(u)-.05&&y<=rail+.04)return true;}
 return false;
}
export function courtMtrBlocked(x:number,z:number,y:number){const{u,v}=courtMtrLocal(x,z);return blockedLocal(u,v,y-COURT_MTR.base);}
/** A specialised entry result bypasses the obsolete survey footprint only
 * where the rebuilt station has a real floor; undefined preserves neighbours. */
export function courtMtrClear(x:number,z:number,y:number){
 const{u,v}=courtMtrLocal(x,z),localY=y-COURT_MTR.base;
 if(blockedLocal(u,v,localY))return false;
 const height=courtMtrHeight(x,z,y-.85);
 if(height===undefined||y<height-.1||y>COURT_MTR.base+3.12)return;
 return true;
}

export function buildCourtMtrEntrance(env:T.Texture){
 const g=new PhotoGeometry();
 const steel=new T.MeshPhysicalMaterial({name:'Court_MTR_satin_oval_piers',color:0xbec0b5,metalness:.7,roughness:.34,envMap:env,envMapIntensity:.48});
 const roof=new T.MeshStandardMaterial({name:'Court_MTR_rounded_canopy',color:0xc2c5ba,metalness:.66,roughness:.31,envMap:env,envMapIntensity:.45});
 const stone=new T.MeshStandardMaterial({name:'Court_MTR_granite_skirt_and_stairs',color:0x828780,roughness:.89});
 const joint=new T.MeshStandardMaterial({name:'Court_MTR_fine_panel_joints',color:0x505852,roughness:.83});
 const dark=new T.MeshStandardMaterial({name:'Court_MTR_recessed_soffit',color:0x303b36,roughness:.87});
 const glass=new T.MeshPhysicalMaterial({name:'Court_MTR_complete_green_glass_front',color:0xb1c5b7,metalness:.08,roughness:.12,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide,envMap:env,envMapIntensity:.48});
 glass.userData.preserveOptics=true;glass.userData.photoGlazing=true;
 const light=new T.MeshStandardMaterial({name:'Court_MTR_recessed_entry_lights',color:0xeee5be,emissive:0xe2c985,emissiveIntensity:.28,roughness:.5});
 const rounded=(w:number,d:number,r:number)=>roundPoolCorners([[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],r);
 const rod=(a:Point,b:Point,r=.028)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),delta=B.clone().sub(A),geo=new T.CylinderGeometry(r,r,delta.length(),10);geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));geo.translate(...A.add(B).multiplyScalar(.5).toArray() as Point);g.put(geo,steel);};
 // A smooth bullnose canopy lip; the horizontal silhouette stays just 16 cm.
 const profiles:[number,number,number,number][]=[[17.28,4.03,3.18,.32],[17.47,4.22,3.215,.40],[17.5,4.25,3.265,.42],[17.46,4.21,3.315,.40],[17.29,4.04,3.34,.32]];
 const rings=profiles.map(([w,d,,r])=>rounded(w,d,r));
 // Each rounded rectangle has the same 36 perimeter vertices.
 for(let k=1;k<rings.length;k++)for(let i=0;i<rings[k].length;i++){const j=(i+1)%rings[k].length,a=rings[k-1][i],b=rings[k-1][j],C=rings[k][j],D=rings[k][i];g.quad([a[0],profiles[k-1][2],a[1]],[D[0],profiles[k][2],D[1]],[C[0],profiles[k][2],C[1]],[b[0],profiles[k-1][2],b[1]],roof);}
 g.prism(rings.at(-1)!,3.333,.007,roof);g.prism(rounded(17.23,3.98,.3),3.145,.035,dark);
 for(let u=-7.5;u<8;u+=2.25){g.box(u,3.341,0,.016,.004,3.64,joint);g.box(u,3.126,.25,.23,.022,.13,light);}
 // The oval section is visible in both plan and its continuously curved ends.
 for(const u of [-7.36,7.36]){
  const geo=new T.CylinderGeometry(1,1,3.14,48);geo.scale(.48,1,.67);geo.translate(u,1.575,-1.08);g.put(geo,steel);
  for(const y of [.72,2.2]){const seam=new T.CylinderGeometry(1.002,1.002,.009,48);seam.scale(.48,1,.67);seam.translate(u,y,-1.08);g.put(seam,joint);}
 }
 // Both long facades remain glazed for their whole length, with a granite skirt.
 for(const v of [-1.55,1.55]){
  const min=-8.04,max=8.04,width=max-min,mid=(min+max)/2;
  g.box(mid,bottom-.22,v,width,.96-bottom,.18,stone);g.box(mid,.735,v,width,.075,.23,steel);
  g.box(mid,.808,v,width,2.312,.025,glass);g.box(mid,3.095,v,width,.038,.065,steel);
  for(let i=0;i<=Math.round(width/1.45);i++){const u=min+width*i/Math.round(width/1.45);g.box(u,.81,v,.024,2.315,.052,steel);g.box(u,.045,v+Math.sign(v)*.094,.008,.68,.006,joint);}
  g.box(mid,.395,v+Math.sign(v)*.094,width,.008,.006,joint);
 }
 // The closed left short end; the opposite (-X) end is the actual entrance.
 g.box(8.04,bottom-.22,0,.18,.96-bottom,3.1,stone);g.box(8.04,.808,0,.025,2.312,3.1,glass);g.box(8.04,.735,0,.23,.075,3.1,steel);
 g.box(-8.02,.025,1.46,.13,3.12,.13,steel);
 // Upper landing, eight closed risers/treads and a lower concourse. All tops
 // are the exact values returned by courtMtrHeight; there is no slab over them.
 g.box((-8.06+E.start)/2,-.195,0,(E.start+8.06),.22,2.78,stone);
 g.box(-8.46,-.195,.52,.80,.22,1.74,stone);
 for(let i=0;i<E.count;i++){
  const start=E.start+i*E.tread,top=E.landing-(i+1)*E.rise;
  g.box(start+E.tread/2,bottom-.20,0,E.tread,top-bottom+.20,2.78,stone);
  g.box(start+.035,top+.001,0,.055,.004,2.70,steel);
 }
 g.box((floorEnd+8.04)/2,bottom-.20,0,8.04-floorEnd,.20,2.78,stone);
 for(const v of [-1.445,1.445])g.box(0,bottom-.22,v,16.08,.245-bottom,.12,stone);
 // Landing outside the pillar uses only the entrance part of the short edge.
 // Narrow handrails retain a 2.34 m stair width and end before the glass wall.
 for(const v of [-1.19,1.19]){
  rod([E.start-.55,E.landing+.91,v],[E.start,E.landing+.91,v]);
  rod([E.start,E.landing+.91,v],[floorEnd,bottom+.91,v]);
  rod([floorEnd,bottom+.91,v],[floorEnd+.55,bottom+.91,v]);
  for(const i of [0,4,8]){const u=E.start+i*E.tread,y=E.landing-i*E.rise;rod([u,floor(u),v],[u,y+.91,v],.024);}
 }
 // Panel joints on the side jamb make the curved skin legible at close range.
 g.box(-8.03,2.83,.5,.075,.20,1.5,dark);
 const root=g.finish('Central_station_court_entrance');root.position.set(COURT_MTR.x,COURT_MTR.base,COURT_MTR.z);root.rotation.y=COURT_MTR.yaw;
 root.userData={cityBuilding:true,photoReconstruction:true,estimatedDimensions:{length:17.5,depth:4.25,height:3.34},entranceSide:'local -X; right short side facing the Court'};
 root.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=97328;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.attributes.position.count).fill(97328),1));}});
 return root;
}

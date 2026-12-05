import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {buildHendersonLowerCore,buildHendersonCurvedLobbyPlate,hendersonLowerCoreBlocked} from './henderson-lower-lobby';
import {hendersonFacadeBottomScale} from './henderson-facade-soffit';

type Frame={x:number;z:number;base:number;yaw:number};
export const HENDERSON_PODIUM={pedestrian:5,lobby:14,ceiling:25.2};
const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
// Six structural centres traced from the user's annotated plan (954 x 791 image).
// Murray Road is +Z, Queensway is -X; use the same plan axes as the tower outline.
export const HENDERSON_COLUMNS=[[94,208],[326,131],[638,131],[878,208],[85,569],[870,569]].map(([x,y])=>({x:(x-484.5)*46/881,z:(400-y)*38.3/720}));
// Extend the piers into the terrain without moving their upper shoulders.
export const HENDERSON_COLUMN_BASE=-4,HENDERSON_COLUMN_TOP=20.2;
const pointIn=(x:number,z:number,r:T.Vector3[])=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;}return hit;};
/** Keep the third-floor slab behind the actual glass return, not outside it as a broad white rim. */
export function hendersonLobbyFloorOutline(outline:T.Vector3[]){return outline.map(q=>{const p=q.clone().multiplyScalar(Math.min(.80,hendersonFacadeBottomScale(q)));return p.multiplyScalar((p.length()-.10)/p.length());});}

/** Shared lower-building surfaces, independent of the tower's solid footprint. */
export function hendersonPodiumSurface(frame:Frame,outline:T.Vector3[]){
 const ring=hendersonLobbyFloorOutline(outline);
 const bounds=new T.Box3().setFromPoints(ring);
 const inPlan=(x:number,z:number)=>x>=bounds.min.x&&x<=bounds.max.x&&z>=bounds.min.z&&z<=bounds.max.z&&pointIn(x,z,ring);
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);return {x:dx*c-dz*s,z:dx*s+dz*c};};
 function floor(x:number,z:number,currentY:number){const q=local(x,z),y=currentY-frame.base;let h:number|undefined;
  if(inPlan(q.x,q.z)&&y>=13.55)h=14;
  return h===undefined?undefined:h+frame.base;
 }
 function canWalk(x:number,z:number,y:number){const q=local(x,z),h=y-frame.base;
  if(!inPlan(q.x,q.z)||h<-.1||h>26)return false;
  if(hendersonLowerCoreBlocked(q.x,q.z,h))return false;
  if(h<21&&HENDERSON_COLUMNS.some(c=>Math.hypot(q.x-c.x,q.z-c.z)<1.4))return false;
  if(h>14&&h<16&&q.x>7.5&&q.x<11.8&&Math.abs(q.z)<4.2)return false;
  if(h>14&&h<18&&q.x>12.8)return false;
  return true;
 }
 return {height:floor,canWalk,local,contains:(x:number,z:number)=>{const q=local(x,z);return inPlan(q.x,q.z);}};
}

export function buildHendersonPodium(plan:(u:number)=>T.Vector3){
 const root=new T.Group();root.name='Henderson_sheltered_pedestrian_layer_and_lobby';
 const silver=new T.MeshPhysicalMaterial({name:'Henderson_Podium_satin_metal',color:0xaeb4b5,metalness:.85,roughness:.26,side:T.DoubleSide});
 const mirror=new T.MeshPhysicalMaterial({name:'Henderson_Podium_mirror_panels',color:0xa4b1b7,metalness:1,roughness:.075,clearcoat:1,side:T.DoubleSide});
 const pier=new T.MeshPhysicalMaterial({name:'Henderson_Podium_light_grey_matte_aluminium_piers',color:0xb2b7b8,metalness:.68,roughness:.48,clearcoat:0});
 const gold=new T.MeshPhysicalMaterial({name:'Henderson_Podium_champagne_curved_walls',color:0xb8a16b,emissive:0x9e7e49,emissiveIntensity:.26,metalness:.74,roughness:.3,clearcoat:.3,side:T.DoubleSide});
 const cream=new T.MeshStandardMaterial({name:'Henderson_Podium_warm_stone',color:0xbfb9aa,roughness:.32,metalness:.08,side:T.DoubleSide});
 const white=new T.MeshStandardMaterial({name:'Henderson_Podium_ivory_soffit',color:0xcac7bf,roughness:.6,side:T.DoubleSide});
 const dark=new T.MeshStandardMaterial({name:'Henderson_Podium_fine_panel_seams',color:0x2b3437,metalness:.55,roughness:.36});
 const glass=new T.MeshPhysicalMaterial({name:'Henderson_Podium_clear_Glass',color:0xc4dadd,transparent:true,opacity:.20,depthWrite:false,metalness:.05,roughness:.1,side:T.DoubleSide});glass.userData.preserveOptics=true;
 const joint=new T.MeshStandardMaterial({name:'Henderson_Podium_stone_grout',color:0xaaa89f,roughness:.8});
 const light=new T.MeshStandardMaterial({name:'Henderson_Podium_warm_linear_lights',color:0xffedc9,emissive:0xffd196,emissiveIntensity:1.6,side:T.DoubleSide});
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=!((m as T.MeshStandardMaterial).transparent);o.receiveShadow=true;root.add(o);return o;};
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string,r=0){const o=add(r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;}
 function tube(points:T.Vector3[],radius:number,m:T.Material,name:string){return add(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(6,points.length*3),radius,6,false),m,name);}
 function face(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,m:T.Material,name:string){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([a,b,d,b,c,d].flatMap(q=>q.toArray()),3));g.computeVertexNormals();return add(g,m,name);}
 const outline=Array.from({length:180},(_,i)=>plan(i/180));
 // The removed local-y5 slab, foyer glass and furniture no longer hang above
 // the planted court. Only the upper lobby and its ceiling remain.
 // Close the former misplaced escalator opening in both the floor and soffit.
 const lobbyOutline=hendersonLobbyFloorOutline(outline);
 const lobbyPlate=buildHendersonCurvedLobbyPlate(lobbyOutline,[],14,1);root.add(...[...lobbyPlate.children]);
 const upperCeiling=buildHendersonCurvedLobbyPlate(outline,[],25.2,.92);root.add(...[...upperCeiling.children]);
 const lowerCore=buildHendersonLowerCore();root.add(...[...lowerCore.children]);
 // Place structural centres from the marked plan, rather than spacing columns around the perimeter.
 for(const a of HENDERSON_COLUMNS){let u=0,best=Infinity;for(let i=0;i<1800;i++){const q=plan(i/1800),d=(q.x-a.x)**2+(q.z-a.z)**2;if(d<best){best=d;u=i/1800;}}const tangent=plan(u+.001).sub(plan(u)),yaw=Math.atan2(tangent.x,tangent.z),column=box(a.x,(HENDERSON_COLUMN_BASE+HENDERSON_COLUMN_TOP)/2,a.z,1.95,HENDERSON_COLUMN_TOP-HENDERSON_COLUMN_BASE,2.5,pier,'Henderson_plan_aligned_aluminium_column',.62);column.rotation.y=yaw;
  for(const y of [4.5,9,13.5,18]){const joint=box(a.x,y,a.z,1.97,.035,2.52,dark,'Henderson_pier_panel_joint',.016);joint.rotation.y=yaw;}
  const q=p(a.x*.965,21.3,a.z*.965);tube([p(a.x,18.5,a.z),p(a.x,20.1,a.z),q],.82,pier,'Henderson_curved_pier_shoulder');
 }
 // Layered champagne-metal portals turn continuously from wall to ceiling.
 const portal=(x:number,z:number,w:number,h:number)=>new T.CatmullRomCurve3([p(x,14,z-w),p(x,14+h-1.2,z-w),p(x,14+h-.28,z-w+.55),p(x,14+h,z),p(x,14+h-.28,z+w-.55),p(x,14+h-1.2,z+w),p(x,14,z+w)]).getPoints(64);
 for(let k=0;k<5;k++){const a=portal(12.3-k*.62,0,12-k*.72,8.0-k*.48),b=portal(12.88-k*.62,0,12-k*.72,8.0-k*.48);for(let i=1;i<a.length;i++)face(a[i-1],a[i],b[i],b[i-1],gold,'Henderson_layered_champagne_portal');tube(a,.05,silver,'Henderson_portal_polished_edge');tube(b,.028,light,'Henderson_portal_recessed_warm_light');}
 box(13.3,18,0,.3,8,23,gold,'Henderson_warm_reception_backdrop',.1);
 for(const z of [-7.9,7.9]){box(13.10,15.95,z,.15,3.9,2.12,silver,'Henderson_recessed_lift_surround',.07);box(12.99,15.91,z,.07,3.62,1.83,dark,'Henderson_recessed_lift_door',.032);box(12.94,15.92,z,.035,3.52,.025,silver,'Henderson_lift_door_joint');box(12.93,18.18,z,.03,.08,.64,light,'Henderson_lift_lintel_light');}
 // Sculptural stone reception island, two leaves with a fine floating worktop.
 const desk=box(9.55,14.57,0,2.1,1.14,7.4,cream,'Henderson_sculpted_stone_reception',.52);desk.rotation.y=-.06;box(9.45,15.18,0,2.75,.11,7.9,white,'Henderson_floating_reception_counter',.055);
 for(const z of [-6.5,6.5])for(let i=0;i<4;i++){box(10.6,14.54,z+(i-1.5)*.64,.88,1.08,.1,silver,'Henderson_slim_lobby_turnstile',.04);box(10.6,14.76,z+(i-1.5)*.64,.63,.64,.026,glass,'Henderson_clear_access_gate');}
 // Curving mirror mezzanine fascia and warm ivory ceiling with clustered pin lights.
 const fascia=Array.from({length:81},(_,i)=>{const t=i/80,z=-14+28*t;return p(8.4+1.05*Math.cos(t*Math.PI*2),21.5,z);});for(let i=1;i<fascia.length;i++)face(fascia[i-1],fascia[i],fascia[i].clone().add(p(0,2.6,0)),fascia[i-1].clone().add(p(0,2.6,0)),mirror,'Henderson_curved_mirror_mezzanine_fascia');
 for(let i=0;i<fascia.length;i+=5)tube([fascia[i],fascia[i].clone().add(p(0,2.6,0))],.013,dark,'Henderson_mezzanine_panel_seam');tube(fascia,.035,light,'Henderson_mezzanine_warm_light');
 for(let x=-12;x<13;x+=3.4)for(let z=-12;z<13;z+=3.5){for(const [dx,dz]of [[-.12,-.12],[.12,-.12],[0,.13]]){const y=25.2-.96+.48*Math.min(1,((x+dx)**2/345+(z+dz)**2/210));box(x+dx,y-.018,z+dz,.07,.025,.07,light,'Henderson_ceiling_pin_light');}}
 for(let x=-15;x<15;x+=1.8)for(let z=-14;z<14;z+=1.8)if(pointIn(x,z,lobbyOutline)){if([-.885,.885].every(dx=>pointIn(x+dx,z,lobbyOutline)))box(x,14.006,z,1.77,.012,.006,joint,'Henderson_lobby_floor_joint');if([-.885,.885].every(dz=>pointIn(x,z+dz,lobbyOutline)))box(x,14.006,z,.006,.012,1.77,joint,'Henderson_lobby_floor_joint');}
 root.userData.columnCentres=HENDERSON_COLUMNS;root.userData.escalatorFlights=0;root.userData.groundedGlass=true;root.userData.removedPedestrianSlabY=5;root.userData.lobbyY=14;return root;
}

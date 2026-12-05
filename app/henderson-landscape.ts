import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {createTropicalTree} from './tropical-landscape';
import {leafCanopy} from './leaf-canopy';

type Frame={x:number;z:number;base:number;yaw:number};
type Ground=(x:number,z:number)=>number;
type XZ={x:number;z:number};
export const HENDERSON_COURT={level:0,left:-25,right:25,back:-18,front:21,radius:5};
export const HENDERSON_COURT_BEDS:number[][][]=[
 [[-22.5,-12.4],[-18,-12.4],[-18,-5.7],[-22.5,-5.7]],
 [[-22.5,-27.3],[-15.7,-27.3],[-15.7,-20.8],[-22.5,-20.8]],
];
export const HENDERSON_BUS_SHELTERS=[{x:-11,z:24.55,length:11.4},{x:7.8,z:24.85,length:10.4}];
const inside=(x:number,z:number,ring:number[][])=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
function courtRing(){const r:number[][]=[];for(const [cx,cz,start]of [[20,16,0],[-20,16,90],[-20,-13,180],[20,-13,270]])for(let i=0;i<=16;i++){const a=T.MathUtils.degToRad(start+i*90/16);r.push([cx+5*Math.cos(a),cz+5*Math.sin(a)]);}return r;}
function streetEdge(){
 const p=(x:number,z:number)=>new T.Vector3(x,0,z),path=new T.CurvePath<T.Vector3>();
 path.add(new T.CubicBezierCurve3(p(-33,24.37),p(-30,24.41),p(-28,26.41),p(-25.5,26.45)));
 path.add(new T.LineCurve3(p(-25.5,26.45),p(18,27.12)));
 path.add(new T.CubicBezierCurve3(p(18,27.12),p(23.7,26.9),p(26.3,18.2),p(27.15,10)));
 return path.getSpacedPoints(136).map(q=>[q.x,q.z]);
}
const along=(x:number,z:number,a:number[],b:number[])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};

/** Geometry and pedestrian queries share the same court, accessible front entry,
 * planters and shelter positions. Only this parcel is lifted; roads stay untouched. */
export function hendersonLandscapeSurface(frame:Frame,ground:Ground,streetGround?:Ground){
 const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),ring=courtRing(),kerb=streetEdge(),streetRing=[...kerb,[25.6,10],[25.3,16],[23.7,19.7],[20,21.3],[6.3,21.3],[2.1,21],[-2.1,21],[-6.3,21.3],[-20,21.3],[-25,21.6],[-29,23],[-33,23.25]],level=frame.base+HENDERSON_COURT.level;
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z;return{x:dx*c-dz*s,z:dx*s+dz*c};};
 const world=(x:number,z:number)=>({x:frame.x+x*c+z*s,z:frame.z-x*s+z*c});
 const base=(x:number,z:number)=>{const q=world(x,z);return ground(q.x,q.z);};
 const streetDatum=(x:number,z:number)=>{const q=world(x,z);return streetGround?streetGround(q.x,q.z):base(x,z)+.035;};
 // Resample long triangles on the actual site surface. The previous fan could
 // span 45 metres and pass below the old asphalt between its boundary vertices.
 // Shared midpoint samples and one triangle list keep rendering and feet aligned.
 type StreetPoint=[number,number,number];
 const streetTriangles:StreetPoint[][]=[],vertices=new Map<string,StreetPoint>(),vertexIds=new Map<StreetPoint,number>(),midpoints=new Map<string,StreetPoint>();
 const vertex=(x:number,z:number)=>{const key=x.toFixed(8)+','+z.toFixed(8);let p=vertices.get(key);if(!p){p=[x,streetDatum(x,z),z];vertices.set(key,p);vertexIds.set(p,vertexIds.size);}return p;};
 const edgeKey=(a:StreetPoint,b:StreetPoint)=>{const i=vertexIds.get(a)!,j=vertexIds.get(b)!;return Math.min(i,j)+','+Math.max(i,j);};
 function subdivide(a:StreetPoint,b:StreetPoint,c:StreetPoint){
  const p=[a,b,c],lengths=p.map((q,i)=>(q[0]-p[(i+1)%3][0])**2+(q[2]-p[(i+1)%3][2])**2),longest=Math.max(...lengths);
  if(longest<=.75**2){streetTriangles.push(p);return;}
  const i=lengths.indexOf(longest),u=p[i],v=p[(i+1)%3],w=p[(i+2)%3],m=vertex((u[0]+v[0])/2,(u[2]+v[2])/2);midpoints.set(edgeKey(u,v),m);subdivide(u,m,w);subdivide(m,v,w);
 }
 const triangulationRing=streetRing.filter((p,i)=>{const a=streetRing[(i+streetRing.length-1)%streetRing.length],b=streetRing[(i+1)%streetRing.length];return Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]))>1e-8;});
 for(const ids of T.ShapeUtils.triangulateShape(triangulationRing.map(q=>new T.Vector2(q[0],q[1])),[])){const p=ids.map(i=>vertex(triangulationRing[i][0],triangulationRing[i][1]));subdivide(p[0],p[1],p[2]);}
 // Neighbouring ear triangles can reach the size limit at different depths.
 // Insert every shared-edge split on both sides so terrain bends cannot tear it.
 function conform(p:StreetPoint[]){for(let i=0;i<3;i++){const m=midpoints.get(edgeKey(p[i],p[(i+1)%3]));if(m){conform([p[i],m,p[(i+2)%3]]);conform([m,p[(i+1)%3],p[(i+2)%3]]);return;}}streetTriangles.push(p);}
 for(const triangle of streetTriangles.splice(0))conform(triangle);
 const streetCells=new Map<string,StreetPoint[][]>();
 for(const t of streetTriangles)for(let x=Math.floor(Math.min(...t.map(q=>q[0])));x<=Math.floor(Math.max(...t.map(q=>q[0])));x++)for(let z=Math.floor(Math.min(...t.map(q=>q[2])));z<=Math.floor(Math.max(...t.map(q=>q[2])));z++){const key=x+','+z,list=streetCells.get(key)??[];list.push(t);streetCells.set(key,list);}
 const streetFloor=(x:number,z:number)=>{for(const t of streetCells.get(Math.floor(x)+','+Math.floor(z))??[]){const [a,b,c]=t,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-8)continue;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d,w=1-u-v;if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)return u*a[1]+v*b[1]+w*c[1];}return streetDatum(x,z);};
 // The stops occupy this same pavement, without raised rectangular pads. Roofs
 // use a level centre datum; each support below samples its actual pavement foot.
 const shelterFloor=(b:typeof HENDERSON_BUS_SHELTERS[number])=>streetFloor(b.x,b.z);
 const entries=[{axis:'x',end:-28.3,start:-24.9,centre:0,width:4.2,lower:Math.max(base(-28.3,0),frame.base-1.1)}];
 // Grade the original court down to the existing pavement. The deleted front
 // stairs are not replaced by another object on top of either walking surface.
 const courtFloor=(x:number,z:number)=>level+(streetFloor(x,21)-level)*T.MathUtils.smoothstep(z,13,21)*(1-T.MathUtils.smoothstep(Math.abs(x),2.1,6.3));
 function stairLocal(x:number,z:number){for(const e of entries){const a=e.axis==='x'?x:z,b=e.axis==='x'?z:x;if(Math.abs(b-e.centre)>e.width/2)continue;const t=(a-e.end)/(e.start-e.end);if(t<0||t>1)continue;return e.lower+(level-e.lower)*Math.min(6,Math.floor(t*6)+1)/6;}return;}
 function surfaceLocal(x:number,z:number){const steps=stairLocal(x,z);if(steps!==undefined)return steps;for(const b of HENDERSON_COURT_BEDS)if(inside(x,z,b))return level+.16;if(inside(x,z,ring))return courtFloor(x,z);if(inside(x,z,streetRing))return streetFloor(x,z);return;}
 function planted(x:number,z:number){return HENDERSON_COURT_BEDS.some(b=>inside(x,z,b)||b.some((a,i)=>along(x,z,a,b[(i+1)%b.length])<.10));}
 function atEntry(x:number,z:number){return (Math.abs(x+25)<.4&&Math.abs(z)<2.2)||(Math.abs(z-21)<.4&&Math.abs(x)<2.2);}
 function obstacleLocal(x:number,z:number,y:number){
  if(y>level+3.4)return false;
  if(planted(x,z)&&y<level+2.1)return true;
  if(y<courtFloor(x,z)+.75&&!atEntry(x,z)&&ring.some((a,i)=>along(x,z,a,ring[(i+1)%ring.length])<.26))return true;
  for(const b of HENDERSON_BUS_SHELTERS){if(Math.abs(x-b.x)>b.length/2+.3||Math.abs(z-b.z)>1.4)continue;const floor=shelterFloor(b);if(y<floor+2.9){if(Math.abs(z-(b.z-.73))<.16&&Math.abs(x-b.x)<b.length/2-.1)return true;for(const dx of [-b.length/2+.3,0,b.length/2-.3])if(Math.hypot(x-b.x-dx,z-b.z+.70)<.22)return true;for(const j of [-1,0,1])if(Math.abs(x-b.x-j*b.length/3)<1.16&&Math.abs(z-(b.z-.28))<.32&&y<floor+1.4)return true;}}
  return false;
 }
 return{frame,ring,kerb,streetRing,streetTriangles,entries,level,local,world,base,shelterFloor,streetFloor,courtFloor,surfaceLocal,obstacleLocal,planted,
  height:(x:number,z:number)=>{const q=local(x,z);return surfaceLocal(q.x,q.z);},
  blocked:(x:number,z:number,y:number)=>{const q=local(x,z);return obstacleLocal(q.x,q.z,y);},
  contains:(x:number,z:number)=>{const q=local(x,z);return surfaceLocal(q.x,q.z)!==undefined;}};
}

/** Returns a world-positioned group ready for city.add/collapse and the usual
 * Henderson building-transform registration. Supply the ground-access surface. */
export function buildHendersonLandscape(surface:ReturnType<typeof hendersonLandscapeSurface>){
 const root=new T.Group();root.name='Henderson_one_metre_court_planters_and_bus_shelters';root.position.set(surface.frame.x,surface.frame.base,surface.frame.z);root.rotation.y=surface.frame.yaw;
 const stone=new T.MeshStandardMaterial({name:'Henderson_ground_fine_grey_granite',color:0x8d9596,roughness:.91});
 const coping=new T.MeshStandardMaterial({name:'Henderson_ground_light_granite_coping',color:0xaab0af,roughness:.78});
 const pavement=new T.MeshStandardMaterial({name:'Henderson_ground_grey_paving',color:0xa6acaa,roughness:.92});
 const grout=new T.MeshStandardMaterial({name:'Henderson_ground_recessed_stone_seams',color:0x656f70,roughness:1});
 const soil=new T.MeshStandardMaterial({name:'Henderson_ground_planting_soil',color:0x303c29,roughness:1});
 const silver=new T.MeshPhysicalMaterial({name:'Henderson_bus_shelter_satin_aluminium',color:0xaeb8b9,metalness:.8,roughness:.34});
 const roof=new T.MeshStandardMaterial({name:'Henderson_bus_shelter_roof_panels',color:0x899496,metalness:.62,roughness:.42});
 const dark=new T.MeshStandardMaterial({name:'Henderson_bus_shelter_dark_frames',color:0x354246,metalness:.65,roughness:.4});
 const glass=new T.MeshPhysicalMaterial({name:'Henderson_bus_shelter_back_glass',color:0xa4c4cd,transparent:true,opacity:.24,depthWrite:false,roughness:.15,side:T.DoubleSide});glass.userData.preserveOptics=true;
 const wood=new T.MeshStandardMaterial({name:'Henderson_bus_shelter_bench',color:0x75624b,roughness:.87});
 const yellow=new T.MeshStandardMaterial({name:'Henderson_bus_stop_double_yellow',color:0xe8c949,roughness:.88});
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh;};
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string,r=0){const mesh=add(r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,name);mesh.position.set(x,y,z);return mesh;}
 function prism(ring:number[][],lo:number,hi:number,m:T.Material,name:string){const g=new T.ExtrudeGeometry(new T.Shape(ring.map(q=>new T.Vector2(q[0],-q[1]))),{depth:hi-lo,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,lo,0);return add(g,m,name);}
 function beam(a:XZ,b:XZ,lo:number,hi:number,w:number,m:T.Material,name:string){const q=box((a.x+b.x)/2,(lo+hi)/2,(a.z+b.z)/2,Math.hypot(a.x-b.x,a.z-b.z)+.035,hi-lo,w,m,name);q.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);return q;}
 function gradedBeam(a:XZ,b:XZ,loA:number,loB:number,hiA:number,hiB:number,w:number,m:T.Material,name:string){const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),nx=-dz/length*w/2,nz=dx/length*w/2,p=[a.x+nx,loA,a.z+nz,a.x-nx,loA,a.z-nz,b.x-nx,loB,b.z-nz,b.x+nx,loB,b.z+nz,a.x+nx,hiA,a.z+nz,a.x-nx,hiA,a.z-nz,b.x-nx,hiB,b.z-nz,b.x+nx,hiB,b.z+nz],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,5,1,0,4,5,1,6,2,1,5,6,2,7,3,2,6,7,3,4,0,3,7,4]);const solid=g.toNonIndexed();solid.computeVertexNormals();return add(solid,m,name);}
 const level=HENDERSON_COURT.level,ground=(x:number,z:number)=>surface.base(x,z)-surface.frame.base;
 const floorVertices:number[]=[],pushFloor=(a:number[],b:number[],c:number[])=>{const p=[a,b,c],lengths=p.map((q,i)=>Math.hypot(q[0]-p[(i+1)%3][0],q[1]-p[(i+1)%3][1])),length=Math.max(...lengths);if(length>.65){const i=lengths.indexOf(length),u=p[i],v=p[(i+1)%3],w=p[(i+2)%3],m=[(u[0]+v[0])/2,(u[1]+v[1])/2];pushFloor(u,m,w);pushFloor(m,v,w);return;}const tri=p.map(q=>new T.Vector3(q[0],surface.courtFloor(q[0],q[1])-surface.frame.base,q[1]));if(tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).y<0)tri.reverse();floorVertices.push(...tri.flatMap(q=>q.toArray()));};
 for(const f of T.ShapeUtils.triangulateShape(surface.ring.map(q=>new T.Vector2(q[0],q[1])),[]))pushFloor(...f.map(i=>surface.ring[i]) as [number[],number[],number[]]);
 const floorGeometry=new T.BufferGeometry();floorGeometry.setAttribute('position',new T.Float32BufferAttribute(floorVertices,3));floorGeometry.computeVertexNormals();add(floorGeometry,pavement,'Henderson_flat_raised_walkable_court');
 // Street paving, kerbs and paint are rebuilt in the original city road layers.
 // This group owns only the raised parcel, planting and shelter furniture.
 // Retaining walls are buried below the sampled verge. Short overlapping solids
 // and a continuous coping avoid the previous blue pinholes at joins.
 for(let i=0;i<surface.ring.length;i++){const a=surface.ring[i],b=surface.ring[(i+1)%surface.ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(length/.7);for(let j=0;j<n;j++){
  const q=[T.MathUtils.lerp(a[0],b[0],j/n),T.MathUtils.lerp(a[1],b[1],j/n)],r=[T.MathUtils.lerp(a[0],b[0],(j+1)/n),T.MathUtils.lerp(a[1],b[1],(j+1)/n)],x=(q[0]+r[0])/2,z=(q[1]+r[1])/2;
  if((Math.abs(x+25)<.3&&Math.abs(z)<2.18)||(Math.abs(z-21)<.3&&Math.abs(x)<2.18))continue;
  const lo=Math.min(ground(...q as [number,number]),ground(...r as [number,number]))-.25,topA=surface.courtFloor(...q as [number,number])-surface.frame.base,topB=surface.courtFloor(...r as [number,number])-surface.frame.base,A={x:q[0],z:q[1]},B={x:r[0],z:r[1]};
  gradedBeam(A,B,lo,lo,topA+.025,topB+.025,.40,stone,'Henderson_court_grounded_retaining_wall');
  gradedBeam(A,B,topA+.025,topB+.025,topA+.085,topB+.085,.48,coping,'Henderson_court_continuous_wall_coping');
  if(j%2===0){const seam=box(q[0],(lo+topA)/2,q[1],.018,topA-lo,.43,grout,'Henderson_retaining_wall_vertical_stone_joint');seam.rotation.y=-Math.atan2(r[1]-q[1],r[0]-q[0]);}
  for(let sy=Math.ceil((lo+.13)/.42)*.42;sy<Math.min(topA,topB)-.1;sy+=.42)beam(A,B,sy-.006,sy+.006,.412,grout,'Henderson_retaining_wall_horizontal_stone_joint');
 }}
 // Retain the existing six-tread side entry; the front now uses the court grade.
 for(const e of surface.entries)for(let i=0;i<6;i++){const a=T.MathUtils.lerp(e.end,e.start,i/6),b=T.MathUtils.lerp(e.end,e.start,(i+1)/6),h=T.MathUtils.lerp(e.lower,surface.level,(i+1)/6)-surface.frame.base,lo=Math.min(e.lower-surface.frame.base,ground(e.axis==='x'?a:0,e.axis==='z'?a:0))-.12;
  box(e.axis==='x'?(a+b)/2:0,(lo+h)/2,e.axis==='z'?(a+b)/2:0,e.axis==='x'?Math.abs(a-b)+.012:e.width+.012,h-lo,e.axis==='z'?Math.abs(a-b)+.012:e.width+.012,pavement,'Henderson_court_six_riser_ground_entry');
  box(e.axis==='x'?a:0,h+.008,e.axis==='z'?a:0,e.axis==='x'?.045:e.width,.016,e.axis==='z'?.045:e.width,coping,'Henderson_court_step_nosing');
 }
 // Large-format stone joints, inset from the wall and absent in the planting beds.
 for(let x=-24;x<=24;x+=1.2)for(let z=-17;z<20;z+=1.2)if(inside(x,z,surface.ring)&&!surface.planted(x,z)){for(const [dx,dz]of [[.58,0],[0,.58]]){const a=new T.Vector3(x-dx,surface.courtFloor(x-dx,z-dz)-surface.frame.base+.002,z-dz),b=new T.Vector3(x+dx,surface.courtFloor(x+dx,z+dz)-surface.frame.base+.002,z+dz),joint=add(new T.BoxGeometry(.012,.004,a.distanceTo(b)),grout,'Henderson_court_paving_joint');joint.position.copy(a).lerp(b,.5);joint.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.sub(a).normalize());}}
 const canopy=leafCanopy(846,140),leafMaterials=[0x34563c,0x52733b,0x637f46,0x294d42].map((color,i)=>new T.MeshStandardMaterial({name:'Henderson_court_fine_leaf_'+i,color,roughness:.9,vertexColors:true,side:T.DoubleSide}));
 let seed=436;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let k=0;k<HENDERSON_COURT_BEDS.length;k++){const ring=HENDERSON_COURT_BEDS[k],lo=Math.min(...ring.map(q=>ground(q[0],q[1])))-.12;prism(ring,lo,.12,stone,'Henderson_gray_stone_column_planter');
  const cx=ring.reduce((s,p)=>s+p[0],0)/ring.length,cz=ring.reduce((s,p)=>s+p[1],0)/ring.length,inner=ring.map(q=>[T.MathUtils.lerp(cx,q[0],.95),T.MathUtils.lerp(cz,q[1],.95)]);prism(inner,.12,.16,soil,'Henderson_column_planter_soil');
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];beam({x:a[0],z:a[1]},{x:b[0],z:b[1]},.12,.29,.22,coping,'Henderson_planter_granite_coping');}
  const minX=Math.min(...ring.map(p=>p[0])),maxX=Math.max(...ring.map(p=>p[0])),minZ=Math.min(...ring.map(p=>p[1])),maxZ=Math.max(...ring.map(p=>p[1]));
  for(let x=minX+.45;x<maxX;x+=.95)for(let z=minZ+.4;z<maxZ;z+=.9){const xx=x+(random()-.5)*.38,zz=z+(random()-.5)*.38;if(!inside(xx,zz,inner))continue;const bush=add(canopy,leafMaterials[Math.floor(random()*leafMaterials.length)],'Henderson_small_dense_understorey');bush.position.set(xx,.45+random()*.25,zz);bush.scale.set(.58+random()*.22,.6+random()*.25,.55+random()*.23);bush.rotation.y=random()*Math.PI*2;}
 }
 // The light crowns remain below the canopy and leave the central crossing open.
 const palms=[[-20,-24,.44],[-18,-21.7,.36],[-21,-7.1,.45],[-19.5,-11.1,.39]];
 for(let i=0;i<palms.length;i++){const [x,z,scale]=palms[i],tree=createTropicalTree(i%3===0?'royalPalm':'fanPalm',731+i%4);tree.name='Henderson_small_under_column_palm';tree.position.set(x,.17,z);tree.scale.setScalar(scale);tree.rotation.y=i*2.399;root.add(tree);}
 for(const [x,z]of [[-18.6,-25.5]]){const tree=createTropicalTree('banyan',45);tree.name='Henderson_low_branching_planter_tree';tree.position.set(x,.17,z);tree.scale.setScalar(.43);root.add(tree);}
 // Two real sheltered stops occupy the low street side, beyond the retaining wall.
 for(const [index,b]of HENDERSON_BUS_SHELTERS.entries()){const y=surface.shelterFloor(b)-surface.frame.base;
  for(const dx of [-b.length/2+.3,0,b.length/2-.3]){const x=b.x+dx,floor=surface.streetFloor(x,b.z-.7)-surface.frame.base,top=y+2.74;box(x,(floor+top)/2,b.z-.7,.12,top-floor,.16,silver,'Henderson_bus_stop_metal_column');box(x,floor+.03,b.z-.7,.32,.06,.32,dark,'Henderson_bus_stop_post_base');}
  box(b.x,y+2.68,b.z-.3,b.length+.38,.13,2.45,silver,'Henderson_bus_stop_thin_roof',.06);
  for(let x=-b.length/2;x<b.length/2;x+=1.15){const panel=box(b.x+x+.52,y+2.776,b.z-.3,1.1,.06,2.33,roof,'Henderson_bus_stop_seamed_roof_panel');panel.rotation.x=.025;}
  box(b.x,y+1.4,b.z-.73,b.length-.5,2.25,.025,glass,'Henderson_bus_stop_glass_back');
  for(let j=-1;j<=1;j++){const x=b.x+j*(b.length/3),seat=surface.streetFloor(x,b.z-.28)-surface.frame.base+.44;box(x,seat,b.z-.28,2.15,.12,.48,wood,'Henderson_bus_stop_bench');for(const dx of [-.8,.8]){const floor=surface.streetFloor(x+dx,b.z-.28)-surface.frame.base,top=seat-.04;box(x+dx,(floor+top)/2,b.z-.28,.08,top-floor,.35,dark,'Henderson_bus_stop_bench_leg');}}
  // A timetable frame and blue route panel face the street, rather than fake text.
  box(b.x-b.length/2+.65,y+1.55,b.z-.64,.78,1.4,.10,dark,'Henderson_bus_stop_timetable_frame');box(b.x-b.length/2+.65,y+1.55,b.z-.575,.65,1.27,.022,coping,'Henderson_bus_stop_timetable');
  for(let j=0;j<8;j++)box(b.x-b.length/2+.65,y+1.97-j*.105,b.z-.56,.5,.013,.015,grout,'Henderson_bus_stop_timetable_rule');
  root.userData['busStop'+index]={...surface.world(b.x,b.z),y:y+surface.frame.base,length:b.length};
 }
 root.userData={...root.userData,raisedCourtWorldY:surface.level,raisedAboutMetres:1,busShelters:2,smallPalms:palms.length,planters:HENDERSON_COURT_BEDS.length,groundFloorLocalY:0,stairs:surface.entries};
 return root;
}


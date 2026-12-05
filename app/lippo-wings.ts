import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

/** The C is wrapped around a real corner: the long diagonal face stays whole. */
export type LippoWing={stage:number;side:number;y:number;height:number;arm:number;angle:number;mirror:boolean};
export const LIPPO_CORE_RADIUS=17.82;
export const LIPPO_CORE_CUT=7.72;
export function lippoWings(height:number):LippoWing[]{
 const scale=(height-43)/143,rows:LippoWing[]=[];
 for(let stage=0;stage<3;stage++)for(let side=0;side<4;side++)rows.push({stage,side,y:25+(stage*49+(side%2===0?8:0))*scale,height:37*scale,arm:5.4*scale,angle:Math.PI*3/4+side*Math.PI/2,mirror:side%2!==0});
 return rows;
}

// Both ends wrap onto the short corner faces. Adjacent wings alternate in
// elevation, so the four corner joints interlock without intersecting.
// The original shared-site centres are only 49.7 m apart. Keep the outside
// wings modestly inset so their nearest corners preserve a real air gap.
const outer:Ring=[[-19.344,14.256],[-12.48,21.12],[12.48,21.12],[19.344,14.256]];
const inner:Ring=[[-15.61,12.49],[-10.1,18],[10.1,18],[15.61,12.49]];
export const lippoWingProfile={outer,inner};
const full:Ring=[...outer,...[...inner].reverse()];
const spine:Ring=[outer[1],outer[2],inner[2],inner[1]];
const armPlans:Ring[]=[[outer[0],outer[1],inner[1],inner[0]],[outer[2],outer[3],inner[3],inner[2]]];
export function lippoWingPoint(wing:LippoWing,u:number,y:number,z:number):Point{
 const x=wing.mirror?-u:u,c=Math.cos(wing.angle),s=Math.sin(wing.angle);
 return[x*c+z*s,wing.y+y,-x*s+z*c];
}
type ShellKind='glass'|'silver'|'soffit';
export type WingFace={points:Point[];kind:ShellKind};
export function lippoWingFaces(wing:LippoWing):WingFace[]{
 const faces:WingFace[]=[],at=(p:number[],y:number)=>lippoWingPoint(wing,p[0],y,p[1]);
 const cap=(r:Ring,y:number,up:boolean,kind:ShellKind)=>{
  let points=r.map(p=>at(p,y));
  // All plan outlines are clockwise in XZ before mirroring; top faces need +Y.
  if(up===wing.mirror)points=points.reverse();
  faces.push({points,kind});
 };
 const walls=(r:Ring,lo:number,hi:number)=>{for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length];let points=[at(a,lo),at(b,lo),at(b,hi),at(a,hi)];
  if(wing.mirror)points.reverse();faces.push({points,kind:'glass'});
 }};
 walls(full,0,wing.arm);walls(spine,wing.arm,wing.height-wing.arm);walls(full,wing.height-wing.arm,wing.height);
 cap(full,0,false,'soffit');cap(full,wing.height,true,'silver');
 for(const arm of armPlans){cap(arm,wing.arm,true,'silver');cap(arm,wing.height-wing.arm,false,'soffit');}
 return faces;
}
export function lippoWingGeometry(wing:LippoWing){
 const bins:Record<ShellKind,number[]>={glass:[],silver:[],soffit:[]};
 const glassUV:number[]=[],floorPitch=1.96*(wing.height/37);
 for(const face of lippoWingFaces(wing)){
  const p=face.points,n=new T.Vector3();
  for(let i=0;i<p.length;i++)n.add(new T.Vector3(...p[i]).cross(new T.Vector3(...p[(i+1)%p.length])));
  const drop=Math.abs(n.y)>Math.max(Math.abs(n.x),Math.abs(n.z))?1:Math.abs(n.x)>Math.abs(n.z)?0:2;
  const xy=p.map(a=>new T.Vector2(a[(drop+1)%3],a[(drop+2)%3]));
  // Mirroring reverses winding, but p[0] -> p[1] remains the same XZ edge.
  // Absolute height keeps the real horizontal grid continuous across C bands.
  const dx=p[1][0]-p[0][0],dz=p[1][2]-p[0][2],length=Math.hypot(dx,dz);
  const cols=Math.max(1,Math.round(length/1.18)),phase=Math.round(p[0][0]*17+p[0][2]*31+length*7);
  const paneUV=(q:Point)=>[phase+((q[0]-p[0][0])*dx+(q[2]-p[0][2])*dz)/(length*length)*cols,q[1]/floorPitch];
  for(const triangle of T.ShapeUtils.triangulateShape(xy,[])){
   let[a,b,c]=triangle;const q=new T.Vector3().subVectors(new T.Vector3(...p[b]),new T.Vector3(...p[a])).cross(new T.Vector3().subVectors(new T.Vector3(...p[c]),new T.Vector3(...p[a])));
   if(q.dot(n)<0)[b,c]=[c,b];bins[face.kind].push(...p[a],...p[b],...p[c]);
   if(face.kind==='glass')glassUV.push(...paneUV(p[a]),...paneUV(p[b]),...paneUV(p[c]));
  }
 }
 return Object.fromEntries(Object.entries(bins).map(([key,p])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(key==='glass')g.setAttribute('uv',new T.Float32BufferAttribute(glassUV,2));g.computeVertexNormals();return[key,g];})) as Record<ShellKind,T.BufferGeometry>;
}

export function buildLippoWing(k:PhotoGeometry,wing:LippoWing,materials:{glass:T.Material;frame:T.Material;silver:T.Material;dark:T.Material}){
 const geometry=lippoWingGeometry(wing);k.put(geometry.glass,materials.glass);k.put(geometry.silver,materials.silver);k.put(geometry.soffit,materials.dark);
 // Separate, outward-offset glazing strips preserve the closed solid underneath.
 const panel=(a:number[],b:number[],lo:number,hi:number)=>{
  const A=lippoWingPoint(wing,a[0],0,a[1]),B=lippoWingPoint(wing,b[0],0,b[1]);
  const dx=B[0]-A[0],dz=B[2]-A[2],length=Math.hypot(dx,dz),dir=wing.mirror?-1:1,nx=-dz/length*dir,nz=dx/length*dir;
  const at=(s:number,y:number,off=.034):Point=>[A[0]+dx*s/length+nx*off,wing.y+y,A[2]+dz*s/length+nz*off];
  const strip=(s0:number,s1:number,y0:number,y1:number,material:T.Material,off=.034)=>{let points=[at(s0,y0,off),at(s1,y0,off),at(s1,y1,off),at(s0,y1,off)];if(wing.mirror)points.reverse();k.quad(points[0],points[1],points[2],points[3],material);};
  const cols=Math.max(1,Math.round(length/1.18));
  for(let i=0;i<=cols;i++){const s=i*length/cols;strip(Math.max(0,s-.027),Math.min(length,s+.027),lo,hi,materials.frame);}
  const floorPitch=1.96*(wing.height/37),first=Math.ceil((wing.y+lo)/floorPitch)*floorPitch-wing.y;
  for(let y=first;y<hi-.04;y+=floorPitch)strip(0,length,Math.max(lo,y-.032),Math.min(hi,y+.032),materials.frame,.036);
 };
 // The broad uninterrupted face is gridded just once, across all three bands.
 panel(outer[1],outer[2],0,wing.height);
 // Rear surfaces face the core across an 18 cm construction gap; retain their
 // solid shell but omit invisible grid strips to keep the tower batches small.
 for(const [a,b]of [[inner[0],outer[0]],[outer[0],outer[1]],[outer[2],outer[3]],[outer[3],inner[3]]]){panel(a,b,0,wing.arm);panel(a,b,wing.height-wing.arm,wing.height);}
 panel(inner[1],outer[1],wing.arm,wing.height-wing.arm);
 panel(outer[2],inner[2],wing.arm,wing.height-wing.arm);
 // Slim pale slab noses trace the actual C outline, including the deep returns.
 const nose=(r:Ring,y:number)=>{for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],A=lippoWingPoint(wing,a[0],y,a[1]),B=lippoWingPoint(wing,b[0],y,b[1]);
  const dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz),dir=wing.mirror?-1:1,nx=-dz/len*dir,nz=dx/len*dir;
  let p:Point[]=[[A[0]+nx*.045,A[1]-.19,A[2]+nz*.045],[B[0]+nx*.045,B[1]-.19,B[2]+nz*.045],[B[0]+nx*.045,B[1],B[2]+nz*.045],[A[0]+nx*.045,A[1],A[2]+nz*.045]];if(wing.mirror)p.reverse();k.quad(p[0],p[1],p[2],p[3],materials.silver);
 }};
 nose(full,wing.height);nose(full,.19);for(const arm of armPlans){nose(arm,wing.arm);nose(arm,wing.height-wing.arm+.19);}
}

/** World-space view of both towers and their paired corners, after site yaw. */
export const lippoPairView={camera:[650,165,420],target:[434,102,670]} as const;

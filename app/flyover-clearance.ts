import {bridgeLayout,type Point} from './bridge-layout';
import type {Bridge} from './central-detail';
import type {StreetscapeData} from './streetscape';

type Plane=[number,number,number,number];
type Deck={apron:boolean;edges:Plane[];grade:Plane;minX:number;maxX:number;minZ:number;maxZ:number;minY:number;maxY:number};
const cell=24;
const below=1.4,above=.65; // Include the deck slab, raised kerbs and the ramp-to-street seam.
const distance=(plane:Plane,p:Point)=>plane[0]*p[0]+plane[1]*p[1]+plane[2]*p[2]+plane[3];
function split(polygon:Point[],plane:Plane):[Point[],Point[]]{
 const inside:Point[]=[],outside:Point[]=[];
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(plane,a),db=distance(plane,b);
  (da>=0?inside:outside).push(a);
  if((da>0&&db<0)||(da<0&&db>0)){
   const t=da/(da-db),p:Point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];
   inside.push(p);outside.push(p);
  }else if(da===0)outside.push(a);
 }
 return [inside,outside];
}
function subtract(polygon:Point[],deck:Deck,asphalt?:number[]):Point[][]{
 // Reject a miss before splitting. A nearby ramp must not tessellate an untouched sidewalk.
 const [x,y,z,d]=deck.grade,planes:Plane[]=[...deck.edges,[x,y,z,d+below],[-x,-y,-z,above-d]];
 if(planes.some(plane=>polygon.every(p=>distance(plane,p)<1e-7)))return [polygon];
 let inner=polygon;const pieces:Point[][]=[];
 for(const plane of planes){
  const [keep,discard]=split(inner,plane);if(keep.length<3)return [polygon];
  if(discard.length>=3)pieces.push(discard);inner=keep;
 }
 if(deck.apron&&asphalt)for(let i=1;i+1<inner.length;i++)for(const p of [inner[0],inner[i],inner[i+1]]){
  asphalt.push(p[0],p[1]-distance(deck.grade,p),p[2]);
 }
 return pieces;
}
export function createFlyoverClearance(bridges:Bridge[]){
 const cells=new Map<string,Deck[]>();
 function add(ring:Point[],apron=false){
  const [a,b,c]=ring,ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-7)return;
  const dy1=b[1]-a[1],dy2=c[1]-a[1],gx=(dy1*vz-dy2*uz)/det,gz=(ux*dy2-vx*dy1)/det;
  const edges:Plane[]=ring.map((p,i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[2]-p[2],s=Math.sign(det)/Math.hypot(dx,dz);return [-dz*s,0,dx*s,(dz*p[0]-dx*p[2])*s];});
  const xx=ring.map(p=>p[0]),yy=ring.map(p=>p[1]),zz=ring.map(p=>p[2]);
  const deck:Deck={apron,edges,grade:[-gx,1,-gz,gx*a[0]+gz*a[2]-a[1]],minX:Math.min(...xx),maxX:Math.max(...xx),minZ:Math.min(...zz),maxZ:Math.max(...zz),minY:Math.min(...yy),maxY:Math.max(...yy)};
  for(let i=Math.floor(deck.minX/cell);i<=Math.floor(deck.maxX/cell);i++)for(let j=Math.floor(deck.minZ/cell);j<=Math.floor(deck.maxZ/cell);j++){
   const key=i+','+j,list=cells.get(key);if(list)list.push(deck);else cells.set(key,[deck]);
  }
 }
 const layout=bridgeLayout(bridges.filter(b=>b.kind==='flyover'));
 for(const {start,end} of layout.edges){add([start.left,start.right,end.right]);add([start.right,end.left,end.right]);}
 for(const j of layout.junctions)if(!j.continuous)for(let i=0;i<j.ring.length;i++)add([j.center,j.ring[i],j.ring[(i+1)%j.ring.length]]);
 // At the Queensway twin ramps the right-hand deck ends before the surveyed
 // asphalt resumes. Carry its portal to the existing carriageway across the
 // old paved island. Only replaced pavement is emitted as new driving surface.
 for(const edge of layout.edges)for(const [portal,other] of [[edge.start,edge.end],[edge.end,edge.start]]){
  const a=portal.center;
  if(Math.hypot(a[0]-587.405,a[2]-599.442)>.05)continue;
  const dx=a[0]-other.center[0],dz=a[2]-other.center[2],length=Math.hypot(dx,dz);
  const extend=(p:Point):Point=>[p[0]+dx*14/length,4.82,p[2]+dz*14/length];
  const l=portal.left,r=portal.right;add([l,r,extend(l)],true);add([r,extend(r),extend(l)],true);
 }
 function visit(x0:number,z0:number,x1:number,z1:number,test:(d:Deck)=>boolean){
  for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++){
   const list=cells.get(x+','+z);if(list)for(const d of list)if(d.maxX>=x0&&d.minX<=x1&&d.maxZ>=z0&&d.minZ<=z1&&test(d))return true;
  }return false;
 }
 function overlaps(x:number,y:number,z:number,radius:number,height:number){
  const p:Point=[x,y,z];
  return visit(x-radius,z-radius,x+radius,z+radius,d=>{
   const dy=distance(d.grade,p);
   return dy<=above&&dy+height>=-below&&d.edges.every(edge=>distance(edge,p)>=-radius);
  });
 }
 function cut(p:Float32Array,asphalt?:number[]){
  const out:number[]=[];let last=0;
  for(let i=0;i<p.length;i+=9){
   const minY=Math.min(p[i+1],p[i+4],p[i+7]),maxY=Math.max(p[i+1],p[i+4],p[i+7]);
   let masks:Set<Deck>|undefined;
   visit(Math.min(p[i],p[i+3],p[i+6]),Math.min(p[i+2],p[i+5],p[i+8]),Math.max(p[i],p[i+3],p[i+6]),Math.max(p[i+2],p[i+5],p[i+8]),d=>{
    if(maxY>=d.minY-below&&minY<=d.maxY+above)(masks??=new Set()).add(d);return false;
   });
   if(!masks)continue;
   const original:Point[]=[[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]];
   let parts=[original];for(const mask of masks){parts=parts.flatMap(poly=>subtract(poly,mask,asphalt));if(!parts.length)break;}
   if(parts.length===1&&parts[0]===original)continue;
   for(;last<i;last++)out.push(p[last]);last=i+9;
   for(const poly of parts)for(let j=1;j+1<poly.length;j++)out.push(...poly[0],...poly[j],...poly[j+1]);
  }
  if(!last)return p;
  const result=new Float32Array(out.length+p.length-last);result.set(out);result.set(p.subarray(last),out.length);return result;
 }
 function clearTrees(street:Pick<StreetscapeData,'trees'|'grates'>){
  const pits=new Set<string>(),key=(x:number,z:number)=>x+','+z;
  street.trees=street.trees.filter(p=>{
   const remove=overlaps(p[0],p[1],p[2],2.5*p[4],8*p[4]);
   if(remove)pits.add(key(p[0],p[2]));return !remove;
  });
  street.grates=street.grates.filter(p=>!pits.has(key(p[0],p[2]))&&!overlaps(p[0],p[1],p[2],.65,.1));
 }
 return {cut,overlaps,clearTrees};
}

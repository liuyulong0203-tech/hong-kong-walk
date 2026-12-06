import type {Bridge} from './central-detail';
import {bocLippoMergeWeight,type BocMergePlane} from './boc-lippo-flyover';
export type Point=[number,number,number];
type Node={p:Point;kind:Bridge['kind'];edges:Edge[];samples:number};
export type Portal={center:Point;left:Point;right:Point};
export type Edge={bridge:Bridge;a:Node;b:Node;start:Portal;end:Portal};
export type Junction={kind:Bridge['kind'];center:Point;ring:Point[];portals:Portal[];covered:boolean;enclosed:boolean;picket:boolean;smooth:boolean;continuous:boolean};
const lerp=(a:Point,b:Point,t:number):Point=>a.map((v,i)=>v+(b[i]-v)*t) as Point;
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
/** Join deck datums before producing surfaces, barriers, and walking collision. */
export function bridgeLayout(bridges:Bridge[]){
 const nodes:Node[]=[],edges:Edge[]=[],grid=new Map<string,Node[]>(),seen=new Set<string>();
 function node(p:Point,kind:Bridge['kind'],stairEnd:boolean){
  const cx=Math.floor(p[0]/4),cz=Math.floor(p[2]/4);let found:Node|undefined,best=Infinity;
  for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const n of grid.get(x+':'+z)||[]){const d=distance(n.p,p);if(n.kind===kind&&d<(stairEnd?3.2:.12)&&Math.abs(n.p[1]-p[1])<2.2&&d<best){found=n;best=d;}}
  if(found){if(!stairEnd){found.p[1]=(found.p[1]*found.samples+p[1])/(found.samples+1);found.samples++;}return found;}
  const n:Node={p:[...p],kind,edges:[],samples:1};nodes.push(n);const key=cx+':'+cz;grid.set(key,[...(grid.get(key)||[]),n]);return n;
 }
 // Non-step decks define the landing elevations. Stair endpoints attach to those landings.
 const ordered=[...bridges].sort((a,b)=>Number(a.source.subclass==='steps')-Number(b.source.subclass==='steps'));
 for(const bridge of ordered){const ns=bridge.p.map((p,i)=>node(p as Point,bridge.kind,bridge.source.subclass==='steps'&&!bridge.source.referenceStair&&(i===0||i===bridge.p.length-1)));
  for(let i=1;i<ns.length;i++){const a=ns[i-1],b=ns[i];if(a===b||distance(a.p,b.p)<.12)continue;const ids=[nodes.indexOf(a),nodes.indexOf(b)].sort((a,b)=>a-b).join(':');if(seen.has(ids))continue;seen.add(ids);const e={bridge,a,b} as Edge;edges.push(e);a.edges.push(e);b.edges.push(e);}
 }
 function portal(e:Edge,n:Node,other:Node):Portal{
  const terminal=e.bridge.source.hendersonCivicTerminal as Portal|undefined;
  if(terminal&&n.edges.length===1&&distance(n.p,terminal.center)<.025)return {center:[...terminal.center],left:[...terminal.left],right:[...terminal.right]};
  const length=distance(n.p,other.p),cut=n.edges.length>1&&!((e.bridge.source.smoothGrade||e.bridge.source.referenceStair)&&n.edges.length===2)?Math.min(length*.22,Math.max(...n.edges.map(e=>e.bridge.width))*.7):0;
  const center=lerp(n.p,other.p,cut/length);if(cut&&!e.bridge.source.bocMergePlane&&!e.bridge.source.bocForkPlane&&!((e.bridge.source.smoothGrade||e.bridge.source.referenceStair)&&n.edges.length===2))center[1]=n.p[1];let nx=(other.p[2]-n.p[2])/length,nz=-(other.p[0]-n.p[0])/length;const w=e.bridge.width/2;
  // Both strips terminate on the same cross-section. This also works across
  // separately stored bridges, so a graded join has neither overlapping decks
  // nor a level triangle sitting above its sloping road surface.
  if(n.edges.length===2&&n.edges.every(edge=>edge.bridge.source.smoothGrade)&&Math.abs(n.edges[0].bridge.width-n.edges[1].bridge.width)<.001){
   const next=n.edges.find(edge=>edge!==e)!,p=next.a===n?next.b.p:next.a.p,d=distance(n.p,p),ax=-(p[2]-n.p[2])/d,az=(p[0]-n.p[0])/d,den=1+nx*ax+nz*az;
   if(den>.15){nx=(nx+ax)/den;nz=(nz+az)/den;}
  }
  const planes=[e.bridge.source.bocMergePlane,e.bridge.source.bocForkPlane].filter(Boolean) as BocMergePlane[],merge=planes.find(p=>bocLippoMergeWeight(center[0],center[2],p)>0);
  const landing=e.bridge.source.roadLanding as {x:number;z:number;gx:number;gz:number;blend:number}|undefined;
  const bank=landing?Math.max(0,1-Math.hypot(center[0]-landing.x,center[2]-landing.z)/landing.blend)*(landing.gx*nx+landing.gz*nz):0;
  const ny=merge?bocLippoMergeWeight(center[0],center[2],merge)*merge.grade*(nx*merge.dx+nz*merge.dz):bank;
  return {center,left:[center[0]-nx*w,center[1]-ny*w,center[2]-nz*w],right:[center[0]+nx*w,center[1]+ny*w,center[2]+nz*w]};
 }
 edges.forEach(e=>{e.start=portal(e,e.a,e.b);e.end=portal(e,e.b,e.a);});
 const cross=(o:Point,a:Point,b:Point)=>(a[0]-o[0])*(b[2]-o[2])-(a[2]-o[2])*(b[0]-o[0]);
 function hull(points:Point[]){const sorted=points.sort((a,b)=>a[0]-b[0]||a[2]-b[2]),low:Point[]=[],high:Point[]=[];for(const p of sorted){while(low.length>1&&cross(low[low.length-2],low[low.length-1],p)<=1e-8)low.pop();low.push(p);}for(const p of [...sorted].reverse()){while(high.length>1&&cross(high[high.length-2],high[high.length-1],p)<=1e-8)high.pop();high.push(p);}return low.slice(0,-1).concat(high.slice(0,-1));}
 const junctions:Junction[]=nodes.filter(n=>n.edges.length>1).map(n=>{const portals=n.edges.map(e=>e.a===n?e.start:e.end),smooth=n.edges.length===2&&n.edges.every(e=>Boolean(e.bridge.source.smoothGrade)),merge=n.edges.flatMap(e=>[e.bridge.source.bocMergePlane,e.bridge.source.bocForkPlane]).find(p=>p&&bocLippoMergeWeight(n.p[0],n.p[2],p as BocMergePlane)===1) as BocMergePlane|undefined,ring=hull(portals.flatMap(p=>[p.left,p.right,...[p.left,p.right].map(v=>[v[0]-p.center[0]+n.p[0],n.p[1],v[2]-p.center[2]+n.p[2]] as Point)]));if(merge&&bocLippoMergeWeight(n.p[0],n.p[2],merge)===1)for(const p of ring)p[1]=merge.y+merge.grade*((p[0]-merge.x)*merge.dx+(p[2]-merge.z)*merge.dz);return {kind:n.kind,center:n.p,portals,ring,covered:n.edges.some(e=>e.bridge.source.photoMurray||e.bridge.source.subclass!=='steps'&&!e.bridge.source.openStair),enclosed:n.edges.some(e=>Boolean(e.bridge.source.photoEnclosed)),picket:n.edges.some(e=>Boolean(e.bridge.source.referenceStair)),smooth,continuous:smooth&&Math.abs(n.edges[0].bridge.width-n.edges[1].bridge.width)<.001};}).filter(j=>j.ring.length>=3);
 return {edges,junctions};
}

export function triangleHeight(x:number,z:number,a:Point,b:Point,c:Point){const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-9)return;
 const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
 if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)return u*a[1]+v*b[1]+(1-u-v)*c[1];
}

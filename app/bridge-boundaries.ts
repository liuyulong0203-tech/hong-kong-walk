import {triangleHeight,type Point,type bridgeLayout} from './bridge-layout';

/** Remove internal guards at the user-marked BOC fork; keep its outer perimeter. */
export function bocForkGuardClip(layout:ReturnType<typeof bridgeLayout>,kind: "flyover"|"footbridge"="flyover",center=[328.254,674.766]){
 const triangles:Point[][]=[];
 // Vehicle junctions throughout the network share their deck. An end cap or
 // segment side inside another deck is not a perimeter barrier.
 const nearby=(p:Point)=>kind==='flyover'||Math.hypot(p[0]-center[0],p[2]-center[1])<32;
 for(const e of layout.edges)if(e.bridge.kind===kind&&(nearby(e.a.p)||nearby(e.b.p))){
  const a=e.start.left,b=e.start.right,c=e.end.left,d=e.end.right;triangles.push([a,b,d],[b,c,d]);
 }
 for(const j of layout.junctions)if(!j.continuous&&j.kind===kind&&nearby(j.center))for(let i=0;i<j.ring.length;i++)triangles.push([j.center,j.ring[i],j.ring[(i+1)%j.ring.length]]);
 const cells=new Map<string,Point[][]>();
 for(const t of triangles)for(let x=Math.floor(Math.min(...t.map(p=>p[0]))/20);x<=Math.floor(Math.max(...t.map(p=>p[0]))/20);x++)for(let z=Math.floor(Math.min(...t.map(p=>p[2]))/20);z<=Math.floor(Math.max(...t.map(p=>p[2]))/20);z++){const key=x+':'+z;const list=cells.get(key)||[];list.push(t);cells.set(key,list);}
 const covered=(x:number,y:number,z:number)=>(cells.get(Math.floor(x/20)+':'+Math.floor(z/20))||[]).some(t=>{const h=triangleHeight(x,z,t[0],t[1],t[2]);return h!==undefined&&Math.abs(h-y)<.7;});
 return (a:Point,b:Point):[Point,Point][]=>{
  if(!nearby(a)&&!nearby(b))return [[a,b]];
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<.001)return [];
  const n=Math.max(1,Math.ceil(len/.35)),nx=dz/len*.35,nz=-dx/len*.35;
  const at=(t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Point;
  const spans:[Point,Point][]=[];let start:number|undefined;
  for(let i=0;i<n;i++){const p=at((i+.5)/n),internal=covered(p[0]+nx,p[1],p[2]+nz)&&covered(p[0]-nx,p[1],p[2]-nz);
   if(!internal&&start===undefined)start=i/n;
   if(internal&&start!==undefined){spans.push([at(start),at(i/n)]);start=undefined;}
  }
  if(start!==undefined)spans.push([at(start),b]);return spans;
 };
}

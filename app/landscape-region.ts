import type {Point,Ring} from './photo-geometry';
/** Convex site boundary. Signed distances also drive the sloped edge and triangle cut. */
export function landscapeRegion(ring:Ring){
 const edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return(x:number,z:number)=>(dx*(z-a[1])-dz*(x-a[0]))/l;});
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 const distance=(x:number,z:number)=>Math.min(...edges.map(e=>e(x,z)));
 function cutVertices(p:ArrayLike<number>){
  const out:number[]=[];const emit=(a:Point[])=>{for(let i=1;i<a.length-1;i++){const A=a[0],B=a[i],C=a[i+1];if(Math.abs((B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]))>1e-9)out.push(...A,...B,...C);}};
  for(let i=0;i<p.length;i+=9){let rest:Point[]=[[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]];if(rest.every(a=>a[0]<bounds[0])||rest.every(a=>a[0]>bounds[1])||rest.every(a=>a[2]<bounds[2])||rest.every(a=>a[2]>bounds[3])){emit(rest);continue;}
   for(const edge of edges){if(!rest.length)break;const inside:Point[]=[],outside:Point[]=[];for(let k=0;k<rest.length;k++){const a=rest[k],b=rest[(k+1)%rest.length],da=edge(a[0],a[2]),db=edge(b[0],b[2]);(da>=0?inside:outside).push(a);if((da>=0)!==(db>=0)){const t=da/(da-db),q=a.map((v,n)=>v+(b[n]-v)*t) as Point;inside.push(q);outside.push(q);}}emit(outside);rest=inside;}
  }return out;
 }
 return{distance,contains:(x:number,z:number,margin=0)=>distance(x,z)>-margin,cutVertices,cut:(p:Float32Array)=>new Float32Array(cutVertices(p))};
}

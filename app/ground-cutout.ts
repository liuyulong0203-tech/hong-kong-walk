import {hsbcSiteLocal} from './hsbc-model';
type V=[number,number,number];
/** Split boundary triangles as well as interior ones: no coarse holes beside the paving. */
export function cutHSBCPlaza(p:Float32Array,frame:{x:number;z:number;b:number;rect:number[][]}){
 const result:number[]=[];let removed=0;
 const boundaries=[(v:V)=>35.6-hsbcSiteLocal(frame,v[0],v[2]).x,(v:V)=>35.6+hsbcSiteLocal(frame,v[0],v[2]).x,(v:V)=>32-hsbcSiteLocal(frame,v[0],v[2]).z,(v:V)=>32+hsbcSiteLocal(frame,v[0],v[2]).z];
 function emit(poly:V[]){for(let j=1;j+1<poly.length;j++)result.push(...poly[0],...poly[j],...poly[j+1]);}
 for(let i=0;i<p.length;i+=9){let inside:V[]=[[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]];
  if(inside.every(v=>v[0]<frame.x-85)||inside.every(v=>v[0]>frame.x+85)||inside.every(v=>v[2]<frame.z-85)||inside.every(v=>v[2]>frame.z+85)){emit(inside);continue;}
  for(const distance of boundaries){if(!inside.length)break;const keep:V[]=[],outside:V[]=[];for(let j=0;j<inside.length;j++){const a=inside[j],b=inside[(j+1)%inside.length],da=distance(a),db=distance(b);(da>=0?keep:outside).push(a);if((da>=0)!==(db>=0)){const t=da/(da-db),q=a.map((v,k)=>v+(b[k]-v)*t) as V;keep.push(q);outside.push(q);}}emit(outside);inside=keep;}
  if(inside.length)removed++;
 }
 return {positions:new Float32Array(result),removedTriangles:removed};
}

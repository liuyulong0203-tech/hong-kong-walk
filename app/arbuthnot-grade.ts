type Env={n:number;step:number;heights:number[];roads:{name?:string;width?:number;p:number[][]}[]};
type Layer={name:string;p:Float32Array|number[]};
/** Repair a DEM roof-height ridge accidentally baked into Arbuthnot Road.
 * Changes rendered road-layer vertices, not collision exceptions. The full adjoining road
 * layers share the same coordinate-based function, preserving curb/paint height offsets. */
export function repairArbuthnotGrade(environment:Env,layers:Layer[],terrainSurface?:{p:Float32Array}){
 const road=environment.roads.find(r=>r.name==='ARBUTHNOT ROAD'&&r.p.some(p=>Math.hypot(p[0]+501.05,p[2]-547.09)<.2));
 if(!road)return {changedVertices:0};
 const points=road.p,dist=[0];for(let i=1;i<points.length;i++)dist.push(dist[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][2]-points[i-1][2]));
 const start=points.findIndex(p=>Math.hypot(p[0]+495.46,p[2]-512.37)<.2),end=points.length-1;if(start<0)return {changedVertices:0};
 const startS=dist[start],endS=dist[end],y0=points[start][1],y1=points[end][1],slope=(y1-y0)/(endS-startS);
 // Avoid modifying an already repaired profile if a future dataset supplies plausible grades.
 let spike=0;for(let i=start;i<=end;i++)spike=Math.max(spike,Math.abs(points[i][1]-(y0+(dist[i]-startS)*slope)));
 if(spike<2)return {changedVertices:0};
 function terrain(x:number,z:number){const n=environment.n,half=(n-1)*environment.step/2,u=Math.max(0,Math.min(n-1.001,(x+half)/environment.step)),v=Math.max(0,Math.min(n-1.001,(z+half)/environment.step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,h=environment.heights,h00=Math.max(2,h[j*n+i]),h01=Math.max(2,h[j*n+i+1]),h10=Math.max(2,h[(j+1)*n+i]),h11=Math.max(2,h[(j+1)*n+i+1]);return a+b<=1?h00*(1-a-b)+h01*a+h10*b:h11*(a+b-1)+h10*(1-a)+h01*(1-b);}
 function profile(x:number,z:number){let closest=Infinity,station=0,sourceY=0;for(let i=1;i<=end;i++){if(i===0)continue;const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/l2)),d=Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);if(d<closest){closest=d;station=dist[i-1]+(dist[i]-dist[i-1])*t;sourceY=a[1]+(b[1]-a[1])*t;}}if(closest>12)return;const desired=station<startS?sourceY:y0+(station-startS)*slope,edge=Math.max(0,Math.min(1,(12-closest)/6)),weight=edge*edge*(3-2*edge);return {desired,weight};}
 let changedVertices=0,maxShift=0,addedTriangles=0;
 const xmin=Math.min(...points.map(p=>p[0]))-14,xmax=Math.max(...points.map(p=>p[0]))+14,zmin=points[0][2]-14,zmax=points[end][2]+14;
 const targets=terrainSurface?[...layers,{name:'terrain',p:terrainSurface.p}]:layers;
 for(const layer of targets){if(!['asphalt','sidewalk','curb','markings','terrain'].includes(layer.name))continue;const p=layer.p;
  const touched=(i:number)=>Math.max(p[i],p[i+3],p[i+6])>=xmin&&Math.min(p[i],p[i+3],p[i+6])<=xmax&&Math.max(p[i+2],p[i+5],p[i+8])>=zmin&&Math.min(p[i+2],p[i+5],p[i+8])<=zmax;
  let count=0;for(let i=0;i+8<p.length;i+=9)if(touched(i))count++;if(!count)continue;
  // Identical subdivisions on every shared edge avoid cracks between warped triangles.
  const division=layer.name==="terrain"?16:4,out=new Float32Array(p.length+count*(division*division-1)*9);let cursor=0;
  function emit(x:number,old:number,z:number){const sample=profile(x,z),g=terrain(x,z),offset=old-g;let next=old;
   if(sample&&(layer.name==="terrain"||(offset>=-.1&&offset<1.1))){const target=layer.name==="terrain"?sample.desired-.2:sample.desired-.07+offset;next=old+(target-old)*sample.weight;if(Math.abs(next-old)>.00001){changedVertices++;maxShift=Math.max(maxShift,Math.abs(next-old));}}
   out[cursor++]=x;out[cursor++]=next;out[cursor++]=z;
  }
  for(let i=0;i+8<p.length;i+=9){if(!touched(i)){for(let k=0;k<9;k++)out[cursor++]=p[i+k];continue;}
   const vertex=(u:number,v:number)=>{const a=u/division,b=v/division;emit(p[i]+(p[i+3]-p[i])*a+(p[i+6]-p[i])*b,p[i+1]+(p[i+4]-p[i+1])*a+(p[i+7]-p[i+1])*b,p[i+2]+(p[i+5]-p[i+2])*a+(p[i+8]-p[i+2])*b);};
   for(let u=0;u<division;u++)for(let v=0;v<division-u;v++){vertex(u,v);vertex(u+1,v);vertex(u,v+1);if(v<division-u-1){vertex(u+1,v);vertex(u+1,v+1);vertex(u,v+1);}}
  }
  addedTriangles+=count*(division*division-1);layer.p=out;if(layer.name==='terrain'&&terrainSurface)terrainSurface.p=out;
 }
 const ground=(x:number,z:number,y=terrain(x,z))=>{if(x<xmin||x>xmax||z<zmin||z>zmax)return y;const sample=profile(x,z),g=terrain(x,z);if(!sample||Math.abs(y-g)>2)return y;return y+(sample.desired-.07-g)*sample.weight;};
 return {changedVertices,maxShift,addedTriangles,ground,roadName:road.name,start:[...points[start]],end:[...points[end]],grade:slope};
}






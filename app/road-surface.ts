/** Height of rendered surface triangles (asphalt by default). No allocations during wheel queries.
 * Elevated bridge decks are deliberately owned by the caller's separate bridge sampler. */
export type RoadHeightLayer = {name:string;p:Float32Array|number[]};
type Triangle = {ax:number;az:number;ay:number;bx:number;bz:number;cx:number;cz:number;by:number;cy:number;inv:number};
export function createRenderedRoadSurface(layers:readonly RoadHeightLayer[],cellSize=25,names:readonly string[]=['asphalt']){
 const cells=new Map<string,Triangle[]>();let triangles=0;
 for(const layer of layers){if(!names.includes(layer.name))continue;const p=layer.p;
  for(let i=0;i+8<p.length;i+=9){
   const ax=p[i],ay=p[i+1],az=p[i+2],bx=p[i+3]-ax,by=p[i+4]-ay,bz=p[i+5]-az,cx=p[i+6]-ax,cy=p[i+7]-ay,cz=p[i+8]-az,det=bx*cz-bz*cx;
   if(!Number.isFinite(det)||Math.abs(det)<1e-8)continue;
   const t={ax,az,ay,bx,bz,cx,cz,by,cy,inv:1/det};triangles++;
   const x0=Math.floor((Math.min(ax,ax+bx,ax+cx)-.001)/cellSize),x1=Math.floor((Math.max(ax,ax+bx,ax+cx)+.001)/cellSize),z0=Math.floor((Math.min(az,az+bz,az+cz)-.001)/cellSize),z1=Math.floor((Math.max(az,az+bz,az+cz)+.001)/cellSize);
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+'_'+z;let list=cells.get(k);if(!list){list=[];cells.set(k,list);}list.push(t);}
  }
 }
 return {
  height(x:number,z:number,previousY:number):number|undefined{
   const list=cells.get(Math.floor(x/cellSize)+'_'+Math.floor(z/cellSize));if(!list)return;
   let best=Infinity,result:number|undefined;
   for(let i=0;i<list.length;i++){
    const t=list[i],dx=x-t.ax,dz=z-t.az,u=(dx*t.cz-dz*t.cx)*t.inv,v=(t.bx*dz-t.bz*dx)*t.inv;
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    const h=t.ay+u*t.by+v*t.cy,d=Math.abs(h-previousY);
    if(d<best){best=d;result=h;}
   }
   return result;
  },
  stats:()=>({triangles,cells:cells.size})
 };
}

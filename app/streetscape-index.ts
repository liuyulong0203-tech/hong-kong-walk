import * as T from 'three';

type Point=readonly [number,number,number,...unknown[]];
type Cell={ids:number[];box:T.Box3;sphere:T.Sphere};
/** Conservative cells reject whole blocks before inspecting individual instances. */
export function createStreetPointIndex(rows:readonly Point[],size=160){
 const columns=new Map<number,Map<number,Cell>>(),cells:Cell[]=[];
 rows.forEach((p,id)=>{
  const x=Math.floor(p[0]/size),z=Math.floor(p[2]/size);
  let column=columns.get(x);if(!column){column=new Map();columns.set(x,column);}
  let cell=column.get(z);if(!cell){cell={ids:[],box:new T.Box3(),sphere:new T.Sphere()};column.set(z,cell);cells.push(cell);}
  cell.ids.push(id);cell.box.expandByPoint(new T.Vector3(p[0],p[1],p[2]));
 });
 for(const cell of cells)cell.box.getBoundingSphere(cell.sphere);
 const testSphere=new T.Sphere();
 return {query(position:T.Vector3,far:number,frustum?:T.Frustum,modelRadius=0,prefetch=.4){
  const selected:number[][]=[];
  const accept=(cell:Cell)=>{
   const distance=cell.box.distanceToPoint(position);if(distance>=far)return;
   // All nearby LODs stay resident through turns; distant cells include the same
   // angular/movement prefetch as the per-instance test in streetscape.ts.
   if(frustum&&distance>320){const farthest=cell.sphere.center.distanceTo(position)+cell.sphere.radius;testSphere.copy(cell.sphere);testSphere.radius+=modelRadius+55+farthest*prefetch;if(!frustum.intersectsSphere(testSphere))return;}
   selected.push(cell.ids);
  };
  const loX=Math.floor((position.x-far)/size),hiX=Math.floor((position.x+far)/size),loZ=Math.floor((position.z-far)/size),hiZ=Math.floor((position.z+far)/size);
  if(Number.isFinite(far)&&(hiX-loX+1)*(hiZ-loZ+1)<cells.length){
   for(let x=loX;x<=hiX;x++){const column=columns.get(x);if(column)for(let z=loZ;z<=hiZ;z++){const cell=column.get(z);if(cell)accept(cell);}}
  }else for(const cell of cells)accept(cell);
  return selected;
 },cellCount:cells.length};
}

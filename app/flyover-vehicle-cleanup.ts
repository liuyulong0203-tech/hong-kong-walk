type Route={name?:string;width?:number;p:number[][]};
type Vehicle={kind:string;category:string;position:{x:number;y:number;z:number}};
type Segment={a:number[];b:number[];radius:number;name:string};

const ordinaryCars=new Set(['sedan','taxi','suv','ferrari','porsche','lamborghini']);
const targetNames=new Set(['BOC curved flyover','Lippo continuous flyover']);

/** One-time removal of the cars in the user's marked interchange. This does
 * not change routes, simulation, collisions, or the rest of the city traffic. */
export function createFlyoverVehicleCleanup(roads:Route[]){
  const targets=roads.filter(r=>targetNames.has(r.name||'')),segments:Segment[]=[];
  const add=(p:number[][],radius:number,name:string)=>{
    for(let i=1;i<p.length;i++)segments.push({a:p[i-1],b:p[i],radius,name});
  };
  for(const r of targets)add(r.p,(r.width||5.8)/2+1.2,r.name!);
  if(targets.some(r=>r.name==='Lippo continuous flyover')){
    // Surveyed existing Lippo entry: the low street approach and bridges
    // 797 -> 800 -> 776 meet the named elevated route at its first point.
    add([[602.16,4.77,616.02],[578.011,4.911,606.59],[535.464,11.316,575.801],
      [525.518,11.396,569.753],[485.181,11.548,547.761]],4.8,'Lippo entry');
    add([[578.011,4.911,606.59],[578.011,4.911,606.59]],12,'Lippo entry mouth');
  }
  const boc=targets.find(r=>r.name==='BOC curved flyover');
  if(boc?.p.length)add([boc.p[0],boc.p[0]],12,'BOC entry mouth');
  return (vehicle:Vehicle)=>{
    if(vehicle.category!=='vehicle'||!ordinaryCars.has(vehicle.kind))return;
    const p=vehicle.position;
    for(const s of segments){
      if(p.x<Math.min(s.a[0],s.b[0])-s.radius||p.x>Math.max(s.a[0],s.b[0])+s.radius||
         p.z<Math.min(s.a[2],s.b[2])-s.radius||p.z>Math.max(s.a[2],s.b[2])+s.radius)continue;
      const dx=s.b[0]-s.a[0],dz=s.b[2]-s.a[2],l2=dx*dx+dz*dz;
      const t=l2?Math.max(0,Math.min(1,((p.x-s.a[0])*dx+(p.z-s.a[2])*dz)/l2)):0;
      const distance=Math.hypot(p.x-s.a[0]-dx*t,p.z-s.a[2]-dz*t),heightDifference=Math.abs(p.y-s.a[1]-(s.b[1]-s.a[1])*t);
      // A road underneath the flyover is a separate traffic layer.
      if(distance<=s.radius&&heightDifference<=1.4)return {area:s.name,distance,heightDifference};
    }
  };
}

import type {JunctionArm,JunctionAssetsData} from './junction-assets';

/** The existing crossing predicate, with a broad phase over its exact XZ
 * footprint. Build after road/crossing markup has finished changing the data.
 * The arm direction is deliberately not normalised: old data uses its original
 * dot products to determine the crossing's dimensions. */
export function createIndexedCrossings(data:JunctionAssetsData){
  const cellSize=32,cells=new Map<string,JunctionArm[]>(),global:JunctionArm[]=[];
  let indexedArms=0,maxCellArms=0,queries=0,candidateChecks=0;
  const key=(x:number,z:number)=>Math.floor(x/cellSize)+':'+Math.floor(z/cellSize);
  for(const junction of data.junctions)for(const arm of junction.arms){
    if(arm.crossing===false)continue;
    const [x,y,z]=arm.point,[ux,uz]=arm.out,across=arm.width/2+1.5,norm=ux*ux+uz*uz;
    // These arms cannot satisfy the former strict finite-point predicate.
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||!Number.isFinite(ux)||!Number.isFinite(uz)||!(across>0))continue;
    // Inverting (along,cross) = (dx*ux+dz*uz, dx*uz-dz*ux)
    // gives conservative bounds even for non-unit direction vectors.
    const ex=(2.4*Math.abs(ux)+across*Math.abs(uz))/norm,ez=(2.4*Math.abs(uz)+across*Math.abs(ux))/norm;
    const minX=Math.floor((x-ex-1e-7)/cellSize),maxX=Math.floor((x+ex+1e-7)/cellSize),minZ=Math.floor((z-ez-1e-7)/cellSize),maxZ=Math.floor((z+ez+1e-7)/cellSize);
    // A zero direction was historically an unbounded horizontal crossing.
    // Preserve that behavior (and pathological very wide/tiny-vector arms)
    // without allocating millions of grid cells.
    if(!Number.isFinite(ex)||!Number.isFinite(ez)||(maxX-minX+1)*(maxZ-minZ+1)>256){global.push(arm);continue;}
    indexedArms++;
    for(let cx=minX;cx<=maxX;cx++)for(let cz=minZ;cz<=maxZ;cz++){
      const k=cx+':'+cz,list=cells.get(k)??[];list.push(arm);cells.set(k,list);maxCellArms=Math.max(maxCellArms,list.length);
    }
  }
  function matches(arm:JunctionArm,x:number,y:number,z:number){
    candidateChecks++;const dx=x-arm.point[0],dz=z-arm.point[2];
    return Math.abs(y-arm.point[1])<1.2&&Math.abs(dx*arm.out[0]+dz*arm.out[1])<2.4&&Math.abs(dx*arm.out[1]-dz*arm.out[0])<arm.width/2+1.5;
  }
  function contains(x:number,y:number,z:number){
    queries++;
    for(const arm of cells.get(key(x,z))??[])if(matches(arm,x,y,z))return true;
    for(const arm of global)if(matches(arm,x,y,z))return true;
    return false;
  }
  return Object.assign(contains,{stats:()=>({indexedArms,globalArms:global.length,cells:cells.size,maxCellArms,queries,candidateChecks})});
}

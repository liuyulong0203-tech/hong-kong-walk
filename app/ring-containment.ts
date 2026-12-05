type Ring=number[][];
type Index={minX:number;maxX:number;minZ:number;maxZ:number;rows?:Map<number,number[]>};

/** Exact ray crossings, accelerated by bounds and horizontal edge buckets.
 * Layout edits replace ring arrays, so their new footprints get a fresh index.
 * Never round query positions: kerbs, holes and narrow passages retain precision.
 */
export function createRingContainment(){
 const indices=new WeakMap<Ring,Index>(),step=32;
 return function inside(x:number,z:number,ring:Ring){
  let index=indices.get(ring);
  if(!index){
   index={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
   if(ring.length>64)index.rows=new Map();
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];index.minX=Math.min(index.minX,a[0]);index.maxX=Math.max(index.maxX,a[0]);index.minZ=Math.min(index.minZ,a[1]);index.maxZ=Math.max(index.maxZ,a[1]);
    if(index.rows&&a[1]!==b[1])for(let row=Math.floor(Math.min(a[1],b[1])/step);row<=Math.floor(Math.max(a[1],b[1])/step);row++){
     let edges=index.rows.get(row);if(!edges){edges=[];index.rows.set(row,edges);}edges.push(i);
    }
   }
   indices.set(ring,index);
  }
  if(x<index.minX||x>index.maxX||z<index.minZ||z>index.maxZ)return false;
  let hit=false;
  if(index.rows){
   for(const i of index.rows.get(Math.floor(z/step))||[]){const a=ring[i],b=ring[(i+ring.length-1)%ring.length];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}
  }else for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}
  return hit;
 };
}

/** Partition complete triangles, retaining their winding and exact map coordinates.
 * Smaller bounds let Three.js reject road/grass tiles outside the camera view. */
export function partitionSurfaceTriangles(sources: readonly Float32Array[], cellSize=1000) {
 const counts=new Map<string,number>();
 const keyAt=(p:Float32Array,i:number)=>Math.floor((p[i]+p[i+3]+p[i+6])/(3*cellSize))+'/'+Math.floor((p[i+2]+p[i+5]+p[i+8])/(3*cellSize));
 for(const p of sources){if(p.length%9)throw new Error('Surface must contain complete triangles');for(let i=0;i<p.length;i+=9){const key=keyAt(p,i);counts.set(key,(counts.get(key)||0)+9);}}
 const tiles=new Map<string,{positions:Float32Array;offset:number}>();
 for(const [key,count]of counts)tiles.set(key,{positions:new Float32Array(count),offset:0});
 for(const p of sources)for(let i=0;i<p.length;i+=9){const tile=tiles.get(keyAt(p,i))!;tile.positions.set(p.subarray(i,i+9),tile.offset);tile.offset+=9;}
 return [...tiles.values()].map(t=>t.positions);
}

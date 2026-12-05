import type {Environment} from './city-model';
/** Exact vector coast, indexed by latitude band rather than a rectangular sea approximation. */
export function createMarineNavigation(environment:Environment,radius:number){
 const rings=environment.land.map(poly=>poly.map(r=>{const bands=new Map<number,number[][][]>();let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i];minX=Math.min(minX,b[0]);maxX=Math.max(maxX,b[0]);minZ=Math.min(minZ,b[1]);maxZ=Math.max(maxZ,b[1]);for(let k=Math.floor(Math.min(a[1],b[1])/50);k<=Math.floor(Math.max(a[1],b[1])/50);k++){const rows=bands.get(k)||[];rows.push([a,b]);bands.set(k,rows);}}return {bands,minX,maxX,minZ,maxZ};}));
 const inRing=(x:number,z:number,r:typeof rings[number][number])=>{if(x<r.minX||x>r.maxX||z<r.minZ||z>r.maxZ)return false;let hit=false;for(const [a,b]of r.bands.get(Math.floor(z/50))||[])if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;return hit;};
 const land=(x:number,z:number)=>rings.some(p=>inRing(x,z,p[0])&&!p.slice(1).some(r=>inRing(x,z,r)));
 const water=(x:number,z:number)=>Number.isFinite(x+z)&&Math.hypot(x,z)<radius-30&&!land(x,z);
 function hullClear(x:number,z:number,yaw:number){const s=Math.sin(yaw),c=Math.cos(yaw);for(const [along,width]of [[-10.4,2.4],[-8,3],[-4,3.3],[0,3.3],[4,2.8],[7,2],[10.8,.6]])for(const side of [-1,0,1]){const xx=x+s*along+c*width*side,zz=z+c*along-s*width*side;if(!water(xx,zz))return false;}return true;}
 return {land,water,hullClear};
}

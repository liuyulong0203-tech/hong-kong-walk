import * as T from 'three';
import {PhotoGeometry,type Ring,type Point} from './photo-geometry';
import {landscapeRegion} from './landscape-region';
import {createTropicalTree} from './tropical-landscape';
import type {RouteData} from './city-life';

const C=Math.cos(.278),S=Math.sin(.278),CX=50,CZ=491;
export const squareWorld=(u:number,v:number):[number,number]=>[CX+u*C-v*S,CZ+u*S+v*C];
export const squareLocal=(x:number,z:number)=>{const dx=x-CX,dz=z-CZ;return{u:dx*C+dz*S,v:-dx*S+dz*C};};
const boundary:Ring=[[-30,-34],[30,-34],[30,34],[-30,34]],site=landscapeRegion(boundary.map(([u,v])=>squareWorld(u,v)));
export const inStatueSquareGarden=site.contains,cutStatueSquareGarden=site.cut;
const pools:Ring[]=[[[ -24,-20],[-4,-20],[-4,-10],[-14,-10],[-14,7],[-24,7]],[[4,-9],[24,-9],[24,17],[4,17],[4,9],[14,9],[14,0],[4,0]],[[-23,19],[-4,19],[-4,28],[-23,28]]];
const inRing=(u:number,v:number,r:Ring)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
/** The 1965 square layout: offset basins and islands, open roof pavilions, an east-facing statue.
 * Placement follows the city grid; individual dimensions are estimated from aerial photographs. */
export function createStatueSquareGarden(ground:(x:number,z:number)=>number){
 const treeMaterials=new Map<T.Material,T.Material>();const root=new T.Group();root.name='Statue_Square_south_garden';root.position.set(CX,0,CZ);root.rotation.y=-.278;
 const g=new PhotoGeometry(),trees=new PhotoGeometry(),obstacles:{u:number;v:number;w:number;d:number}[]=[];
 const mat=(name:string,color:number,roughness=.9)=>new T.MeshStandardMaterial({name:'Square_'+name,color,roughness});
 const stone=mat('light_granite_terraces',0xb8b5a6),rim=mat('pool_coping',0xd0cbb8,.73),dark=mat('granite_pool_walls',0x727e73),tile=mat('turquoise_pool_lining',0x659f9d,.65),roof=mat('pavilion_pale_concrete_roof',0xd1cdbb),wood=mat('bench_slats',0x8b7160),bronze=mat('bronze_statue_and_rail',0x475745,.68),lawn=mat('planted_islands',0x506440),joints=mat('paving_joints',0x979a8e);
 const water=new T.MeshPhysicalMaterial({name:'Square_south_water',color:0x69adb1,roughness:.3,metalness:.15,transparent:true,opacity:.78});
 const floor=(u:number,v:number)=>{const[x,z]=squareWorld(u,v),edge=Math.min(30-Math.abs(u),34-Math.abs(v));return T.MathUtils.lerp(ground(x,z)+.025,4.54,T.MathUtils.clamp(edge/3,0,1));};
 const inner:Ring=[[-27,-31],[27,-31],[27,31],[-27,31]],shape=new T.Shape(inner.map(([u,v])=>new T.Vector2(u,-v)));
 for(const ring of pools)shape.holes.push(new T.Path([...ring].reverse().map(([u,v])=>new T.Vector2(u,-v))));
 const geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);geo.translate(0,4.54,0);g.put(geo,stone);
 for(let i=0;i<4;i++){const a=boundary[i],b=boundary[(i+1)%4],A=inner[i],B=inner[(i+1)%4],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let j=0;j<n;j++){const at=(p:number[],q:number[],t:number)=>[T.MathUtils.lerp(p[0],q[0],t),T.MathUtils.lerp(p[1],q[1],t)];const p=at(a,b,j/n),q=at(a,b,(j+1)/n),r=at(A,B,(j+1)/n),s=at(A,B,j/n);g.quad([p[0],floor(...p as [number,number]),p[1]],[s[0],4.54,s[1]],[r[0],4.54,r[1]],[q[0],floor(...q as [number,number]),q[1]],stone);}}
 const waters=new PhotoGeometry();
 for(const r of pools){g.prism(r,4.28,.20,tile);const sh=new T.Shape(r.map(([x,z])=>new T.Vector2(x,-z))),wg=new T.ShapeGeometry(sh);wg.rotateX(-Math.PI/2);wg.translate(0,4.75,0);waters.put(wg,water);for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),nx=dz/l*.42,nz=-dx/l*.42;g.prism([a,b,[b[0]+nx,b[1]+nz],[a[0]+nx,a[1]+nz]],4.48,.55,rim);}}
 const waterRoot=waters.finish('Statue_Square_south_basins'),wm=waterRoot.children[0] as T.Mesh;wm.name='Statue_Square_south_water';root.add(waterRoot);
 const spray=new T.MeshBasicMaterial({name:'Square_small_fountain_jets',color:0xd2ece8,transparent:true,opacity:.58,depthWrite:false});
 for(const [u,v]of [[-20,-16],[-16,-16],[-12,-16],[-20,-4],[-20,1],[20,-5],[20,2],[20,9],[20,14],[-19,23],[-14,23],[-9,23]]){g.cylinder(u,4.5,v,.075,.28,bronze);g.cylinder(u,4.78,v,.025,.65+(Math.abs(u+v)%3)*.18,spray,.035);}
 function beam(a:Point,b:Point,r:number,m:T.Material=bronze){const A=new T.Vector3(...a),B=new T.Vector3(...b);g.put(new T.CylinderGeometry(r,r,A.distanceTo(B),6),m,new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize()),new T.Vector3(1,1,1)));}
 function pavilion(u:number,v:number,length:number,yaw=0){
  const p=new PhotoGeometry(),M=new T.Matrix4().makeRotationY(yaw);M.setPosition(u,0,v);
  for(const x of [-length/2+1.2,0,length/2-1.2])for(const z of [-1.4,1.4])p.box(x,4.54,z,.24,3.3,.24,rim);
  // Shallow modern Chinese pitched roof, with raised eave tips and a thin edge.
  const section=[[-2.5,8.35],[-1.9,8.1],[0,9.0],[1.9,8.1],[2.5,8.35]];
  for(let i=1;i<section.length;i++){const[a,y]=section[i-1],[b,Y]=section[i];p.quad([-length/2,y,a],[-length/2,Y,b],[length/2,Y,b],[length/2,y,a],roof);p.quad([-length/2,y-.16,a],[length/2,y-.16,a],[length/2,Y-.16,b],[-length/2,Y-.16,b],roof);for(const x of [-length/2,length/2])p.quad([x,y,a],[x,Y,b],[x,Y-.16,b],[x,y-.16,a],rim);}
  const model=p.finish('Square_open_pavilion');model.updateMatrixWorld(true);model.traverse(o=>{if(o instanceof T.Mesh)g.put(o.geometry.clone(),o.material as T.Material,M);});
  for(const x of [-length/2+1.2,0,length/2-1.2])for(const z of [-1.4,1.4]){const q=new T.Vector3(x,0,z).applyMatrix4(M);obstacles.push({u:q.x,v:q.z,w:.6,d:.6});}
 }
 pavilion(-8,12.8,16);pavilion(13,-23,22);pavilion(-24,-2,19,Math.PI/2);
 const beds:[number,number,number,number][]=[[-7,-1,10,15],[8,4.5,8,7],[21,-15.8,8,5],[-17,-26,14,6],[18,26,15,7],[-20,13,7,6]];
 function tree(u:number,v:number,scale:number,seed:number){const t=createTropicalTree('banyan',seed%3+1);t.position.set(u,4.75,v);t.rotation.y=seed*1.27;t.scale.set(scale*1.3,scale,scale*1.3);t.updateMatrixWorld(true);t.traverse(o=>{if(o instanceof T.Mesh){const source=o.material as T.MeshStandardMaterial;let m=treeMaterials.get(source);if(!m){const copy=source.clone();copy.color.multiplyScalar(.7);m=copy;treeMaterials.set(source,m);}trees.put(o.geometry.clone(),m,o.matrixWorld);}});obstacles.push({u,v,w:.7,d:.7});}
 beds.forEach(([u,v,w,d],i)=>{g.box(u,4.54,v,w,.23,d,dark);g.box(u,4.78,v,w-.45,.025,d-.45,lawn);obstacles.push({u,v,w,d});for(let j=0;j<2;j++)tree(u+(j-.5)*w*.45,v+(j-.5)*d*.3,1.0+(i%3)*.15,i*2+j);});
 for(const[u,v]of [[-25,-29],[25,-29],[25,28],[-25,29],[25,2],[-25,10]])tree(u,v,1.15,Math.round(u+v+150));
 // Jackson faces east, across the square towards the Court (local +X).
 g.box(0,4.54,-27,2.9,.24,2.8,rim);g.box(0,4.78,-27,1.7,1.9,1.6,stone);g.box(0,6.68,-27,1.92,.19,1.82,rim);
 const figure=new T.CylinderGeometry(.3,.47,1.55,9);figure.translate(0,7.68,-27);g.put(figure,bronze);const head=new T.SphereGeometry(.23,10,8);head.translate(.09,8.68,-27);g.put(head,bronze);
 for(const z of [-27.19,-26.81]){beam([0,6.9,z],[.04,7.65,z],.10);beam([.04,6.93,z],[.26,6.93,z],.10);}beam([0,8.2,-27.35],[.35,7.65,-27.37],.10);beam([0,8.2,-26.65],[.33,7.96,-26.61],.10);obstacles.push({u:0,v:-27,w:3,d:3});
 for(const[u,v]of [[1.8,2],[14,-16],[-8,30],[14,20],[7,22]]){for(let j=0;j<5;j++)g.box(u,4.98,v-.3+j*.14,2.1,.06,.11,wood);for(const x of [-.8,.8])g.box(u+x,4.54,v,.1,.44,.56,bronze);g.box(u,5.2,v-.35,2.1,.45,.09,wood);obstacles.push({u,v,w:2.1,d:.75});}
 for(let u=-26;u<=26;u+=2)for(let v=-30;v<31;v+=2){if(pools.some(r=>inRing(u,v,r))||beds.some(b=>Math.abs(u-b[0])<b[2]/2+.5&&Math.abs(v-b[1])<b[3]/2+.5))continue;g.box(u,4.546,v,1.97,.004,.015,joints);}
 root.add(g.finish('Square_basins_pavilions_statue'),trees.finish('Square_mature_broadleaf_canopy'));
 function height(x:number,z:number){if(!site.contains(x,z))return undefined;const{u,v}=squareLocal(x,z);return pools.some(r=>inRing(u,v,r))?4.48:floor(u,v);}
 function canWalk(x:number,z:number){const{u,v}=squareLocal(x,z);return !pools.some(r=>inRing(u,v,r))&&!obstacles.some(o=>Math.abs(u-o.u)<o.w/2+.3&&Math.abs(v-o.v)<o.d/2+.3);}
 const lines=[[[0,-34],[-3,-31],[-3,-21],[0,-21],[0,31],[0,34]],[[ -30,31],[27,31],[27,-31]],[[ -30,-32],[27,-32]],[[ -27,-32],[-27,31]],[[0,18],[27,18]]];
 const walks:RouteData[]=lines.map(line=>{const p:number[][]=[];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let j=i===1?0:1;j<=n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),[x,z]=squareWorld(u,v);p.push([x,floor(u,v),z]);}}return{name:'皇后像广场步道',p,width:1.5,loop:false};});
 root.userData={photoReconstruction:true,estimatedDimensions:true,pools:3,pavilions:3};return{root,height,canWalk,walks};
}

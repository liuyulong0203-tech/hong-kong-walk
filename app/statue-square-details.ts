import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Photo-guided dimensions; the government location record identifies the north
// garden's square ornamental fountain beside the Cenotaph, not a swimming pool.
export const SQUARE_POOL={x:91,z:420,yaw:-Math.atan2(1.5,5.1),half:14};
export function inSquarePoolTerrace(x:number,z:number,margin=0){
 const dx=x-SQUARE_POOL.x,dz=z-SQUARE_POOL.z,c=Math.cos(SQUARE_POOL.yaw),s=Math.sin(SQUARE_POOL.yaw);
 return Math.abs(dx*c-dz*s)<14+margin&&Math.abs(dx*s+dz*c)<14+margin;
}
export function squareGround(x:number,z:number){
 const dx=x-SQUARE_POOL.x,dz=z-SQUARE_POOL.z,c=Math.cos(SQUARE_POOL.yaw),s=Math.sin(SQUARE_POOL.yaw),r=Math.max(Math.abs(dx*c-dz*s),Math.abs(dx*s+dz*c));
 if(r<10.5)return 4.65; // Shallow basin floor; 10 cm below the reflecting surface.
 if(r<11)return 5.03; // Coping is a traversable 38 cm step.
 for(let i=3;i>=0;i--)if(r<=14-i*.35)return 3.9+(i+1)*.16;
 return -Infinity;
}
function builder(name:string){
 const root=new T.Group();root.name=name;const bins=new Map<T.Material,T.BufferGeometry[]>();
 function add(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,rx=0,ry=0){g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);const list=bins.get(m)||[];list.push(g);bins.set(m,list);}
 function box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){add(new T.BoxGeometry(w,h,d),m,x,y,z);}
 function rod(m:T.Material,a:T.Vector3,b:T.Vector3,r=.035){const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));const p=a.clone().add(b).multiplyScalar(.5);add(g,m,p.x,p.y,p.z);}
 function finish(){for(const [m,list] of bins){const g=mergeGeometries(list.map(g=>g.index?g.toNonIndexed():g),false)!;const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);list.forEach(g=>g.dispose());}return root;}
 return {root,add,box,rod,finish};
}
export function buildStatueSquareFountain(base:number,env:T.Texture){
 const b=builder('Statue_Square_ornamental_fountain');
 const stone=new T.MeshStandardMaterial({name:'Square_grey_granite_paving',color:0x888d86,roughness:.91});
 const edge=new T.MeshStandardMaterial({name:'Square_dark_granite_coping',color:0x5a625f,roughness:.64});
 const joint=new T.MeshStandardMaterial({name:'Square_paving_joints',color:0x616b67,roughness:1});
 const basin=new T.MeshStandardMaterial({name:'Square_blue_pool_tiles',color:0x417f93,roughness:.5});
 const steel=new T.MeshStandardMaterial({name:'Square_stainless_handrails',color:0xcbd4d5,metalness:.8,roughness:.3,envMap:env});
 for(let i=0;i<4;i++)b.box(stone,0,.08+i*.16,0,28-i*.7,.16,28-i*.7);
 b.box(basin,0,.69,0,21,.12,21);
 for(const sign of [-1,1]){b.box(edge,sign*10.75,.87,0,.5,.52,22);b.box(edge,0,.87,sign*10.75,21,.52,.5);}
 for(let i=-13;i<=13;i++)for(const sign of [-1,1]){
  b.box(joint,i,.646,sign*12.6,.018,.006,3.2);b.box(joint,sign*12.6,.647,i,3.2,.006,.018);
 }
 for(const x of [-12.4,12.4]){for(const z of [11.5,12.5,13.6])b.rod(steel,new T.Vector3(x,.64,z),new T.Vector3(x,1.6-(z-12)*.16,z));b.rod(steel,new T.Vector3(x,1.6,12),new T.Vector3(x,1.18,13.6));}
 const root=b.finish();root.position.set(SQUARE_POOL.x,base,SQUARE_POOL.z);root.rotation.y=SQUARE_POOL.yaw;
 const water=new T.MeshPhysicalMaterial({name:'Square_reflecting_water',color:0x5599ac,metalness:.24,roughness:.18,clearcoat:1,envMap:env,envMapIntensity:.75});
 const w=new T.Mesh(new T.PlaneGeometry(20.96,20.96),water);w.rotation.x=-Math.PI/2;w.position.y=.85;w.name='Ornamental_pool_water';root.add(w);
 // A single merged mesh for the fan jets; no realtime lights or particle allocation.
 const jets:T.BufferGeometry[]=[];
 for(let i=0;i<12;i++){const a=i*Math.PI/6,pts:T.Vector3[]=[];for(let j=0;j<=20;j++){const t=j/20;pts.push(new T.Vector3(Math.cos(a)*4.1*t,.9+3.5*4*t*(1-t),Math.sin(a)*4.1*t));}jets.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.035,5,false));}
 jets.push(new T.CylinderGeometry(.035,.085,3,8).translate(0,2.4,0));
 const spray=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({name:'Square_fountain_spray',color:0xc4e8eb,roughness:.3,transparent:true,opacity:.7,depthWrite:false}));
 spray.geometry=mergeGeometries(jets,false)!;jets.forEach(g=>g.dispose());spray.name='Fountain_fan_jets';root.add(spray);
 root.userData.reference='https://fpf.ccidahk.gov.hk/sc/location/detail.php?id=1369';
 return root;
}

export {buildCourtMtrEntrance} from './court-mtr-entrance';

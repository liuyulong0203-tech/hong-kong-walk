import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {landscapeRegion} from './landscape-region';

// Court-side corner in the supplied street photograph: planting slopes up from
// a low granite retaining edge. Keep its north end outside the broad stair.
const outline:Ring=[[-74.6,-45.9],[-65.8,-45.9],[-62,-31],[-62,-11],[-72.7,-9.5]];
export const chaterCorner=landscapeRegion(outline);
export function cornerSoilHeight(u:number,v:number){
 const west=-74.6+(v+45.9)/36.4*1.9;
 const rise=T.MathUtils.smoothstep(Math.min((u-west)/7.2,(v+45.9)/6.8),0,1);
 return 4.52+1.55*rise;
}
type Shrub=(u:number,v:number,w?:number,h?:number,d?:number,red?:boolean,y?:number)=>void;
type Tree=(u:number,v:number,kind:'fanPalm'|'royalPalm'|'banyan',scale?:number,tall?:number,y?:number)=>void;
export function buildChaterCorner(g:PhotoGeometry,ground:(u:number,v:number)=>number,shrub:Shrub,tree:Tree){
 const granite=new T.MeshStandardMaterial({name:'Chater_corner_grey_granite',color:0x8d938c,roughness:.94});
 const soil=new T.MeshStandardMaterial({name:'Chater_corner_sloped_soil',color:0x4b5133,roughness:1});
 const joint=new T.MeshStandardMaterial({name:'Chater_corner_stone_joints',color:0x646e67,roughness:1});
 // Subdivide before shaping, so both grades are real geometry under the leaves.
 const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,-v))),geo=new T.ShapeGeometry(shape),p=geo.attributes.position,idx=geo.index!;
 function surface(a:T.Vector2,b:T.Vector2,c:T.Vector2,depth=0){
  if(depth<3){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);surface(a,ab,ca,depth+1);surface(ab,b,bc,depth+1);surface(ca,bc,c,depth+1);surface(ab,bc,ca,depth+1);return;}
  const pos=[a,b,c].flatMap(q=>[q.x,cornerSoilHeight(q.x,q.y),q.y]);
  const part=new T.BufferGeometry();part.setAttribute('position',new T.Float32BufferAttribute(pos,3));part.computeVertexNormals();g.put(part,soil);
 }
 for(let i=0;i<idx.count;i+=3){const at=(j:number)=>new T.Vector2(p.getX(idx.getX(j)),-p.getY(idx.getX(j)));surface(at(i),at(i+1),at(i+2));}geo.dispose();
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],dx=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(dx,dv),count=Math.ceil(len/1.2),nx=dv/len,nv=-dx/len;
  for(let j=0;j<count;j++){
   const u=a[0]+dx*j/count,v=a[1]+dv*j/count,U=a[0]+dx*(j+1)/count,V=a[1]+dv*(j+1)/count;
   const y=cornerSoilHeight(u,v)+.06,Y=cornerSoilHeight(U,V)+.06;
   const bottom=Math.min(y-.2,ground(u,v)),bottomB=Math.min(Y-.2,ground(U,V));
   g.quad([u,bottom,v],[u,y,v],[U,Y,V],[U,bottomB,V],granite);
   g.quad([u-nx*.24,y,v-nv*.24],[U-nx*.24,Y,V-nv*.24],[U,Y,V],[u,y,v],granite);
   const a0:Point=[u+nx*.005,bottom,v+nv*.005],a1:Point=[u+nx*.005,y,v+nv*.005];
   g.quad(a0,a1,[a1[0]+dx/len*.012,y,a1[2]+dv/len*.012],[a0[0]+dx/len*.012,bottom,a0[2]+dv/len*.012],joint);
  }
 }
 // Low groundcover at the stone edge, deeper evergreen shrubs uphill and a few
 // burgundy flower/leaf groups, all using the garden's existing instanced bins.
 let count=0;
 for(let u=-74;u< -62;u+=1.15)for(let v=-45.3;v< -10;v+=1.18){
  const x=u+Math.sin(v*1.8)*.17,z=v+Math.sin(u*1.3)*.16,edge=chaterCorner.distance(x,z);
  if(edge<.42)continue;
  const low=edge<1.4,h=low?.28:.5+(count%3)*.08;
  shrub(x,z,low?.6:.78,h,low?.57:.72,!low&&count%17<2,cornerSoilHeight(x,z)+.025);count++;
 }
 for(const[u,v,kind,scale,tall]of [[-70.3,-34.1,'fanPalm',.85,3],[-64.7,-23.5,'royalPalm',.72,3],[-67.2,-37.2,'banyan',.82,0]] as const)tree(u,v,kind,scale,tall,cornerSoilHeight(u,v)+.03);
 return{plants:count,estimatedDimensions:true};
}

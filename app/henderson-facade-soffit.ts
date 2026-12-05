import * as T from 'three';
import {hendersonLowerCoreBoundary,HENDERSON_GLASS_SOFFIT_Y,HENDERSON_GLASS_HEAD_DEPTH} from './henderson-lower-lobby';

/** Keep the facade's bottom turn outside the enlarged entrance wall on every side. */
export function hendersonFacadeBottomScale(p:T.Vector3){return Math.max(.64,(hendersonLowerCoreBoundary(p.x,p.z).length()+1.65)/p.length());}

export function hendersonFacadeSoffitPoint(plan:(u:number)=>T.Vector3,u:number,t:number){
 const p=plan(((u%1)+1)%1),inner=hendersonLowerCoreBoundary(p.x,p.z),outer=p.multiplyScalar(hendersonFacadeBottomScale(p));
 return outer.lerp(inner,t).setY(HENDERSON_GLASS_SOFFIT_Y);
}

/** A horizontal glass ceiling between the curved facade and the entrance glass head. */
export function buildHendersonFacadeSoffit(plan:(u:number)=>T.Vector3,glass:T.Material,joints:T.Material){
 const root=new T.Group();root.name='Henderson_integrated_glass_soffit_return';
 const cols=240,rows=3,positions:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[];
 const sample=(u:number,t:number)=>hendersonFacadeSoffitPoint(plan,u,T.MathUtils.clamp(t,0,1));
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,t=j/rows,p=sample(u,t);
  positions.push(...p.toArray());normals.push(0,-1,0);uv.push(u,(1-t)*.05);
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,d=a+cols+1,c=d+1;indices.push(a,b,d,b,c,d);}
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=!m.transparent;mesh.receiveShadow=true;root.add(mesh);return mesh;};
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);add(geometry,glass,'Henderson_facade_glass_return_to_ground_curtain');
 const seam=(points:T.Vector3[],name:string)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(12,points.length*2),.018,5,false),joints,name);
 // Continue the facade's panel lines across the same surface, without a second skin.
 for(let i=0;i<78;i++)seam(Array.from({length:41},(_,j)=>sample(i/78,j/40).add(new T.Vector3(0,-.02,0))),'Henderson_glass_soffit_return_panel_joint');
 for(const t of[.33,.66])seam(Array.from({length:241},(_,i)=>sample(i/240,t).add(new T.Vector3(0,-.02,0))),'Henderson_glass_soffit_return_transom');
 const black=new T.MeshStandardMaterial({name:'Henderson_glass_head_recessed_black_metal',color:0x101719,metalness:.72,roughness:.3,side:T.DoubleSide}),light=new T.MeshBasicMaterial({name:'Henderson_glass_head_recessed_yellow_light',color:0xffce70,toneMapped:false,side:T.DoubleSide});
 // Folded metal head: the glass top ends at the bottom edge, exterior glass at
 // the top edge. The narrow light lies inside the outward-facing channel.
 const strip=(from:number,to:number,offset:number,material:T.Material,name:string)=>{
  const vertices:number[]=[],ix:number[]=[];for(let i=0;i<=cols;i++){const p=sample(i/cols,1),radial=new T.Vector3(p.x,0,p.z).normalize().multiplyScalar(offset);for(const dy of[from,to])vertices.push(p.x+radial.x,p.y-dy,p.z+radial.z);if(i<cols){const a=i*2;ix.push(a,a+2,a+1,a+2,a+3,a+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(ix);g.computeVertexNormals();add(g,material,name);
 };
 strip(0,HENDERSON_GLASS_HEAD_DEPTH,.016,black,'Henderson_black_metal_glass_head_channel');
 strip(.057,.098,.021,light,'Henderson_warm_yellow_strip_inside_black_glass_head');
 // The channel has closed top and bottom flanges against the two glass skins.
 for(const dy of[0,HENDERSON_GLASS_HEAD_DEPTH]){const v:number[]=[],ix:number[]=[];for(let i=0;i<=cols;i++){const p=sample(i/cols,1),n=new T.Vector3(p.x,0,p.z).normalize();for(const r of[-.024,.04])v.push(p.x+n.x*r,p.y-dy,p.z+n.z*r);if(i<cols){const a=i*2;ix.push(a,a+2,a+1,a+2,a+3,a+1);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();add(g,black,'Henderson_glass_head_metal_flange');}
 return root;
}

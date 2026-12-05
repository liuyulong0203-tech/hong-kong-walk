import * as T from 'three';

/** Silver cheek panels around real, long capsule openings. No opaque glass
 * plane fills the opening; the lower glass balustrade remains independently visible. */
export function buildHendersonGallerySkin(points:T.Vector3[],width:number,side:number,silver:T.Material,joint:T.Material,portal:(point:T.Vector3)=>boolean,bayX:number[]=[]){
 const root=new T.Group();root.name='Henderson_capsule_gallery_facade';
 const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const length=distances.at(-1)!,boundaries=[0];
 for(const x of bayX){const i=points.findIndex(p=>p.x>=x);if(i>0&&distances[i]>boundaries.at(-1)!+5&&distances[i]<length-5)boundaries.push(distances[i]);}boundaries.push(length);
 function at(s:number,h:number,out=0){let i=1;while(i<distances.length-1&&distances[i]<s)i++;const t=T.MathUtils.clamp((s-distances[i-1])/(distances[i]-distances[i-1]),0,1),edge=(j:number)=>{const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);return points[j].clone().add(new T.Vector3(dz/d*side*(width/2+out),h,-dx/d*side*(width/2+out)));};return edge(i-1).lerp(edge(i),t);}
 const vertices:number[]=[],quad=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3)=>vertices.push(...a.toArray(),...b.toArray(),...d.toArray(),...b.toArray(),...c.toArray(),...d.toArray());
 const line=(p:T.Vector3[],radius:number,material:T.Material,name:string)=>{if(p.length<2)return;const g=new T.TubeGeometry(new T.CatmullRomCurve3(p),Math.max(8,p.length*2),radius,6,false),o=new T.Mesh(g,material);o.name=name;o.castShadow=true;root.add(o);};
 for(let bay=1;bay<boundaries.length;bay++){
  const from=boundaries[bay-1],to=boundaries[bay],r=Math.min(1.12,(to-from)/4),left=from+.22,right=to-.22,center=1.6;
  const height=(s:number)=>{const q=Math.min(s-left,right-s);if(q<=0)return [center,center];const half=q>=r?r:Math.sqrt(Math.max(0,r*r-(r-q)**2));return [center-half,center+half];};
  const cuts=new Set<number>([from,to,...distances.filter(s=>s>from&&s<to)]);
  for(let k=0;k<=24;k++){const d=r*(1-Math.cos(k/24*Math.PI/2));cuts.add(left+d);cuts.add(right-d);}cuts.add(left);cuts.add(right);
  const stations=[...cuts].sort((a,b)=>a-b),bottom:T.Vector3[]=[],top:T.Vector3[]=[];
  const flush=()=>{line(bottom,.045,silver,'Henderson_capsule_opening_soft_return');line(top,.045,silver,'Henderson_capsule_opening_soft_return');bottom.length=top.length=0;};
  for(let i=1;i<stations.length;i++){
   const a=stations[i-1],b=stations[i],m=at((a+b)/2,0);if(portal(m)){flush();continue;}
   const [loA,hiA]=height(a),[loB,hiB]=height(b);
   if(Math.max(loA,loB)>.48001)quad(at(a,.48),at(b,.48),at(b,loB),at(a,loA));
   if(Math.min(hiA,hiB)<2.71999)quad(at(a,hiA),at(b,hiB),at(b,2.72),at(a,2.72));
   if(!bottom.length){bottom.push(at(a,loA,.008));top.push(at(a,hiA,.008));}bottom.push(at(b,loB,.008));top.push(at(b,hiB,.008));
  }flush();
  // Fine vertical assembly joints pass through solid end webs only.
  if(!portal(at(from+.04,0)))line([at(from+.04,.49,.012),at(from+.04,2.71,.012)],.009,joint,'Henderson_capsule_web_panel_joint');
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();const skin=new T.Mesh(geometry,silver);skin.name='Henderson_long_capsule_metal_cheeks';skin.castShadow=skin.receiveShadow=true;root.add(skin);return root;
}

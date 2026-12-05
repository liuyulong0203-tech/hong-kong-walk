import * as T from 'three';

export const HENDERSON_GALLERY_SUPPORTS=[-23,-7,13.5].map(x=>({x,z:14.8,bottom:-4,shoulder:4.45}));

/** Photo-derived rounded rectangular piers: their upper elbow folds into the
 * silver gallery soffit, with the lower side canopy bonded to the same stem. */
export function buildHendersonGallerySupports(silver:T.Material,joint:T.Material){
 const root=new T.Group();root.name='Henderson_sculpted_gallery_piers_and_low_canopy';
 const rounded=(w:number,h:number,r:number)=>{const points:T.Vector2[]=[];for(const [x,y,a]of[[w/2-r,h/2-r,0],[-w/2+r,h/2-r,Math.PI/2],[-w/2+r,-h/2+r,Math.PI],[w/2-r,-h/2+r,Math.PI*1.5]])for(let i=0;i<7;i++){const t=a+i/6*Math.PI/2;points.push(new T.Vector2(x+Math.cos(t)*r,y+Math.sin(t)*r));}return points;};
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;root.add(o);return o;};
 const seam=(points:T.Vector3[],name:string)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points,true,'centripetal'),64,.009,6,true),joint,name);
 for(const column of HENDERSON_GALLERY_SUPPORTS){
  const path=new T.CurvePath<T.Vector3>(),v=(y:number,z:number)=>new T.Vector3(column.x,y,z);
  path.add(new T.LineCurve3(v(column.bottom,column.z),v(2.85,column.z)));
  path.add(new T.CubicBezierCurve3(v(2.85,column.z),v(4.45,column.z),v(4.45,13.9),v(4.45,12.55)));
  const points=path.getSpacedPoints(50),profile=rounded(1.4,.98,.23),n=profile.length,positions:number[]=[],indices:number[]=[];
  const ring=(i:number)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=b.clone().sub(a).normalize();return profile.map(p=>new T.Vector3(points[i].x+p.x,points[i].y-d.z*p.y,points[i].z+d.y*p.y));};
  for(let i=0;i<points.length;i++)for(const p of ring(i))positions.push(...p.toArray());
  for(let i=0;i<points.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;indices.push(a,b,a+n,b,b+n,a+n);}
  const faces=T.ShapeUtils.triangulateShape(profile,[]);for(const f of faces){indices.push(...f);indices.push(...f.map(i=>i+(points.length-1)*n).reverse());}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();add(geo,silver,'Henderson_curved_shoulder_rectangular_gallery_pier');
  for(const y of[-1,1.3,3.45]){let i=0;while(i<points.length-1&&points[i].y<y)i++;seam(ring(i),'Henderson_gallery_pier_horizontal_panel_joint');}
  const left=points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=b.clone().sub(a).normalize();return new T.Vector3(p.x-.48,p.y-d.z*.49,p.z+d.y*.49);});add(new T.TubeGeometry(new T.CatmullRomCurve3(left),100,.008,5,false),joint,'Henderson_gallery_pier_longitudinal_panel_joint');
 }
 // The lower rain cover is a slim convex metal shell rather than a flat slab.
 const profile=[[-1.0,3.44],[-1.07,3.55],[-.89,3.78],[-.46,3.9],[.38,3.89],[.88,3.73],[1.04,3.53],[.98,3.44],[.3,3.52],[-.3,3.53]],positions:number[]=[],indices:number[]=[],N=88;
 const at=(i:number,j:number)=>{const t=i/N,[z,y]=profile[j];return new T.Vector3(T.MathUtils.lerp(-7,13.5,t),y-.07*Math.sin(Math.PI*t),15.15+z);};
 for(let i=0;i<=N;i++)for(let j=0;j<profile.length;j++)positions.push(...at(i,j).toArray());
 for(let i=0;i<N;i++)for(let j=0;j<profile.length;j++){const a=i*profile.length+j,b=i*profile.length+(j+1)%profile.length;indices.push(a,a+profile.length,b,b,a+profile.length,b+profile.length);}
 const ends=T.ShapeUtils.triangulateShape(profile.map(p=>new T.Vector2(p[0],p[1])),[]);for(const f of ends){indices.push(...f);indices.push(...f.map(i=>N*profile.length+i).reverse());}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();add(g,silver,'Henderson_secondary_curved_metal_rain_canopy');
 for(let i=0;i<=N;i+=8)seam(profile.map((_,j)=>at(i,j)),'Henderson_lower_canopy_panel_joint');
 return root;
}

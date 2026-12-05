import * as T from 'three';
import {landscapeRegion} from './landscape-region';

type Point=[number,number,number];
type Deck={points:T.Vector3[];triangles:number[][][];guards:Guard[]};
type Guard={a:Point;b:Point};
const model=(p:T.Vector3)=>new T.Vector3(-p.z-4.2,p.y,p.x*.94-2.5);
const access=(x:number,y:number,z:number)=>new T.Vector3((z+2.5)/.94,y,-x-4.2);
const width=2.6,height=5;

// The narrow, uncovered front gallery passes behind the two Murray Road
// columns. Both quarter turns meet the retained side galleries tangentially.
const path:T.Vector3[]=[new T.Vector3(-16.8,height,6.6)];
function append(c:T.Curve<T.Vector3>){path.push(...c.getSpacedPoints(Math.max(2,Math.ceil(c.getLength()/.16))).slice(1));}
append(new T.CubicBezierCurve3(path[0],new T.Vector3(-16.8,height,9.20),new T.Vector3(-14.6,height,11.3),new T.Vector3(-11.9,height,11.3)));
append(new T.LineCurve3(path.at(-1)!,new T.Vector3(11.3,height,11.3)));
append(new T.CubicBezierCurve3(path.at(-1)!,new T.Vector3(14,height,11.3),new T.Vector3(16.2,height,9.20),new T.Vector3(16.2,height,6.6)));
const toAccess=(p:T.Vector3)=>access(p.x,p.y,p.z);
const inside=(p:{x:number;z:number},points:T.Vector3[])=>{let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes;};
const cross=(ax:number,az:number,bx:number,bz:number)=>ax*bz-az*bx;

/** Opens only the inward parapets where the new ribbon enters a side gallery. */
export function hendersonFrontGalleryPortal(p:{x:number;z:number}){
 const q=model(new T.Vector3(p.x,0,p.z));
 // The inner side-gallery rails return through a rounded shoulder, rather
 // than stopping at the sharp intersection of the two ribbon outlines.
 if(q.x>-15.1&&q.x<14.5&&q.z>10&&q.z<14.4)return true;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz),0,1);if(Math.hypot(q.x-a.x-dx*t,q.z-a.z-dz*t)<width/2+.025)return true;}
 return false;
}

export function hendersonOpenFrontGalleryLayout(neighbors:Deck[]){
 const ends=neighbors.flatMap(deck=>{const points=new Map<string,{p:T.Vector3;t:T.Vector3;count:number}>();for(const g of deck.guards)for(const [a,b]of [[g.a,g.b],[g.b,g.a]]){const key=a.map(v=>v.toFixed(6)).join(','),entry=points.get(key);if(entry)entry.count++;else points.set(key,{p:new T.Vector3(...a),t:new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),count:1});}return [...points.values()].filter(q=>q.count===1);});
 const end=(side:number,front:boolean)=>{const options=ends.filter(q=>{const p=model(q.p);return side<0?p.x>-15.5&&p.x<-14&&p.z>4.5&&p.z<15:p.x>13.5&&p.x<15&&p.z>4.5&&p.z<15;}).sort((a,b)=>model(a.p).z-model(b.p).z);const result=front?options.at(-1):options[0];if(!result)throw Error('Henderson front gallery rail has no matching side-gallery terminal');return result;};
 const makeEdge=(front:boolean)=>{const a=end(-1,front),b=end(1,front),z=front?12.6:10,y=5,start=a.p.clone(),finish=b.p.clone(),midA=toAccess(new T.Vector3(-11.9,y,z)),midB=toAccess(new T.Vector3(11.3,y,z)),forward=midB.clone().sub(midA).normalize(),curve=new T.CurvePath<T.Vector3>();
  const shoulder=front?1.35:.45;curve.add(new T.CubicBezierCurve3(start,start.clone().addScaledVector(a.t,-shoulder),midA.clone().addScaledVector(forward,-1.4),midA));curve.add(new T.LineCurve3(midA,midB));curve.add(new T.CubicBezierCurve3(midB,midB.clone().addScaledVector(forward,1.4),finish.clone().addScaledVector(b.t,-shoulder),finish));return curve.curves.flatMap((part,i)=>part.getSpacedPoints(Math.ceil(part.getLength()/(part instanceof T.LineCurve3?.16:.04))).slice(i?1:0));};
 const edges=[makeEdge(true),makeEdge(false)],ring=[...edges[0],...edges[1].slice().reverse()];
 // Clip outer rails exactly at the existing gallery contours; no transverse
 // railing or silver end cap may remain across either walking connection.
 const guards:Guard[]=[];
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z,cuts=[0,1];
  for(const deck of neighbors)for(let k=0;k<deck.points.length;k++){const c=deck.points[k],d=deck.points[(k+1)%deck.points.length],ex=d.x-c.x,ez=d.z-c.z,den=cross(dx,dz,ex,ez);if(Math.abs(den)<1e-10)continue;const t=cross(c.x-a.x,c.z-a.z,ex,ez)/den,u=cross(c.x-a.x,c.z-a.z,dx,dz)/den;if(t>1e-8&&t<1-1e-8&&u>=0&&u<=1)cuts.push(t);}
  cuts.sort((a,b)=>a-b);for(let k=1;k<cuts.length;k++){if(cuts[k]-cuts[k-1]<1e-8)continue;const mid=a.clone().lerp(b,(cuts[k-1]+cuts[k])/2);if(neighbors.some(n=>inside(mid,n.points)))continue;guards.push({a:a.clone().lerp(b,cuts[k-1]).toArray() as Point,b:a.clone().lerp(b,cuts[k]).toArray() as Point});}
 }
 const faces=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(p.x,p.z)),[]);
 const triangles=faces.map(f=>f.map(i=>ring[i].toArray() as Point));
 // Remove the overlapped areas from the visible deck itself. Both sides then
 // meet at y=5.02 without coplanar flicker or a second slab across the portal.
 let surface:number[]=triangles.flat(2);
 for(const deck of neighbors)for(const triangle of deck.triangles){const r=triangle.map(p=>[p[0],p[2]] as [number,number]);if(cross(r[1][0]-r[0][0],r[1][1]-r[0][1],r[2][0]-r[0][0],r[2][1]-r[0][1])<0)r.reverse();surface=landscapeRegion(r).cutVertices(surface);}
 return {points:path.map(toAccess),modelPoints:path.map(p=>p.clone()),edges,ring,triangles,guards,surface,width,height,neighbors};
}

export function buildHendersonOpenFrontGallery(layout:ReturnType<typeof hendersonOpenFrontGalleryLayout>,silver:T.Material,stone:T.Material,glass:T.Material){
 const root=new T.Group();root.name='Henderson_open_front_gallery';
 const add=(data:number[],material:T.Material,name:string)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.computeVertexNormals();const m=new T.Mesh(g,material);m.name=name;m.castShadow=material!==glass;m.receiveShadow=true;root.add(m);return m;};
 const top:number[]=[];
 for(let i=0;i<layout.surface.length;i+=9){const tri=[0,3,6].map(k=>new T.Vector3(layout.surface[i+k],layout.surface[i+k+1]+.02,layout.surface[i+k+2]));const normal=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0]));if(normal.y<0)tri.reverse();top.push(...tri.flatMap(p=>p.toArray()));}
 add(top,stone,'Henderson_open_front_walkable_deck');
 // Replace the old rectangular slab with the same rolled aluminium section
 // as the adjoining galleries. The top remains level; only the shell curves.
 const control=[[0,.48],[-.09,.3],[-.12,-.05],[-.02,-.4],[.22,-.64],[.6,-.76]],profile=new T.CatmullRomCurve3(control.map(([o,h])=>new T.Vector3(o,h,0)),false,'centripetal').getPoints(40).map(p=>[p.x,p.y]);
 // Split at the walking level: the raised roll follows only the exposed
 // guards, while the lower belly continues into both existing gallery slabs.
 const split=profile.findIndex(p=>p[1]<-.03),pa=profile[split-1],pb=profile[split],t=(-.03-pa[1])/(pb[1]-pa[1]),join=[T.MathUtils.lerp(pa[0],pb[0],t),-.03],upper=[...profile.slice(0,split),join],lower=[join,...profile.slice(split)];
 const sections=layout.edges.map((edge,side)=>edge.map((base,i)=>{const d=edge[Math.min(edge.length-1,i+1)].clone().sub(edge[Math.max(0,i-1)]).normalize(),inward=new T.Vector3(d.z,0,-d.x).multiplyScalar(side?-1:1);return {base,inward};}));
 type Section=typeof sections[number][number];
 const at=(s:Section,o:number,h:number)=>s.base.clone().addScaledVector(s.inward,o).setY(s.base.y+h);
 const vertices:number[]=[],indices:number[]=[],keys=new Map<string,number>();
 const vertex=(p:T.Vector3)=>{const key=p.toArray().map(v=>Math.round(v*1e6)).join('_');let index=keys.get(key);if(index===undefined){index=vertices.length/3;keys.set(key,index);vertices.push(...p.toArray());}return index;};
 const triangle=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>indices.push(vertex(a),vertex(b),vertex(c));
 const band=(a:Section,b:Section,shape:number[][])=>{const outward=a.inward.clone().add(b.inward).negate();for(let j=1;j<shape.length;j++){const p=at(a,...shape[j-1] as [number,number]),q=at(b,...shape[j-1] as [number,number]),r=at(b,...shape[j] as [number,number]),s=at(a,...shape[j] as [number,number]);if(q.clone().sub(p).cross(s.clone().sub(p)).dot(outward)<0){triangle(p,s,q);triangle(q,s,r);}else{triangle(p,q,s);triangle(q,r,s);}}};
 for(const edge of sections)for(let i=1;i<edge.length;i++)band(edge[i-1],edge[i],lower);
 const sectionAt=(p:Point)=>{const q=new T.Vector3(...p);let best=Infinity,result={base:q,inward:new T.Vector3()};for(const edge of sections)for(let i=1;i<edge.length;i++){const a=edge[i-1],b=edge[i],d=b.base.clone().sub(a.base),t=T.MathUtils.clamp(q.clone().sub(a.base).dot(d)/d.lengthSq(),0,1),hit=a.base.clone().addScaledVector(d,t),distance=hit.distanceToSquared(q);if(distance<best){best=distance;result={base:q,inward:a.inward.clone().lerp(b.inward,t).normalize()};}}return result;};
 for(const {a,b}of layout.guards)band(sectionAt(a),sectionAt(b),upper);
 // The inset underside meets the rolled edges exactly. Clip against the
 // neighbours' inset undersides, not their wider walking outlines, so there
 // is neither a missing strip nor a coplanar second plate at the portals.
 const inner=[...sections[0].map(s=>at(s,.6,-.76)),...sections[1].slice().reverse().map(s=>at(s,.6,-.76))],faces=T.ShapeUtils.triangulateShape(inner.map(p=>new T.Vector2(p.x,p.z)),[]);
 let underside=faces.flatMap(f=>f.flatMap(i=>inner[i].toArray()));
 for(const deck of layout.neighbors){const n=deck.points.length,inset=deck.points.map((p,i)=>{const d=deck.points[(i+1)%n].clone().sub(deck.points[(i+n-1)%n]);d.y=0;d.normalize();return p.clone().add(new T.Vector3(-d.z,0,d.x).multiplyScalar(.6));}),fs=T.ShapeUtils.triangulateShape(inset.map(p=>new T.Vector2(p.x,p.z)),[]);for(const f of fs){const r=f.map(i=>[inset[i].x,inset[i].z] as [number,number]);if(cross(r[1][0]-r[0][0],r[1][1]-r[0][1],r[2][0]-r[0][0],r[2][1]-r[0][1])<0)r.reverse();underside=landscapeRegion(r).cutVertices(underside);}}
 for(let i=0;i<underside.length;i+=9){const tri=[0,3,6].map(k=>new T.Vector3(...underside.slice(i+k,i+k+3) as Point));if(tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).y>0)tri.reverse();triangle(tri[0],tri[1],tri[2]);}
 const shellGeometry=new T.BufferGeometry();shellGeometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));shellGeometry.setIndex(indices);shellGeometry.computeVertexNormals();const shell=new T.Mesh(shellGeometry,silver);shell.name='Henderson_open_front_rounded_metal_wrap';shell.castShadow=true;shell.receiveShadow=true;root.add(shell);
 // Fine transverse panel joints follow the curved section, like the other
 // silver galleries, and stop before the existing side-gallery connections.
 const seamMaterial=new T.MeshStandardMaterial({name:'Henderson_open_front_panel_joint',color:0x495356,metalness:.75,roughness:.38});let station=0,last=-2;
 for(let i=0;i<layout.points.length;i++){if(i)station+=layout.points[i].distanceTo(layout.points[i-1]);if(station-last<1.8||layout.neighbors.some(d=>inside(layout.points[i],d.points)))continue;last=station;const t=i/(layout.points.length-1),a=sections[0][Math.round(t*(sections[0].length-1))],b=sections[1][Math.round(t*(sections[1].length-1))],seam=[...profile.map(([o,h])=>at(a,o-.007,h)),...profile.slice().reverse().map(([o,h])=>at(b,o-.007,h))],mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seam),100,.009,5,false),seamMaterial);mesh.name='Henderson_open_front_metal_panel_seam';root.add(mesh);}
 const panels:number[]=[],quad=(data:number[],a:Point,b:Point,c:Point,d:Point)=>data.push(...a,...b,...d,...b,...c,...d);
 const rail=(p:Point,h:number)=>at(sectionAt(p),.055,h).toArray() as Point;
 for(const {a,b}of layout.guards)quad(panels,rail(a,.49),rail(b,.49),rail(b,1.35),rail(a,1.35));
 const glazing=glass.clone();glazing.name='Henderson_open_front_balustrade_glass';glazing.side=T.DoubleSide;add(panels,glazing,'Henderson_open_front_glass_balustrade');
 // Join neighbouring guard segments into continuous handrails. The ends stop
 // at the existing glass returns, leaving the two gallery mouths fully open.
 let run:T.Vector3[]=[];const flush=()=>{if(run.length>1){const g=new T.TubeGeometry(new T.CatmullRomCurve3(run),Math.max(4,run.length*2),.035,6,false),m=new T.Mesh(g,silver);m.name='Henderson_open_front_continuous_handrail';root.add(m);}run=[];};
 for(const {a,b}of layout.guards){const p=new T.Vector3(...rail(a,1.35)),q=new T.Vector3(...rail(b,1.35));if(run.length&&run.at(-1)!.distanceTo(p)>1e-5)flush();if(!run.length)run.push(p);run.push(q);}flush();
 root.userData.covered=false;root.userData.clearWidth=width;root.userData.floorY=height;root.userData.edgeProfile=control;root.userData.reference='Open glass-balustrade connection with rolled silver underside behind the front principal columns';return root;
}

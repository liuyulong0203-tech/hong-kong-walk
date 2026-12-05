import * as T from 'three';
import {hendersonGalleryRoofLayout} from './henderson-gallery-roof';
import {hasHendersonCivicDock,HENDERSON_CIVIC_DOCK_CUT,hendersonCivicDockPortal} from './henderson-civic-dock';

type Strip={points:T.Vector3[];width:number};
type V={x:number;z:number};
const cross=(a:V,b:V)=>a.x*b.z-a.z*b.x;
const sub=(a:V,b:V)=>({x:a.x-b.x,z:a.z-b.z});
const inside=(p:V,ring:V[])=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes;};
function ribbon(points:T.Vector3[],widths:number[]){const edge=(i:number,side:number)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);return {x:points[i].x+side*dz/d*widths[i]/2,z:points[i].z-side*dx/d*widths[i]/2};};return [...points.map((_,i)=>edge(i,-1)),...points.map((_,i)=>edge(i,1)).reverse()];}

/** The three branches form one outline. Internal strip edges never become
 * facade, rail, or silver end caps at the stair junction. */
export function hendersonGalleryDeckLayout(main:Strip,link:Strip,landing?:Strip,extraPortal:(p:V)=>boolean=()=>false){
 const trunk=hendersonGalleryRoofLayout(main,link),rings=[ribbon(trunk.points,trunk.widths),...(landing?[ribbon(landing.points,landing.points.map(()=>landing.width))]:[])];
 const segments:{a:V;b:V}[]=[];
 for(let r=0;r<rings.length;r++){const ring=rings[r],other=rings[1-r]||[];for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],d=sub(b,a),cuts=[0,1];
  for(let j=0;j<other.length;j++){const c=other[j],e=sub(other[(j+1)%other.length],c),den=cross(d,e);if(Math.abs(den)<1e-10)continue;const q=sub(c,a),t=cross(q,e)/den,u=cross(q,d)/den;if(t>1e-8&&t<1-1e-8&&u>=-1e-8&&u<=1+1e-8)cuts.push(t);}
  cuts.sort((x,y)=>x-y);for(let k=1;k<cuts.length;k++){const t=cuts[k-1],u=cuts[k];if(u-t<1e-8)continue;const p=(v:number)=>({x:a.x+d.x*v,z:a.z+d.z*v});if(!inside(p((t+u)/2),other))segments.push({a:p(t),b:p(u)});}
 }}
 const ordered:V[]=[];let edge=segments.shift()!;ordered.push(edge.a);const start=edge.a;
 for(let guard=0;guard<5000;guard++){const end=edge.b;if(Math.hypot(end.x-start.x,end.z-start.z)<1e-6)break;ordered.push(end);const index=segments.findIndex(s=>Math.hypot(s.a.x-end.x,s.a.z-end.z)<1e-6);if(index<0)throw Error('Henderson gallery outline has a disconnected boundary');edge=segments.splice(index,1)[0];}
 if(segments.length)throw Error('Henderson gallery outline contains an unexpected second boundary');
 // Round only the two branch shoulders. The remaining contour retains the
 // surveyed portals and shared terminal cross sections of the stair/bridge.
 let outline:V[]=[];
 for(let i=0;i<ordered.length;i++){const p=ordered[i],a=ordered[(i+ordered.length-1)%ordered.length],b=ordered[(i+1)%ordered.length],u=sub(a,p),v=sub(b,p),lu=Math.hypot(u.x,u.z),lv=Math.hypot(v.x,v.z),bend=Math.abs(cross(u,v)/(lu*lv));
  if(p.x>19&&p.x<27&&p.z>18&&p.z<27&&bend>.18){const cut=Math.min(.85,lu*.42,lv*.42),from={x:p.x+u.x/lu*cut,z:p.z+u.z/lu*cut},to={x:p.x+v.x/lv*cut,z:p.z+v.z/lv*cut};for(let k=0;k<=10;k++){const t=k/10,s=1-t;outline.push({x:s*s*from.x+2*s*t*p.x+t*t*to.x,z:s*s*from.z+2*s*t*p.z+t*t*to.z});}}
  else outline.push(p);
 }
 const civicDock=hasHendersonCivicDock(main.points[0]);
 if(civicDock){
  const clipped:V[]=[],distance=(p:V)=>p.z-p.x-HENDERSON_CIVIC_DOCK_CUT;
  for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],da=distance(a),db=distance(b);if(da<=0)clipped.push(a);if((da<0&&db>0)||(da>0&&db<0)){const t=da/(da-db);clipped.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}}
  outline=clipped;
 }
 let area=0;for(let i=0;i<outline.length;i++){const p=outline[i],q=outline[(i+1)%outline.length];area+=p.x*q.z-q.x*p.z;}if(area<0)outline.reverse();
 // Heights follow the level junction, then the existing gentle street-bridge
 // descent; this field is shared by the physical deck and walking triangles.
 const height=(p:V)=>{let best=Infinity,y=5.08;for(const s of[main,link,...(landing?[landing]:[])])for(let i=1;i<s.points.length;i++){const a=s.points[i-1],b=s.points[i],dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1),d=(p.x-a.x-dx*t)**2+(p.z-a.z-dz*t)**2;if(d<best){best=d;y=T.MathUtils.lerp(a.y,b.y,t);}}return y;};
 const ends=[main.points[0],link.points.at(-1)!,...(landing?[landing.points[0]]:[])];
 const portal=(p:V)=>extraPortal(p)||(civicDock&&hendersonCivicDockPortal(p))||ends.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<2.3)||(p.z<11&&p.z>9.5&&[-5.85,11.17].some(x=>Math.abs(p.x-x)<2.05));
 // Put a vertex exactly at each added gallery opening. Testing only the
 // midpoint used to leave a half-panel of glass at one end and a gap at the other.
 const portalOutline:V[]=[];
 for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];portalOutline.push(a);if(extraPortal(a)===extraPortal(b))continue;let lo=0,hi=1;const state=extraPortal(a);for(let n=0;n<30;n++){const t=(lo+hi)/2,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};if(extraPortal(p)===state)lo=t;else hi=t;}const t=(lo+hi)/2;portalOutline.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
 outline=portalOutline;
 const points=outline.map(p=>new T.Vector3(p.x,height(p),p.z));
 const faces=T.ShapeUtils.triangulateShape(outline.map(p=>new T.Vector2(p.x,p.z)),[]);
 const triangles=faces.map(f=>f.map(i=>points[i].toArray()) as [number,number,number][]);
 const guards=points.flatMap((a,i)=>{const b=points[(i+1)%points.length];return portal({x:(a.x+b.x)/2,z:(a.z+b.z)/2})?[]:[{a:a.toArray() as [number,number,number],b:b.toArray() as [number,number,number]}];});
 const civicPortal=civicDock?points.filter(p=>Math.abs(p.z-p.x-HENDERSON_CIVIC_DOCK_CUT)<1e-6):[];
 return {points,faces,triangles,guards,portal,height,civicPortal};
}

export function buildHendersonGalleryDeck(layout:ReturnType<typeof hendersonGalleryDeckLayout>,silver:T.Material,joint:T.Material,stone:T.Material,glass:T.Material){
 const root=new T.Group();root.name='Henderson_unified_three_way_gallery';const {points,faces,portal}=layout,n=points.length;
 const add=(p:number[],indices:number[],m:T.Material,name:string)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=m!==glass;mesh.receiveShadow=true;root.add(mesh);return mesh;};
 const inward=(i:number)=>{const a=points[(i+n-1)%n],b=points[(i+1)%n],d=b.clone().sub(a);d.y=0;d.normalize();return new T.Vector3(-d.z,0,d.x);};
 const at=(i:number,o:number,h:number)=>points[i].clone().addScaledVector(inward(i),o).add(new T.Vector3(0,h,0));
 const profile=[[0,.48],[-.09,.3],[-.12,-.05],[-.02,-.4],[.22,-.64],[.6,-.76]],p:number[]=[],ix:number[]=[];
 const openEdges=points.map((q,i)=>portal(q.clone().add(points[(i+1)%n]).multiplyScalar(.5)));
 // A terminal belongs to the retained rail as well as the open portal. Keep
 // its full section and omit the raised bands across the opening, otherwise
 // lowering that shared vertex tears a triangular slot in the rounded join.
 for(let i=0;i<n;i++)for(const[o,h]of profile)p.push(...at(i,o,openEdges[i]&&openEdges[(i+n-1)%n]&&h>-.03?-.03:h).toArray());
 const stride=profile.length;for(let i=0;i<n;i++)for(let j=0;j<stride-1;j++){if(openEdges[i]&&profile[j][1]>-.03)continue;const a=i*stride+j,b=((i+1)%n)*stride+j;ix.push(a,a+1,b,a+1,b+1,b);}
 // The underside is one continuous triangulated skin as well, rather than
 // three open loft ends masked by overlapping plates.
 for(const f of faces)ix.push(...f.map(i=>i*stride+stride-1));
 add(p,ix,silver,'Henderson_brushed_metal_wrap');
 const deck=points.flatMap(q=>[q.x,q.y+.02,q.z]);add(deck,faces.flatMap(f=>[f[0],f[2],f[1]]),stone,'Henderson_walkable_deck');
 const tube=(path:T.Vector3[],r:number,m:T.Material,name:string)=>{if(path.length<2)return;const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),Math.max(4,path.length*2),r,6,false),m);mesh.name=name;root.add(mesh);};
 let run:number[]=[];const flush=()=>{if(run.length>1){const gp:number[]=[],gi:number[]=[];for(const i of run)for(const h of[.49,1.35])gp.push(...at(i,.055,h).toArray());for(let i=0;i<run.length-1;i++){const a=i*2;gi.push(a,a+1,a+2,a+1,a+3,a+2);}add(gp,gi,glass,'Henderson_glass_balustrade');tube(run.map(i=>at(i,.055,1.35)),.04,silver,'Henderson_continuous_handrail');}run=[];};
 for(let i=0;i<n;i++){const j=(i+1)%n;if(portal(points[i].clone().add(points[j]).multiplyScalar(.5)))flush();else{if(!run.length)run.push(i);run.push(j);}}flush();
 let station=0,last=-2;for(let i=0;i<n;i++){if(i)station+=points[i].distanceTo(points[i-1]);if(station-last<1.8||portal(points[i]))continue;last=station;tube(profile.map(([o,h])=>at(i,o-.007,h)),.009,joint,'Henderson_metal_panel_seam');}
 root.userData.junction='Single continuous three-branch boundary, deck and metal underside';return root;
}

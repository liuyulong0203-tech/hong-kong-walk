import * as T from 'three';

// The two long faces move rearward together; the side-face planes stay fixed.
export const HENDERSON_LOWER_CORE={left:-14.5,right:13.8,back:-10.6,front:3.2,radius:2.2,bottom:-.16,top:14};
export const HENDERSON_LOWER_ESCALATOR_Z=-1.2;
type Opening={axis:'x'|'z';at:number;min:number;max:number;bottom:number;top:number;name:string};
const onFace=(o:Opening,x:number,z:number)=>Math.abs((o.axis==='x'?x:z)-o.at)<.02;
/** One aperture definition for glazing, metalwork and a person's full clearance. */
export function hendersonLowerCoreOpening(x:number,z:number,y:number,side=0,below=0,above=0){return HENDERSON_LOWER_OPENINGS.some(o=>{
 const along=o.axis==='x'?z:x;return onFace(o,x,z)&&along>=o.min+side-1e-8&&along<=o.max-side+1e-8&&y>=o.bottom+below-1e-8&&y<=o.top-above+1e-8;
});}
type P=[number,number,number];
export function hendersonLowerCoreRing(){const C=HENDERSON_LOWER_CORE,ring:T.Vector3[]=[];for(const [x,z,a]of[[C.right-C.radius,C.front-C.radius,0],[C.left+C.radius,C.front-C.radius,90],[C.left+C.radius,C.back+C.radius,180],[C.right-C.radius,C.back+C.radius,270]])for(let i=0;i<=16;i++){const t=(a+i*90/16)*Math.PI/180;ring.push(new T.Vector3(x+C.radius*Math.cos(t),0,z+C.radius*Math.sin(t)));}return ring;}
const coreRing=hendersonLowerCoreRing();
/** The exterior glass ceiling is level; only its plan boundary curves. */
export const HENDERSON_GLASS_SOFFIT_Y=13;
export function hendersonLowerCoreCeilingY(_x:number,_z:number){return HENDERSON_GLASS_SOFFIT_Y;}
export const HENDERSON_GLASS_HEAD_DEPTH=.18;
/** Radial correspondence makes the exterior return share the exact rounded wall contour. */
export function hendersonLowerCoreBoundary(x:number,z:number){
 let nearest=Infinity,point=new T.Vector3();
 for(let i=0;i<coreRing.length;i++){const a=coreRing[i],b=coreRing[(i+1)%coreRing.length],dx=b.x-a.x,dz=b.z-a.z,den=x*dz-z*dx;if(Math.abs(den)<1e-10)continue;
  const t=(a.x*dz-a.z*dx)/den,u=(a.x*z-a.z*x)/den;if(t>0&&u>=-1e-9&&u<=1+1e-9&&t<nearest){nearest=t;point.set(x*t,0,z*t);}}
 if(!Number.isFinite(nearest))throw new Error('Henderson curtain-wall boundary has no radial intersection');
 return point;
}
/** Mullions follow equal perimeter stations, independently of the fine glass tessellation. */
export function hendersonLowerCoreMullions(){
 const lengths=coreRing.map((p,i)=>p.distanceTo(coreRing[(i+1)%coreRing.length])),perimeter=lengths.reduce((a,b)=>a+b,0),count=Math.round(perimeter/1.25),points:T.Vector3[]=[];
 let edge=0,start=0;for(let i=0;i<count;i++){const station=i*perimeter/count;while(edge<lengths.length-1&&station>start+lengths[edge]){start+=lengths[edge];edge++;}points.push(coreRing[edge].clone().lerp(coreRing[(edge+1)%coreRing.length],(station-start)/lengths[edge]));}return points;
}
// Four pairs occupy two existing glass modules each. Door heads meet the
// first horizontal joint; the old central opening and raised stair mouth close.
const frontMullions=hendersonLowerCoreMullions().filter(p=>Math.abs(p.z-HENDERSON_LOWER_CORE.front)<1e-6).sort((a,b)=>a.x-b.x);
export const HENDERSON_LOWER_OPENINGS:Opening[]=[2,6,10,14].map((start,i)=>({axis:'z',at:HENDERSON_LOWER_CORE.front,min:frontMullions[start].x,max:frontMullions[start+2].x,bottom:HENDERSON_LOWER_CORE.bottom,top:4.4,name:'ground_entry_'+(i+1)}));
const doorLeaves=HENDERSON_LOWER_OPENINGS.flatMap(o=>[o.min+.045,o.max-.045].map(x=>({x,front:o.at-.045,back:o.at-.045-(o.max-o.min)/2+.055,bottom:.04,top:o.top-.07})));
const groundPortal=(i:number)=>{const x=12.95-i*.33,w=5.5-i*.32,h=11.8-i*.35,z=(HENDERSON_LOWER_CORE.front+HENDERSON_LOWER_CORE.back)/2;return new T.CatmullRomCurve3([new T.Vector3(x,0,z-w),new T.Vector3(x,h-1.5,z-w),new T.Vector3(x,h,z-w+.7),new T.Vector3(x,h+.28,z),new T.Vector3(x,h,z+w-.7),new T.Vector3(x,h-1.5,z+w),new T.Vector3(x,0,z+w)]);};
const portalSamples=Array.from({length:5},(_,i)=>groundPortal(i).getPoints(60));
/** Body-centre Y is in the building model frame. Glass is an enclosure, not a solid footprint. */
export function hendersonLowerCoreBlocked(x:number,z:number,y:number){const C=HENDERSON_LOWER_CORE;if(y+1<=C.bottom+.01||y-.85>=C.top-.01)return false;const ring=coreRing;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;if(d<1e-12)continue;const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/d,0,1),xx=a.x+dx*t,zz=a.z+dz*t;if(hendersonLowerCoreOpening(xx,zz,y,.32,.85,1))continue;if(Math.hypot(x-xx,z-zz)<.23)return true;}
 for(const leaf of doorLeaves)if(y+1>leaf.bottom&&y-.85<leaf.top&&Math.hypot(x-leaf.x,z-T.MathUtils.clamp(z,leaf.back,leaf.front))<.12)return true;
 for(const points of portalSamples){if(x<points[0].x-.22||x>points[0].x+.52)continue;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(y+.82<Math.min(a.y,b.y)||y-.82>Math.max(a.y,b.y))continue;const t=T.MathUtils.clamp((y-a.y)/(b.y-a.y||1e-8),0,1);if(Math.abs(z-T.MathUtils.lerp(a.z,b.z,t))<.26)return true;}}return false;}

/** Broad rounded enclosure behind the front gallery, with glass continuing vertically to the court. */
export function buildHendersonLowerCore(){
 const root=new T.Group();root.name='Henderson_grounded_glass_entry_core';const C=HENDERSON_LOWER_CORE,ring=hendersonLowerCoreRing();
 const glass=new T.MeshPhysicalMaterial({name:'Henderson_ground_entry_green_glass',color:0x78a68d,opacity:.38,transparent:true,depthWrite:false,metalness:.12,roughness:.08,clearcoat:1,clearcoatRoughness:.06,ior:1.52,side:T.DoubleSide}),silver=new T.MeshPhysicalMaterial({name:'Henderson_ground_entry_silver',color:0x829496,metalness:.76,roughness:.36}),gold=new T.MeshPhysicalMaterial({name:'Henderson_ground_entry_champagne',color:0xab9467,metalness:.77,roughness:.3,side:T.DoubleSide}),warm=new T.MeshStandardMaterial({name:'Henderson_ground_entry_lights',color:0xffe8c1,emissive:0xffdb99,emissiveIntensity:1.4});glass.userData.preserveOptics=true;glass.userData.hendersonGroundGlazing=true;
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=m!==glass;mesh.receiveShadow=true;root.add(mesh);return mesh;};
 function quad(a:P,b:P,c:P,d:P,m:T.Material,name:string){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...b,...c,...d],3));g.computeVertexNormals();add(g,m,name);}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string){const q=add(new T.BoxGeometry(w,h,d),m,name);q.position.set(x,y+h/2,z);}
 // Include exact aperture jambs in the plan tessellation; vertical cuts leave
 // the wall below the raised escalator mouth intact, without a glass pane across it.
 const perimeter=(padding=0)=>{const points:T.Vector3[]=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(a.distanceTo(b)/1.1)),cuts=Array.from({length:n},(_,j)=>j/n);
  for(const o of HENDERSON_LOWER_OPENINGS)if(onFace(o,a.x,a.z)&&onFace(o,b.x,b.z)){const start=o.axis==='x'?a.z:a.x,end=o.axis==='x'?b.z:b.x;for(const v of[o.min-padding,o.max+padding]){const t=(v-start)/(end-start);if(t>0&&t<1)cuts.push(t);}}
  cuts.sort((a,b)=>a-b);for(const t of cuts)points.push(a.clone().lerp(b,t));}return points;};
 const heights=(p:T.Vector3,padding=0)=>[C.bottom,C.top,...HENDERSON_LOWER_OPENINGS.filter(o=>onFace(o,p.x,p.z)&&(o.axis==='x'?p.z:p.x)>=o.min-padding&&(o.axis==='x'?p.z:p.x)<=o.max+padding).flatMap(o=>[Math.max(C.bottom,o.bottom-padding),Math.min(C.top,o.top+padding)])].sort((a,b)=>a-b);
 const breaks=perimeter();for(let i=0;i<breaks.length;i++){const a=breaks[i],b=breaks[(i+1)%breaks.length],mid=a.clone().lerp(b,.5),levels=heights(mid);
  for(let j=1;j<levels.length;j++){const lo=levels[j-1],hi=levels[j];if(hi-lo<1e-8||hendersonLowerCoreOpening(mid.x,mid.z,(lo+hi)/2))continue;const ya=hi===C.top?hendersonLowerCoreCeilingY(a.x,a.z)-HENDERSON_GLASS_HEAD_DEPTH:hi,yb=hi===C.top?hendersonLowerCoreCeilingY(b.x,b.z)-HENDERSON_GLASS_HEAD_DEPTH:hi;quad([a.x,lo,a.z],[b.x,lo,b.z],[b.x,yb,b.z],[a.x,ya,a.z],glass,'Henderson_vertical_grounded_curtain_glass');}
 }
 for(const p of hendersonLowerCoreMullions()){const levels=heights(p,.015);for(let j=1;j<levels.length;j++){const lo=levels[j-1],hi=levels[j]===C.top?hendersonLowerCoreCeilingY(p.x,p.z)-HENDERSON_GLASS_HEAD_DEPTH:levels[j];if(hi-lo>1e-8&&!hendersonLowerCoreOpening(p.x,p.z,(lo+hi)/2,-.015,-.015,-.015))box(p.x,lo,p.z,.030,hi-lo,.030,silver,'Henderson_ground_glass_vertical_mullion');}}
 for(const o of HENDERSON_LOWER_OPENINGS){const x=o.axis==='x'?o.at:(o.min+o.max)/2,z=o.axis==='x'?(o.min+o.max)/2:o.at;
  for(const along of[o.min-.0425,o.max+.0425])box(o.axis==='x'?o.at:along,o.bottom,o.axis==='x'?along:o.at,.085,o.top-o.bottom,.085,silver,'Henderson_'+o.name+'_door_jamb');
  box(x,o.top,z,o.axis==='x'?.10:o.max-o.min+.17,.10,o.axis==='x'?o.max-o.min+.17:.10,silver,'Henderson_'+o.name+'_door_head');
 }
 // The paired glass leaves stand open inward. No centre post or hidden fixed
 // pane obstructs the four usable entrances, and no sill crosses the paving.
 for(const leaf of doorLeaves){const mid=(leaf.front+leaf.back)/2,h=leaf.top-leaf.bottom,w=leaf.front-leaf.back;
  box(leaf.x,leaf.bottom,mid,.026,h,w,glass,'Henderson_open_entry_door_glass');
  for(const z of[leaf.front,leaf.back])box(leaf.x,leaf.bottom,z,.045,h,.045,silver,'Henderson_open_entry_door_stile');
  for(const y of[leaf.bottom,leaf.top-.045])box(leaf.x,y,mid,.045,.045,w,silver,'Henderson_open_entry_door_rail');
  for(const dx of[-.075,.075])box(leaf.x+dx,1.05,leaf.back+.16,.028,.72,.028,silver,'Henderson_open_entry_door_pull');
 }
 for(const y of[4.4,9]){const joints=perimeter(.016);let run:T.Vector3[]=[];const flush=()=>{if(run.length>1){const curve=new T.CurvePath<T.Vector3>();for(let i=1;i<run.length;i++)curve.add(new T.LineCurve3(run[i-1],run[i]));add(new T.TubeGeometry(curve,Math.max(2,Math.ceil(curve.getLength()/.16)),.016,5,false),silver,'Henderson_ground_glass_horizontal_joint');}run=[];};
  for(let i=0;i<joints.length;i++){const a=joints[i],b=joints[(i+1)%joints.length],mid=a.clone().lerp(b,.5);if(hendersonLowerCoreOpening(mid.x,mid.z,y,-.016,-.016,-.016)){flush();continue;}if(!run.length)run.push(a.clone().setY(y));run.push(b.clone().setY(y));}flush();
 }
 // A shallow inner metallic wall curls into the ceiling behind the transparent enclosure.
 for(let i=0;i<5;i++){const curve=groundPortal(i),a=portalSamples[i],b=a.map(p=>p.clone().add(new T.Vector3(.3,0,0)));for(let k=1;k<a.length;k++)quad(a[k-1].toArray() as P,a[k].toArray() as P,b[k].toArray() as P,b[k-1].toArray() as P,gold,'Henderson_ground_champagne_ceiling_return');add(new T.TubeGeometry(curve,140,.026,5,false),warm,'Henderson_ground_champagne_light');}
 root.userData.groundedGlass=true;root.userData.doors=HENDERSON_LOWER_OPENINGS.map(o=>({x:(o.min+o.max)/2,z:o.at,width:o.max-o.min,height:o.top,leaves:2,open:true}));root.userData.openings=HENDERSON_LOWER_OPENINGS;return root;
}

/** Curved silver underside of the third-floor plate, with the same real escalator hole as its floor. */
export function buildHendersonCurvedLobbyPlate(outline:T.Vector3[],holes:{left:number;right:number;z:number;half:number}[],floorY=14,scale=.80){
 const root=new T.Group();root.name='Henderson_curved_silver_lobby_plate';const ring=outline.map(p=>p.clone().multiplyScalar(scale)),shape=new T.Shape(ring.map(p=>new T.Vector2(p.x,-p.z)));for(const h of holes)shape.holes.push(new T.Path([[h.left,-h.z-h.half],[h.right,-h.z-h.half],[h.right,-h.z+h.half],[h.left,-h.z+h.half]].map(p=>new T.Vector2(...p as [number,number]))));
 const silver=new T.MeshPhysicalMaterial({name:'Henderson_lobby_curved_silver_soffit',color:0xb9c2c3,metalness:.89,roughness:.26,side:T.DoubleSide}),stone=new T.MeshStandardMaterial({name:'Henderson_lobby_upper_walkable_stone',color:0xbfb9aa,roughness:.34,side:T.DoubleSide}),dark=new T.MeshStandardMaterial({name:'Henderson_curved_ceiling_panel_joint',color:0x39484b,metalness:.5,roughness:.48});
 const add=(geo:T.BufferGeometry,m:T.Material,name:string)=>{const q=new T.Mesh(geo,m);q.name=name;q.castShadow=q.receiveShadow=true;root.add(q);return q;};
 const top=new T.ShapeGeometry(shape,1);top.rotateX(-Math.PI/2);top.translate(0,floorY,0);add(top,stone,'Henderson_podium_floor_'+floorY);
 const y=(x:number,z:number)=>{let h=floorY-.96+.48*Math.min(1,(x*x/345+z*z/210));for(const hole of holes){const dx=Math.max(hole.left-x,0,x-hole.right),dz=Math.max(Math.abs(z-hole.z)-hole.half,0),d=Math.hypot(dx,dz);h=T.MathUtils.lerp(floorY-.22,h,T.MathUtils.smoothstep(d,0,1.3));}return h;};
 const surface:number[]=[],flat=top.index?top.toNonIndexed():top.clone(),pos=flat.getAttribute('position');
 const split=(a:T.Vector3,b:T.Vector3,c:T.Vector3,depth=0)=>{if(depth<7&&Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))>1.4){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);split(a,ab,ca,depth+1);split(ab,b,bc,depth+1);split(ca,bc,c,depth+1);split(ab,bc,ca,depth+1);return;}surface.push(...[c,b,a].flatMap(p=>[p.x,y(p.x,p.z),p.z]));};for(let i=0;i<pos.count;i+=3)split(new T.Vector3().fromBufferAttribute(pos,i),new T.Vector3().fromBufferAttribute(pos,i+1),new T.Vector3().fromBufferAttribute(pos,i+2));flat.dispose();
 const bottom=new T.BufferGeometry();bottom.setAttribute('position',new T.Float32BufferAttribute(surface,3));
 // Shared gradients give identical normals at coincident vertices, including across
 // the adaptive triangles around the opening; each panel reflects as one curved skin.
 const bottomPoints=bottom.getAttribute('position'),normals:number[]=[],epsilon=.002;
 for(let i=0;i<bottomPoints.count;i++){const x=bottomPoints.getX(i),z=bottomPoints.getZ(i),normal=new T.Vector3((y(x+epsilon,z)-y(x-epsilon,z))/(2*epsilon),-1,(y(x,z+epsilon)-y(x,z-epsilon))/(2*epsilon)).normalize();normals.push(normal.x,normal.y,normal.z);}
 bottom.setAttribute('normal',new T.Float32BufferAttribute(normals,3));add(bottom,silver,'Henderson_curved_lobby_silver_underbelly');
 const fascia:number[]=[];for(const contour of[ring,...holes.map(h=>[[h.left,h.z-h.half],[h.right,h.z-h.half],[h.right,h.z+h.half],[h.left,h.z+h.half]].map(([x,z])=>new T.Vector3(x,0,z)))])for(let i=0;i<contour.length;i++){const a=contour[i],b=contour[(i+1)%contour.length];fascia.push(...[new T.Vector3(a.x,y(a.x,a.z),a.z),new T.Vector3(b.x,y(b.x,b.z),b.z),new T.Vector3(a.x,floorY,a.z),new T.Vector3(b.x,y(b.x,b.z),b.z),new T.Vector3(b.x,floorY,b.z),new T.Vector3(a.x,floorY,a.z)].flatMap(p=>p.toArray()));}const edge=new T.BufferGeometry();edge.setAttribute('position',new T.Float32BufferAttribute(fascia,3));edge.computeVertexNormals();add(edge,silver,'Henderson_curved_lobby_closed_edges');
 const inside=(x:number,z:number)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes&&!holes.some(h=>x>h.left&&x<h.right&&Math.abs(z-h.z)<h.half+.035);};
 // Regular surface seams follow the curved underside itself; they cannot span an open stairwell.
 for(const axis of['x','z'])for(let n=-20;n<=20;n+=2.4){let run:T.Vector3[]=[];const flush=()=>{if(run.length>1)add(new T.TubeGeometry(new T.CatmullRomCurve3(run),Math.max(3,run.length*2),.010,4,false),dark,'Henderson_curved_lobby_soffit_seam');run=[];};for(let v=-25;v<=25;v+=.2){const x=axis==='x'?n:v,z=axis==='z'?n:v;if(inside(x,z))run.push(new T.Vector3(x,y(x,z)-.007,z));else flush();}flush();}
 return root;
}

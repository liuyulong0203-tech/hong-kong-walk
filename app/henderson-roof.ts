import * as T from 'three';

/** Estimated from the supplied oblique aerial photograph; +Z faces Murray Road. */
export const HENDERSON_ROOF={rearTop:189.65,serviceFloor:187.8,frontEave:181.5,frontRise:1.55,terrace:178.6,splitZ:-.6,terraceRight:-4,terraceBack:8.4};
type Plan=(u:number)=>T.Vector3;
type P={x:number;z:number};
const R=HENDERSON_ROOF;
export function hendersonFrontRoofY(x:number,z:number){return R.frontEave+R.frontRise*Math.sin(Math.PI*T.MathUtils.clamp((z-R.splitZ)/20,0,1))+.15*Math.cos(x/24*Math.PI/2);}
export function hendersonRoofTerrace(x:number,z:number){return x<R.terraceRight&&z>R.terraceBack;}
export function hendersonRoofEnvelope(p:P){
 if(hendersonRoofTerrace(p.x,p.z))return R.terrace;
 return T.MathUtils.lerp(hendersonFrontRoofY(p.x,p.z),190,T.MathUtils.smoothstep(-p.z,.6,5.4));
}
function clip(poly:P[],axis:'x'|'z',at:number,above:boolean){
 const out:P[]=[],inside=(p:P)=>above?p[axis]>=at-1e-8:p[axis]<=at+1e-8;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=inside(a),ib=inside(b);if(ia)out.push({...a});if(ia!==ib){const t=(at-a[axis])/(b[axis]-a[axis]);out.push({x:T.MathUtils.lerp(a.x,b.x,t),z:T.MathUtils.lerp(a.z,b.z,t)});}}
 return out;
}
function inside(x:number,z:number,p:P[]){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes;}
function rounded(left:number,right:number,back:number,front:number,r:number){const out:P[]=[];for(const [x,z,start]of[[right-r,front-r,0],[left+r,front-r,90],[left+r,back+r,180],[right-r,back+r,270]])for(let i=0;i<13;i++){const a=(start+i*90/12)*Math.PI/180;out.push({x:x+r*Math.cos(a),z:z+r*Math.sin(a)});}return out;}
export function hendersonRoofLayout(plan:Plan){
 const outline=Array.from({length:240},(_,i)=>{const p=plan(i/240);return{x:p.x,z:p.z};}),front=clip(outline,'z',R.splitZ,true);
 const terrace=clip(clip(front,'x',R.terraceRight,false),'z',R.terraceBack,true);
 const glass=[clip(front,'x',R.terraceRight,true),clip(clip(front,'x',R.terraceRight,false),'z',R.terraceBack,false)];
 return {outline,front,terrace,glass,rear:rounded(-20.4,20.4,-18.0,-4.4,4.2)};
}

export function buildHendersonRoof(plan:Plan){
 const root=new T.Group();root.name='Henderson_reference_stepped_rooftop';
 const layout=hendersonRoofLayout(plan);
 const silver=new T.MeshStandardMaterial({name:'Henderson_roof_silver_equipment_and_screen',color:0xb7c0bf,metalness:.78,roughness:.29,side:T.DoubleSide});
 const trim=new T.MeshStandardMaterial({name:'Henderson_roof_pearl_glazing_grid',color:0xc7cfcb,metalness:.57,roughness:.25});
 const dark=new T.MeshStandardMaterial({name:'Henderson_roof_plant_shadow',color:0x253035,roughness:.6,metalness:.35});
 const panel=new T.MeshPhysicalMaterial({name:'Henderson_roof_dark_photovoltaic_cells',color:0x263b4e,metalness:.55,roughness:.27,clearcoat:.45});
 const grid=new T.MeshStandardMaterial({name:'Henderson_roof_photovoltaic_fine_grid',color:0x8b9ea5,metalness:.65,roughness:.36});
 const stone=new T.MeshStandardMaterial({name:'Henderson_roof_white_terrace_stone',color:0xd7d5ca,roughness:.7,side:T.DoubleSide});
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Henderson_curved_roof',color:0x739bab,metalness:.43,roughness:.085,clearcoat:1,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});glass.userData.preserveOptics=true;
 const clear=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Henderson_roof_terrace_guard',color:0xb6cfd0,metalness:.05,roughness:.1,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});clear.userData.preserveOptics=true;
 const soil=new T.MeshStandardMaterial({name:'Henderson_roof_green_strip_soil',color:0x45512e,roughness:1});
 const plants=[0x4c6532,0x66853d,0x8a9845,0x9ca35a].map(color=>new T.MeshStandardMaterial({name:'Henderson_roof_low_green_planting',color,roughness:.96}));
 function add(g:T.BufferGeometry,m:T.Material,name:string){const o=new T.Mesh(g,m);o.name=name;o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o;}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string){const o=add(new T.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;}
 function prism(poly:P[],lo:number,hi:number,m:T.Material,name:string){const g=new T.ExtrudeGeometry(new T.Shape(poly.map(p=>new T.Vector2(p.x,-p.z))),{depth:hi-lo,bevelEnabled:false,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,lo,0);return add(g,m,name);}
 function rod(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,name:string){const d=b.clone().sub(a),o=add(new T.CylinderGeometry(r,r,d.length(),6),m,name);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 function tube(points:T.Vector3[],r:number,m:T.Material,name:string){if(points.length<2)return;return add(new T.TubeGeometry(new T.CatmullRomCurve3(points,false,'centripetal'),Math.max(12,points.length*2),r,6,false),m,name);}
 function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,m:T.Material,name:string){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([a,b,d,b,c,d].flatMap(p=>p.toArray()),3));g.computeVertexNormals();return add(g,m,name);}
 const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

 // Replace the former exposed white full-width plant floor with a lower roof
 // and a separate raised, rounded service block at the rear.
 prism(layout.outline,178.25,178.5,dark,'Henderson_roof_lower_waterproof_deck');
 prism(layout.rear,182.7,189.35,silver,'Henderson_roof_raised_rounded_rear_plant');
 prism(layout.rear,189.35,R.rearTop-.1,dark,'Henderson_roof_dark_solar_bed');
 const solar=clip(layout.rear,'z',-6.85,false);
 let solarPanels=0;
 for(let x=-19.8;x<20;x+=1.25)for(let z=-17.7;z<-7.0;z+=1.12){
  if(![[x,z],[x+1.15,z],[x,z+1.02],[x+1.15,z+1.02]].every(([a,b])=>inside(a,b,solar)))continue;
  if(x+1.15>-5.4&&x<5.4&&z+1.02>-13.4&&z<-11.6)continue;
  box(x+.575,R.rearTop,z+.51,1.15,.07,1.02,panel,'Henderson_roof_photovoltaic_module');solarPanels++;
  for(const dx of[0,.575,1.15])box(x+dx,R.rearTop+.04,z+.51,.012,.012,1.02,grid,'Henderson_roof_solar_cell_division');
  for(const dz of[0,.34,.68,1.02])box(x+.575,R.rearTop+.04,z+dz,1.15,.012,.012,grid,'Henderson_roof_solar_cell_division');
 }
 // One long uninterrupted planting strip separates the blue-black solar field
 // from the silver machinery, as in the photograph.
 const bed=clip(clip(layout.rear,'z',-6.6,true),'z',-4.6,false);
 prism(bed,189.43,189.58,soil,'Henderson_roof_continuous_green_belt');
 for(let x=-19.6;x<19.8;x+=.48)for(let z=-6.35;z<-4.65;z+=.45)if(inside(x,z,bed)){
  const seed=Math.abs(Math.sin(x*19+z*43)),o=add(new T.IcosahedronGeometry(.30,0),plants[Math.floor(seed*17)%plants.length],'Henderson_roof_sedum_cluster');o.position.set(x,189.65,z);o.scale.set(1,.35+seed*.2,.85);
 }
 box(0,R.serviceFloor-.12,-2.35,40.7,.24,4.1,silver,'Henderson_roof_recessed_service_apron');
 for(let i=0;i<11;i++){
  const x=-18.1+i*3.52,z=-2.35+(i%3-1)*.2;
  box(x,R.serviceFloor+.65,z,2.25,1.3,2.2,silver,'Henderson_roof_air_handling_unit');
  for(let j=0;j<6;j++)box(x-1+j*.4,R.serviceFloor+1.32,z,.035,.035,2.1,dark,'Henderson_roof_unit_top_louvre');
  box(x,R.serviceFloor+.61,z+1.12,1.86,.84,.025,dark,'Henderson_roof_unit_grille');
  for(let j=0;j<7;j++)box(x-.85+j*.28,R.serviceFloor+.61,z+1.15,.025,.8,.025,silver,'Henderson_roof_unit_grille_fin');
 }
 for(const x of[-14,-4,6,15]){rod(v(x,R.serviceFloor+.2,-4.2),v(x,R.serviceFloor+1.6,-4.2),.18,silver,'Henderson_roof_vertical_vent');rod(v(x,R.serviceFloor+1.6,-4.2),v(x,R.serviceFloor+1.6,-3.55),.18,silver,'Henderson_roof_vent_elbow');}
 box(0,189.74,-12.5,10,.12,1.5,silver,'Henderson_roof_recessed_solar_service_spine');
 for(let x=-4;x<=4;x+=2)box(x,189.88,-12.5,1.1,.18,.85,dark,'Henderson_roof_spine_vent');
 // The front/sides are an open lattice, not an opaque glazed parapet. Slender
 // uprights and cross-bracing leave the equipment legible through the screen.
 const screenPaths=[[v(-20.4,0,-.25),v(20.4,0,-.25)],[v(-20.4,0,-4.4),v(-20.4,0,-.25)],[v(20.4,0,-.25),v(20.4,0,-4.4)]];
 for(const [a,b]of screenPaths){const len=a.distanceTo(b),n=Math.ceil(len/1.25);
  for(let i=0;i<=n;i++){const p=a.clone().lerp(b,i/n);rod(p.clone().setY(182.6),p.clone().setY(189.45),.042,silver,'Henderson_roof_transparent_screen_upright');}
  for(let y=182.6;y<=189.5;y+=1.37)rod(a.clone().setY(y),b.clone().setY(y),.036,silver,'Henderson_roof_transparent_screen_crossbar');
  for(let i=0;i<n;i+=4){const p=a.clone().lerp(b,i/n),q=a.clone().lerp(b,Math.min(n,i+4)/n);rod(p.clone().setY(182.65),q.clone().setY(189.38),.033,silver,'Henderson_roof_screen_diagonal_brace');}
 }

 // A lower, gently bowed glass roof follows the traced petal perimeter. The
 // open terrace is cut out of this mesh, rather than covered by an extra slab.
 const roofing=(poly:P[])=>{
  const shape=new T.ShapeGeometry(new T.Shape(poly.map(p=>new T.Vector2(p.x,-p.z)))),flat=shape.index?shape.toNonIndexed():shape,p=flat.getAttribute('position'),data:number[]=[];
  const subdivide=(a:P,b:P,c:P,depth=0)=>{const length=(p:P,q:P)=>Math.hypot(p.x-q.x,p.z-q.z);if(depth<6&&Math.max(length(a,b),length(b,c),length(c,a))>1.6){const mid=(p:P,q:P)=>({x:(p.x+q.x)/2,z:(p.z+q.z)/2}),ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);subdivide(a,ab,ca,depth+1);subdivide(ab,b,bc,depth+1);subdivide(ca,bc,c,depth+1);subdivide(ab,bc,ca,depth+1);return;}for(const q of[a,b,c])data.push(q.x,hendersonFrontRoofY(q.x,q.z),q.z);};
  for(let i=0;i<p.count;i+=3)subdivide({x:p.getX(i),z:-p.getY(i)},{x:p.getX(i+1),z:-p.getY(i+1)},{x:p.getX(i+2),z:-p.getY(i+2)});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.computeVertexNormals();add(g,glass,'Henderson_roof_lower_curved_glazing');if(flat!==shape)flat.dispose();shape.dispose();
 };
 layout.glass.forEach(roofing);
 const roofInside=(x:number,z:number)=>inside(x,z,layout.front)&&!hendersonRoofTerrace(x,z);
 for(const axis of['x','z'])for(let station=-22;station<23;station+=2.35){let run:T.Vector3[]=[];const flush=()=>{tube(run,.085,trim,'Henderson_roof_curved_silver_glazing_grid');run=[];};for(let t=-24;t<=24;t+=.18){const x=axis==='x'?station:t,z=axis==='z'?station:t;if(roofInside(x,z))run.push(v(x,hendersonFrontRoofY(x,z)+.10,z));else flush();}flush();}
 for(const poly of layout.glass)tube([...poly,poly[0]].map(p=>v(p.x,hendersonFrontRoofY(p.x,p.z)+.06,p.z)),.11,trim,'Henderson_roof_curved_glass_edge');
 prism(layout.terrace,R.terrace-.22,R.terrace,stone,'Henderson_roof_exposed_white_front_terrace');
 for(let i=0;i<layout.terrace.length;i++){const a=layout.terrace[i],b=layout.terrace[(i+1)%layout.terrace.length];
  quad(v(a.x,R.terrace+.08,a.z),v(b.x,R.terrace+.08,b.z),v(b.x,R.terrace+1.22,b.z),v(a.x,R.terrace+1.22,a.z),clear,'Henderson_roof_terrace_clear_balustrade');
  rod(v(a.x,R.terrace+1.23,a.z),v(b.x,R.terrace+1.23,b.z),.028,trim,'Henderson_roof_terrace_handrail');
 }
 for(let x=-19;x<-4;x+=2.5)for(let z=9;z<20;z+=2.5)if(inside(x,z,layout.terrace))box(x,R.terrace+.006,z,.018,.012,1.95,silver,'Henderson_roof_terrace_paving_joint');
 root.userData={reference:'User aerial photograph: raised rear mechanical/PV deck, green belt, open metal screen, low curved glazed front roof and exposed terrace',solarPanels,levels:{...R},terraceArea:Math.abs(T.ShapeUtils.area(layout.terrace.map(p=>new T.Vector2(p.x,p.z)))),openScreen:true};
 return root;
}

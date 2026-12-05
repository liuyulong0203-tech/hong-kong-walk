import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

export const CHATER_SHAFT_IDS=[97646,97654];
export const CHATER_SHAFT_BASE=4.035;
let photo:Promise<T.Texture>|undefined;
export function chaterShaftPhoto(){return photo??=new T.TextureLoader().loadAsync('/city/references/chater-vent-shafts.png').then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;});}
/** Sample the unmodified supplied photograph with projective UVs. Only the
 * interiors of its two advertisements are used, never its map or browser chrome. */
function photoPanel(width:number,height:number,points:number[][],texture:T.Texture){
 // Unit square (top-left clockwise) -> photographed quadrilateral homography.
 const [a,b,c,d]=points,dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1],den=dx1*dy2-dx2*dy1;
 const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den,A=b[0]-a[0]+g*b[0],B=d[0]-a[0]+h*d[0],D=b[1]-a[1]+g*b[1],E=d[1]-a[1]+h*d[1];
 const geometry=new T.PlaneGeometry(width,height,20,24),uv=geometry.getAttribute('uv');
 for(let i=0;i<uv.count;i++){const x=uv.getX(i),y=1-uv.getY(i),q=g*x+h*y+1;uv.setXY(i,(A*x+B*y+a[0])/q/1742,1-(D*x+E*y+a[1])/q/939);}
 const material=new T.MeshStandardMaterial({name:'Chater_shaft_reference_advertisement',map:texture,color:0xffffff,roughness:.87});
 return new T.Mesh(geometry,material);
}
export function buildChaterVentShaft(id:number,texture?:T.Texture){
 const tall=id===97654,w=10.82,d=4.38,h=tall?24.5-CHATER_SHAFT_BASE:18.7-CHATER_SHAFT_BASE,grilleH=tall?3.55:3.05,wallH=h-grilleH;
 // Photo-estimated opposing single slopes: each high end faces the gap
 // between the two shafts. The surveyed maximum heights stay unchanged.
 const roofFall=tall?1:.9,roofY=(x:number)=>h-roofFall*(.5+(tall?1:-1)*x/(w+.28));
 const g=new PhotoGeometry();
 const granite=new T.MeshStandardMaterial({name:'Chater_shaft_grey_granite',color:0xa1a498,roughness:.96});
 const pale=new T.MeshStandardMaterial({name:'Chater_shaft_stone_coping',color:0xbfc1b3,roughness:.83});
 const joint=new T.MeshStandardMaterial({name:'Chater_shaft_masonry_joints',color:0x757b70,roughness:1});
 const black=new T.MeshStandardMaterial({name:'Chater_shaft_recessed_vent_darkness',color:0x171e1c,roughness:1});
 const metal=new T.MeshStandardMaterial({name:'Chater_shaft_vertical_vent_blades',color:0x707973,roughness:.47,metalness:.55});
 const luminaire=new T.MeshStandardMaterial({name:'Chater_shaft_floodlight_diffuser',color:0xd6daca,roughness:.5});
 const roofFinish=new T.MeshStandardMaterial({name:'Chater_shaft_recessed_sand_roof',color:0xb2a087,roughness:.98});
 function toRoof(x:number,z:number,width:number,depth:number,bottom:number,gap:number,material:T.Material){
  const geo=new T.BoxGeometry(width,1,depth),p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){const u=x+p.getX(i),v=z+p.getZ(i),t=p.getY(i)+.5;p.setXYZ(i,u,T.MathUtils.lerp(bottom,roofY(u)-gap,t),v);}
  geo.computeVertexNormals();g.put(geo,material);
 }
 g.box(0,0,0,w,wallH,d,granite);toRoof(0,0,w-.46,d-.46,wallH,.25,black);
 const front=-d/2;
 // Deep vertical vents wrap the front, side and rear, above solid stone walls.
 for(const s of [-1,1]){
  for(let x=-w/2+.36;x<w/2-.15;x+=.64)toRoof(x,s*(d/2-.03),.13,.28,wallH,.24,metal);
  for(let z=-d/2+.38;z<d/2-.2;z+=.63)toRoof(s*(w/2-.035),z,.28,.13,wallH,.24,metal);
  for(const x of [-w/2+.15,w/2-.15])toRoof(x,s*(d/2-.14),.30,.30,wallH,.24,pale);
 }
 g.box(0,wallH-.16,0,w+.12,.18,d+.12,pale);
 // A closed sloping slab with continuous stone coping and a recessed warm
 // roof surface, rather than a tilted box leaving gaps above vertical vents.
 function rounded(width:number,depth:number,r:number):Ring{
  const ring:Ring=[];for(const [x,z,start]of [[width/2-r,depth/2-r,0],[-width/2+r,depth/2-r,Math.PI/2],[-width/2+r,-depth/2+r,Math.PI],[width/2-r,-depth/2+r,Math.PI*1.5]])for(let i=0;i<=4;i++){const angle=start+i*Math.PI/8;ring.push([x+r*Math.cos(angle),z+r*Math.sin(angle)]);}return ring;
 }
 const outer=rounded(w+.28,d+.28,.3),inner=rounded(w-.2,d-.2,.16);
 const roof=new PhotoGeometry();roof.prism(outer,-.26,.10,granite);roof.prism(inner,-.158,.01,roofFinish);
 const rimShape=new T.Shape(outer.map(([x,z])=>new T.Vector2(x,-z)));rimShape.holes.push(new T.Path(inner.map(([x,z])=>new T.Vector2(x,-z))));
 const rim=new T.ExtrudeGeometry(rimShape,{depth:.18,steps:1,bevelEnabled:false,curveSegments:1});rim.rotateX(-Math.PI/2);rim.translate(0,-.18,0);roof.put(rim,pale);
 for(const [material,parts]of roof.bins)for(const geo of parts){const p=geo.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+roofY(p.getX(i)));geo.computeVertexNormals();g.put(geo,material);}
 // Staggered ashlar courses, including narrow vertical joints at the corners.
 for(let y=.78;y<wallH;y+=.78){for(const side of [-1,1])g.box(0,y,side*(d/2+.007),w,.012,.012,joint);for(const side of [-1,1])g.box(side*(w/2+.007),y,0,.012,.012,d,joint);}
 for(let row=0;row<Math.ceil(wallH/.78);row++){
  const y=row*.78;for(let x=-w/2+.72+(row%2)*.62;x<w/2;x+=1.28)for(const side of [-1,1])g.box(x,y,side*(d/2+.008),.012,Math.min(.77,wallH-y),.012,joint);
  for(let z=-d/2+.7+(row%2)*.62;z<d/2;z+=1.28)for(const side of [-1,1])g.box(side*(w/2+.008),y,z,.012,Math.min(.77,wallH-y),.012,joint);
 }
 const panelW=w-1.1,panelBottom=tall?3.6:3.3,panelTop=wallH-.32,panelH=panelTop-panelBottom;
 g.box(0,panelBottom-.16,front-.23,panelW+.43,panelH+.32,.32,black);
 for(const x of [-panelW/2-.13,panelW/2+.13])g.box(x,panelBottom-.12,front-.46,.26,panelH+.24,.35,pale);
 for(const y of [panelBottom-.16,panelTop])g.box(0,y,front-.46,panelW+.5,.20,.35,pale);
 // Cantilever arms and rectangular floodlight heads, as in the roadside photo.
 function beam(a:Point,b:Point,r:number){const v=new T.Vector3(...b).sub(new T.Vector3(...a));g.put(new T.CylinderGeometry(r,r,v.length(),6),metal,new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(v,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()),new T.Vector3(1,1,1)));}
 for(const x of [-w*.36,0,w*.36]){beam([x,panelTop+.22,front-.03],[x,panelTop+1.4,front-1.36],.065);g.box(x,panelTop+1.36,front-1.4,.47,.12,.56,metal);g.box(x,panelTop+1.345,front-1.4,.37,.018,.44,luminaire);}
 g.box(w/2-.18,.3,0,.12,2,.85,metal);g.box(w/2-.107,1.12,-.28,.045,.1,.075,black);
 const root=g.finish(tall?'Chater_tall_ventilation_shaft':'Chater_short_ventilation_shaft');
 if(texture){const panel=photoPanel(panelW,panelH,tall?[[416,286],[651,232],[591,614],[326,608]]:[[805,375],[1306,288],[1382,588],[790,608]],texture);panel.rotation.y=Math.PI;panel.position.set(0,panelBottom+panelH/2,front-.49);panel.name='Photographed_billboard';root.add(panel);}
 root.userData={photoReconstruction:true,sourceBuildingId:id,estimatedDetails:true,roof:{type:'opposing-single-slope',axis:'local-x',fall:roofFall,highEnd:tall?'-x':'+x',maximum:h,recess:.148}};return root;
}

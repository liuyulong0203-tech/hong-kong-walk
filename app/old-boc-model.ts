import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

export const OLD_BOC={id:98394,x:86.27,z:574.83,base:4.6,height:73.7,yaw:-.278};
/** 1951 Bank of China Building. Survey footprint anchor; facade dimensions are photo estimates. */
export function buildOldBOC(){
 const g=new PhotoGeometry();
 const stone=new T.MeshStandardMaterial({name:'OldBOC_honed_granite',color:0xb4afa2,roughness:.91});
 const trim=new T.MeshStandardMaterial({name:'OldBOC_carved_granite',color:0xc8bdaa,roughness:.84});
 const joint=new T.MeshStandardMaterial({name:'OldBOC_fine_stone_courses',color:0x8f8a80,roughness:1});
 const glass=new T.MeshStandardMaterial({name:'OldBOC_recessed_glass',color:0x182323,metalness:.22,roughness:.39});glass.userData.preserveOptics=true;
 const bronze=new T.MeshStandardMaterial({name:'OldBOC_bronze_window_frames',color:0x45453e,metalness:.42,roughness:.6});
 const coffee=new T.MeshStandardMaterial({name:'OldBOC_coffee_spandrel_panels',color:0x69483e,roughness:.83});
 const sill=new T.MeshStandardMaterial({name:'OldBOC_pale_window_mullions',color:0xc1bab0,roughness:.66,metalness:.16});
 const roof=new T.MeshStandardMaterial({name:'OldBOC_roof_paving',color:0x9b8a78,roughness:.95});
 const steel=new T.MeshStandardMaterial({name:'OldBOC_rooftop_sign_structure',color:0x656661,metalness:.62,roughness:.47});
 const red=new T.MeshStandardMaterial({name:'OldBOC_red_sign',color:0xb70b20,roughness:.55});
 const white=new T.MeshStandardMaterial({name:'OldBOC_white_bank_emblem',color:0xf4ece0,roughness:.65});
 const ring=(w:number,d:number,c=1.4):Ring=>[[-w/2+c,-d/2],[w/2-c,-d/2],[w/2,-d/2+c],[w/2,d/2-c],[w/2-c,d/2],[-w/2+c,d/2],[-w/2,d/2-c],[-w/2,-d/2+c]];
 const beam=(a:Point,b:Point,r=.065,m:T.Material=steel)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());g.put(new T.CylinderGeometry(r,r,A.distanceTo(B),6),m,new T.Matrix4().compose(A.add(B).multiplyScalar(.5),q,new T.Vector3(1,1,1)));};
 // Broad chamfered banking podium, narrower shaft, and four receding crown terraces.
 const stages=[{y:0,h:18.5,w:34,d:38,c:3},{y:18.5,h:35.5,w:30.6,d:34.6,c:1.6},{y:54,h:4.3,w:28.6,d:32.6,c:1.25},{y:58.3,h:3.1,w:25.6,d:29.6,c:.85},{y:61.4,h:3.4,w:22.7,d:26.7,c:.65}];
 for(const s of stages){g.prism(ring(s.w,s.d,s.c),s.y,s.h,stone);g.prism(ring(s.w+.34,s.d+.34,s.c),s.y+s.h-.42,.22,trim);g.prism(ring(s.w+.62,s.d+.62,s.c),s.y+s.h-.16,.16,trim);g.prism(ring(s.w-.25,s.d-.25,s.c),s.y+s.h+.015,.04,roof);}
 // Each facade gets projecting reveals around narrow recessed vertical slots.
 function faceBox(u:number,y:number,n:number,w:number,h:number,d:number,m:T.Material,a:number){const geo=new T.BoxGeometry(w,h,d);geo.translate(u,y+h/2,n);geo.rotateY(a);g.put(geo,m);}
 function slot(u:number,y:number,w:number,h:number,n:number,a:number,continuous=false){
  faceBox(u,y,n+.035,w,h,.065,glass,a);
  for(const s of [-1,1])faceBox(u+s*(w/2+.13),y-.06,n+.18,.23,h+.12,.34,trim,a);
  faceBox(u,y-.13,n+.23,w+.5,.13,.46,trim,a);faceBox(u,y+h,n+.14,w+.5,.14,.28,trim,a);
  faceBox(u,y,n+.085,.052,h,.04,bronze,a);
  for(let yy=y+2.6;yy<y+h-.3;yy+=3.1)faceBox(u,yy,n+.08,w,.13,.045,bronze,a);
  if(continuous)for(let yy=y+.02;yy<y+h-.6;yy+=3.1){
   // Recessed coffee-coloured spandrels alternate with light divided windows.
   faceBox(u,yy,n+.11,w,.95,.055,coffee,a);
   const wy=yy+.98,wh=Math.min(2.05,y+h-wy);if(wh>.2){
    for(const dx of [-w/2+.045,0,w/2-.045])faceBox(u+dx,wy,n+.16,.065,wh,.055,sill,a);
    faceBox(u,wy,n+.16,w,.065,.06,sill,a);faceBox(u,wy+wh-.065,n+.16,w,.065,.06,sill,a);
    faceBox(u,wy+wh*.62,n+.16,w,.045,.06,sill,a);
   }
  }
 }
 const facades=[{a:Math.PI,n:17.3,width:30.6,side:false},{a:0,n:17.3,width:30.6,side:false},{a:Math.PI/2,n:15.3,width:34.6,side:true},{a:-Math.PI/2,n:15.3,width:34.6,side:true}];
 for(const f of facades){
  const count=f.side?7:5,pitch=3.02;
  for(let i=0;i<count;i++)slot((i-(count-1)/2)*pitch,21.1,1.57,27.9,f.n,f.a,true);
  for(const sign of [-1,1])for(let yy=20.4;yy<53;yy+=3.45){const u=sign*(f.width/2-2.3);slot(u,yy,.72,1.75,f.n,f.a);if(f.side)slot(u-sign*1.15,yy,.65,1.75,f.n,f.a);}
  for(let i=0;i<count;i++){const u=(i-(count-1)/2)*pitch;slot(u,51.05,1.43,2.02,f.n,f.a);slot(u,55.3,1.35,2.9,f.n-1,f.a);faceBox(u,58.24,f.n-.73,1.70,.37,.64,trim,f.a);}
  for(let i=0;i<9;i++)slot((i-4)*1.28,62.2,.48,1.04,f.side?11.35:13.35,f.a);
  // Small vertical relief blocks above the upper window group.
  for(let i=0;i<count;i++){const u=(i-(count-1)/2)*pitch;faceBox(u,58.74,f.n-2.14,.64,.88,.30,trim,f.a);faceBox(u,59.65,f.n-2.07,.93,.16,.45,trim,f.a);}
  const pn=f.side?17:19;
  for(let i=0;i<(f.side?7:5);i++)slot((i-((f.side?7:5)-1)/2)*3.05,7.6,1.63,9.3,pn,f.a,true);
  for(const sign of [-1,1])slot(sign*(f.width/2-1.35),5.2,1.16,10.9,pn-.18,f.a,true);
  // Horizontal granite bed joints are very fine; vertical recesses carry the composition.
  for(let yy=19.7;yy<53.9;yy+=1.52)faceBox(0,yy,f.n+.013,f.width-3.4,.016,.02,joint,f.a);
 }
 // North-facing portal, bronze double doors, layered surround and low entrance steps.
 const a=Math.PI;
 faceBox(0,.6,19.04,7.4,5.75,.07,glass,a);
 for(const x of [-4.08,4.08])faceBox(x,.35,19.22,.65,6.85,.65,trim,a);
 faceBox(0,6.62,19.22,8.85,.72,.65,trim,a);
 for(const x of [-2.4,0,2.4])faceBox(x,.65,19.15,.12,5.4,.13,bronze,a);
 faceBox(0,4.65,19.17,7.4,.12,.12,bronze,a);
 for(let k=0;k<3;k++)g.box(0,0,-19.2-k*.28,9.2,.15*(3-k),.34,trim);
 // Stylised carved guardians: plinth, seated body, haunches, mane and muzzle.
 for(const x of [-5.6,5.6]){
  g.box(x,0,-19.5,1.55,.64,1.9,stone);g.box(x,.64,-19.5,1.68,.15,2.02,trim);
  const sphere=(px:number,y:number,z:number,sx:number,sy:number,sz:number)=>{const q=new T.SphereGeometry(1,10,8);q.scale(sx,sy,sz);q.translate(px,y,z);g.put(q,trim);};
  sphere(x,1.39,-19.45,.5,.76,.61);sphere(x,2.13,-19.77,.48,.51,.43);sphere(x,2,-20.1,.3,.23,.29);
  for(const dx of [-.31,.31]){g.box(x+dx,.8,-19.85,.23,.67,.48,trim);sphere(x+dx,1.08,-19.03,.35,.36,.39);}
 }
 // Rooftop cage is open lattice, not a solid extra floor.
 for(const x of [-8.3,8.3])for(const z of [-8.8,8.8])beam([x,64.9,z],[x,73.6,z],.11);
 for(const y of [65.2,68.8,73.4])for(const z of [-8.8,8.8])beam([-8.3,y,z],[8.3,y,z],.095);
 for(const y of [65.2,68.8,73.4])for(const x of [-8.3,8.3])beam([x,y,-8.8],[x,y,8.8],.095);
 for(const z of [-8.8,8.8])for(let x=-8.3;x<8;x+=4.15){beam([x,65.2,z],[x+4.15,73.4,z]);beam([x,73.4,z],[x+4.15,65.2,z]);beam([x,73.4,-8.8],[x+4.15,73.4,8.8]);}
 for(const x of [-8.3,8.3]){beam([x,65.2,-8.8],[x,73.4,8.8]);beam([x,73.4,-8.8],[x,65.2,8.8]);}
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  faceBox(0,66.1,8.99,9.6,6.8,.22,red,a);
  const logo=new T.TorusGeometry(2.36,.19,8,48);logo.translate(0,69.5,9.135);logo.rotateY(a);g.put(logo,white);
  for(const x of [-.8,.8])faceBox(x,68.72,9.17,.25,1.58,.07,white,a);
  for(const y of [68.67,70.08])faceBox(0,y,9.17,1.84,.25,.07,white,a);
  faceBox(0,67.11,9.17,.25,1.62,.07,white,a);faceBox(0,70.32,9.17,.25,1.57,.07,white,a);
 }
 for(const x of [-6,6])g.box(x,64.87,1,2.4,1.2,4,steel);
 const root=g.finish('Bank_of_China_Building_1951');root.userData={sourceRecord:98394,photoReconstruction:true,estimatedDimensions:true,facadeWindowBands:5,roofTerraces:4};return root;
}

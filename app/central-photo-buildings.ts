import * as T from 'three';
import {PhotoGeometry,type Point} from './photo-geometry';
import type {Building} from './city-model';
export const PHOTO_BUILDINGS:Record<number,string>={2941:'jardine',236769:'stjohn',265825:'murray'};
/** Fit the established footprint; no neighbouring road or tower is moved. */
export function photoBuildingFrame(b:Building){const r=b.r[0][0];let best={area:Infinity,yaw:0,w:0,d:0,cx:0,cz:0};for(let i=0;i<r.length-1;i++){const a=r[i],q=r[i+1],yaw=-Math.atan2(q[1]-a[1],q[0]-a[0]),c=Math.cos(yaw),s=Math.sin(yaw),p=r.map(([x,z])=>[(x-b.x)*c-(z-b.z)*s,(x-b.x)*s+(z-b.z)*c]),xs=p.map(a=>a[0]),zs=p.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),area=(x1-x0)*(z1-z0);if(area<best.area)best={area,yaw,w:x1-x0,d:z1-z0,cx:(x0+x1)/2,cz:(z0+z1)/2};}return best;}
export function buildPhotoBuilding(b:Building){const kind=PHOTO_BUILDINGS[b.id],k=new PhotoGeometry(),f=photoBuildingFrame(b),w=f.w,d=f.d,h=b.h;
 const wall=new T.MeshStandardMaterial({name:kind+'_sculpted_cladding',color:kind==='stjohn'?0xbec5c9:kind==='murray'?0xe2e1d8:0xc7bfad,metalness:kind==='stjohn'?.65:kind==='jardine'?.4:.02,roughness:kind==='stjohn'?.34:.64}),reveal=new T.MeshStandardMaterial({name:kind+'_window_reveal',color:kind==='murray'?0xc4c6be:0x58676d,metalness:.25,roughness:.52}),joints=new T.MeshStandardMaterial({name:kind+'_recessed_panel_seams',color:0x424d52,roughness:.67}),glass=new T.MeshPhysicalMaterial({name:kind+'_Photo_Glass',color:kind==='murray'?0x64787a:0x87aabc,metalness:.48,roughness:.15,clearcoat:.7}),chrome=new T.MeshStandardMaterial({name:kind+'_polished_columns',color:0xcdd5d6,metalness:.9,roughness:.16});
 const podium=kind==='murray'?12:kind==='stjohn'?6.8:7,rows=kind==='murray'?24:kind==='stjohn'?22:49,pitch=(h-podium-1)/rows;
 // Side-local basis: u horizontal, z outward. The panel is cut through; glass is set behind it.
 const faces=[{len:w,z:d/2,a:0},{len:d,z:w/2,a:Math.PI/2},{len:w,z:d/2,a:Math.PI},{len:d,z:w/2,a:-Math.PI/2}];
 let windows=0;
 for(const face of faces){const c=Math.cos(face.a),s=Math.sin(face.a),at=(u:number,y:number,z:number):Point=>[u*c+z*s,y,-u*s+z*c];const cols=Math.max(3,Math.round(face.len/(kind==='murray'?3.35:kind==='stjohn'?2.35:3.2))),pw=face.len/cols;
  const transform=(g:T.BufferGeometry,u:number,y:number,z:number,m:T.Material)=>{g.translate(u,y,z);g.rotateY(face.a);k.put(g,m);};
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const u=-face.len/2+(col+.5)*pw,y=podium+(row+.5)*pitch;
   if(kind==='murray'){
    const l=u-pw/2+.24,r=u+pw/2-.24,bot=y-pitch/2+.38,top=y+pitch/2-.32,z=face.z;
    // Thick square mouth, diagonal reveal and an oblique recessed window: no fake dark triangle.
    k.quad(at(u-pw/2,y-pitch/2,z),at(l,y-pitch/2,z),at(l,y+pitch/2,z),at(u-pw/2,y+pitch/2,z),wall);
    k.quad(at(r,y-pitch/2,z),at(u+pw/2,y-pitch/2,z),at(u+pw/2,y+pitch/2,z),at(r,y+pitch/2,z),wall);
    k.quad(at(l,y-pitch/2,z),at(r,y-pitch/2,z),at(r,bot,z),at(l,bot,z),wall);k.quad(at(l,top,z),at(r,top,z),at(r,y+pitch/2,z),at(l,y+pitch/2,z),wall);
    k.quad(at(l,bot,z),at(l,bot,z-1.7),at(l,top,z-1.7),at(l,top,z),wall);k.quad(at(l,top,z),at(l,top,z-1.7),at(r,top,z-.22),at(r,top,z),reveal);k.quad(at(l,bot,z),at(r,bot,z),at(r,bot,z-.22),at(l,bot,z-1.7),reveal);k.quad(at(l,bot,z-1.7),at(r,bot,z-.22),at(r,top,z-.22),at(l,top,z-1.7),glass);
    for(const yy of [bot,top])k.quad(at(l,yy,z-1.68),at(r,yy,z-.20),at(r,yy+.055,z-.20),at(l,yy+.055,z-1.68),joints);
   }else{
    const outer=new T.Shape([new T.Vector2(-pw/2+.013,-pitch/2+.013),new T.Vector2(pw/2-.013,-pitch/2+.013),new T.Vector2(pw/2-.013,pitch/2-.013),new T.Vector2(-pw/2+.013,pitch/2-.013)]),hole=new T.Path();
    const radius=kind==='jardine'?.94:0,wx=pw*.36,wy=pitch*.25,cr=.26;
    if(radius)hole.absarc(0,0,radius,0,Math.PI*2,true);else{hole.moveTo(-wx+cr,-wy);hole.lineTo(wx-cr,-wy);hole.quadraticCurveTo(wx,-wy,wx,-wy+cr);hole.lineTo(wx,wy-cr);hole.quadraticCurveTo(wx,wy,wx-cr,wy);hole.lineTo(-wx+cr,wy);hole.quadraticCurveTo(-wx,wy,-wx,wy-cr);hole.lineTo(-wx,-wy+cr);hole.quadraticCurveTo(-wx,-wy,-wx+cr,-wy);}
    outer.holes.push(hole);transform(new T.ExtrudeGeometry(outer,{depth:.23,bevelEnabled:false,curveSegments:12}),u,y,face.z-.23,wall);
    const points=hole.getPoints(12),inside=new T.Shape(points);transform(new T.ShapeGeometry(inside,5),u,y,face.z-.26,glass);
    for(let j=0;j<points.length-1;j++){const a=points[j],q=points[j+1];k.quad(at(u+a.x,y+a.y,face.z),at(u+q.x,y+q.y,face.z),at(u+q.x,y+q.y,face.z-.25),at(u+a.x,y+a.y,face.z-.25),reveal);}
   }windows++;
  }
  if(kind==='murray'){
   const count=Math.max(2,Math.round(face.len/6.3)),bw=face.len/count,archR=bw*.40,archY=podium-archR-1.5;
   for(let i=0;i<count;i++){const u=-face.len/2+(i+.5)*bw,shape=new T.Shape();shape.moveTo(-bw/2,0);shape.lineTo(-archR,0);shape.lineTo(-archR,archY);shape.absarc(0,archY,archR,Math.PI,0,true);shape.lineTo(archR,0);shape.lineTo(bw/2,0);shape.lineTo(bw/2,podium);shape.lineTo(-bw/2,podium);shape.closePath();transform(new T.ExtrudeGeometry(shape,{depth:1.3,bevelEnabled:false,curveSegments:12}),u,0,face.z-1.3,wall);}
   for(const level of [3.5,7.4]){const g=new T.BoxGeometry(face.len,.9,1.0);g.translate(0,level,face.z-1.5);g.rotateY(face.a);k.put(g,wall);}
   k.quad(at(-face.len/2,1,face.z-2),at(face.len/2,1,face.z-2),at(face.len/2,podium,face.z-2),at(-face.len/2,podium,face.z-2),glass);
  }else{ k.quad(at(-face.len/2,0,face.z-1.5),at(face.len/2,0,face.z-1.5),at(face.len/2,podium,face.z-1.5),at(-face.len/2,podium,face.z-1.5),glass);for(let u=-face.len/2+2;u<face.len/2;u+=7){const p=at(u,0,face.z-.6);k.cylinder(p[0],0,p[2],kind==='stjohn'?.62:.52,podium,chrome);}}
 }
 k.box(0,h-1,0,w,1,d,wall);k.box(0,podium-.3,0,w,.3,d,reveal);
 const root=k.finish(kind+'_photo_rebuilt');root.rotation.y=f.yaw;root.position.set(f.cx*Math.cos(f.yaw)+f.cz*Math.sin(f.yaw),0,-f.cx*Math.sin(f.yaw)+f.cz*Math.cos(f.yaw));root.userData={windows,realRecessDepth:kind==='murray'?1.7:.26,sourceBuildingId:b.id,detailBasis:'Official footprint and height, supplied photographs; facade module proportions estimated'};const wrapper=new T.Group();wrapper.add(root);wrapper.userData={...root.userData};return wrapper;
}

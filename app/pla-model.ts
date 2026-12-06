import * as T from 'three';
import type {Building} from './city-model';
import {photoBuildingFrame} from './central-photo-buildings';
import {PhotoGeometry,type Point} from './photo-geometry';
/** Public exterior only, anchored to the supplied surveyed tower footprint. */
export function buildPlaTower(b:Building){const k=new PhotoGeometry(),f=photoBuildingFrame(b),w=f.w,d=f.d,h=b.h;
 const stone=new T.MeshStandardMaterial({name:'PLA_ivory_precast_concrete',color:0xd2cbbb,roughness:.82}),glass=new T.MeshPhysicalMaterial({name:'PLA_recessed_Photo_Glass',color:0x41585f,metalness:.43,roughness:.18,side:T.DoubleSide}),shadow=new T.MeshStandardMaterial({name:'PLA_deep_vertical_recess',color:0x2e3738,roughness:.8}),metal=new T.MeshStandardMaterial({name:'PLA_roof_metal',color:0x777e7b,metalness:.65,roughness:.42});
 glass.userData.architecturalPaneGrid=true;glass.userData.officeWindowFinish='neutral';
 k.box(0,-b.b+4,0,w*.48,b.b-14,d*.48,stone);
 const low=-11,lowerW=w*.53,lowerD=d*.53,upper=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],lower=[[-lowerW/2,-lowerD/2],[lowerW/2,-lowerD/2],[lowerW/2,lowerD/2],[-lowerW/2,lowerD/2]];
 for(let i=0;i<4;i++){const j=(i+1)%4;k.quad([lower[i][0],low,lower[i][1]],[upper[i][0],0,upper[i][1]],[upper[j][0],0,upper[j][1]],[lower[j][0],low,lower[j][1]],stone);}
 k.box(0,0,0,w,2.7,d,stone);k.box(0,h-2,0,w,2,d,stone);
 for(let side=0;side<4;side++){const a=side*Math.PI/2,len=side%2?d:w,z=(side%2?w:d)/2,c=Math.cos(a),s=Math.sin(a),at=(x:number,y:number,v:number):Point=>[x*c+v*s,y,-x*s+v*c];const cols=Math.round(len/1.7),pitch=len/cols,levels=23,fp=(h-6)/levels;
  const phase=side*64,rows=(h-2-2.7)/fp;
  k.quad(at(-len/2,2.7,z-.6),at(-len/2,h-2,z-.6),at(len/2,h-2,z-.6),at(len/2,2.7,z-.6),glass,[[phase,0],[phase,rows],[phase+cols,rows],[phase+cols,0]]);
  for(let col=0;col<=cols;col++){const x=-len/2+col*pitch;const g=new T.BoxGeometry(.26,h-2.7,.75);g.translate(x,(h+2.7)/2,z-.2);g.rotateY(a);k.put(g,stone);}
  for(let j=0;j<levels;j++){const y=2.7+j*fp,g=new T.BoxGeometry(len,.45,.65);g.translate(0,y,z-.25);g.rotateY(a);k.put(g,stone);for(let col=0;col<cols;col++){const x=-len/2+(col+.5)*pitch;k.quad(at(x-.52,y+.48,z-.4),at(x-.52,y+1,z-.4),at(x+.52,y+1,z-.4),at(x+.52,y+.48,z-.4),shadow);}}
 }
 k.box(0,h,0,8,1.8,8,stone);for(const x of [-2,2])for(const z of [-2,2])k.cylinder(x,h+1.8,z,.18,4.6,metal);k.box(0,h+5.4,0,5,.3,5,metal);k.cylinder(0,h+5.7,0,.12,3.3,metal);
 const tower=k.finish('PLA_wineglass_tower_photo_reconstruction');tower.rotation.y=f.yaw;tower.position.set(f.cx*Math.cos(f.yaw)+f.cz*Math.sin(f.yaw),0,-f.cx*Math.sin(f.yaw)+f.cz*Math.cos(f.yaw));const root=new T.Group();root.add(tower);root.userData={sourceBuildingId:b.id,source:'https://www.tourism.gov.hk/symphony/english/participating/participating_hk_12.html',detailBasis:'Public exterior photograph; 3D funnel, narrow stem, recessed fins and roof observation crown; dimensions partly estimated'};return root;}

export function buildPlaPodium(b:Building){const k=new PhotoGeometry(),ring=b.r[0][0].map(([x,z])=>[x-b.x,z-b.z] as [number,number]);if(ring.slice(0,-1).reduce((sum,p,i)=>sum+p[0]*ring[i+1][1]-ring[i+1][0]*p[1],0)<0)ring.reverse();const white=new T.MeshStandardMaterial({name:'PLA_podium_white_concrete',color:0xd8d4c4,roughness:.83}),glass=new T.MeshPhysicalMaterial({name:'PLA_podium_recessed_glass',color:0x455a60,metalness:.4,roughness:.2}),trim=new T.MeshStandardMaterial({name:'PLA_podium_fascia_shadow',color:0x858d88,roughness:.66});
 glass.userData.architecturalPaneGrid=true;glass.userData.officeWindowFinish='neutral';
 const inset=ring.map(([x,z])=>[x*.94,z*.92] as [number,number]);k.prism(inset,0,b.h,white);
 for(let y=3.2;y<b.h-1;y+=4.2){for(let i=0;i<ring.length-1;i++){const a=ring[i],q=ring[i+1],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);if(len<.1)continue;k.facade([a[0]*.965,a[1]*.97],[q[0]*.965,q[1]*.97],y,2.3,glass,trim,2.3,Math.round((y-3.2)/4.2));const n=Math.max(1,Math.floor(len/5));for(let c=0;c<n;c++){const t=(c+.5)/n;k.box(a[0]+dx*t,y-.9,a[1]+dz*t,.4,4.2,.4,white);}}k.prism(ring,y-.65,.55,white);}
 k.prism(ring,b.h-.55,.55,white);const root=k.finish('PLA_public_low_podium_horizontal_balconies');root.userData.sourceBuildingId=b.id;return root;}

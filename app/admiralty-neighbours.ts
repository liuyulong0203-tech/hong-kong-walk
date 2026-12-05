import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Building} from './city-model';

/** Street-photo elevations on the existing surveyed footprint and base height.
 * Window pitch, cornice depth and cladding proportions are photo estimates. */
export function buildAdmiraltyNeighbour(b:Building){
 const root=new T.Group();root.name=b.en;
 const lippo=b.kind==='lippo-base';
 const kind=b.kind!,podium=kind.endsWith('-base'),pacific=kind.startsWith('pacific'),conrad=kind.startsWith('conrad'),united=kind.startsWith('united');
 const glass=new T.MeshPhysicalMaterial({name:`${kind}_Photo_Glass`,color:lippo?0x537a92:conrad?0x91a9ad:pacific?0x346b70:united?0x9caa99:0x64858b,metalness:.56,roughness:.13,clearcoat:.78,clearcoatRoughness:.07,envMapIntensity:1.05});
 glass.userData.architecturalPaneGrid=true;
 const frame=new T.MeshStandardMaterial({name:`${kind}_metal_frames`,color:united?0xb9b9a3:0x35494b,metalness:.66,roughness:.33});
 const trim=new T.MeshStandardMaterial({name:`${kind}_light_cladding`,color:lippo?0x85949d:conrad?0xd4d4ca:pacific?0xbfcac7:0xc0c2b4,metalness:conrad?.16:.46,roughness:.44});
 const shadow=new T.MeshStandardMaterial({name:`${kind}_recess_and_crown`,color:0x253334,metalness:.35,roughness:.49});
 const roof=new T.MeshStandardMaterial({name:`${kind}_roof`,color:0x8a9390,roughness:.87});
 const bins=new Map<T.Material,T.BufferGeometry[]>();
 function add(g:T.BufferGeometry,m:T.Material){const list=bins.get(m)||[];list.push(g);bins.set(m,list);}
 function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material,angle=0){const g=new T.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y,z);add(g,m);}
 for(const polygon of b.r){
  let ring=polygon[0].map(p=>[p[0]-b.x,p[1]-b.z]);if(Math.hypot(ring[0][0]-ring.at(-1)![0],ring[0][1]-ring.at(-1)![1])<.01)ring.pop();
  if(ring.reduce((sum,a,i)=>{const c=ring[(i+1)%ring.length];return sum+a[0]*c[1]-c[0]*a[1];},0)<0)ring=ring.reverse();
  const cap=podium?.55:conrad?3.6:pacific?2.6:united?3.2:2.5,top=b.h-cap;
  const floors=Math.max(1,Math.round(top/(podium?3.6:conrad?3.0:pacific?3.5:3.3))),pitch=top/floors;
  const longEdge=Math.max(...ring.map((a,i)=>Math.hypot(a[0]-ring[(i+1)%ring.length][0],a[1]-ring[(i+1)%ring.length][1])));
  for(let i=0;i<ring.length;i++){
   const a=ring[i],c=ring[(i+1)%ring.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len,angle=-Math.atan2(dz,dx);
   const strip=(y:number,h:number,d:number,m:T.Material,out=.02)=>box(len+.012,h,d,(a[0]+c[0])/2+nx*out,y,(a[1]+c[1])/2+nz*out,m,angle);
   const post=(u:number,y:number,h:number,w:number,d:number,m:T.Material,out=.12)=>box(w,h,d,a[0]+dx*u+nx*out,y,a[1]+dz*u+nz*out,m,angle);
   const bays=Math.max(1,Math.round(len/(conrad?1.55:1.32)));
   // The two broad faces of this thin box use the same local grid as the
   // physical posts and floor ribbons. Native box UVs would make one giant pane.
   const glazing=new T.BoxGeometry(len+.012,top,.08),uv=glazing.getAttribute('uv'),position=glazing.getAttribute('position');
   for(let v=0;v<uv.count;v++)uv.setXY(v,(position.getX(v)/len+.5)*bays+i*100,(position.getY(v)/top+.5)*floors);
   glazing.rotateY(angle);glazing.translate((a[0]+c[0])/2-nx*.045,top/2,(a[1]+c[1])/2-nz*.045);add(glazing,glass);
   for(let j=0;j<=bays;j++)post(j/bays,top/2,top,conrad&&j%5===0?.32:.055,.14,conrad?trim:frame);
   for(let j=0;j<=floors;j++){
    const y=j*pitch;
    // Pacific's stair-stepped ends carry the prominent white floor ribbons.
    const whiteBand=conrad||pacific&&len<longEdge*.8||podium;
    strip(y,whiteBand?(conrad?.66:podium?(lippo?.18:.46):.72):.075,whiteBand?(lippo?.19:.42):.13,whiteBand?trim:frame,whiteBand?.12:.07);
    if(!podium&&j<floors)strip(y+pitch*.62,.038,.11,frame,.06);
   }
   if(!podium&&!conrad&&!pacific){const yy=top*(united?.58:.61);strip(yy,united?1.9:2.1,.14,shadow);}
   strip(b.h-cap/2,cap,.35,conrad||united?trim:shadow,.05);
   strip(b.h-.06,.12,.56,trim,.1);
   if(united){post(0,b.h/2,b.h,.30,.38,trim,.18);post(1,b.h/2,b.h,.30,.38,trim,.18);if(len>20){post(.07,top/2,top,.25,.24,trim);post(.93,top/2,top,.25,.24,trim);}}
   if(podium&&len>14){for(let j=1;j<Math.floor(len/4);j++)post(j/Math.floor(len/4),b.h/2,b.h,lippo?.16:.38,lippo?.24:.48,trim,.08);strip(3.1,.18,1.0,trim,.38);}
  }
  const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z))),g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);g.translate(0,b.h-.18,0);add(g,roof);
  if(conrad&&!podium&&typeof document!=='undefined'){
   // Lettering sits on the long north-facing curved crown, matching the reference view.
   const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d')!;ctx.fillStyle='#d4d4ca';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#575851';ctx.font='74px Georgia';ctx.textAlign='center';ctx.fillText('CONRAD',512,93);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshStandardMaterial({map,roughness:.65});const g=new T.PlaneGeometry(19,2.4);g.rotateY(Math.PI-.51);g.translate(0,b.h-1.8,-18);add(g,mat);
  }
 }
 for(const [material,list]of bins){const flat=list.map(g=>{const n=g.index?g.toNonIndexed():g.clone();g.dispose();return n;});const geometry=mergeGeometries(flat,false)!;flat.forEach(g=>g.dispose());const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);}
 root.userData.detailBasis='User street photograph, with existing CSDI footprint, tower height and podium levels';return root;
}

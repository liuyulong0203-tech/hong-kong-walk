import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Official local footprint/elevations, with facade proportions estimated from the two supplied photos. */
export function buildFairmont(){
 const root=new T.Group();root.name='Fairmont_House_detailed';
 const cx=347.4,cz=605.28,base=5.5,top=110.2-base,facadeDatum=14.8-base,soffit=17;
 const ring=[[367.7,604.4],[357,617.6],[347.4,620.6],[330.2,615.5],[338.6,587.2],[350.9,590.9]].map(([x,z])=>new T.Vector3(x-cx,0,z-cz));
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Fairmont',color:0x7596aa,roughness:.065,metalness:.69,clearcoat:1,clearcoatRoughness:.055,side:T.DoubleSide});
 glass.userData.architecturalPaneGrid=true;
 const trim=new T.MeshStandardMaterial({name:'Fairmont_bronze_black_mullions',color:0x202d32,metalness:.7,roughness:.32});
 const band=new T.MeshStandardMaterial({name:'Fairmont_dark_mechanical_band',color:0x101c23,metalness:.4,roughness:.45});
 const stone=new T.MeshStandardMaterial({name:'Fairmont_entrance_granite',color:0xbdbbb0,roughness:.75});
 const silver=new T.MeshStandardMaterial({name:'Fairmont_silver_column_cladding',color:0xc5cdcc,metalness:.6,roughness:.28});
 const lobby=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Fairmont_lobby',color:0x324e59,roughness:.12,metalness:.35,side:T.DoubleSide});
 function add(g:T.BufferGeometry,m:T.Material,name:string){const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;root.add(o);return o;}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string){const o=add(new T.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;}
 function side(a:T.Vector3,b:T.Vector3,y:number,h:number,depth:number,m:T.Material,inset=0){const d=b.clone().sub(a),p=a.clone().add(b).multiplyScalar(.5),nx=d.z/d.length(),nz=-d.x/d.length();const o=box(p.x+nx*inset,y,p.z+nz*inset,d.length(),h,depth,m,'Fairmont_curtain_wall');o.rotation.y=-Math.atan2(d.z,d.x);return o;}
 // Raise the colonnade to the user's marked datum without compressing the tower's storeys.
 const floor=(top-facadeDatum)/28,bandY=facadeDatum+floor*18.5;
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],len=a.distanceTo(b),bays=Math.max(4,Math.round(len/1.3));
  const curtain=side(a,b,(soffit+top)/2,top-soffit,.10,glass),uv=curtain.geometry.getAttribute('uv'),position=curtain.geometry.getAttribute('position');
  for(let v=0;v<uv.count;v++)uv.setXY(v,(position.getX(v)/len+.5)*bays+i*100,(position.getY(v)+(soffit+top)/2-facadeDatum)/floor);
  side(a,b,bandY,2.9,.20,band,.07);side(a,b,top-.65,1.3,.21,band,.07);
  for(let j=0;j<=28;j++){const y=facadeDatum+j*floor;if(y>soffit)side(a,b,y,.075,.24,trim,.08);}
  for(let j=0;j<28;j++){const y=facadeDatum+(j+.52)*floor;if(y>soffit)side(a,b,y,.034,.17,trim,.07);}
  for(let j=0;j<=bays;j++){const p=a.clone().lerp(b,j/bays),m=box(p.x,(soffit+top)/2,p.z,.045,top-soffit,.21,trim,'Fairmont_vertical_mullion');m.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);}
  // Recessed ground-level lobby, with a clear colonnade below the mirror-glass volume.
  const aa=a.clone().multiplyScalar(.74),bb=b.clone().multiplyScalar(.74),lobbyBottom=facadeDatum*.01,lobbyTop=soffit-facadeDatum*.11;
  side(aa,bb,(lobbyBottom+lobbyTop)/2,lobbyTop-lobbyBottom,.14,lobby);
  for(let j=0;j<Math.max(1,Math.round(len/8.5));j++){const p=a.clone().lerp(b,(j+.12)/Math.max(1,Math.round(len/8.5))).multiplyScalar(.90),col=add(new T.CylinderGeometry(.57,.67,soffit,16),silver,'Fairmont_upright_column');col.position.set(p.x,soffit/2,p.z);}
  side(a,b,soffit-.1,.20,1.1,trim,-.5);
 }
 const shape=new T.Shape(ring.map(p=>new T.Vector2(p.x,-p.z)));
 for(const y of [soffit-.22,top-1.5]){const slab=add(new T.ShapeGeometry(shape),stone,'Fairmont_floor_slab');slab.rotation.x=-Math.PI/2;slab.position.y=y;slab.material.side=T.DoubleSide;}
 // Entrance faces Cotton Tree Drive, with the stone canopy and bilingual name in the photo.
 const a=ring[3],b=ring[4],p=a.clone().lerp(b,.5),d=b.clone().sub(a).normalize(),n=new T.Vector3(d.z,0,-d.x),door=p.clone().multiplyScalar(.76);
 const canopy=box(p.x-n.x*.35,3.45,p.z-n.z*.35,9,.52,3.4,stone,'Fairmont_stone_entrance_canopy');canopy.rotation.y=-Math.atan2(d.z,d.x);
 const sign=box(p.x+n.x*1.37,3.48,p.z+n.z*1.37,8.4,.40,.025,stone,'Fairmont_bilingual_entrance_sign');sign.rotation.y=canopy.rotation.y;
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=1024;c.height=90;const ctx=c.getContext('2d')!;ctx.fillStyle='#bdbbb0';ctx.fillRect(0,0,1024,90);ctx.fillStyle='#343b3c';ctx.font='38px Arial';ctx.textAlign='center';ctx.fillText('東昌大廈  Fairmont House',512,59);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;sign.material=new T.MeshStandardMaterial({map,roughness:.7});}
 for(const off of [-2,0,2]){const q=door.clone().addScaledVector(d,off);const jamb=box(q.x,1.6,q.z,.08,3.2,.13,silver,'Fairmont_entrance_door_frame');jamb.rotation.y=canopy.rotation.y;}
 // Recessed roof plant, vents and condenser fans, kept behind the dark parapet.
 box(0,top-.6,0,9,1.8,7,stone,'Fairmont_roof_plant_room');
 for(const x of [-9,8])for(const z of [-6,0,6]){box(x,top-1,z,2.5,.85,2.3,silver,'Fairmont_roof_condenser');const fan=add(new T.CylinderGeometry(.73,.73,.08,16),band,'Fairmont_roof_fan');fan.position.set(x,top-.52,z);}
 root.userData.sources=['https://www.khiholdings.com/property_investment/fairmonthouse/','Hong Kong CSDI footprint records 169953 and 236585','User-supplied street photographs'];root.userData.basis='Official footprint/tower elevation; original office floor datums retained above a 17 m colonnade raised to the user markup.';
 root.userData.colonnade={baseElevation:base,height:soffit,ceilingElevation:base+soffit-.22,facadeStartElevation:base+soffit,previousHeight:facadeDatum,towerTopElevation:base+top};
 root.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();for(const o of [...root.children]){if(!(o instanceof T.Mesh)||Array.isArray(o.material))continue;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const list=bins.get(o.material)||[];list.push(g);bins.set(o.material,list);o.geometry.dispose();root.remove(o);}for(const [m,list]of bins){const g=mergeGeometries(list,false);list.forEach(g=>g.dispose());if(g)add(g,m,m.name);}
 return root;
}

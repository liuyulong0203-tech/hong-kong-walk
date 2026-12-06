import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type FarEastFinanceParameters={height:number;width:number;depth:number;podiumHeight:number;officeFloors:number};
export const farEastFinanceDefaults:FarEastFinanceParameters={height:176.1,width:38.31,depth:23.65,podiumHeight:14.7,officeFloors:45};
export const FAR_EAST_FINANCE={x:482.47,z:593.22,base:5.2,yaw:-0.6837093116343724,towerId:170200,podiumId:184651};
type Point=[number,number];
type Vec=[number,number,number];
/** Podium record 184651 expressed in the tower's local axes, retaining all street setbacks. */
const podiumOutline:Point[]=[[-31.025,-3.77],[-19.092,-3.69],[-19.118,-11.795],[-8.528,-11.781],[-8.523,-14.623],[-.291,-14.494],[-.334,-21.038],[18.987,-20.914],[19.053,-18.775],[20.115,-18.738],[20.19,-20.862],[24.172,-20.883],[24.097,-18.758],[25.301,-18.706],[25.312,-20.908],[53.723,-20.71],[53.766,-14.167],[56.046,-14.218],[57.611,15.723],[25.499,15.574],[25.562,12.168],[24.063,12.229],[24.014,15.493],[20.172,15.528],[20.124,11.827],[17.781,11.801],[17.689,15.487],[-18.391,15.218],[-18.328,11.812],[-20.53,11.801],[-20.593,15.206],[-31.168,15.051]];

/** Photo-guided exterior: gold mirror curtain wall, two dark belts, low glazed podium.
 * The complete asset is statically batched by material; there are no per-frame updates. */
export function buildFarEastFinance(input:Partial<FarEastFinanceParameters>={}){
 const p={...farEastFinanceDefaults,...input};
 for(const n of Object.values(p))if(!Number.isFinite(n)||n<=0)throw Error('Invalid Far East Finance Centre dimensions');
 const root=new T.Group();root.name='Far_East_Finance_Centre_detailed';
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_FarEast_Gold',color:0xd8bf85,metalness:.68,roughness:.15,clearcoat:.78,clearcoatRoughness:.085,envMapIntensity:1.22,side:T.DoubleSide});
 glass.userData.officeWindowFinish='bronze';
 const lobbyGlass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_FarEast_Storefront',color:0x4a5147,metalness:.4,roughness:.14,clearcoat:.6,envMapIntensity:1.1,side:T.DoubleSide});
 const gold=new T.MeshStandardMaterial({name:'FarEast_bronze_champagne_frames',color:0x9e8961,metalness:.73,roughness:.32});
 const dark=new T.MeshStandardMaterial({name:'FarEast_charcoal_mullions_and_belts',color:0x292a25,metalness:.48,roughness:.43});
 const silver=new T.MeshStandardMaterial({name:'FarEast_light_bronze_podium_frames',color:0xbeb49a,metalness:.65,roughness:.3});
 const stone=new T.MeshStandardMaterial({name:'FarEast_entrance_dark_stone',color:0x53554d,roughness:.77});
 const roofMat=new T.MeshStandardMaterial({name:'FarEast_roof_service_deck',color:0x6d7068,roughness:.85,side:T.DoubleSide});
 const bins=new Map<T.Material,T.BufferGeometry[]>();
 const counts:Record<string,number>={};
 function add(g:T.BufferGeometry,m:T.Material,name:string,pos?:Vec,rot=0){
  if(rot)g.rotateY(rot);if(pos)g.translate(...pos);
  if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  const list=bins.get(m)||[];list.push(g);bins.set(m,list);counts[name]=(counts[name]||0)+1;
 }
 function box(name:string,size:Vec,pos:Vec,m:T.Material,rot=0){add(new T.BoxGeometry(...size),m,name,pos,rot);}
 // Office UVs count real bays and storeys, including across the two gaps for plant floors.
 function side(name:string,a:Point,b:Point,y:number,h:number,thickness:number,m:T.Material,outset=0,grid?:{bays:number;start:number;rows:number;face:number}){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const g=new T.BoxGeometry(len,h,thickness);
  if(grid){
   const pos=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<pos.count;i++)uv.setXY(i,grid.face*64+(pos.getX(i)/len+.5)*grid.bays,grid.start+(pos.getY(i)/h+.5)*grid.rows);
  }
  add(g,m,name,[(a[0]+b[0])/2+nx*outset,y,(a[1]+b[1])/2+nz*outset],-Math.atan2(dz,dx));
 }
 function slab(name:string,ring:Point[],y:number,m:T.Material){const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z))),g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);add(g,m,name,[0,y,0]);}
 const hw=p.width/2,hd=p.depth/2,tower:Point[]=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]];
 const shaftBottom=p.podiumHeight,roofY=p.height-2.6,pitch=(roofY-shaftBottom)/p.officeFloors;
 // Belt heights follow the supplied elevation: lower ~36%, upper ~79% of the shaft.
 const belts=[{y:shaftBottom+(roofY-shaftBottom)*.36,h:2.2},{y:shaftBottom+(roofY-shaftBottom)*.79,h:1.95}];
 for(let i=0;i<4;i++){
  const a=tower[i],b=tower[(i+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const cuts=[shaftBottom,...belts.flatMap(q=>[q.y-q.h/2,q.y+q.h/2]),roofY];
  const bays=Math.round(len/1.37);
  for(let j=0;j<cuts.length;j+=2){
   const bottom=cuts[j],h=cuts[j+1]-bottom;
   side('Continuous_gold_glass',a,b,bottom+h/2,h,.09,glass,-.045,{bays,start:(bottom-shaftBottom)/pitch,rows:h/pitch,face:i});
  }
  // True narrow mullions read correctly close up without modelling every glass pane.
  for(let j=0;j<=bays;j++){
   const t=j/bays,x=a[0]+dx*t,z=a[1]+dz*t;
   box('Fine_vertical_mullion',[.052,roofY-shaftBottom,.14],[x+nx*.055,(roofY+shaftBottom)/2,z+nz*.055],dark,-Math.atan2(dz,dx));
  }
  for(let floor=0;floor<=p.officeFloors;floor++){
   const y=shaftBottom+floor*pitch;
   if(belts.some(q=>Math.abs(y-q.y)<q.h/2+.08))continue;
   side('Floor_transom',a,b,y,.066,.15,dark,.055);
   if(floor<p.officeFloors)side('Secondary_transom',a,b,y+pitch*.72,.029,.12,gold,.056);
  }
  for(const q of belts){
   side('Recessed_dark_mechanical_belt',a,b,q.y,q.h,.12,dark,-.12);
   side('Belt_lower_gold_edge',a,b,q.y-q.h/2,.08,.2,gold,.01);
   side('Belt_upper_gold_edge',a,b,q.y+q.h/2,.08,.2,gold,.01);
   for(let y=q.y-q.h/2+.2;y<q.y+q.h/2;y+=.30)side('Belt_louvre',a,b,y,.065,.10,gold,-.042);
  }
  side('Continuous_projecting_bronze_crown',a,b,p.height-1.3,2.6,.65,dark,.12);
  side('Crown_lower_shadow_reveal',a,b,p.height-2.6,.18,.38,dark,.20);
  side('Crown_champagne_upper_rim',a,b,p.height-.10,.20,.84,gold,.20);
  for(let j=0;j<Math.ceil(len/.48);j++){const t=(j+.5)/Math.ceil(len/.48);box('Crown_vertical_bronze_fins',[.045,2.22,.16],[a[0]+dx*t+nx*.49,p.height-1.31,a[1]+dz*t+nz*.49],gold,-Math.atan2(dz,dx));}
 }
 // The end-core does not receive a contrasting opaque cladding: the architect describes
 // gold-coated glass on all four sides, including the core facade.
 for(const [x,z]of tower)box('Corner_gold_cover',[.16,roofY-shaftBottom,.16],[x,(roofY+shaftBottom)/2,z],gold);
 slab('Flat_roof',tower,p.height-1.05,roofMat);
 box('Recessed_roof_plant',[12,.7,7],[0,p.height-.70,1.8],roofMat);
 for(const x of [-10,-5,5,10])box('Roof_service_grille',[2.5,.18,2.5],[x,p.height-.82,-4],dark);

 // Official irregular low podium. Everything stays inside the recorded footprint.
 slab('Podium_roof',podiumOutline,p.podiumHeight-.10,roofMat);
 const lower=5.45,top=p.podiumHeight;
 for(let i=0;i<podiumOutline.length;i++){
  const a=podiumOutline[i],b=podiumOutline[(i+1)%podiumOutline.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const bays=Math.max(1,Math.round(len/2.55));
  side('Podium_gold_upper_glass',a,b,(lower+top)/2,top-lower,.12,glass,-.08,{bays,start:0,rows:2,face:i+4});
  side('Shopfront_dark_glass',a,b,(.5+lower)/2,lower-.5,.12,lobbyGlass,-.13);
  side('Shopfront_base',a,b,.25,.5,.16,stone,-.04);
  side('Podium_roof_coping',a,b,top-.04,.14,.22,silver);
  for(const y of [lower,lower+(top-lower)*.47])side('Podium_floor_transom',a,b,y,.12,.20,silver,.012);
  for(let j=0;j<=bays;j++){
   const t=j/bays;
   box('Podium_tall_mullion',[.095,top-.42,.20],[a[0]+dx*t+nx*.03,(top+.42)/2,a[1]+dz*t+nz*.03],silver,-Math.atan2(dz,dx));
  }
  if(len>10)for(let j=1;j<bays;j++){
   const t=j/bays;
   box('Storefront_pier',[.21,lower,.38],[a[0]+dx*t-nx*.02,lower/2,a[1]+dz*t-nz*.02],stone,-Math.atan2(dz,dx));
  }
 }
 // Main bilingual name, parapet cornice, recessed glazed entrance, and slim canopy
 // placed on the north-west-facing Harcourt/Cotton Tree approach seen in the photo.
 const signA:Point=[-18.2,-11.78],signB:Point=[-8.7,-11.78];
 side('Recessed_main_door',signA,signB,2.1,3.8,.16,lobbyGlass,-.55);
 side('Main_door_header',signA,signB,4.15,.24,.42,stone,-.15);
 box('Entrance_canopy',[9.8,.18,1.15],[-13.5,4.55,-11.28],silver);
 for(const x of [-17.4,-13.5,-9.6])box('Door_frame',[.075,3.8,.14],[x,2.1,-11.24],silver);
 for(const x of [-15.65,-11.75])box('Door_pull',[.045,.9,.13],[x,1.85,-11.36],silver);
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=2048;c.height=128;const ctx=c.getContext('2d')!;
  ctx.fillStyle='#454943';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#f0e4c7';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='50px Arial, "Microsoft YaHei", sans-serif';ctx.fillText('遠東金融中心   FAR EAST FINANCE CENTRE',1024,65);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const signMat=new T.MeshStandardMaterial({name:'FarEast_bilingual_name_sign',map,roughness:.64});
  // North frontage long enough for readable lettering while remaining on the podium.
  const g=new T.PlaneGeometry(24,1.5);g.rotateY(Math.PI-Math.atan2(.198,28.411));add(g,signMat,'Bilingual_name_sign',[39.52,4.7,-20.965]);
 }
 for(const [material,geometries]of bins){
  const nonindexed=geometries.map(g=>{const n=g.index?g.toNonIndexed():g.clone();g.dispose();return n;});
  const geometry=mergeGeometries(nonindexed,false)!;nonindexed.forEach(g=>g.dispose());geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,material);mesh.name=material.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 }
 root.userData={parameters:p,sourceBuildingIds:[170200,184651],verified:{architecturalHeight:176.1,floors:48,completion:1982,heightSource:'https://www.skyscrapercenter.com/building/far-east-finance-centre/2477',architectSource:'https://www.wongouyang.com/projects/far-east-finance-centre/',footprints:'Hong Kong CSDI records 170200 and 184651'},estimated:['Mechanical belt elevations and thicknesses','Window grid bay counts and exact floor divisions','Entrance joinery and sign placement'],components:counts,scope:'Original photo-guided exterior reconstruction; footprint aligned to city data, not a measured BIM model'};
 return root;
}

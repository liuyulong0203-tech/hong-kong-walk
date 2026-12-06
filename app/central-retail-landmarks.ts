import * as T from 'three';
import type {Building} from './city-model';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

/** Reference photograph at Chater Road: Prince's Building and the low covered
 * station entrance beside Mandarin Oriental. IDs are the existing survey rows;
 * neither the Court-side entrances nor the neighbouring hotel are replaced. */
export const PRINCE_CHANEL={id:4446,x:-14.1,z:462.42,base:3.7,yaw:-Math.atan2(14.1,49.9),width:Math.hypot(49.9,14.1),depth:Math.hypot(19.1,67.8),height:80.4,podiumHeight:18.8};
export const STATUE_SQUARE_MTR={id:99624,x:45.17,z:392.58,base:4,yaw:-.278,height:3.75};
const M=STATUE_SQUARE_MTR,mc=Math.cos(M.yaw),ms=Math.sin(M.yaw);
const entranceRing:Ring=[[-9.7824,-15.0741],[-9.8075,-23.1784],[6.9368,-23.1734],[6.9498,24.9715],[-6.1818,24.8714],[-6.2385,-15.0456]];
const columns:[number,number][]=[];
for(const v of [-20.5,-10,0,10,23.7])for(const u of [-5.72,.25,6.35])columns.push([u,v]);
function contains(u:number,v:number){let inside=false;for(let i=0,j=entranceRing.length-1;i<entranceRing.length;j=i++){const a=entranceRing[i],b=entranceRing[j];if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export function statueSquareMtrWorld(u:number,v:number):[number,number]{return[M.x+u*mc+v*ms,M.z-u*ms+v*mc];}
export function statueSquareMtrLocal(x:number,z:number){const dx=x-M.x,dz=z-M.z;return{u:dx*mc-dz*ms,v:dx*ms+dz*mc};}
/** Ground-level covered hall only. No fictional underground route is exposed. */
export function statueSquareMtrHeight(x:number,z:number,reference:number){const{u,v}=statueSquareMtrLocal(x,z);if(contains(u,v)&&reference<M.base+2.5&&reference>M.base-1.5)return M.base+.035;}
export function statueSquareMtrBlocked(x:number,z:number,y:number){
 const{u,v}=statueSquareMtrLocal(x,z),h=y-M.base;if(h<-.15||h>M.height+.05||!contains(u,v))return false;
 if(h>=3.28)return true;
 if(v< -22.68||u< -5.97&&v> -15.2)return true;
 if(columns.some(([a,b])=>Math.hypot(u-a,v-b)<.31))return true;
 // The far station portal and shallow equipment rooms are physically closed.
 return v< -17.9&&u> -5.2&&u<5.9;
}
/** Return before the old survey footprint collision. Undefined outside this
 * exact L-shaped row lets all neighbouring buildings keep their collisions. */
export function statueSquareMtrClear(x:number,z:number,y:number):boolean|undefined{
 const{u,v}=statueSquareMtrLocal(x,z);if(!contains(u,v))return;
 if(statueSquareMtrBlocked(x,z,y))return false;
 if(y>=M.base-.1&&y<M.base+3.28)return true;
}

function tag(root:T.Group,id:number){
 root.userData.cityBuilding=true;root.userData.sourceBuildingId=id;root.userData.photoReconstruction=true;
 root.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.attributes.position.count).fill(id),1));}});
 return root;
}
function label(text:string,width:number,height:number,color:string,background:string){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.fillStyle=background;ctx.fillRect(0,0,1024,128);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 76px Arial, "Microsoft YaHei", sans-serif';ctx.fillText(text,512,67,980);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshStandardMaterial({name:'Street_reference_sign_'+text,map:texture,roughness:.7,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.025});material.userData.nightLighting=false;
 return new T.Mesh(new T.PlaneGeometry(width,height),material);
}
type NightMaterial={material:T.MeshStandardMaterial;day:number;night:number};
function lit(list:NightMaterial[],material:T.MeshStandardMaterial,day:number,night:number){material.userData.nightLighting=false;material.emissiveIntensity=day;list.push({material,day,night});return material;}

export function buildPrinceChanel(b:Building,env?:T.Texture,night:NightMaterial[]=[]){
 const p=PRINCE_CHANEL,g=new PhotoGeometry(),w=p.width,d=p.depth,h=b.h,top=p.podiumHeight;
 const white=new T.MeshStandardMaterial({name:'Prince_Chanel_warm_white_porcelain',color:0xe2e2dc,roughness:.77});
 const towerStone=new T.MeshStandardMaterial({name:'Prince_original_pale_window_grid',color:0xc8c6bb,roughness:.83});
 const black=new T.MeshStandardMaterial({name:'Prince_Chanel_black_folded_frame',color:0x171d1f,metalness:.26,roughness:.49});
 const joints=new T.MeshStandardMaterial({name:'Prince_Chanel_fine_panel_joints',color:0xaeb3af,roughness:.88});
 const officeGlass=new T.MeshPhysicalMaterial({name:'Prince_upper_office_glass',color:0x46585a,metalness:.15,roughness:.27,envMap:env??null,envMapIntensity:.38});officeGlass.userData.architecturalPaneGrid=true;officeGlass.userData.officeWindowFinish='neutral';officeGlass.userData.preserveOptics=true;officeGlass.userData.photoGlazing=true;
 const display=lit(night,new T.MeshPhysicalMaterial({name:'Prince_Chanel_retail_glass',color:0x4f625e,metalness:.08,roughness:.15,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide,envMap:env??null,envMapIntensity:.48,emissive:0xcfc0a0}),.015,.16);display.userData.nightLighting=false;display.userData.preserveOptics=true;display.userData.photoGlazing=true;
 const warm=lit(night,new T.MeshStandardMaterial({name:'Prince_Chanel_showcase_and_soffit_lights',color:0xcdb991,emissive:0xffdfaa,roughness:.63}),.06,1.1);
 const faces=[{len:w,out:d/2,a:0},{len:d,out:w/2,a:Math.PI/2},{len:w,out:d/2,a:Math.PI},{len:d,out:w/2,a:-Math.PI/2}];
 for(let faceIndex=0;faceIndex<faces.length;faceIndex++){
  const f=faces[faceIndex],c=Math.cos(f.a),s=Math.sin(f.a),at=(u:number,y:number,z:number):Point=>[u*c+z*s,y,-u*s+z*c];
  const box=(u:number,y:number,z:number,width:number,height:number,depth:number,mat:T.Material)=>{const geo=new T.BoxGeometry(width,height,depth);geo.translate(u,y+height/2,z);geo.rotateY(f.a);g.put(geo,mat);};
  // Existing tower height and footprint, with the photograph's recessed square
  // window grid. Long continuous piers/bands keep this under 4k triangles.
  const podium=top+.3,levels=19,pitch=(h-podium-1)/levels,cols=Math.max(8,Math.round(f.len/2.5));
  const phase=faceIndex*64,rows=(h-.75-podium)/pitch;
  g.quad(at(-f.len/2,podium,f.out-.34),at(f.len/2,podium,f.out-.34),at(f.len/2,h-.75,f.out-.34),at(-f.len/2,h-.75,f.out-.34),officeGlass,[[phase,0],[phase+cols,0],[phase+cols,rows],[phase,rows]]);
  for(let j=0;j<=cols;j++)box(-f.len/2+j*f.len/cols,podium,f.out-.02,.47,h-podium,.60,towerStone);
  for(let row=0;row<=levels;row++)box(0,podium+row*pitch,f.out-.01,f.len,.48,.62,towerStone);
  // Street level has recessed dark shopfronts and individual illuminated
  // display bays, beneath the uninterrupted white horizontal sign fascia.
  g.quad(at(-f.len/2,.12,f.out-.21),at(f.len/2,.12,f.out-.21),at(f.len/2,top,f.out-.21),at(-f.len/2,top,f.out-.21),black);
  const bays=Math.max(4,Math.round(f.len/4.3));
  for(let j=0;j<bays;j++){
   const u=-f.len/2+(j+.5)*f.len/bays,bw=f.len/bays;
   box(u-bw/2,.10,f.out+.03,.26,4.75,.30,black);
   g.quad(at(u-bw*.40,.35,f.out-.15),at(u+bw*.40,.35,f.out-.15),at(u+bw*.40,4.48,f.out-.15),at(u-bw*.40,4.48,f.out-.15),display);
   if(j%3!==1){box(u,1.1,f.out-.19,bw*.36,2.2,.025,warm);box(u,4.43,f.out-.01,bw*.70,.06,.14,warm);}
  }
  box(0,4.72,f.out+.20,f.len,.54,.62,white);box(0,4.65,f.out+.24,f.len,.075,.70,black);
  // CHANEL wraps the north-east corner. The upper white panel has a black
  // outlined recess around its tall glass stair window, not stacked shop floors.
  const featured=faceIndex===1||faceIndex===2,cornerLeft=faceIndex===2,notch=featured?6.3:0;
  const panelLeft=-f.len/2+(cornerLeft?notch:0),panelRight=f.len/2-(!cornerLeft&&featured?notch:0),pw=panelRight-panelLeft,mid=(panelLeft+panelRight)/2;
  box(mid,7.35,f.out+.09,pw,top-7.35,.30,black);box(mid,7.58,f.out+.27,pw-.48,top-7.82,.12,white);
  for(let y=8.9;y<top-.8;y+=1.28)box(mid,y,f.out+.337,pw-.52,.013,.008,joints);
  for(let j=1;j<Math.ceil(pw/8);j++)box(panelLeft+j*pw/Math.ceil(pw/8),7.6,f.out+.339,.012,top-7.9,.009,joints);
  for(const y of [12.55,16.41])for(const dy of [0,.045,.09])box(mid,y+dy,f.out+.343,pw-.52,.012,.009,joints);
  box(0,top,f.out+.05,f.len,.28,.52,black);
  if(featured){
   const u=(cornerLeft?-1:1)*(f.len/2-notch/2);
   box(u,11.05,f.out+.15,notch,top-10.8,.45,black);
   for(const edge of [-1,1])box(u+edge*(notch/2-.12),5.25,f.out+.2,.24,6.0,.34,black);
   g.quad(at(u-notch/2+.22,5.27,f.out+.15),at(u+notch/2-.22,5.27,f.out+.15),at(u+notch/2-.22,11.05,f.out+.15),at(u-notch/2+.22,11.05,f.out+.15),display);
   box(u,5.23,f.out+.16,notch,.12,.5,white);
   const sign=label('CHANEL',5.05,.63,'#171b1c','#e4e4df');if(sign){sign.position.set(...at(u,5.02,f.out+.53));sign.rotation.y=f.a;g.root.add(sign);lit(night,sign.material as T.MeshStandardMaterial,.025,.24);}
  }
 }
 // The white stair is visible through both sides of the glazed street corner.
 for(let i=0;i<15;i++)g.box(w/2-2.95,4.94,d/-2+5.80-i*.32,4.7,.18+i*.205,.34,white);
 g.box(w/2-2.95,8.20,-d/2+1.03,4.7,.18,1.3,white);
 g.box(0,h-.72,0,w,.72,d,towerStone);g.box(0,top+.28,0,w,.20,d,black);
 const root=g.finish('Princes_Building_CHANEL_reference');root.position.set(b.x,b.b,b.z);root.rotation.y=p.yaw;
 root.userData={detailBasis:'Supplied Chater Road photograph; original official footprint and 80.4 m tower height. Facade proportions estimated.',podiumHeight:top};return tag(root,b.id);
}

export function buildStatueSquareMtr(env?:T.Texture,night:NightMaterial[]=[]){
 const g=new PhotoGeometry();
 const stone=new T.MeshStandardMaterial({name:'Mandarin_side_MTR_pale_flat_canopy',color:0xc2c4bc,roughness:.85});
 const floor=new T.MeshStandardMaterial({name:'Mandarin_side_MTR_grey_paving',color:0x7d827c,roughness:.95});
 const dark=new T.MeshStandardMaterial({name:'Mandarin_side_MTR_deep_soffit_and_portal',color:0x252f2a,roughness:.94});
 const metal=new T.MeshStandardMaterial({name:'Mandarin_side_MTR_satin_handrails',color:0xa3ada7,metalness:.64,roughness:.38,envMap:env??null,envMapIntensity:.25});
 const warm=lit(night,new T.MeshStandardMaterial({name:'Mandarin_side_MTR_recessed_entry_lights',color:0xd9d7bf,emissive:0xf5e4bc,roughness:.6}),.08,.95);
 g.prism(entranceRing,-.12,.155,floor);g.prism(entranceRing,3.28,.47,stone);g.prism(entranceRing,3.245,.035,dark);
 for(const[u,v]of columns){const geo=new T.CylinderGeometry(.29,.29,3.25,16);geo.translate(u,1.655,v);g.put(geo,stone);}
 // The attached western edge is a retaining wall; the street front and the
 // square-facing long side stay genuinely open between their round columns.
 g.box(-6.10,.035,4.8,.22,3.21,39.9,stone);g.box(-1.42,.035,-22.9,16.7,3.21,.35,stone);
 g.box(.35,.035,-20.25,11.1,3.20,4.7,dark);
 for(const u of [-4.85,0,5.45]){g.box(u,.035,-17.91,.12,2.88,.09,metal);g.box(u,.70,-16.55,.05,.065,2.65,metal);}
 for(const v of [-16,-10,-4,2,8,14,20])for(const u of [-2.8,3.3])g.box(u,3.223,v,.25,.025,1.05,warm);
 for(let u=-5.5;u<7;u+=2.15)g.box(u,3.29,24.98,.012,.44,.012,floor);
 for(let u=-5.4;u<6.5;u+=1.1)g.box(u,.037,21.85,.012,.004,5.9,dark);
 for(let v=-16;v<25;v+=1.6)g.box(.35,.038,v,12.4,.004,.013,dark);
 const sign=label('中環站  CENTRAL',2.6,.34,'#dce5d9','#304536');if(sign){sign.position.set(4.95,3.49,25.006);g.root.add(sign);lit(night,sign.material as T.MeshStandardMaterial,.025,.6);}
 const root=g.finish('Mandarin_side_MTR_open_flat_entrance');root.position.set(M.x,M.base,M.z);root.rotation.y=M.yaw;
 root.userData={detailBasis:'Supplied entrance photograph; exact L-shaped survey footprint 99624 beside hotel 3087. Original erroneous 12 m box replaced by 3.75 m flat open canopy.',underground:false};return tag(root,M.id);
}

/** Call ingest before indexBuilding/detail.addBuildings/buildingsMesh. The two
 * objects are tagged for architecture selection and merged once per material. */
export function createReferenceStreetModels(env?:T.Texture){
 const night:NightMaterial[]=[],seen=new Set<number>();let factor=0;
 function updateNight(value:number){factor=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;for(const q of night)q.material.emissiveIntensity=T.MathUtils.lerp(q.day,q.night,factor);}
 function ingest(rows:Building[]){const result:T.Group[]=[];for(const b of rows){
  if(b.id!==PRINCE_CHANEL.id&&b.id!==M.id)continue;b.modelled=true;b.kind=b.id===M.id?'statue-square-mtr':'prince-chanel';
  if(b.id===M.id){b.b=M.base;b.h=M.height;b.n='中环站皇后像广场入口';b.en='Central Station — Mandarin side entrance';}
  if(seen.has(b.id))continue;seen.add(b.id);result.push(b.id===M.id?buildStatueSquareMtr(env,night):buildPrinceChanel(b,env,night));
 }updateNight(factor);return result;}
 return{ingest,updateNight};
}

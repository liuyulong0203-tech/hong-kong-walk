import * as T from 'three';
import {PhotoGeometry,type Ring} from './photo-geometry';
import {roundPoolCorners} from './pool-coping';

// Existing footprint 97331 plus the misclassified 95362 upright. Photo-fitted
// exterior: approximately 16.6 x 4.1 m canopy, 3.55 m above the entrance paving.
export const CENTRAL_MTR_IDS=[97331,95362];
export const CENTRAL_MTR={x:164.2,z:457.0,yaw:-.284,base:4.15,width:16.6,depth:4.1,height:3.55};
function local(x:number,z:number){const c=Math.cos(CENTRAL_MTR.yaw),s=Math.sin(CENTRAL_MTR.yaw),dx=x-CENTRAL_MTR.x,dz=z-CENTRAL_MTR.z;return{u:dx*c-dz*s,v:dx*s+dz*c};}
export function mtrEntranceHeight(x:number,z:number,reference:number){const{u,v}=local(x,z);if(u>5.4&&u<8&&v>-.85&&v<2.1&&reference<CENTRAL_MTR.base+2)return CENTRAL_MTR.base+.045;}
export function mtrEntranceBlocked(x:number,z:number,y:number){const{u,v}=local(x,z);if(y>CENTRAL_MTR.base+3.8||u< -7.6||u>8.1||Math.abs(v)>1.78)return false;return !(u>5.4&&u<7.95&&v>-.85&&v<2.15);}
export function buildCentralMTREntrance(env?:T.Texture){
 const g=new PhotoGeometry();
 const stone=new T.MeshStandardMaterial({name:'Central_MTR_granite_base',color:0x969a8e,roughness:.92});
 const metal=new T.MeshStandardMaterial({name:'Central_MTR_brushed_satin_canopy',color:0x9b9e95,roughness:.36,metalness:.65,envMap:env??null,envMapIntensity:.35});
 const joint=new T.MeshStandardMaterial({name:'Central_MTR_recessed_joints',color:0x414a43,roughness:.9});
 const warm=new T.MeshStandardMaterial({name:'Central_MTR_recessed_lights',color:0xeee3b4,emissive:0xd8be71,emissiveIntensity:.35});
 const dark=new T.MeshStandardMaterial({name:'Central_MTR_recessed_entrance',color:0x172622,roughness:.92});
 const glass=new T.MeshPhysicalMaterial({name:'Central_MTR_clear_green_glazing',color:0xa5c6b9,roughness:.10,metalness:.08,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide,envMap:env??null,envMapIntensity:.38});
 g.box(0,-.17,.15,17.2,.20,4.5,stone);
 g.box(-1.2,.03,1.62,11.4,.77,.22,stone);g.box(-1.2,.8,1.62,11.4,.10,.3,metal);
 for(let u=-6.8;u<4.3;u+=1.16){g.box(u,.85,1.63,.027,2.32,.046,metal);g.box(u,.84,-1.6,.027,2.32,.046,metal);}
 g.quad([-6.7,.87,1.63],[4.3,.87,1.63],[4.3,3.13,1.63],[-6.7,3.13,1.63],glass);
 g.quad([-6.7,.25,-1.62],[-6.7,3.13,-1.62],[4.3,3.13,-1.62],[4.3,.25,-1.62],glass);
 // Broad rounded metal end piers rather than a multi-storey window tower.
 for(const u of [-7.15,4.8]){const ring:Ring=[[u-.45,-1.73],[u+.45,-1.73],[u+.45,1.73],[u-.45,1.73]];g.prism(roundPoolCorners(ring,.19),.02,3.26,metal);g.box(u,.62,1.747,.78,.012,.01,joint);g.box(u,2.23,1.747,.78,.012,.01,joint);}
 const roof:Ring=[[-8.3,-2.05],[8.3,-2.05],[8.3,2.05],[-8.3,2.05]];
 g.prism(roundPoolCorners(roof,.18),3.25,.25,metal);g.box(0,3.50,-.05,16.2,.045,3.7,metal);g.box(0,3.22,0,15.4,.04,3.5,dark);
 for(let u=-7;u<8;u+=1.8)g.box(u,3.25,2.057,.018,.25,.012,joint);
 for(const u of [-5.6,-2.8,0,2.8,6.4]){const geo=new T.CylinderGeometry(.10,.10,.015,16);geo.translate(u,3.214,.3);g.put(geo,warm);}
 // Right-hand open entrance bay and recessed portal to the underground station.
 g.box(8.02,.03,0,.16,3.18,3.6,stone);g.box(6.65,2.73,-1.22,2.55,.48,.2,metal);g.box(6.65,.03,-1.30,2.55,2.7,.10,dark);
 g.box(6.65,.033,.27,2.65,.012,2.7,stone);
 for(const u of [5.5,7.79]){g.box(u,.4,-.16,.04,.05,1.9,metal);g.box(u,.035,.65,.04,.55,.04,metal);}
 for(let u=-6.5;u<4.4;u+=1.1){g.box(u,.05,1.745,.012,.70,.009,joint);g.box(u,.38,1.748,1.08,.012,.009,joint);}
 // A subdued station-name band is readable without inventing an exit letter.
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#202d28';ctx.fillRect(0,0,768,128);ctx.fillStyle='#f2efe5';ctx.font='44px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillText('中環站  Central Station',384,78);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(2.2,.367),new T.MeshStandardMaterial({name:'Central_MTR_station_name',map:tex,roughness:.75}));mesh.position.set(6.65,2.97,-1.105);g.root.add(mesh);
 }
 const root=g.finish('Central_MTR_photo_entrance');root.position.set(CENTRAL_MTR.x,CENTRAL_MTR.base,CENTRAL_MTR.z);root.rotation.y=CENTRAL_MTR.yaw;
 root.userData={cityBuilding:true,photoReconstruction:true,estimatedDimensions:{length:16.6,depth:4.1,height:3.55},detail:'Low metal canopy, rounded piers, glazed enclosure and recessed entry; underground station not modelled.'};return root;
}

import * as T from 'three';
import {buildPedestrian} from './harbour-models';

export type PedestrianVisualLevel='near'|'medium'|'hidden';
export const PEDESTRIAN_VISUAL_DISTANCES={near:5,nearExit:6,visible:50} as const;
/** Rendering only: actor positions, combat state and collision stay resident. */
export function pedestrianVisualLevel(distanceSquared:number,previous:PedestrianVisualLevel|undefined):PedestrianVisualLevel{
 if(!Number.isFinite(distanceSquared))return 'hidden';
 const near=previous==='near'?PEDESTRIAN_VISUAL_DISTANCES.nearExit:PEDESTRIAN_VISUAL_DISTANCES.near;
 if(distanceSquared<=near*near)return 'near';
 const visible=PEDESTRIAN_VISUAL_DISTANCES.visible;
 return distanceSquared<=visible*visible?'medium':'hidden';
}
const G={box:new T.BoxGeometry(1,1,1),tube:new T.CylinderGeometry(1,1,1,6),taper:new T.CylinderGeometry(1,.76,1,6),head:new T.SphereGeometry(1,8,5),hair:new T.SphereGeometry(1,8,4,0,Math.PI*2,0,Math.PI*.57)};
const materials=new Map<string,T.MeshStandardMaterial>();
function material(color:string){let m=materials.get(color);if(!m){m=new T.MeshStandardMaterial({color,roughness:.74,metalness:0});materials.set(color,m);}return m;}
function part(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;}
function segment(parent:T.Object3D,m:T.Material,a:[number,number,number],b:[number,number,number],radius:number){const from=new T.Vector3(...a),delta=new T.Vector3(...b).sub(from),mesh=part(parent,G.tube,m,from.x+delta.x/2,from.y+delta.y/2,from.z+delta.z/2,radius,delta.length(),radius);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());}
export function buildDetailedPedestrian(style:number){
 const model=buildPedestrian(style),i=((style%6)+6)%6,dark=material('#302825'),white=material('#e7d9c3'),mouth=material('#8c5044');
 for(const side of [-1,1]){
  part(model,G.box,white,side*.04,1.599,.103,.031,.012,.005);
  part(model,G.box,dark,side*.04,1.619,.100,.033,.006,.008);
 }
 part(model,G.box,mouth,0,1.529,.106,.037,.007,.006);
 // A small lower-lip highlight retains an adult face without another texture.
 part(model,G.box,material('#c28b78'),0,1.520,.105,.027,.004,.005);
 if(i===4)for(const side of [-1,1])part(model,G.box,dark,side*.043,1.600,.113,.037,.021,.004);
 model.userData.visualLod='near';model.userData.facialFeatures=['eyes','brows','nose','ears','mouth'];return model;
}
export function buildMediumPedestrian(style:number){
 const i=((Math.trunc(style)%6)+6)%6,root=new T.Group();root.name='pedestrian-medium-'+i;
 const shirt=material(['#b6503f','#4b728a','#e4d8bb','#556448','#293d62','#bf884b'][i]),pants=material(['#26323a','#384757','#756f62','#263c50','#a3997f','#40474a'][i]),skin=material(['#cf947c','#b7775b','#dca68d','#c48770'][i%4]),hair=material(i===5?'#514031':'#282622'),shoes=material(i%3===0?'#d4d0c6':'#292a2b');
 part(root,G.taper,shirt,0,1.165,0,.215,.46,.132);part(root,G.box,pants,0,.923,0,.30,.16,.23);
 part(root,G.tube,skin,0,1.435,0,.061,.11,.059);part(root,G.head,skin,0,1.569,.006,.115,.139,.108);part(root,G.hair,hair,0,1.584,-.006,.119,.125,.111);
 if(i===1||i===3){part(root,G.hair,material(i===1?'#3f5b6b':'#a97d54'),0,1.604,0,.124,.117,.119);part(root,G.box,material('#31434b'),0,1.63,.15,.18,.019,.14);}
 for(const side of [-1,1]){
  const arm=new T.Group();arm.name=side<0?'leftArm':'rightArm';arm.position.set(side*.233,1.354,0);root.add(arm);
  part(arm,G.taper,shirt,side*.017,-.09,0,.073,.20,.073);segment(arm,skin,[side*.024,-.18,0],[side*.048,-.557,.057],.041);
  if(side===1&&(i===0||i===5))part(arm,G.box,material(i===0?'#bc8962':'#476858'),.048,-.76,.055,.23,.27,.11);
  const leg=new T.Group();leg.name=side<0?'leftLeg':'rightLeg';leg.position.set(side*.093,.893,0);root.add(leg);
  part(leg,G.taper,pants,0,-.40,0,.073,.78,.078);part(leg,G.box,shoes,0,-.858,.06,.137,.07,.241);
 }
 if(i===2||i===4)part(root,G.box,material('#655044'),0,1.16,-.168,.265,.32,.11);
 root.userData={kind:'pedestrian',forwardAxis:'+Z',height:1.709,style:i,visualLod:'medium'};return root;
}
export function pedestrianTriangleCount(model:T.Object3D){let count=0;model.traverse(o=>{if(o instanceof T.Mesh)count+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;});return count;}

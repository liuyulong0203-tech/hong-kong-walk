import * as T from 'three';
import type {DriveVehicle} from './vehicle-driving';
import {buildHelicopter} from './helicopter-model';
type HelicopterModel={root:T.Group;rotor:T.Object3D;tailRotor:T.Object3D;setCockpit:(value:boolean)=>void};
export function createHelicopter(env:T.Texture,shore:number,police?:HelicopterModel){
 const root=new T.Group();root.name='Central_waterfront_heliport';const model=new T.Group(),civil=buildHelicopter(env);root.add(model);model.add(civil.root);if(police){model.add(police.root);police.root.traverse(o=>{if(o instanceof T.Mesh&&(o.material as T.MeshStandardMaterial).isMeshStandardMaterial)(o.material as T.MeshStandardMaterial).envMap=env;});}
 let active=police??civil;
 const home=new T.Vector3(78,4,-212),boarding=new T.Vector3(81.6,4,-211);
 const vehicle:DriveVehicle={id:-2,kind:'helicopter',position:home.clone(),yaw:Math.PI,pitch:0,speed:0,length:10,width:11,s:0,verticalSpeed:0,rotor:0};
 function setVariant(kind:string){active=kind==='policehelicopter'&&police?police:civil;civil.root.visible=active===civil;if(police)police.root.visible=active===police;civil.setCockpit(false);police?.setCockpit(false);vehicle.name=active===police?'警用直升机':'银青双引擎直升机';vehicle.length=active===police?10.2:10;vehicle.width=active===police?12.7:11;}
 function setCockpit(value:boolean){active.setCockpit(value);}
 setVariant(police?'policehelicopter':'helicopter');
 const concrete=new T.MeshStandardMaterial({color:0x929b99,roughness:.86}),deck=new T.MeshStandardMaterial({color:0x367974,roughness:.8}),metal=new T.MeshStandardMaterial({color:0x9faead,metalness:.75,roughness:.32,envMap:env});
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;root.add(o);return o;}
 box(78,3.6,-212,27,.7,27,concrete);box(78,3.97,-212,26.6,.06,26.6,deck);
 const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d')!;ctx.strokeStyle='#efd068';ctx.lineWidth=23;ctx.beginPath();ctx.arc(512,512,423,0,7);ctx.stroke();ctx.fillStyle='#f0efe5';ctx.font='bold 400px Arial';ctx.textAlign='center';ctx.fillText('H',512,653);ctx.font='36px Arial';ctx.fillText('CENTRAL  ·  HELIPORT',512,876);const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const marking=new T.Mesh(new T.PlaneGeometry(25,25),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));marking.rotation.x=-Math.PI/2;marking.position.set(78,4.006,-212);root.add(marking);
 for(const x of [66,90])for(const z of [-224,-200])box(x,1.75,z,.7,3.5,.7,concrete);
 // Pedestrian gangway joins the existing promenade. Its support is shared with walking.
 const length=34.5,dy=4-shore,bridge=box(86,(shore+4)/2-.12,-181.25,2.8,.24,Math.hypot(length,dy),concrete);bridge.rotation.x=Math.atan2(dy,length);
 for(const side of [-1,1]){for(let z=-198.5;z<=-164;z+=2.3){const y=shore+(4-shore)*(-164-z)/34.5;box(86+side*1.35,y+.52,z,.055,1.04,.055,metal);}const rail=box(86+side*1.35,(shore+4)/2+1.04,-181.25,.065,.065,Math.hypot(length,dy),metal);rail.rotation.x=bridge.rotation.x;}
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const lamp=new T.Mesh(new T.CylinderGeometry(.09,.12,.06,10),new T.MeshStandardMaterial({color:0xffdb72,emissive:0xffb92d,emissiveIntensity:1.2}));lamp.position.set(78+12.6*Math.cos(a),4.06,-212+12.6*Math.sin(a));root.add(lamp);}
 function padHeight(x:number,z:number){if(Math.abs(x-78)<=13.5&&Math.abs(z+212)<=13.5)return 4;if(Math.abs(x-86)<=1.4&&z>=-198.5&&z<=-163.7)return shore+(4-shore)*T.MathUtils.clamp((-164-z)/34.5,0,1);}
 function atPad(){return Math.hypot(vehicle.position.x-home.x,vehicle.position.z-home.z)<5.5&&Math.abs(vehicle.position.y-4)<.08&&Math.abs(vehicle.speed)<.25&&Math.abs(vehicle.verticalSpeed||0)<.1;}
 function reset(){vehicle.position.copy(home);vehicle.yaw=Math.PI;vehicle.speed=0;vehicle.verticalSpeed=0;vehicle.pitch=0;vehicle.roll=0;vehicle.rotor=0;update(0,false);}
 function update(dt:number,flying:boolean){if(!flying)vehicle.rotor=T.MathUtils.damp(vehicle.rotor||0,vehicle.position.y>4.2?1:0,2,dt);active.rotor.rotation.y+=(vehicle.rotor||0)*dt*36;active.tailRotor.rotation.x+=(vehicle.rotor||0)*dt*95;model.position.copy(vehicle.position);model.rotation.set(vehicle.pitch,vehicle.yaw,vehicle.roll||0,'YXZ');}
 reset();return {root,model,vehicle,home,boarding,padHeight,atPad,reset,update,setVariant,setCockpit,dispose(){texture.dispose();}};
}

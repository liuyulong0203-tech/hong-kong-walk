import * as T from 'three';
import {waterNormal,foamTexture} from './marine-textures';
import {buildSportYacht} from './yacht-model';
import type {DriveVehicle} from './vehicle-driving';
import {bodiesOverlap,type StreetBody} from './walk-collision';

export function createYacht(reflection:T.Texture,shoreHeight:number){
 const root=new T.Group();root.name='Playable_yacht_and_Central_marina';
 const boat=new T.Group(),model=buildSportYacht(reflection);boat.add(model);root.add(boat);
 const berth=new T.Vector3(128,0,-198),boarding=new T.Vector3(126,.72,-192.7);
 const vehicle:DriveVehicle={id:-1,kind:'yacht',position:berth.clone(),yaw:Math.PI/2,pitch:0,speed:0,length:22,width:6,s:0};
 const deck=new T.MeshStandardMaterial({color:0x8c7960,roughness:.77}),metal=new T.MeshStandardMaterial({color:0x9ba6a5,metalness:.82,roughness:.28,envMap:reflection}),rubber=new T.MeshStandardMaterial({color:0x17272b,roughness:.8}),light=new T.MeshStandardMaterial({color:0xffdda3,emissive:0xffbd68,emissiveIntensity:.9});
 const pier=new T.Group();pier.name='Yacht_boarding_pontoon';root.add(pier);
 function box(parent:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
 function beam(a:T.Vector3,b:T.Vector3,r=.035){const o=new T.Mesh(new T.CylinderGeometry(r,r,a.distanceTo(b),7),metal);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());pier.add(o);}
 box(pier,126,.48,-192.7,16,.48,2.6,rubber);box(pier,126,.66,-192.7,16,.12,2.6,deck);
 // Accessible sloping gangway joins the promenade to the floating pontoon.
 box(pier,121.6,shoreHeight-.09,-168.25,2.4,.18,5.5,deck);for(const side of [-1,1]){beam(new T.Vector3(121.6+side*1.16,shoreHeight+1.05,-165.5),new T.Vector3(121.6+side*1.16,shoreHeight+1.05,-171));}
 const a=new T.Vector3(121.6,shoreHeight,-171),b=new T.Vector3(121.6,.72,-191.4),delta=b.clone().sub(a),gangway=box(pier,121.6,(a.y+b.y)/2-.1,(a.z+b.z)/2,2.4,.2,delta.length(),metal);
 gangway.rotation.x=Math.atan2(delta.y,-delta.z);
 for(let i=0;i<=64;i++){const q=a.clone().lerp(b,i/64);const plank=box(pier,q.x,q.y+.012,q.z,2.34,.025,.25,deck);plank.rotation.x=gangway.rotation.x;}
 for(const side of [-1,1]){for(let i=0;i<=10;i++){const p=a.clone().lerp(b,i/10);p.x+=side*1.16;beam(p,p.clone().add(new T.Vector3(0,1.05,0)));}for(const y of [.5,1.05])beam(a.clone().add(new T.Vector3(side*1.16,y,0)),b.clone().add(new T.Vector3(side*1.16,y,0)));}
 for(let x=118;x<=134;x+=.3)box(pier,x,.728,-192.7,.022,.012,2.55,rubber);
 for(const x of [119,133]){box(pier,x,.93,-193.6,.12,.4,.12,metal);box(pier,x,1.14,-193.6,.4,.07,.09,metal);box(pier,x,1.06,-191.65,.16,.65,.16,metal);box(pier,x,1.40,-191.65,.2,.12,.2,light);}
 for(const x of [120,124,130,133]){const f=new T.Mesh(new T.CylinderGeometry(.18,.18,.7,10),rubber);f.position.set(x,.22,-194.07);pier.add(f);}
 const signCanvas=document.createElement('canvas');signCanvas.width=768;signCanvas.height=192;const ctx=signCanvas.getContext('2d')!;ctx.fillStyle='#143238';ctx.fillRect(0,0,768,192);ctx.fillStyle='#c3b77b';ctx.font='bold 65px sans-serif';ctx.textAlign='center';ctx.fillText('维港游艇码头',384,83);ctx.font='32px sans-serif';ctx.fillStyle='#d9e8df';ctx.fillText('YACHT MARINA  ·  F 登船',384,145);const texture=new T.CanvasTexture(signCanvas);texture.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(3.4,.85),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));sign.position.set(124,shoreHeight+1.9,-165.8);pier.add(sign);for(const x of [122.5,125.5])box(pier,x,shoreHeight+.85,-165.8,.07,1.7,.07,metal);
 // A bounded pool of foam patches leaves a persistent curved trail when steering.
 const seaNormal=waterNormal(),foamMap=foamTexture();const foam=new T.MeshBasicMaterial({map:foamMap,color:0xd2ebe7,transparent:true,opacity:.65,depthWrite:false,side:T.DoubleSide});
 const wakes=new T.InstancedMesh(new T.PlaneGeometry(1,1),foam,128);wakes.rotation.x=0;wakes.frustumCulled=false;wakes.name='Yacht_curved_foam_trail';root.add(wakes);
 const trail:{x:number;z:number;yaw:number;age:number;power:number}[]=[],dummy=new T.Object3D();let accumulated=0,lastYaw=vehicle.yaw;
 function dockHeight(x:number,z:number){if(x>=118&&x<=134&&z>=-194&&z<=-191.4)return .72;if(Math.abs(x-121.6)<=1.2&&z>=-191.4&&z<=-165.1)return T.MathUtils.lerp(.72,shoreHeight,T.MathUtils.clamp((z+191.4)/20.4,0,1));return undefined;}
 const pierBody:StreetBody={x:126,y:-1,z:-192.7,yaw:0,width:16,length:2.6,height:3};
 function clearDock(x:number,z:number,yaw:number){const hull:StreetBody={x,y:-1,z,yaw,width:6,length:22,height:4};return !bodiesOverlap(hull,pierBody,.08)&&!bodiesOverlap(hull,{x:121.6,y:-1,z:-178.45,yaw:0,width:2.4,length:25.9,height:8},.08);}
 function atDock(){return vehicle.position.distanceTo(berth)<7&&Math.abs(vehicle.speed)<.4;}
 function update(dt:number,time:number){seaNormal.offset.set(time*.003,time*.0015);boat.position.copy(vehicle.position);boat.position.y=.025+Math.sin(time*1.1)*.055;const dy=Math.atan2(Math.sin(vehicle.yaw-lastYaw),Math.cos(vehicle.yaw-lastYaw));lastYaw=vehicle.yaw;vehicle.roll=T.MathUtils.damp(vehicle.roll||0,-T.MathUtils.clamp(dy/Math.max(.01,dt)*vehicle.speed*.024,-.09,.09),3,dt);boat.rotation.set(Math.sin(time*.83)*.007-Math.min(.038,Math.abs(vehicle.speed)*.002),vehicle.yaw,(vehicle.roll||0)+Math.sin(time*.7)*.007,'YXZ');
  accumulated+=Math.abs(vehicle.speed)*dt;if(accumulated>.8&&Math.abs(vehicle.speed)>.5){accumulated=0;const sign=vehicle.speed<0?-1:1;trail.push({x:vehicle.position.x-Math.sin(vehicle.yaw)*10.5*sign,z:vehicle.position.z-Math.cos(vehicle.yaw)*10.5*sign,yaw:vehicle.yaw,age:0,power:Math.min(1,Math.abs(vehicle.speed)/12)});}
  for(const p of trail)p.age+=dt;while(trail.length&&(trail[0].age>7||trail.length>64))trail.shift();let index=0;
  for(const p of trail)for(const side of [-1,1]){const width=1.8+p.age*.55,fade=Math.max(0,1-p.age/7);dummy.position.set(p.x+Math.cos(p.yaw)*side*(1.4+p.age*.7),.09+index*.00002,p.z-Math.sin(p.yaw)*side*(1.4+p.age*.7));dummy.rotation.set(-Math.PI/2,0,-p.yaw+side*.18);dummy.scale.set(width*fade,(1.6+p.power*2.1)*fade,1);dummy.updateMatrix();wakes.setMatrixAt(index++,dummy.matrix);}wakes.count=index;wakes.instanceMatrix.needsUpdate=true;
 }
 function reset(){vehicle.position.copy(berth);vehicle.yaw=Math.PI/2;vehicle.speed=0;vehicle.roll=0;lastYaw=vehicle.yaw;trail.length=0;accumulated=0;update(0,0);}
 reset();return {root,boat,model,seaNormal,vehicle,berth,boarding,dockHeight,clearDock,atDock,update,reset,dispose(){texture.dispose();foamMap.dispose();seaNormal.dispose();}};
}

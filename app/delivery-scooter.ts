import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {DriveVehicle} from './vehicle-driving';

/** Lightweight original delivery scooter, metres, facing +Z. */
export function createDeliveryScooter(){
 const root=new T.Group(),model=new T.Group();root.name='Delivery_electric_scooter';root.add(model);
 const vehicle:DriveVehicle={id:-300,kind:'scooter',name:'外卖小电驴',position:new T.Vector3(),yaw:0,pitch:0,speed:0,length:2.05,width:.72,s:0};root.visible=false;
 const materials:T.Material[]=[],geometries:T.BufferGeometry[]=[];
 const mat=(color:number,roughness=.7,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;};
 const blue=mat(0x3198c4,.36,.15),white=mat(0xe8efec,.45),rubber=mat(0x252a2c,.94),metal=mat(0x8eaaae,.3,.7),black=mat(0x26343c,.8),trim=mat(0x154a69,.6),reflector=mat(0xffb657,.4);
 const rounded=new RoundedBoxGeometry(1,1,1,2,.12);geometries.push(rounded);
 const mesh=(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material)=>{const o=new T.Mesh(geo,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 const box=(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{const o=mesh(parent,rounded,m);o.position.set(x,y,z);o.scale.set(w,h,d);return o;};
 function bar(parent:T.Object3D,a:number[],b:number[],radius:number,m:T.Material){const delta=new T.Vector3(...b as [number,number,number]).sub(new T.Vector3(...a as [number,number,number])),g=new T.CylinderGeometry(radius,radius,delta.length(),8);geometries.push(g);const o=mesh(parent,g,m);o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;}
 const tire=new T.TorusGeometry(.185,.055,8,24);tire.rotateY(Math.PI/2);geometries.push(tire);
 const hub=new T.CylinderGeometry(.13,.13,.105,16);hub.rotateZ(Math.PI/2);geometries.push(hub);
 function wheel(parent:T.Object3D,z:number){const g=new T.Group();g.position.set(0,.24,z);parent.add(g);mesh(g,tire,rubber);mesh(g,hub,metal);for(let i=0;i<6;i++){const a=i*Math.PI/3;bar(g,[0,0,0],[0,Math.cos(a)*.14,Math.sin(a)*.14],.012,trim);}return g;}
 const rear=wheel(model,-.68),steering=new T.Group();steering.position.z=.72;model.add(steering);const front=wheel(steering,0);
 box(model,black,0,.29,.02,.48,.13,.97);box(model,rubber,0,.364,.03,.39,.025,.71);
 box(model,blue,0,.52,-.40,.43,.39,.50);box(model,black,0,.80,-.23,.43,.12,.66);
 box(model,white,0,.61,.46,.47,.69,.20).rotation.x=-.16;
 box(model,blue,0,.65,.57,.38,.49,.085).rotation.x=-.16;
 for(const x of [-.09,.09])bar(steering,[x,.26,0],[x,.85,-.10],.026,metal);
 // The grips turn around the upper steering stem, close enough for relaxed arms.
 const handlebars=new T.Group();handlebars.position.z=.22;model.add(handlebars);
 bar(model,[0,.62,.62],[0,1.10,.22],.042,trim);bar(handlebars,[-.35,1.10,0],[.35,1.10,0],.027,metal);
 const grips:T.Object3D[]=[];
 for(const x of [-.28,.28]){const grip=box(handlebars,rubber,x,1.10,0,.14,.054,.064);grips.push(grip);bar(handlebars,[x*.8,1.1,0],[x*1.16,1.33,.10],.011,metal);box(handlebars,black,x*1.16,1.35,.10,.14,.09,.035);}
 const lamp=mat(0xf3ffdf,.25);lamp.name='scooter-headlamp';lamp.emissive.set(0xc8f1ef);lamp.emissiveIntensity=.04;
 box(steering,blue,0,1.055,-.12,.29,.19,.18);box(steering,lamp,0,1.06,-.015,.22,.10,.025);
 for(const z of [-.70,.72])box(model,blue,0,.46,z,.21,.07,.37);
 bar(model,[-.20,.47,-.37],[-.20,.33,-.71],.023,metal);bar(model,[.20,.47,-.37],[.20,.33,-.71],.023,metal);
 box(model,trim,0,.80,-.79,.53,.055,.52);box(model,blue,0,1.07,-.80,.57,.49,.53);box(model,white,0,1.33,-.80,.59,.06,.55);
 for(const x of [-.29,.29])box(model,white,x,1.08,-.80,.012,.08,.51);
 box(model,reflector,0,.66,-.95,.22,.06,.025);
 const tailLamp=mat(0x690c16,.3);tailLamp.name='scooter-taillamp';tailLamp.emissive.set(0xff2237);tailLamp.emissiveIntensity=.04;
 box(model,tailLamp,0,.73,-1.075,.22,.055,.025);
 const label=document.createElement('canvas');label.width=256;label.height=128;const ctx=label.getContext('2d')!;ctx.fillStyle='#238bb6';ctx.fillRect(0,0,256,128);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 48px sans-serif';ctx.fillText('外卖',128,61);ctx.font='18px sans-serif';ctx.fillText('DELIVERY',128,99);
 const texture=new T.CanvasTexture(label);texture.colorSpace=T.SRGBColorSpace;const labelMat=new T.MeshStandardMaterial({map:texture,roughness:.8});materials.push(labelMat);const labelGeo=new T.PlaneGeometry(.42,.21);geometries.push(labelGeo);const badge=mesh(model,labelGeo,labelMat);badge.position.set(0,1.09,-1.068);badge.rotation.y=Math.PI;
 const stand=bar(model,[-.16,.31,-.3],[-.31,.025,-.36],.015,metal);
 function update(riding=false){root.position.copy(vehicle.position);root.rotation.set(0,vehicle.yaw,0);model.rotation.x=vehicle.pitch;model.rotation.z=riding?T.MathUtils.clamp(-(vehicle.steer||0)*vehicle.speed*.045,-.13,.13):0;front.rotation.x=rear.rotation.x=vehicle.s/.24;steering.rotation.y=handlebars.rotation.y=vehicle.steer||0;stand.visible=!riding;}
 return{root,model,vehicle,grips,update,place(position:T.Vector3,yaw:number){vehicle.position.copy(position);vehicle.yaw=yaw;vehicle.pitch=vehicle.speed=vehicle.s=0;root.visible=true;update();},dispose(){texture.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();}};
}

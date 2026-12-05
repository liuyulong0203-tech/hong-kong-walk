import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createCentralStreet} from './central-street';
import {createStreetCast} from './street-cast-v2';
import {buildVehicle} from './vehicle-models';
import {buildPedestrian} from './harbour-models';
import {groundPerson} from './ground-people';
import {createLuxuryCar} from './luxury-cars';
import {createTropicalTree,createCloudLayer} from './tropical-landscape';

// A film set reconstructed from the supplied montage. Metres, +Z along the street.
export function createCentralScenes(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,environment:T.Texture){
 const scene=new T.Scene();scene.background=new T.Color(0xb7dce9);scene.fog=new T.Fog(0xb7dce9,310,1600);scene.environment=environment;scene.environmentIntensity=.42;scene.add(createCloudLayer({scale:.8}));
 scene.add(new T.HemisphereLight(0xe6f5ff,0x65716e,1.65));
 const sun=new T.DirectionalLight(0xfff1da,2.5);sun.position.set(-70,235,-15);sun.target.position.set(0,0,90);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-120,right:120,top:210,bottom:-210,near:1,far:560});sun.shadow.bias=-.00012;sun.shadow.normalBias=.055;
 const fixed=new T.Group();scene.add(fixed);
 const mat=(color:number,r=.75,m=0)=>new T.MeshStandardMaterial({color,roughness:r,metalness:m});
 const asphalt=mat(0x5c6265,.93),pavement=mat(0xb3b0a4),yellow=mat(0xf1c84a),white=mat(0xe5e2ca),steel=mat(0x77868c,.32,.7),dark=mat(0x283b43),cream=mat(0xcbbfa5),red=mat(0xac4438),green=mat(0x436849);
 const joint=mat(0x898c85);const geometry=new T.BoxGeometry(1,1,1);
 function box(root:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){const o=new T.Mesh(geometry,m);o.scale.set(w,h,d);o.position.set(x,y+h/2,z);o.castShadow=true;o.receiveShadow=true;root.add(o);return o;}
 function beam(root:T.Object3D,a:number[],b:number[],r:number,m:T.Material){const aa=new T.Vector3(...a),bb=new T.Vector3(...b);const o=new T.Mesh(new T.CylinderGeometry(r,r,aa.distanceTo(bb),8),m);o.position.copy(aa).add(bb).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bb.sub(aa).normalize());o.castShadow=true;root.add(o);return o;}
 function stripe(a:number[],b:number[]){const dx=b[0]-a[0],dz=b[2]-a[2];const o=box(fixed,.095,.014,Math.hypot(dx,dz),(a[0]+b[0])/2,.023,(a[2]+b[2])/2,yellow);o.rotation.y=Math.atan2(dx,dz);}
 function label(text:string,w:number,h:number,bg:string,fg:string){const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const g=c.getContext('2d')!;g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=`600 ${c.height*.48}px Microsoft YaHei,Arial`;g.fillText(text,512,c.height/2,980);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.7,side:T.DoubleSide}));}
 function merge(root:T.Group){root.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();root.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);const bucket=bins.get(o.material)||[];bucket.push(g);bins.set(o.material,bucket);}});const out=new T.Group();for(const [m,geos]of bins){const g=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());if(g){const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;out.add(mesh);}}return out;}

 // Continuous ground, recessed kerbs and intersections; all users occupy separate surfaces.
 box(fixed,620,.3,680,0,-.31,70,pavement);box(fixed,28,.06,460,0,-.06,60,asphalt);
 for(const z of[0,130])box(fixed,250,.07,28,0,-.06,z,asphalt);
 for(const side of[-1,1])for(const [z,d]of[[-82,108],[65,100],[211,130]]){box(fixed,6,.2,d,side*17,0,z,pavement);box(fixed,.22,.27,d,side*14.04,0,z,white);box(fixed,.09,.018,d,side*13.1,.01,z,yellow);box(fixed,.09,.018,d,side*13.35,.01,z,yellow);}
 // Subtle aggregate and paving joints generated as material detail, avoiding a flat-colour road.
 asphalt.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 roadPoint;').replace('#include <begin_vertex>','#include <begin_vertex>\nroadPoint=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 roadPoint;').replace('#include <color_fragment>','#include <color_fragment>\nfloat grain=fract(sin(dot(floor(roadPoint.xz*85.),vec2(12.9898,78.233)))*43758.5453);diffuseColor.rgb*=.88+grain*.22;');};
 for(const side of[-1,1])for(let z=-125;z<259;z+=1.15){if(Math.abs(z)<15||Math.abs(z-130)<15)continue;box(fixed,5.6,.009,.025,side*17,.208,z,joint);}
 for(const lane of[-8,8])for(let z=-125;z<260;z+=9)if(Math.abs(z)>18&&Math.abs(z-130)>18)box(fixed,.12,.018,3.8,lane,.012,z,white);
 for(const cross of[0,130]){
  // Yellow box grid and the yellow striped pedestrian crossings in the reference.
  for(let i=-22;i<=22;i+=4){const a=Math.max(-12,i-12),b=Math.min(12,i+12);if(a<b)stripe([a,.035,i-a+cross],[b,.035,i-b+cross]);}
  for(let i=-22;i<=22;i+=4){const a=Math.max(-12,i-12),b=Math.min(12,i+12);if(a<b)stripe([a,.035,a-i+cross],[b,.035,b-i+cross]);}
  for(const z of[cross-17,cross+17])for(let x=-13;x<=13;x+=1.3)box(fixed,.67,.021,3.3,x,.017,z,yellow);
  for(const side of[-1,1]){box(fixed,12,.022,.3,side*7,.02,cross-21,white);const signal=new T.Group();signal.position.set(side*14.9,.2,cross-17);beam(signal,[0,0,0],[0,4.6,0],.07,dark);box(signal,.5,1.4,.43,0,3.1,0,dark);for(let i=0;i<3;i++){const lamp=new T.Mesh(new T.SphereGeometry(.13,12,8),new T.MeshStandardMaterial({color:i===0?0xb8291e:0x293331,emissive:i===0?0xf22311:0,emissiveIntensity:.55}));lamp.position.set(0,4.22-i*.4,-.24);signal.add(lamp);}fixed.add(signal);}
 }
 // Metre-gauge tracks, longitudinal catenary and span wires.
 for(const lane of[-2,2])for(const dx of[-.535,.535])box(fixed,.055,.04,425,lane+dx,.008,70,steel);
 const wp:number[]=[];for(const x of[-2,2])for(let z=-135;z<267;z+=16)wp.push(x,5.65,z,x,5.65,z+16);
 for(let z=-117;z<250;z+=32){wp.push(-19,6.9,z,19,6.9,z);for(const side of[-1,1]){beam(fixed,[side*18.7,.2,z],[side*18.7,8.3,z],.07,steel);beam(fixed,[side*18.7,8.3,z],[side*15.5,8.3,z],.045,steel);box(fixed,.8,.13,.26,side*15.5,8.16,z,cream);}}
 const wires=new T.BufferGeometry();wires.setAttribute('position',new T.Float32BufferAttribute(wp,3));scene.add(new T.LineSegments(wires,new T.LineBasicMaterial({color:0x4e5355})));
 // Transit stops, awnings, bollards and small areas of greenery along the pavements.
 for(const [side,z]of[[1,65],[-1,83]]){const x=side*16.1;box(fixed,2.5,.16,10,x,0,z,cream);box(fixed,2.9,.16,10.4,x,3.3,z,dark);for(const dz of[-4,4])beam(fixed,[x,.2,z+dz],[x,3.3,z+dz],.06,steel);const map=label('巴士站  BUS STOP',4.5,.65,'#e3e0cd','#254751');map.rotation.y=side*Math.PI/2;map.position.set(x-side*1.5,2.9,z);fixed.add(map);box(fixed,.9,.35,5,x,.3,z,red);beam(fixed,[side*14.8,.2,z-6],[side*14.8,3.4,z-6],.04,steel);const sign=label('5B · 10 · 101',1.15,.65,'#f0ce48','#26373d');sign.rotation.y=Math.PI;sign.position.set(side*14.8,3.25,z-6);fixed.add(sign);}
 for(const side of[-1,1])for(const [i,z]of[-42,34,95,202,237].entries()){const x=side*18;box(fixed,2.3,.65,2.3,x,.2,z,cream);const tree=createTropicalTree((['fanPalm','royalPalm','banyan'] as const)[(i+(side===1?1:0))%3],i+6);tree.position.set(x,.85,z);tree.rotation.y=i*1.37;fixed.add(tree);}
 fixed.add(createCentralStreet());

 // A stepped side lane echoes the reference's layered streets and red handrails.
 const steps=new T.Group();steps.name='stepped-lane';fixed.add(steps);const startX=22,stepCount=38,run=.38,rise=.19;
 for(let i=0;i<stepCount;i++)box(steps,run,.25+i*rise,9,startX+i*run,-.05,130,cream);
 for(let i=0;i<stepCount;i++){box(steps,.055,.035,9,startX+i*run-run/2+.02,.2+i*rise,130,white);box(steps,.02,.15,9,startX+i*run-run/2-.005,.05+i*rise,130,mat(0x9a988f));}for(const z of[125.7,134.3]){for(let i=0;i<stepCount;i+=4){const x=startX+i*run,y=.2+i*rise;beam(steps,[x,y,z],[x,y+1.05,z],.037,red);}beam(steps,[startX,1.1,z],[startX+(stepCount-1)*run,1.1+(stepCount-1)*rise,z],.048,red);}
 for(const side of[-1,1]){const z=130+side*7.2;box(steps,52,37,4,46,-.1,z,mat(side===1?0xa89985:0xb2b8b4));for(let level=0;level<10;level++)for(let x=25;x<70;x+=3.2){box(steps,1.6,1.55,.045,x,2+level*3.3,z-side*2.02,dark);box(steps,1.9,.12,.38,x,1.87+level*3.3,z-side*2.1,white);if((level+Math.round(x))%3===0)box(steps,.7,.5,.45,x+.7,1.35+level*3.3,z-side*2.18,cream);}const text=label(side===1?'街坊冰室':'茶餐廳',5,1,'#74443e','#eee1b5');text.position.set(27,3.4,z-side*2.06);if(side===1)text.rotation.y=Math.PI;steps.add(text);}
 box(fixed,16,84,37,-143,-.1,130,mat(0xb1b3ac));for(let level=0;level<24;level++)for(let z=115;z<147;z+=3.5){box(fixed,.07,1.9,2.2,-134.95,1.8+level*3.4,z,dark);box(fixed,.2,.12,2.55,-134.86,1.68+level*3.4,z,white);}const architecture=merge(fixed);scene.add(architecture);scene.remove(fixed);

 const streetGround=(x:number,z:number)=>{
  const ax=Math.abs(x);const sidewalk=ax>=14.15&&ax<20&&Math.abs(z)>14&&Math.abs(z-130)>14;
  if(ax>=13.93&&ax<=14.15&&Math.abs(z)>14&&Math.abs(z-130)>14)return .27;
  if(sidewalk){const jointZ=-125+Math.round((z+125)/1.15)*1.15;return Math.abs(z-jointZ)<.0125?.217:.2;}
  if(Math.abs(z+17)<1.65||Math.abs(z-17)<1.65||Math.abs(z-113)<1.65||Math.abs(z-147)<1.65){const px=-13+Math.round((x+13)/1.3)*1.3;if(Math.abs(x-px)<.335)return .038;}
  if(Math.abs(z)<14||Math.abs(z-130)<14)return .01;
  return 0;
 };
 const cast=createStreetCast();scene.add(cast.root);cast.root.userData.crossingZ=-17;cast.root.userData.groundHeight=streetGround;cast.hero.visible=false;cast.hero.userData.animation='none';cast.seated.visible=false;
 const stairGround=(x:number,z:number)=>{const i=Math.floor((x-21.81)/.38);let y=i>=0&&i<38?.2+i*.19:-.01;const j=Math.round((x-21.83)/.38);if(j>=0&&j<38&&Math.abs(x-(21.83+j*.38))<=.0275)y=Math.max(y,.235+j*.19);return y;};
 let groundError=0;
 const plant=(o:T.Group,surface:(x:number,z:number)=>number)=>{const contact=groundPerson(o,surface);groundError=Math.max(groundError,contact.contactError,contact.penetration);};
 const moving:{o:T.Group,x:number,z:number,start:number,speed:number,cross?:boolean,stop?:number}[]=[];
 function vehicle(kind:'tram'|'taxi'|'suv'|'sedan'|'bus',color:number,x:number,z:number,speed:number,cross=false){const raw=buildVehicle(kind,color),o=merge(raw);o.name='film-'+kind;o.position.set(x,.035,z);o.rotation.y=cross?Math.PI/2:speed<0?Math.PI:0;scene.add(o);moving.push({o,x,z,start:cross?x:z,speed,cross});return o;}
 const heroTram=vehicle('tram',0x2159a9,-2,55,-9);vehicle('tram',0xd4a829,2,-100,8);
 for(let i=0;i<5;i++)vehicle('bus',[0xb1a479,0x29448b,0x8f5243][i%3],i%2?-10:10,-120+i*76,i%2?-6.4:7.0);
 for(let i=0;i<21;i++){const dir=i%2?-1:1;vehicle(i%3===0?'taxi':i%4===0?'suv':'sedan',[0xb72825,0xe1e4e0,0x484e55,0x426273,0xa6abad][i%5],dir*6.5,-134+i*19,dir*(6.0+i%4));}
 const redTaxi=vehicle('taxi',0xc52c27,-25,0,9,true);vehicle('suv',0xd9dddd,16,3,-7,true);vehicle('bus',0xb3a778,-52,130,8,true);
 const starts:Record<string,number[]>={'6.5':[-118,-105,-92,-79,-66,-53,-40,55,82,114,150],'-6.5':[-110,-80,-52,48,61,74,87,100,130,170],'10':[-108,-58,95],'-10':[70,120]};for(const lane of[-10,-6.5,6.5,10]){const cars=moving.filter(a=>!a.cross&&a.x===lane);cars.forEach((a,i)=>a.start=starts[String(lane)][i]);const q=cars.filter(a=>a.speed>0?a.start<0:a.start>0).sort((a,b)=>lane>0?b.start-a.start:a.start-b.start);q.forEach((a,i)=>a.stop=lane>0?-26-i*(Math.abs(lane)===10?15:8):26+i*(Math.abs(lane)===10?15:8));}const bridgeWalkers:T.Group[]=[];for(let i=0;i<14;i++){const p=buildPedestrian(i);p.position.set(-18+i*2.5,7.82,165+(i%2?1:-1));scene.add(p);bridgeWalkers.push(p);}
 const stairWalkers:{o:T.Group,phase:number,side:number}[]=[];for(let i=0;i<13;i++){const o=buildPedestrian(i+2);o.scale.setScalar(.97+(i%4)*.03);scene.add(o);stairWalkers.push({o,phase:i/13,side:i%2?1:-1});}

 const pavementWalkers:T.Group[]=[];for(let i=0;i<12;i++){const p=buildPedestrian(i+1);scene.add(p);pavementWalkers.push(p);}
 const ferrari=createLuxuryCar('ferrari'),porsche=createLuxuryCar('porsche');scene.add(ferrari,porsche);
 const sports=[ferrari,porsche];const sportsWheels=sports.map(car=>{const wheels:T.Object3D[]=[];car.traverse(o=>{if(o.name.startsWith('wheel-'))wheels.push(o);});return wheels;});
 const stopBus=moving.find(a=>a.o.name==='film-bus'&&a.x===-10)!;
 let shot='intersection';
 function update(kind:string,t:number){shot=kind;groundError=0;cast.update(t+3);cast.hero.visible=false;cast.seated.visible=false;groundError=cast.root.userData.groundContactMax||0;
  for(const a of moving){a.o.visible=true;const v=a.start+a.speed*t;if(a.cross){a.o.position.x=((v+65)%130+130)%130-65;a.o.position.z=a.z;a.o.rotation.y=a.speed>0?Math.PI/2:-Math.PI/2;}else {const z=((v+140)%420+420)%420-140;a.o.position.z=a.stop===undefined?z:a.speed>0?Math.min(a.stop,z):Math.max(a.stop,z);}}
  heroTram.position.z=kind==='tram'?90-t*8:50-t*8;
  for(const [i,car]of sports.entries()){car.visible=kind==='luxury';car.position.set(6.5,0,45-i*16+t*6);for(const w of sportsWheels[i])w.rotation.x=t*6/(w.userData.radius||.34);}
  if(kind==='luxury')for(const a of moving)if(a.x===6.5&&a.o.position.z>15&&a.o.position.z<120)a.o.visible=false;
  if(kind==='busstop'){const u=Math.min(1,t/5);stopBus.o.position.z=110-27*(1-(1-u)*(1-u));}
  if(kind==='bridge')for(const a of moving)if(a.o.name==='film-bus'&&a.x===10&&a.o.position.z>90&&a.o.position.z<170)a.o.position.z=190+t*6;
  if(kind==='tropical'){stopBus.o.position.z=235-t*3;}
  for(const [i,p]of pavementWalkers.entries()){const side=i%2?1:-1;p.position.set(side*16.1,0,178+i*4.7+t*(side===1?.8:-.8));p.rotation.y=side===1?0:Math.PI;for(const name of['leftLeg','rightLeg','leftArm','rightArm']){const part=p.getObjectByName(name);if(part)part.rotation.x=Math.sin(t*5+i)*(name==='leftArm'||name==='rightLeg'?1:-1)*.27;}plant(p,streetGround);}

  for(const [i,p]of bridgeWalkers.entries()){p.position.x=-18+((i*2.8+t*(i%2?-1:1)*.85+76)%38);p.rotation.y=i%2?-Math.PI/2:Math.PI/2;for(const name of['leftLeg','rightLeg','leftArm','rightArm']){const part=p.getObjectByName(name);if(part)part.rotation.x=Math.sin(t*5+i)*(name==='leftArm'||name==='rightLeg'?1:-1)*.27;}}
  for(const p of bridgeWalkers)plant(p,()=>7.8);
  for(const a of stairWalkers){const u=(a.phase+t*.018*a.side+1)%1,x=startX+u*(stepCount-1)*run,y=.2+Math.floor(u*(stepCount-1))*rise;a.o.position.set(x,y,130+a.side*2.2);a.o.rotation.y=a.side*Math.PI/2;for(const name of['leftLeg','rightLeg','leftArm','rightArm']){const part=a.o.getObjectByName(name);if(part)part.rotation.x=Math.sin(t*5+a.phase*19)*(name==='leftArm'||name==='rightLeg'?1:-1)*.3;}}
  for(const a of stairWalkers)plant(a.o,stairGround);
  if(kind==='intersection'){camera.fov=51;camera.position.set(7.5-t*.35,5.9,-57+t*1.5);camera.lookAt(-1,3,38);}
  else if(kind==='bridge'){camera.fov=51;camera.position.set(12.8-t*.04,2.9+t*.2,109+t*3);camera.lookAt(0,7.4,165);}
  else if(kind==='tram'){camera.fov=43;camera.position.set(2.3+t*.1,2.4,20+t*.3);camera.lookAt(-2,2.5,80-t*6);}
  else if(kind==='busstop'){camera.fov=57;camera.position.set(-13.2,2.4,68+t*.3);camera.lookAt(-9.5,2.6,91);}
  else if(kind==='tropical'){camera.fov=54;camera.position.set(13,2.5,181+t);camera.lookAt(2,9,224);}
  else if(kind==='luxury'){camera.fov=54;camera.position.set(14.9,1.35,62+t*.15);camera.lookAt(6.5,1.0,54+t*1.8);}
  else if(kind==='stairs'){camera.fov=54;camera.position.set(37-t*.14,10-t*.1,130.3);camera.lookAt(10,3,130);}
  camera.updateProjectionMatrix();
 }
 function render(){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.render(scene,camera);renderer.shadowMap.enabled=false;}
 return{scene,update,render,info:()=>({shot,transit:moving.length+2,crowd:48,bridgePedestrians:14,stairPedestrians:13,groundError,heroVisible:cast.hero.visible})};
}

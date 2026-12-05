import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {createKennedyFacades} from './kennedy-facades';
import {buildVehicle} from './vehicle-models';
import {buildPedestrian} from './harbour-models';
import {createKennedyFerry} from './kennedy-ferry';
import {groundPerson} from './ground-people';

export function createKennedyScene(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const scene=new T.Scene();scene.background=new T.Color(0x21364f);scene.fog=new T.Fog(0x263b59,1800,15000);const fixed=new T.Group();scene.add(fixed);
 const m=(color:number,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const road=m(0x87847b,.72,.02),paving=m(0x9a8d76,.8),stone=m(0xaca28d),metal=m(0x687473,.3,.6),white=m(0xe2dcbd),yellow=m(0xcaa53d),dark=m(0x263132),wood=m(0x6f6552);
 const glow=(c:number,s=1)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:s,roughness:.4});const lamp=glow(0xffd898,3),head=glow(0xe0efff,3),tail=glow(0xdb2016,2);
 function box(g:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y+h/2,z);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;}
 function beam(g:T.Object3D,a:number[],b:number[],r:number,mat:T.Material){const aa=new T.Vector3(...a),bb=new T.Vector3(...b),mesh=new T.Mesh(new T.CylinderGeometry(r,r,aa.distanceTo(bb),7),mat);mesh.position.copy(aa).add(bb).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bb.sub(aa).normalize());g.add(mesh);return mesh;}
 const ground=(z:number)=>2+Math.max(0,190-z)*.012;
 // The sloping Davies Street corridor, its near crossing, and sea-end junction.
 function rectangle(x:number,z:number,w:number,d:number,dy:number,mat:T.Material){const g=new T.PlaneGeometry(w,d,1,Math.max(1,Math.ceil(d/12)));g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,ground(p.getZ(i)+z)+dy);g.computeVertexNormals();const mesh=new T.Mesh(g,mat);mesh.position.set(x,0,z);mesh.receiveShadow=true;fixed.add(mesh);return mesh;}
 rectangle(0,100,18,230,0,road);rectangle(-9.4,100,2.8,225,.16,paving);rectangle(9.4,100,2.8,225,.16,paving);rectangle(0,73,150,10,.018,road);rectangle(0,194,170,15,.018,road);
 for(const x of[-8,8]){rectangle(x,100,.18,228,.23,stone);rectangle(x*.93,98,.1,223,.03,yellow);}
 // Concrete/asphalt seams and irregular old paving divisions visible in the long lens.
 for(let z=0;z<195;z+=8)rectangle(0,z,16,.055,.023,dark);
 for(let z=1;z<180;z+=8)if(Math.abs(z-64)>8)rectangle(.8,z,.11,2.8,.035,white);
 for(const side of[-1,1])for(let z=0;z<188;z+=1.1){rectangle(side*9.4,z,2.5,.025,.179,wood);for(const xx of[8.7,9.55,10.3])rectangle(side*xx,z,.018,1.05,.18,wood);}
 for(let x=-7.6;x<8;x+=1.35)rectangle(x,62,.74,3.4,.045,yellow);
 for(const z of[40,101]){rectangle(1.7,z,.22,3.4,.035,white);const arrow=new T.Shape([new T.Vector2(0,0),new T.Vector2(-.8,1.4),new T.Vector2(.8,1.4)]);const geo=new T.ShapeGeometry(arrow);geo.rotateX(-Math.PI/2);const mesh=new T.Mesh(geo,white);mesh.position.set(1.7,ground(z)+.037,z+2.5);fixed.add(mesh);}
 // Warm pools of lamp light, and cool residual blue-hour skylight.
 scene.add(new T.HemisphereLight(0x86a9e4,0x986935,.55));const fill=new T.DirectionalLight(0xffc182,.8);fill.position.set(-35,90,-70);fill.target.position.set(0,0,90);scene.add(fill.target);fill.castShadow=true;fill.shadow.mapSize.set(2048,2048);fill.shadow.camera.left=-70;fill.shadow.camera.right=70;fill.shadow.camera.top=130;fill.shadow.camera.bottom=-130;fill.shadow.camera.near=1;fill.shadow.camera.far=340;fill.shadow.bias=-.00015;fill.shadow.normalBias=.025;scene.add(fill);
 const rim=new T.DirectionalLight(0x749ce6,.25);rim.position.set(35,100,300);scene.add(rim);
 for(const side of[-1,1])for(const z of[18,58,107,154,191]){const x=side*8.6,y=ground(z);beam(fixed,[x,y,z],[x,y+7.7,z],.065,metal);beam(fixed,[x,y+7.6,z],[x-side*2,y+7.6,z],.045,metal);box(fixed,.48,.13,.25,x-side*2,y+7.4,z,lamp);const light=new T.PointLight(0xffb861,120,36,1.8);light.position.set(x-side*2,y+7.2,z);scene.add(light);}
 const wires:number[]=[];for(const x of[-2.45,-1.38])for(let z=0;z<188;z+=18)wires.push(x,ground(z)+5.8,z,x,ground(z+18)+5.8,z+18);
 for(let z=0;z<190;z+=31)wires.push(-10,ground(z)+6.2,z,10,ground(z)+6.2,z);
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wires,3));fixed.add(new T.LineSegments(wg,new T.LineBasicMaterial({color:0x31393f})));
 const curve=new T.CatmullRomCurve3([new T.Vector3(-2,0,173),new T.Vector3(-2,0,111),new T.Vector3(-2,0,91),new T.Vector3(7,0,76),new T.Vector3(29,0,73)]);
 const steel=m(0xa0a19a,.2,.8);for(const offset of[-.535,.535]){const line=[];for(let i=0;i<=120;i++){const p=curve.getPoint(i/120),tan=curve.getTangent(i/120);line.push(new T.Vector3(p.x+tan.z*offset,ground(p.z)+.04,p.z-tan.x*offset));}fixed.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line),180,.034,5,false),steel));}
 const facades=createKennedyFacades();facades.position.y=3;fixed.add(facades);
 function sign(text:string,w:number,h:number,bg:string,fg:string){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w);const ctx=canvas.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#806b2c';ctx.lineWidth=16;ctx.strokeRect(9,9,canvas.width-18,canvas.height-18);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${canvas.height*.34}px Georgia`;text.split('\n').forEach((s,i,a)=>ctx.fillText(s,canvas.width/2,canvas.height*(i+.5)/a.length));const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffe5a9,emissiveIntensity:.6,roughness:.5,side:T.DoubleSide});const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.rotation.y=Math.PI;return mesh;}
 box(fixed,4.8,2,.24,5.8,ground(91)+4.7,91,metal);const pizza=sign('Pizzeria\nItalia',4.55,1.75,'#eee3ae','#1b211e');pizza.position.set(5.8,ground(91)+5.7,90.85);fixed.add(pizza);beam(fixed,[10,ground(91)+6.9,91],[3.5,ground(91)+6.9,91],.08,metal);
 for(const [z,text]of[[33,'便利店'],[68,'士多'],[125,'餐廳']] as [number,string][]){const q=sign(text,1.5,.65,'#b6e1bc','#144633');q.position.set(-7.7,ground(z)+3.8,z);fixed.add(q);}
 // Safety barrier, sea-wall chevrons and the bus-stop furniture visible in the reference.
 for(const x of[-8,8])for(let z=15;z<64;z+=1.5){beam(fixed,[x,ground(z),z],[x,ground(z)+1.05,z],.03,white);beam(fixed,[x,ground(z)+1.05,z],[x,ground(z+1.5)+1.05,z+1.5],.025,white);}
 for(const z of[42,80,127]){const x=-8.8,y=ground(z);beam(fixed,[x,y,z],[x,y+3.1,z],.04,metal);const disc=new T.Mesh(new T.CylinderGeometry(.28,.28,.06,18),m(0x9f2830));disc.rotation.x=Math.PI/2;disc.position.set(x,y+3.15,z);fixed.add(disc);box(fixed,.6,1.1,.08,x,y+1.7,z,white);}
 for(const side of[-1,1]){const x=side*8.1,z=62,y=ground(z);beam(fixed,[x,y,z],[x,y+3.8,z],.05,metal);box(fixed,.3,.85,.28,x,y+3,z,dark);for(let i=0;i<3;i++){const bulb=new T.Mesh(new T.SphereGeometry(.08,8,6),i===0?tail:m(i===1?0x685126:0x214f36));bulb.position.set(x,y+3.7-i*.23,z-.16);fixed.add(bulb);}}
 rectangle(0,204,150,3,.2,paving);box(fixed,170,.85,.65,0,1.9,207,m(0x535d62));for(let x=-18;x<=18;x+=1.3)beam(fixed,[x,2.7,207],[x,3.6,207],.03,metal);beam(fixed,[-19,3.6,207],[19,3.6,207],.035,metal);
 const chev=sign('',3.8,1.2,'#e2b544','#15212b');const cc=(chev.material as T.MeshStandardMaterial).map!.image as HTMLCanvasElement;const cg=cc.getContext('2d')!;cg.strokeStyle='#17212b';cg.lineWidth=45;for(let i=0;i<3;i++){const x=150+i*290;cg.beginPath();cg.moveTo(x,55);cg.lineTo(x+100,cc.height/2);cg.lineTo(x,cc.height-55);cg.stroke();}(chev.material as T.MeshStandardMaterial).map!.needsUpdate=true;chev.position.set(1.5,4.2,203.8);fixed.add(chev);
 const seaGeo=new T.PlaneGeometry(20000,14000,1,1);seaGeo.rotateX(-Math.PI/2);const seaMat=m(0x174578,.28,.4);const sea=new T.Mesh(seaGeo,seaMat);sea.position.set(0,0,7207);seaMat.emissive.set(0x123765);seaMat.emissiveIntensity=.55;scene.add(sea);let seaShader:any;
 seaMat.onBeforeCompile=s=>{seaShader=s;s.uniforms.filmTime={value:0};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 seaPoint;').replace('#include <begin_vertex>','#include <begin_vertex>\nseaPoint=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 seaPoint;uniform float filmTime;').replace('#include <color_fragment>','#include <color_fragment>\nfloat wave=sin(seaPoint.z*1.7+sin(seaPoint.x*.15)+filmTime*2.)*.18+sin(seaPoint.z*7.1-seaPoint.x*.3-filmTime*1.4)*.10;float chop=sin(seaPoint.z*3.1+sin(seaPoint.x*.76)*2.+filmTime*1.8)*sin(seaPoint.x*.24-seaPoint.z*2.7-filmTime*.9);diffuseColor.rgb*=1.+wave+chop*.5;');};
 // The distant cargo wharf is a simplified silhouette, beyond the modeled 5km district.
 const dock=new T.Group();scene.add(dock);dock.position.z=3700;const crane=m(0x77564f),slope=m(0x25334d);box(dock,2600,10,220,0,0,2350,m(0x1b2b3c));
 for(let i=0;i<19;i++){const x=-700+i*82,z=2250+(i%3)*30,h=68+(i%4)*9;for(const dx of[-20,20])beam(dock,[x+dx,8,z],[x+dx,8+h,z],1.7,crane);beam(dock,[x-32,h,z],[x+110,h,z],2.1,crane);beam(dock,[x,8,z],[x+30,h,z],1.4,crane);beam(dock,[x+80,h,z],[x+80,18,z],.65,crane);for(const xx of[-15,20,62,100])box(dock,1.2,1.2,1.2,x+xx,h,z,lamp);}
 for(let i=0;i<150;i++){const x=-1100+i*15,z=2215+(i%7)*13;box(dock,11,3+(i%5)*2,8,x,8,z,m([0x554845,0x585854,0x744640,0x3f4b52][i%4]));box(dock,.8,.8,.8,x,14+(i%3)*3,z,lamp);}
 const dots=[];for(let i=0;i<680;i++){const x=-850+(i*73%1700),y=14+(i*17%93),z=2210+(i%7)*12;dots.push(x,y,z);}const dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(dots,3));dock.add(new T.Points(dg,new T.PointsMaterial({color:0xffd27a,size:2.3,sizeAttenuation:false,toneMapped:false})));const hills=new T.Shape();hills.moveTo(-2400,0);for(let x=-2400;x<=2400;x+=150)hills.lineTo(x,120+60*Math.sin(x*.002)+40*Math.sin(x*.008));hills.lineTo(2400,0);const mountain=new T.Mesh(new T.ShapeGeometry(hills),slope);mountain.position.set(0,0,8000);mountain.rotation.y=Math.PI;scene.add(mountain);
 const movers:{o:T.Group;kind:string;phase:number;x?:number;z?:number}[]=[];
 function vehicle(kind:'tram'|'taxi'|'suv'|'sedan'|'bus',color:number,x:number,z:number,yaw=0){const o=buildVehicle(kind,color);o.position.set(x,ground(z)+.04,z);o.rotation.y=yaw;o.traverse(v=>{if(v instanceof T.Mesh){v.castShadow=true;v.receiveShadow=true;if(v.material instanceof T.MeshStandardMaterial){const mat=v.material.clone();mat.envMap=null;mat.roughness=Math.max(mat.roughness,.5);mat.metalness=Math.min(mat.metalness,.3);if(mat instanceof T.MeshPhysicalMaterial)mat.clearcoat=.2;v.material=mat;}}});scene.add(o);return o;}
 const tram=vehicle('tram',0xcf2924,-2,132,Math.PI);movers.push({o:tram,kind:'tram',phase:0});
 const taxi=vehicle('taxi',0xbf251c,1.9,31);movers.push({o:taxi,kind:'taxi',phase:0});
 const van=vehicle('suv',0xeff1e9,-4.6,126,Math.PI);van.scale.set(1.07,1.35,1.25);movers.push({o:van,kind:'van',phase:0});
 for(const [i,z]of[20,43,99,117,138,157].entries())vehicle(i%3===0?'taxi':'suv',i%2?0x253036:0xadb3ae,i%2?-6.6:6.8,z,i%2?Math.PI:0);
 const mini=vehicle('suv',0xb8ac69,4.6,163,Math.PI);mini.scale.set(1.07,1.65,1.55);box(mini,1.9,.24,4.3,0,1.3,0,m(0x3c6954));
 const truck=new T.Group();scene.add(truck);const truckCab=buildVehicle('suv',0xb17734);truckCab.scale.set(1.15,1.45,.75);truck.add(truckCab);box(truck,2.7,1.2,4.5,0,.8,-3.2,m(0x9b6e38));for(const z of[-4.8,-2])for(const x of[-1.25,1.25]){const wheel=new T.Mesh(new T.CylinderGeometry(.42,.42,.23,14),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.42,z);truck.add(wheel);}truck.position.set(-5.5,ground(171),171);truck.rotation.y=Math.PI;
 const coach=vehicle('bus',0xbbae80,-32,195,Math.PI/2);movers.push({o:coach,kind:'coach',phase:0});
 const people:{o:T.Group;start:number;side:number;z:number;walk:boolean}[]=[];
 for(let i=0;i<28;i++){const o=buildPedestrian(i%6);o.scale.setScalar(.94+(i%5)*.027);scene.add(o);const cross=i<15;const side=i%2?1:-1;const z=cross?61+(i%3)*.65:24+(i-15)*11;people.push({o,start:(i%8)*.38,side,z,walk:cross});o.position.set(side*(cross?7.4:9.2),ground(z)+.16,z);}
 const boat=createKennedyFerry();boat.rotation.y=-Math.PI/2;boat.position.set(65,0,520);scene.add(boat);
 const wakeShape=new T.Shape([new T.Vector2(0,0),new T.Vector2(90,-5),new T.Vector2(90,5)]);const wake=new T.Mesh(new T.ShapeGeometry(wakeShape),new T.MeshBasicMaterial({color:0xc6d8ed,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide}));wake.rotation.x=-Math.PI/2;wake.position.set(80,.1,520);scene.add(wake);
 // Merge static architecture to keep this detailed shot inexpensive to render.
 fixed.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();fixed.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);const list=bins.get(o.material)||[];list.push(g);bins.set(o.material,list);}});const merged=new T.Group();for(const [material,list]of bins){const g=mergeGeometries(list,false);list.forEach(g=>g.dispose());if(g){const mesh=new T.Mesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;merged.add(mesh);}}scene.add(merged);fixed.traverse(o=>{if(o instanceof T.Mesh)o.visible=false;});
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new T.Vector2(1920,1080),.13,.35,1.4));composer.addPass(new OutputPass());
 function update(t:number){t=Math.max(0,t);if(seaShader)seaShader.uniforms.filmTime.value=t;
  const u=Math.min(1,.26+t*.095),p=curve.getPoint(u),f=curve.getTangent(u);tram.position.set(p.x,ground(p.z)+.04,p.z);tram.rotation.y=Math.atan2(f.x,f.z);
  taxi.position.z=31+Math.min(t,3.5)*2.6;taxi.position.y=ground(taxi.position.z)+.04;van.position.z=126-t*3.2;van.position.y=ground(van.position.z)+.04;coach.position.x=-28+t*8;
  for(const a of people){const s=Math.max(0,t-a.start);a.o.position.x=a.walk?a.side*(7.4-Math.min(s,6)*2.45):a.side*9.2;a.o.position.z=a.walk?a.z:a.z+Math.sin(t*.1+a.start)*.9;a.o.position.y=ground(a.o.position.z)+.16;a.o.rotation.y=a.walk?-a.side*Math.PI/2:Math.PI;for(const name of['leftArm','rightArm','leftLeg','rightLeg']){const limb=a.o.getObjectByName(name);if(limb)limb.rotation.x=a.walk?Math.sin(s*7)*(name==='leftArm'||name==='rightLeg'?1:-1)*.33:0;}}
  for(const a of people)groundPerson(a.o,(x,z)=>ground(z)+(Math.abs(x)>8.1?.18:Math.abs(x)>7.91?.23:Math.abs(z-62)<1.7?.045:0));
  boat.position.x=65-t*20;boat.position.y=Math.sin(t*1.5)*.08;wake.position.x=boat.position.x+12;
  camera.fov=7;camera.position.set(0,25,-180);camera.lookAt(0,5.8,177);camera.updateProjectionMatrix();
 }
 return{scene,update,setSize:(w:number,h:number)=>composer.setSize(w,h),render:()=>{renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;composer.render();renderer.shadowMap.enabled=false;},dispose:()=>composer.dispose()};
}

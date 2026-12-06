import * as T from 'three';

// A furnished office on the north curtain wall. Keep the original curved panes and their joints.
// Both the live office opening and the ordinary facade follow the same curved storey datum.
export const hendersonStoreyShader=`
float hendersonFloorHeight(vec3 p){
 float azimuth=atan(p.z-580.49,p.x-291.89);
 return p.y+.53*sin(3.*azimuth)+.19*sin(6.*azimuth);
}
float hendersonStorey(float height){return (height-39.07)/5.;}
`;
export const officeBounds='p.x>280.&&p.x<292.&&p.y>39.07&&p.y<43.88&&p.z<558.6&&hendersonStorey(hendersonFloorHeight(p))<.74';
export function office(scene,building){
 const room=new T.Group();room.position.set(286,39.07,558.6);scene.add(room);
 const p=building.geometry.attributes.position, glaze=building.geometry.attributes.glazing;
 const panels=[];
 for(let i=0;i<p.count;i+=3){
  if(glaze.getX(i)!==1)continue;
  const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));
  const box=new T.Box3().setFromPoints(v);
  if(box.max.x>=280&&box.min.x<=292&&box.max.y>=39.07&&box.min.y<=43.88&&box.min.z<558.6)
   for(const q of v)panels.push(q.x,q.y,q.z);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(panels,3));
 const pane=new T.Mesh(geo,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:`${hendersonStoreyShader}
varying vec3 p;void main(){if(!(${officeBounds}))discard;
  vec3 n=normalize(cross(dFdx(p),dFdy(p))),v=normalize(cameraPosition-p);
  float glint=pow(1.-abs(dot(v,n)),3.);
  float reflection=.5+.5*cos(1.2*p.x-.31*p.y+2.3*v.x);
  gl_FragColor=vec4(mix(vec3(.13,.24,.33),vec3(.45,.58,.66),reflection),.065+.2*glint+.045*reflection);}`}));
 scene.add(pane);
 const cube=new T.BoxGeometry(),oval=new T.SphereGeometry(1,14,10),cylinder=new T.CylinderGeometry(1,1,1,12);
 const batches=new Map(),dummy=new T.Object3D();
 const col=new T.Color(),rotation=new T.Matrix4();
 let alignFurniture=false;
 const deskAngles=[-.92,.85,.60];
 function alignDesk(x,z,angle){
  const translate=new T.Matrix4().makeTranslation(-x,0,-z);
  rotation.makeTranslation(x,0,z).multiply(new T.Matrix4().makeRotationY(angle)).multiply(translate);
  alignFurniture=true;
 }
 function part(g,x,y,z,sx,sy,sz,paint,rx=0,ry=0,rz=0){
  let batch=batches.get(g);if(!batch){batch=[];batches.set(g,batch);}
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();batch.push([alignFurniture?dummy.matrix.clone().premultiply(rotation):dummy.matrix.clone(),paint]);
 }
 const box=(...args)=>part(cube,...args),ball=(...args)=>part(oval,...args);
 function beam(a,b,r,paint){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
  dummy.position.copy(start).lerp(end,.5);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());dummy.scale.set(r,delta.length(),r);dummy.updateMatrix();
  if(!batches.has(cylinder))batches.set(cylinder,[]);batches.get(cylinder).push([dummy.matrix.clone(),paint]);
 }
 // Floor and soffit follow the scallop of the outer glass.
 const edge=[-1.45,-2.62,-3.18,-3.26,-2.92,-2.25,-1.35];
 for(let j=0;j<6;j++){
  let x=-6+j*2, v=new Float32Array([x,0,edge[j],x+2,0,edge[j+1],x,0,6,x,0,6,x+2,0,edge[j+1],x+2,0,6]);
  for(const [y,paint] of [[0,0x6c6c68],[4.80,0xd6d8d3]]){
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(v,3));geom.computeVertexNormals();
   const plane=new T.Mesh(geom,new T.MeshBasicMaterial({color:paint,side:T.DoubleSide}));plane.position.y=y;room.add(plane);
  }
 }
 box(0,2.4,6,12,4.8,.13,'#cbcfc9');
 // Acoustic slats and a continuous wash over the pinboard.
 for(let i=0;i<20;i++)box(-5.86+i*.23,2.11,5.86,.050,3.8,.08,'#a48e77');
 box(0,3.60,5.73,11.78,.07,.18,'#edf0e8');
 for(const x of [-4.15,-1.4,1.4,4.15]){
  for(const z of [-.14,3.65])beam([x,3.94,z],[x,4.75,z],.014,'#626565');
  box(x,3.92,1.76,.23,.08,4.52,'#7d817c');
  box(x,3.865,1.76,.218,.033,4.48,'#f0f3eb');
 }
 // Terminate each side wall at the real glazing depth sampled along its front edge.
 const skin=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const ray=new T.Raycaster(),north=new T.Vector3(0,0,1);
 for(const x of [-5.96,5.96]){
  let front=-Infinity;
  for(const dx of [-.055,0,.055])for(const y of [.02,2.4,4.78]){
   ray.set(new T.Vector3(room.position.x+x+dx,room.position.y+y,room.position.z-8),north);
   const hit=ray.intersectObject(skin,false)[0];
   if(!hit)throw new Error('Could not locate the office side wall on the curtain wall');
   front=Math.max(front,hit.point.z-room.position.z);
  }
  front+=.02;
  const back=5.975;box(x,2.4,(front+back)*.5,.11,4.8,back-front,'#9e9a90');
 }
 skin.material.dispose();
 for(const x of [-4.15,-1.4,1.4,4.15]){
  box(x,4.75,1.7,.056,.045,5.7,'#afa99c');
 }
 // Worktables, displays, keyboards, task chairs, paper and mugs.
 function station(x,z,flip,screen,angle){
  alignDesk(x,z,angle);
  const s=flip?1:-1;
  box(x,.78,z,1.75,.075,.86,'#ba9571');
  for(const dx of [-.70,.70])for(const dz of [-.32,.32])box(x+dx,.37,z+dz,.055,.74,.055,'#445056');
  box(x,1.20,z+s*.18,.68,.40,.048,'#3c4a54');box(x,.97,z+s*.18,.05,.17,.055,'#677480');
  box(x,1.21,z+s*.18-s*.029,.61,.34,.012,screen);
  for(let j=0;j<3;j++)box(x-.09+j*.052,1.27-j*.06,z+s*.18-s*.037,.34-j*.06,.012,.007,'#b3e0e7');
  box(x,.83,z-s*.19,.43,.025,.18,'#565e61');
  box(x+.63,.827,z+.04,.24,.017,.32,'#f2e5d5');
  part(cylinder,x-.60,.89,z,.059,.14,.059,'#e4c7a0');
  box(x,.49,z-s*.70,.49,.10,.46,'#43505c');box(x,.77,z-s*.93,.49,.54,.07,'#47555c');
  part(cylinder,x,.29,z-s*.70,.048,.37,.048,'#454b51');
  for(const side of [-1,1])box(x+side*.18,.09,z-s*.70+.06,.062,.055,.36,'#555962');
  alignFurniture=false;
 }
 station(-3.75,.06,false,'#72c5d8',deskAngles[0]);station(-.25,.60,true,'#86d3d6',deskAngles[1]);station(3.40,.52,false,'#8bcee1',deskAngles[2]);
 // Pinboard with a chart, project notes and a low cabinet.
 box(1.2,2.25,5.88,4.9,1.55,.07,'#655d56');box(1.2,2.25,5.83,4.78,1.45,.034,'#e6ded1');
 for(let i=0;i<7;i++){let h=.22+.065*((i*3)%7);box(.12+i*.24,1.94+h*.5,5.80,.13,h,.018,i%2?'#b57761':'#598b92');}
 for(let i=0;i<6;i++)box(2.44+(i%3)*.26,2.15+Math.floor(i/3)*.28,5.8,.17,.16,.016,['#d6b260','#ad878a','#8daab0'][i%3]);
 box(-3.53,.64,5.47,3.9,1.28,.82,'#79695d');
 for(let i=0;i<12;i++)box(-5+i*.18,1.53,5.4,.145,.37+(i%4)*.07,.32,['#68818d','#bca588','#985e53'][i%3]);
 for(const x of [-4.9,4.95]){
  part(cylinder,x,.24,3.8,.26,.48,.26,'#a8947c');
  for(let k=0;k<9;k++){let a=k*2.4,h=.74+(k%4)*.14;beam([x,.33,3.8],[x+.22*Math.cos(a),h,3.8+.22*Math.sin(a)],.015,'#5b694b');ball(x+.22*Math.cos(a),h,3.8+.22*Math.sin(a),.16,.17,.066,'#55725e',0,a,.4);}
 }
 const solid=new T.MeshLambertMaterial({emissive:0x292a29});
 for(const [g,items] of batches){const mesh=new T.InstancedMesh(g,solid,items.length);items.forEach(([matrix,paint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col.set(paint));});room.add(mesh);}
 // Articulated workers. Hands have independent targets at a keyboard, a file, or a colleague.
 // Pool practical light over the desks and leave a softer falloff at the back wall.
 for(const [x,z,colour,intensity] of [[-3,0,0xf3f3e8,22],[2.8,1.6,0xf5f1e6,27],[.3,3.1,0xc5def6,15]]){
  const lamp=new T.PointLight(colour,intensity,8.5,2);lamp.position.set(x,3.53,z);room.add(lamp);
 }
 const workers=[
  [-3.75,.72,Math.PI,'type','#627e8d','#c38d73',0],[-.25,-.06,.15,'type','#ae816d','#d6aa8c',1],
  [3.40,1.2,Math.PI+.2,'type','#6d7982','#b57e62',0],[-1.6,2.30,0,'walk','#62796f','#c8997e',1],
  [2.0,3.78,.88,'point','#956e58','#ce9979',0],[3.25,3.57,-.98,'talk','#747c9a','#a7745d',1]];
 const figures=[];
 const colours=new Map();
 function material(paint){if(!colours.has(paint))colours.set(paint,new T.MeshStandardMaterial({color:paint,roughness:.72,emissive:new T.Color(paint).multiplyScalar(.24)}));return colours.get(paint);}
 for(const [x,z,yaw,role,shirt,skin,longHair] of workers){
  const group=new T.Group();room.add(group);group.position.set(x,0,z);group.rotation.y=yaw;
  const idx=figures.length;
  if(idx<3){
   const [dx,dz]=[[-3.75,.06],[-.25,.60],[3.40,.52]][idx],angle=deskAngles[idx];
   const off=z-dz;group.position.set(dx+Math.sin(angle)*off,0,dz+Math.cos(angle)*off);group.rotation.y+=angle;
  }
  const sit=role==='type',hip=sit?.57:.92,shoulder=hip+.46;
  function mesh(g,paint,xx,yy,zz,sx,sy,sz){const m=new T.Mesh(g,material(paint));m.position.set(xx,yy,zz);m.scale.set(sx,sy,sz);group.add(m);return m;}
  const shape=(paint,xx,yy,zz,sx,sy,sz)=>mesh(oval,paint,xx,yy,zz,sx,sy,sz);
  shape(shirt,0,hip+.27,0,.235,.335,.145);shape('#404957',0,hip,0,.196,.135,.14);
  mesh(cube,'#d6cebd',0,shoulder-.07,.134,.035,.18,.018);
  shape(skin,0,shoulder+.084,.01,.073,.10,.072);
  const collar='#dfd8c8';
  const collarL=mesh(cube,collar,-.057,shoulder+.004,.107,.082,.079,.018);collarL.rotation.z=-.46;
  const collarR=mesh(cube,collar,.057,shoulder+.004,.107,.082,.079,.018);collarR.rotation.z=.46;
  if(idx===0||idx===4){const tie=mesh(cube,idx===0?'#4c525e':'#705959',0,shoulder-.10,.153,.037,.19,.021);tie.rotation.z=.07;}
  const face=new T.Group();face.position.set(0,shoulder+.27,.018);group.add(face);
  function facial(paint,xx,yy,zz,sx,sy,sz){const m=new T.Mesh(oval,material(paint));m.position.set(xx,yy,zz);m.scale.set(sx,sy,sz);face.add(m);}
  facial(skin,0,0,0,.125,.156,.112);facial('#393537',0,.073,-.018,.13,.113,.117);
  facial(skin,0,-.006,.107,.026,.032,.029);for(const side of [-1,1]){facial('#41393a',side*.045,.018,.103,.011,.008,.006);facial(skin,side*.115,-.003,-.006,.022,.041,.025);}
  facial('#413835',-.055,.059,.077,.063,.041,.044);
  if(idx===0||idx===5){
   for(const side of [-1,1]){
    const rim=new T.Mesh(new T.TorusGeometry(.035,.004,5,14),material('#524c49'));rim.scale.y=.73;rim.position.set(side*.047,.024,.104);face.add(rim);
   }
   facial('#514b47',0,.026,.109,.021,.004,.004);
  }
  if(longHair)facial('#493d3a',0,-.038,-.122,.080,.135,.071);
  const limbs=[];
  for(const side of [-1,1]){
   const pieces=[shirt,shirt,skin,'#444e5a','#444e5a','#353a40'].map((paint,i)=>mesh(i===2||i===5?oval:cylinder,paint,0,0,0,1,1,1));
   limbs.push({side,pieces});
  }
  const prop=role==='walk'?mesh(cube,'#bd9770',.20,hip+.11,.20,.24,.31,.048):null;
  figures.push({group,face,limbs,x,z,yaw,role,hip,shoulder,prop});
 }
 const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),line=new T.Vector3();
 function link(mesh,from,to,r){a.fromArray(from);b.fromArray(to);line.subVectors(b,a);mesh.position.copy(a).lerp(b,.5);mesh.scale.set(r,line.length(),r);mesh.quaternion.setFromUnitVectors(up,line.normalize());}
 return t=>{
  for(const [i,f] of figures.entries()){
   const {group,face,role,hip,shoulder}=f;let phase=t*2.75+i*1.72,sit=role==='type',walk=role==='walk';
   // Cross the aisle, slow at the ends and turn before retracing the route.
   if(walk){group.position.x=f.x+1.65*Math.sin((t-48.55)*.98);group.rotation.y=Math.PI*.5*Math.tanh(5*Math.cos((t-48.55)*.98));group.position.y=.021*Math.abs(Math.sin(phase*2));}
   face.rotation.y=(sit?.12:.24)*Math.sin(phase*.50);face.rotation.x=sit?.16+.07*Math.sin(phase*.9):.055*Math.sin(phase);
   for(const {side:s,pieces:m} of f.limbs){
    const stride=Math.sin(phase+(s<0?Math.PI:0)),lift=.5+.5*stride;
    let elbow=[s*.25,shoulder-.22,.05],hand=[s*.24,hip+.11,.10];
    if(sit){elbow=[s*.235,shoulder-.19,.12];hand=[s*.12,.865+.028*Math.sin(t*9+i+s),.50];}
    else if(walk){elbow[2]+=.14*stride;hand[2]+=.23*stride;if(s>0)hand=[.17,hip+.13,.20];}
    else if(role==='point'&&s>0){elbow=[.27,shoulder-.08,.15];hand=[.40+.06*stride,shoulder+.09,.37];}
    else if(role==='talk'&&s<0){elbow=[-.24,shoulder-.22,.10];hand=[-.19,shoulder-.07+.06*stride,.26];}
    link(m[0],[s*.176,shoulder,0],elbow,.076);link(m[1],elbow,hand,.056);m[2].position.fromArray(hand);m[2].scale.set(.053,.043,.071);
    const knee=[s*.108,sit?.48:.47,sit?.34:walk?.15*stride:0],foot=[s*.12,walk?.065+.07*lift:.065,sit?.35:walk?.27*stride:.04];
    link(m[3],[s*.107,hip,0],knee,.096);link(m[4],knee,foot,.077);m[5].position.set(foot[0],foot[1],foot[2]+.043);m[5].scale.set(.083,.064,.145);
   }
  }
 };
}

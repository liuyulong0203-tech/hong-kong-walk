import * as THREE from 'three';
import { groundPerson } from './ground-people';

/** Original reference-inspired adult street cast. Units metres; forward +Z.
 * Ground is y=0 unless root.userData.groundHeight(x,z) supplies local pavement height.
 * Hero is at (16.6,0,42), facing -X. Seated copy is initially hidden; reparent
 * `seated` to the tram and set visible=true. Its origin is the tram floor below the hips.
 * Absolute-time animation is deterministic and never overwrites external parent transforms.
 */
const materials=new Map<string,THREE.MeshStandardMaterial>();
function mat(color:string,roughness=.76){
  const key=color+'/'+roughness;let m=materials.get(key);
  if(!m){m=new THREE.MeshStandardMaterial({color,roughness});materials.set(key,m);}return m;
}
const G={
  box:new THREE.BoxGeometry(1,1,1),
  ball:new THREE.SphereGeometry(1,12,8),
  lowBall:new THREE.SphereGeometry(1,8,6),
  tube:new THREE.CylinderGeometry(1,1,1,10),
  taper:new THREE.CylinderGeometry(1,.78,1,10),
  hair:new THREE.SphereGeometry(1,12,7,0,Math.PI*2,0,Math.PI*.57),
};
const offwhite=mat('#e7e4da'),seam=mat('#c4c2b7'),dark=mat('#292b2c'),skinTones=['#c38f6d','#d2a07d','#b78061','#dab293','#ac7557'];
const tops=['#d9d8ce','#374454','#7c4543','#687260','#718d9c','#303234','#b19a70','#c4b5a3','#4d6470','#77777a'];
const bottoms=['#3a4650','#b6ad97','#474641','#243c50','#7b786b','#58544d'];
function mesh(parent:THREE.Object3D,geometry:THREE.BufferGeometry,material:THREE.Material,
  x:number,y:number,z:number,sx:number,sy:number,sz:number){
  const item=new THREE.Mesh(geometry,material);item.position.set(x,y,z);item.scale.set(sx,sy,sz);
  item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
}
function box(parent:THREE.Object3D,material:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number){return mesh(parent,G.box,material,x,y,z,sx,sy,sz);}
function rod(parent:THREE.Object3D,material:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,radius:number){
  const delta=b.clone().sub(a),mid=a.clone().add(b).multiplyScalar(.5);
  const part=mesh(parent,G.tube,material,mid.x,mid.y,mid.z,radius,delta.length(),radius);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return part;
}
const torsoGeometry=(()=>{
  const vertices:number[]=[],indices:number[]=[],n=16;
  const rings=[[-.235,.165,.125],[-.175,.190,.145],[.10,.227,.132],[.215,.203,.113]];
  for(const [y,width,depth] of rings)for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2;vertices.push(Math.sin(a)*width,y,Math.cos(a)*depth);
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n;indices.push(a,b,a+n,b,b+n,a+n);
  }
  for(const row of [0,rings.length-1]){
    const c=vertices.length/3;vertices.push(0,rings[row][0],0);
    for(let i=0;i<n;i++){
      const a=row*n+i,b=row*n+(i+1)%n;
      if(row===0)indices.push(c,b,a);else indices.push(c,a,b);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
})();

type Rig={person:THREE.Group;head:THREE.Group;arms:[THREE.Group,THREE.Group];elbows:[THREE.Group,THREE.Group];
  hands:[THREE.Group,THREE.Group];legs:[THREE.Group,THREE.Group];knees:[THREE.Group,THREE.Group];
  soles:[THREE.Mesh,THREE.Mesh];scale:number;bagHand:number};
function bag(parent:THREE.Object3D,color:string,shopping:boolean){
  const m=mat(color),g=new THREE.Group();g.name=shopping?'shopping-bag':'handbag';parent.add(g);
  g.position.set(.035,-.22,.025);
  box(g,m,0,-.10,0,shopping?.22:.20,shopping?.26:.17,.105);
  for(const x of [-.069,.069])rod(g,m,new THREE.Vector3(x,.025,0),new THREE.Vector3(x,.135,0),.009);
  rod(g,m,new THREE.Vector3(-.069,.135,0),new THREE.Vector3(.069,.135,0),.009);
  return g;
}
function backpack(person:THREE.Group,color:string){
  const m=mat(color);
  mesh(person,G.ball,m,0,1.19,-.19,.156,.205,.094);
  box(person,m,0,1.13,-.281,.205,.16,.041);
  for(const side of [-1,1]){
    const strap=box(person,m,side*.136,1.25,.127,.027,.30,.020);strap.rotation.z=-side*.07;
  }
}
function makeAdult(style:number,hero=false):Rig{
  const person=new THREE.Group();const skin=mat(skinTones[hero?1:style%skinTones.length]);
  const shirt=hero?offwhite:mat(tops[style%tops.length]);
  const trousers=hero?mat('#c8c0aa'):mat(bottoms[style%bottoms.length]);
  const shoes=mat(style%4===0?'#dbd8cc':'#353534');
  const female=!hero&&style%5===2;
  const body=mesh(person,torsoGeometry,shirt,0,1.185,0,female?.88:1,1,1);body.name='shirt-torso';
  mesh(person,G.lowBall,trousers,0,.945,0,.174,.112,.12);
  mesh(person,G.tube,skin,0,1.448,0,.060,.105,.058);
  const head=new THREE.Group();head.name='head';head.position.set(0,1.48,0);person.add(head);
  mesh(head,hero?G.ball:G.lowBall,skin,0,.155,.007,.108,.138,.104);
  mesh(head,G.lowBall,skin,0,.138,.107,.022,.026,.029);
  for(const side of [-1,1]){
    mesh(head,G.lowBall,skin,side*.108,.149,0,.019,.034,.024);
    if(hero){
      box(head,dark,side*.043,.177,.104,.027,.007,.007);
      box(head,mat('#41332b'),side*.043,.195,.097,.036,.008,.007);
    }
  }
  const hairColor=mat(style%9===4?'#766b5d':style%7===2?'#453a31':'#202223');
  mesh(head,G.hair,hairColor,0,.18,-.008,.113,.126,.108);
  if(female){
    mesh(head,G.lowBall,hairColor,0,.098,-.075,.117,.118,.068);
    if(style%2===0)mesh(head,G.lowBall,hairColor,0,.105,-.153,.040,.10,.050);
  }
  if(hero){
    for(let i=0;i<4;i++){
      const lock=mesh(head,G.lowBall,hairColor,-.073+i*.043,.272+Math.sin(i)*.008,-.002,.041,.035,.088);
      lock.rotation.z=.20;
    }
    // Rolled-collar shirt details remain readable in the back-of-traveler shot.
    for(const side of [-1,1]){
      const collar=box(person,offwhite,side*.068,1.425,.067,.095,.073,.054);collar.rotation.z=side*.35;
    }
    box(person,seam,0,1.32,-.133,.362,.007,.007);
    box(person,seam,0,1.116,-.146,.007,.335,.006);
    box(person,seam,0,1.196,.143,.016,.355,.009);
    for(let i=0;i<5;i++)mesh(person,G.lowBall,mat('#b0aea3'),0,1.34-i*.064,.151,.006,.006,.003);
    box(person,seam,-.112,1.247,.137,.087,.087,.007);
    box(person,shirt,-.112,1.253,.144,.077,.080,.006);
    for(const side of [-1,1]){
      const fold=box(person,seam,side*.175,1.064,-.115,.006,.16,.006);fold.rotation.z=-side*.08;
    }
    box(person,mat('#5a5144'),0,.95,.087,.285,.030,.054);
    box(person,mat('#a4a39b'),0,.95,.118,.041,.036,.008);
  }
  const arms:THREE.Group[]=[],elbows:THREE.Group[]=[],hands:THREE.Group[]=[],legs:THREE.Group[]=[],knees:THREE.Group[]=[],soles:THREE.Mesh[]=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.name=side<0?'leftArm':'rightArm';arm.position.set(side*(female?.221:.238),1.398,0);person.add(arm);
    mesh(arm,G.lowBall,shirt,0,-.025,0,.083,.085,.084);
    mesh(arm,G.taper,shirt,0,hero?-.13:-.094,0,.078,hero?.235:.164,.079);
    if(hero){
      mesh(arm,G.tube,offwhite,0,-.242,0,.076,.066,.078);
      mesh(arm,G.tube,seam,0,-.269,0,.076,.009,.078);
    }else mesh(arm,G.taper,skin,0,-.217,0,.051,.142,.051);
    const elbow=new THREE.Group();elbow.name='elbow';elbow.position.y=-.29;arm.add(elbow);
    mesh(elbow,G.lowBall,skin,0,0,0,.049,.050,.049);
    mesh(elbow,G.taper,skin,0,-.114,0,.046,.224,.047);
    const hand=new THREE.Group();hand.name=side<0?'leftHand':'rightHand';hand.position.y=-.255;elbow.add(hand);
    mesh(hand,G.lowBall,skin,0,-.005,0,.038,.061,.033);
    if(hero)mesh(hand,G.lowBall,skin,-side*.032,.009,.018,.012,.032,.014);
    const leg=new THREE.Group();leg.name=side<0?'leftLeg':'rightLeg';leg.position.set(side*.092,.925,0);person.add(leg);
    mesh(leg,G.taper,trousers,0,-.181,0,.087,.364,.094);
    const knee=new THREE.Group();knee.name='knee';knee.position.y=-.40;leg.add(knee);
    mesh(knee,G.lowBall,trousers,0,.012,0,.070,.078,.075);
    mesh(knee,G.taper,trousers,0,-.192,0,.066,.382,.073);
    mesh(knee,G.tube,skin,0,-.407,0,.041,.092,.043);
    mesh(knee,G.lowBall,shoes,0,-.461,.063,.076,.063,.139);
    const sole=box(knee,shoes,0,-.512,.067,.137,.026,.247);sole.name='shoe-sole';
    arms.push(arm);elbows.push(elbow);hands.push(hand);legs.push(leg);knees.push(knee);soles.push(sole);
  }
  if(hero){
    const watch=mesh(elbows[0],G.tube,mat('#706d65'),0,-.196,0,.049,.038,.049);watch.name='wristwatch';
    box(elbows[0],dark,0,-.196,.05,.039,.035,.012);
  }
  let bagHand=-1;
  if(!hero){
    if(style%4===0)backpack(person,style%8===0?'#5b655b':'#775f49');
    else if(style%4===1){bagHand=1;bag(hands[1],style%3===0?'#a9a18c':'#665447',style%2===1);}
    else if(style%4===2){bagHand=0;bag(hands[0],'#847465',false);}
  }
  const scale=hero?1:(.92+(style*7%11)*.012);person.scale.setScalar(scale);
  person.userData={adult:true,rigNames:['head','leftArm','rightArm','leftLeg','rightLeg'],style,bodyHeightMeters:1.79*scale};
  return {person,head,arms:arms as Rig['arms'],elbows:elbows as Rig['elbows'],hands:hands as Rig['hands'],
    legs:legs as Rig['legs'],knees:knees as Rig['knees'],soles:soles as Rig['soles'],scale,bagHand};
}
const q=new THREE.Quaternion(),v=new THREE.Vector3(),matrix=new THREE.Matrix4();
function targetHand(r:Rig,index:number,target:THREE.Vector3){
  const direction=target.clone().sub(r.arms[index].position),distance=THREE.MathUtils.clamp(direction.length(),.04,.541);
  direction.normalize();const along=(.29*.29-.255*.255+distance*distance)/(2*distance);
  const pole=new THREE.Vector3(index===0?-1:1,-.4,.08);pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  const upper=direction.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,.29*.29-along*along)));
  const lower=direction.clone().multiplyScalar(distance).sub(upper);
  r.arms[index].quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),upper.normalize());
  q.setFromUnitVectors(new THREE.Vector3(0,-1,0),lower.normalize());
  r.elbows[index].quaternion.copy(r.arms[index].quaternion).invert().multiply(q);
}
function footOffset(r:Rig){
  let min=Infinity;
  for(let i=0;i<2;i++){
    r.legs[i].updateMatrix();r.knees[i].updateMatrix();r.soles[i].updateMatrix();
    matrix.copy(r.legs[i].matrix).multiply(r.knees[i].matrix).multiply(r.soles[i].matrix);
    for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      v.set(x,y,z).applyMatrix4(matrix);min=Math.min(min,v.y);
    }
  }
  return -min*r.scale;
}
function gait(r:Rig,t:number,phase:number,speed:number){
  const cycle=t*(3.45+speed*.84)+phase,amplitude=.23+speed*.052;
  for(let i=0;i<2;i++){
    const c=cycle+i*Math.PI,swing=Math.sin(c);
    r.legs[i].rotation.set(swing*amplitude,0,0);
    r.knees[i].rotation.set(Math.max(0,swing)*.35,0,0);
    r.arms[i].rotation.set(-swing*(r.bagHand===i?.085:.21),0,i===0?-.025:.025);
    r.elbows[i].rotation.set(r.bagHand===i?-.065:-.17,0,0);
  }
  r.head.rotation.y=Math.sin(t*.43+phase)*.10;
}
function glasses(head:THREE.Group){
  for(const side of [-1,1]){
    box(head,dark,side*.047,.180,.109,.084,.058,.014);
    box(head,mat('#26353b',.25),side*.047,.180,.118,.070,.043,.006);
    box(head,dark,side*.092,.183,.038,.009,.009,.140);
  }
  box(head,dark,0,.185,.112,.020,.009,.010);
}
function smartphone(){
  const g=new THREE.Group();g.name='hero-smartphone';
  box(g,mat('#727873',.45),0,0,0,.087,.165,.015);
  box(g,dark,0,0,-.009,.082,.158,.003);
  box(g,mat('#68878b',.3),0,-.002,-.011,.071,.138,.002);
  box(g,dark,-.024,.049,.009,.026,.044,.006);return g;
}
const smooth=(a:number,b:number,t:number)=>{const f=THREE.MathUtils.clamp((t-a)/(b-a),0,1);return f*f*(3-2*f);};
const modulo=(n:number,m:number)=>((n%m)+m)%m;

export type StreetCast={root:THREE.Group;hero:THREE.Group;seated:THREE.Group;update:(t:number)=>void};
export function createStreetCast():StreetCast{
  const root=new THREE.Group();root.name='hong-kong-street-cast';
  const heroRig=makeAdult(0,true),hero=heroRig.person;hero.name='hero-traveler';hero.position.set(16.6,0,42);hero.rotation.y=-Math.PI/2;
  hero.userData.animation='photo';root.add(hero);const phone=smartphone();hero.add(phone);
  const seated=new THREE.Group();seated.name='tram-passenger';seated.visible=false;
  const seatedRig=makeAdult(0,true);seatedRig.person.name='seated-traveler-rig';seated.add(seatedRig.person);root.add(seated);glasses(seatedRig.head);
  seated.userData={role:'seated hero copy',initiallyHidden:true,floorOrigin:true,seatHeightMeters:.50,facing:'+Z',reparentable:true};
  for(let i=0;i<2;i++){
    seatedRig.legs[i].rotation.x=-Math.PI/2;seatedRig.knees[i].rotation.x=Math.PI/2;
  }
  seatedRig.person.position.y=footOffset(seatedRig);
  const cast:{rig:Rig;lane:number;slot:number;crossing:boolean;phase:number;speed:number}[]=[];
  for(let i=0;i<36;i++){
    const r=makeAdult(i+1);r.person.name=`street-adult-${String(i+1).padStart(2,'0')}`;root.add(r.person);
    const crossing=i<16,lane=crossing?Math.floor(i/4):Math.floor((i-16)/5),slot=crossing?i%4:(i-16)%5;
    const speed=crossing?[.79,.97,.86,1.03][lane]:[.73,.91,.82,1.04][lane];
    r.person.userData.zone=crossing?'zebra-crossing':'sidewalk';
    cast.push({rig:r,lane,slot,crossing,phase:(i*2.399963)%Math.PI*2,speed});
  }
  // Retain the named crowd skeletons for placement, but submit shared meshes in
  // instanced batches so 36 independently animated people do not cost 1,200 draws.
  const instanceRoot=new THREE.Group();instanceRoot.name='crowd-render-batches';root.add(instanceRoot);
  const byResource=new Map<string,{geometry:THREE.BufferGeometry;material:THREE.Material;sources:THREE.Mesh[]}>();
  for(const member of cast)member.rig.person.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const material=object.material as THREE.Material,key=object.geometry.uuid+'/'+material.uuid;
    let entry=byResource.get(key);
    if(!entry){entry={geometry:object.geometry,material,sources:[]};byResource.set(key,entry);}
    entry.sources.push(object);object.visible=false;
  });
  const batches=Array.from(byResource.values()).map(entry=>{
    const instance=new THREE.InstancedMesh(entry.geometry,entry.material,entry.sources.length);
    instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);instance.castShadow=true;instance.receiveShadow=true;
    instance.frustumCulled=false;instance.name='animated-crowd-batch';instanceRoot.add(instance);
    return {instance,sources:entry.sources};
  });
  const inverseRoot=new THREE.Matrix4(),instanceMatrix=new THREE.Matrix4(),hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
  const update=(time:number)=>{
    const t=Number.isFinite(time)?time:0;
    root.userData.groundContactMax=0;
    const ground=(x:number,z:number)=>{
      const fn=root.userData.groundHeight;
      return typeof fn==='function'?Number(fn(x,z))||0:0;
    };
    for(const entry of cast){
      const {rig:r,lane,slot,crossing,phase,speed}=entry;
      if(crossing){
        const direction=lane<2?1:-1;
        r.person.position.x=direction*(-17+modulo(slot*8.5+t*speed+lane*.94,34));
        r.person.position.z=Number(root.userData.crossingZ||0)+[-2.25,-.75,.75,2.25][lane]+Math.sin(t*.24+phase)*.075;
        r.person.rotation.y=direction*Math.PI/2;
      }else{
        const side=lane<2?-1:1,direction=lane%2===0?1:-1;
        r.person.position.x=side*(lane%2===0?15.25:17.7)+Math.sin(t*.18+phase)*.07;
        r.person.position.z=20+modulo(slot*17+direction*t*speed+lane*4.7,90);
        r.person.rotation.y=direction>0?0:Math.PI;
      }
      gait(r,t,phase,speed);r.person.position.y=ground(r.person.position.x,r.person.position.z)+footOffset(r);
      if(typeof root.userData.groundHeight==='function'){
        const contact=groundPerson(r.person,root.userData.groundHeight);
        root.userData.groundContactMax=Math.max(root.userData.groundContactMax,contact.contactError,contact.penetration);
      }
    }
    const mode=hero.userData.animation;
    if(mode==='walk'){
      gait(heroRig,t,.45,.82);phone.visible=false;
      hero.position.y=ground(hero.position.x,hero.position.z)+footOffset(heroRig);
    }else if(mode!=='none'){
      for(let i=0;i<2;i++){heroRig.legs[i].rotation.set(0,0,0);heroRig.knees[i].rotation.set(0,0,0);}
      const cycle=modulo(t,25),lift=mode==='idle'?0:smooth(5.5,9,cycle)*(1-smooth(16,19,cycle));
      const right=new THREE.Vector3(.238,.873,.062).lerp(new THREE.Vector3(.112,1.495,.378),lift);
      const left=new THREE.Vector3(-.25,.878,.043).lerp(new THREE.Vector3(.016,1.49,.364),lift*.98);
      targetHand(heroRig,1,right);targetHand(heroRig,0,left);
      phone.visible=mode!=='idle';phone.position.copy(right).add(new THREE.Vector3(-.040,.071,.012));
      phone.rotation.set(-.16*lift,0,-.04*(1-lift));
      heroRig.head.rotation.set(-.055*lift,Math.sin(t*.52)*.15+.065*Math.sin(t*.19),0);
      hero.position.y=ground(hero.position.x,hero.position.z)+footOffset(heroRig);
    }
    // Seated copy keeps its own local origin, so its new tram parent is respected.
    seatedRig.head.rotation.set(-.035,Math.sin(t*.34)*.19-.16,0);
    targetHand(seatedRig,0,new THREE.Vector3(-.115,.935,.295));
    targetHand(seatedRig,1,new THREE.Vector3(.12,.945,.31));
    seatedRig.person.position.y=footOffset(seatedRig);
    root.updateWorldMatrix(true,true);inverseRoot.copy(root.matrixWorld).invert();
    for(const batch of batches){
      batch.sources.forEach((source,index)=>{
        let shown=true,parent=source.parent;
        while(parent&&parent!==root){if(!parent.visible){shown=false;break;}parent=parent.parent;}
        instanceMatrix.copy(inverseRoot).multiply(source.matrixWorld);
        batch.instance.setMatrixAt(index,shown?instanceMatrix:hiddenMatrix);
      });
      batch.instance.instanceMatrix.needsUpdate=true;
    }
  };
  root.userData={crowdCount:36,crossingCount:16,sidewalkCount:20,heroName:'hero-traveler',seatedName:'tram-passenger',
    crossingBounds:{x:[-17,17],z:[-2.4,2.4]},sidewalkZ:[20,110],forwardAxis:'+Z',groundY:0,
    heroAnimationModes:['photo','walk','idle','none'],crowdInstancedBatches:batches.length,
    placementNote:'Set root.userData.groundHeight=(x,z)=>localPavementY for the hilly street. Paths loop at their outer boundaries.',
    seatedNote:'Default hidden. Reparent cast.seated into the tram, set its transform relative to the seat, then visible=true. Its origin is floor under the pelvis; seat cushion top about 0.50m.'};
  update(0);return{root,hero,seated,update};
}

import * as T from 'three';

/** Photo-estimated 65 cm toy with pearl shell, open loop grip and green/blue LEDs. */
export function createWaterGun(){
 const root=new T.Group();root.name='Held_water_gun';root.scale.set(1,.80,1);
 const shell=new T.MeshStandardMaterial({color:0xf2f0e6,roughness:.29,metalness:.08}),grey=new T.MeshStandardMaterial({color:0x747d83,roughness:.45,metalness:.16}),dark=new T.MeshStandardMaterial({color:0x263743,roughness:.5});
 const green=new T.MeshBasicMaterial({color:0x55ffad,toneMapped:false}),blue=new T.MeshBasicMaterial({color:0x8e9eff,toneMapped:false});
 function rounded<P extends T.Path>(p:P,points:number[][]){const v=points.map(([z,y])=>new T.Vector2(z,y));v.forEach((b,i)=>{const a=v[(i+v.length-1)%v.length],c=v[(i+1)%v.length],entry=b.clone().lerp(a,Math.min(.28,.024/b.distanceTo(a))),exit=b.clone().lerp(c,Math.min(.28,.024/b.distanceTo(c)));if(i===0)p.moveTo(entry.x,entry.y);else p.lineTo(entry.x,entry.y);p.quadraticCurveTo(b.x,b.y,exit.x,exit.y);});p.closePath();return p;}
 function profile(points:number[][],holes:number[][][]=[],depth=.074){const s=rounded(new T.Shape(),points);for(const h of holes)s.holes.push(rounded(new T.Path(),h));const g=new T.ExtrudeGeometry(s,{depth,steps:1,bevelEnabled:true,bevelSegments:3,bevelSize:.008,bevelThickness:.007,curveSegments:6});g.translate(0,0,-depth/2);g.rotateY(-Math.PI/2);return g;}
 function add(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=true;root.add(mesh);return mesh;}
 add(profile([[-.10,-.12],[.15,-.12],[.21,-.08],[.27,.045],[.50,.065],[.55,.115],[.55,.225],[.52,.25],[.40,.258],[-.095,.204]],[[[-.036,-.071],[-.034,.065],[.164,.094],[.17,.012],[.126,-.069]]]),shell);
 for(const side of [-1,1]){
  add(profile([[.28,.069],[.47,.08],[.49,.11],[.45,.125],[.29,.125]],[],.006),grey,side*.045).name='Watergun_grey_side_insert';
  const glow=add(new T.CapsuleGeometry(.0055,.13,3,8),green,side*.047,.182,.32);glow.rotation.x=Math.PI/2;
  const lamp=add(new T.CapsuleGeometry(.007,.032,3,8),blue,side*.047,.146,.16);lamp.rotation.x=Math.PI/2;
  const button=add(new T.CylinderGeometry(.012,.012,.007,16),grey,side*.047,.067,-.018);button.rotation.z=Math.PI/2;
  for(let i=0;i<4;i++)add(new T.BoxGeometry(.002,.017,.002),grey,side*.044,.11,.215+i*.006);
  add(new T.BoxGeometry(.002,.003,.17),grey,side*.045,.094,-.003);
 }
 const cap=add(new T.BoxGeometry(.086,.024,.24),grey,0,-.132,.021);cap.rotation.x=-.035;
 const trigger=add(new T.CapsuleGeometry(.008,.030,3,8),dark,0,.048,.047);trigger.rotation.x=-.28;
 const bezel=add(new T.CylinderGeometry(.023,.025,.016,16),grey,0,.171,.56);bezel.rotation.x=Math.PI/2;
 const nozzle=add(new T.CylinderGeometry(.010,.010,.017,12),dark,0,.171,.572);nozzle.rotation.x=Math.PI/2;
 const tip=new T.Object3D();tip.name='Watergun_nozzle';tip.position.set(0,.171,.586);root.add(tip);
 const label=document.createElement('canvas');label.width=256;label.height=96;const ctx=label.getContext('2d')!;ctx.clearRect(0,0,256,96);ctx.fillStyle='#78818a';ctx.font='italic 900 55px Arial';ctx.fillText('MG',12,57);ctx.fillStyle='#d99957';ctx.fillRect(112,20,9,35);ctx.font='12px Arial';ctx.fillStyle='#78818a';ctx.fillText('ELECTRIC WATER TOY',12,83);
 const texture=new T.CanvasTexture(label),decal=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide});
 for(const side of [-1,1]){const badge=add(new T.PlaneGeometry(.084,.032),decal,side*.046,.144,-.045);badge.rotation.y=side*Math.PI/2;}
 return {root,tip,dispose(){texture.dispose();}};
}

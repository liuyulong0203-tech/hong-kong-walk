import * as T from 'three';
import {daylight} from './light.js';

function lettering(brand){
 const canvas=document.createElement('canvas');
 canvas.width=1024; canvas.height=256;
 const ctx=canvas.getContext('2d');
 if(brand==='CKH'){
  // Individual red letters and the open hexagonal C share one translucent carrier.
  ctx.strokeStyle='#ef5141';ctx.lineWidth=15;ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(344,60);ctx.lineTo(235,35);ctx.lineTo(151,86);
  ctx.lineTo(151,172);ctx.lineTo(237,220);ctx.lineTo(333,190);ctx.stroke();
  ctx.fillStyle='#ee5545';ctx.font='bold 188px Helvetica Neue, sans-serif';
  ctx.textAlign='left';ctx.fillText('KH',274,194);
 }else{
  ctx.fillStyle='#26282c';ctx.fillRect(0,0,1024,256);
  ctx.fillStyle=brand==='AIA'?'#a42033':'#912e32';
  ctx.fillRect(8,8,1008,240);
  ctx.fillStyle='#fff3ed';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=brand==='AIA'?'bold 210px Helvetica Neue, sans-serif':'600 126px PingFang TC, sans-serif';
  ctx.fillText(brand,512,136,954);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.anisotropy=8;
 return texture;
}
function mount(scene,face,center,brand,width,height){
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{art:{value:lettering(brand)},daylight},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D art;uniform float daylight;varying vec2 v;
    void main(){vec4 ink=texture2D(art,v);if(ink.a<.01)discard;
    gl_FragColor=vec4(ink.rgb*mix(.91,.63,daylight),ink.a);}`});
 const sign=new T.Mesh(new T.PlaneGeometry(width,height),material);
 sign.name='楼顶标识 · '+brand;
 sign.position.copy(center).addScaledVector(face,.28);
 sign.rotation.y=Math.atan2(face.x,face.z);
 scene.add(sign);
}
export function roofSigns(scene,records,cheungKong){
 // The Center has a stepped blue crown and a short magenta mast in both exposures.
 const tower=records.get(67579),top=tower.b+tower.h;
 const crown=new T.Group();crown.name='中環中心 · 藍色樓冠與紫紅天線';
 crown.position.set(tower.x,top,tower.z);scene.add(crown);
 const steel=new T.MeshBasicMaterial({color:'#30455c'});
 function crownLight(hex){
  return new T.ShaderMaterial({uniforms:{daylight,tint:{value:new T.Color(hex)}},
   vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform float daylight;uniform vec3 tint;void main(){gl_FragColor=vec4(mix(tint*1.3,vec3(.17,.21,.26),daylight),1.);}'});
 }
 // The cyan edges and the narrow blue crown mark the Standard Chartered tower next to HSBC.
 const sc=records.get(4449),ring=sc.r[0][0];
 const scBlue=crownLight('#36a4f4'),scGreen=crownLight('#31c89d');
 function tube(start,end,r,material){
  const axis=end.clone().sub(start);
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,axis.length(),5),material);
  mesh.position.copy(start).lerp(end,.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());scene.add(mesh);
 }
 const outline=ring.filter((point,i)=>i+1<ring.length&&Math.hypot(ring[i+1][0]-point[0],ring[i+1][1]-point[1])>9);
 for(const [index,[x,z]] of outline.entries()){
  const y=sc.b+sc.h;
  tube(new T.Vector3(x,sc.b+5,z),new T.Vector3(x,y-.8,z),.29,index%2?scGreen:scBlue);
 }
 for(let i=0;i<ring.length-1;i++){
  const [x,z]=ring[i],[xx,zz]=ring[i+1],y=sc.b+sc.h-.8;
  tube(new T.Vector3(x,y,z),new T.Vector3(xx,y,zz),.37,scBlue);
 }
 const blue=crownLight('#69afff'),pink=crownLight('#fa36d4');
 for(const [i,r] of [24,21,16,11].entries()){
  const tier=new T.Mesh(new T.CylinderGeometry(r*.85,r,3.7,8),steel);
  tier.position.y=1.85+i*3.7;crown.add(tier);
  const trim=new T.Mesh(new T.CylinderGeometry(r+.08,r+.08,.55,8),blue);
  trim.position.y=.4+3.7*i;crown.add(trim);
 }
 const mast=new T.Mesh(new T.CylinderGeometry(.18,1.0,35,8),pink);
 mast.position.y=32;crown.add(mast);
 for(const y of [18,23,26]){const collar=new T.Mesh(new T.CylinderGeometry(2.4,2.4,.7,8),pink);collar.position.y=y;crown.add(collar);}
 // Each harbour-facing board sits on its own building's measured footprint edge.
 for(const [id,edge,brand,w,h] of [[4447,7,'AIA',23,6.6],[317142,1,'長江集團中心二期',29,4.6]]){
  const rec=records.get(id),ring=rec.r[0][0],[ax,az]=ring[edge],[bx,bz]=ring[edge+1];
  const center=new T.Vector3((ax+bx)/2,rec.b+rec.h-h/2-1.0,(az+bz)/2);
  const face=new T.Vector3(bz-az,0,ax-bx).normalize();
  if(face.x*(center.x-rec.x)+face.z*(center.z-rec.z)<0)face.negate();
  mount(scene,face,center,brand,w,h);
 }
 // Intersect the detailed tower, which has a separate crown and projecting mullions.
 const bounds=cheungKong.userData.bounds,center=bounds.getCenter(new T.Vector3());
 center.y=bounds.max.y-4.2;
 const towardHarbour=new T.Vector3(.68,0,-.73).normalize();
 const origin=center.clone().addScaledVector(towardHarbour,100);
 const hit=new T.Raycaster(origin,towardHarbour.clone().negate()).intersectObject(cheungKong)[0];
 if(!hit)throw new Error('Cannot locate Cheung Kong Center crown');
 const face=hit.face.normal.clone();
 if(face.dot(towardHarbour)<0)face.negate();
 const offset=new T.Vector3(face.z,0,-face.x).multiplyScalar(9.6);
 mount(scene,face,hit.point.add(offset),'CKH',19,5);
}

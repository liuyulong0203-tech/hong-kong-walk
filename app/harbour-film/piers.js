// World coordinates follow the surveyed pier footprints. Sections follow the public pier photos.
import * as T from 'three';
const box=new T.BoxGeometry(1,1,1),rod=new T.CylinderGeometry(1,1,1,12);
const v=(x,y,z)=>new T.Vector3(x,y,z);
function kit(world,x,z,heading,name){
 const group=new T.Group();group.name=name;group.position.set(x,0,z);group.rotation.y=heading;world.add(group);
 const panels=new Map(),batches=new Map(),dummy=new T.Object3D(),up=v(0,1,0);
 function place(g,p,size,shade,orientation){
  dummy.position.copy(p);dummy.scale.copy(size);
  if(orientation)dummy.quaternion.copy(orientation);else dummy.rotation.set(0,0,0);
  dummy.updateMatrix();if(!batches.has(g))batches.set(g,[]);batches.get(g).push([dummy.matrix.clone(),shade]);
 }
 function slab(x,y,z,w,h,l,c,rz=0){
  place(box,v(x,y,z),v(w,h,l),c,new T.Quaternion().setFromAxisAngle(v(0,0,1),rz));
 }
 function bar(a,b,r,c){
  const len=b.clone().sub(a);place(rod,a.clone().lerp(b,.5),v(r,len.length(),r),c,new T.Quaternion().setFromUnitVectors(up,len.normalize()));
 }
 function panel(points,color){
  if(!panels.has(color))panels.set(color,[]);
  panels.get(color).push(...points.flatMap(k=>k.toArray()));
 }
 function label(text,width,height,x,y,z,angle=0,background='#304849',ink='#efe9cd'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,512,96);ctx.fillStyle=ink;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 58px PingFang TC, sans-serif';ctx.fillText(text,256,50,480);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
  sign.position.set(x,y,z);sign.rotation.y=angle;group.add(sign);
 }
 // Soft luminous bounce within sheltered galleries, baked in local space for both camera passes.
 function litMaterial(){
  const mat=new T.MeshStandardMaterial({roughness:.62,metalness:.13});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 pierPos;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n pierPos=(instanceMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 pierPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`float fixture=.42+.58*exp(-.19*pow(mod(pierPos.z+42.9,7.8)-3.9,2.));
    float shelter=smoothstep(2.65,4.18,pierPos.y)*(1.-smoothstep(8.85,10.1,pierPos.y));
    outgoingLight += diffuseColor.rgb*vec3(.76,.67,.46)*shelter*fixture;
    #include <opaque_fragment>`);
  };return mat;
 }
 function flush(){
  for(const [color,vertices] of panels){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
   group.add(new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.4,metalness:.16,side:T.DoubleSide})));
  }
  for(const [geometry,entries] of batches){
   const mesh=new T.InstancedMesh(geometry,litMaterial(),entries.length);
   entries.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color));});group.add(mesh);
  }
 }
 function light(x,y,z,w,h,l){
  const glow=new T.Mesh(box,new T.MeshBasicMaterial({color:'#fff2d5'}));glow.scale.set(w,h,l);glow.position.set(x,y,z);group.add(glow);
 }
 return {slab,bar,panel,label,flush,group,light};
}
const steel='#a6ada6',cream='#cac8b8',green='#587773',rubber='#252a2c',deck='#9a9081';
function publicPier(world,cx,cz,number){
 // Local +z points towards the harbour. Three landing openings on each flank.
 const k=kit(world,cx,cz,1.90,'中環公眾碼頭 '+number);
 const half=42,side=8.5,level=4.23;
 k.slab(0,level-.40,0,12.35,.80,half*2,deck);
 for(let j=0;j<3;j++)for(const sign of [-1,1]){
  const lo=-half+j*28,edge=sign*side;
  k.slab(sign*7.32,level-.4,lo+16.8,2.4,.80,22.35,deck);
  k.slab(sign*8.18,1.62,lo+16.8,.43,4.2,22.3,'#62665e');
  for(let i=0;i<14;i++){
   const top=level-2.6+i*.19;
   k.slab(sign*7.32,top-.18,lo+.19+i*.39,2.35,.36,.42,'#8d8479');
  }
  for(let s=6;s<28;s+=1.14)k.slab(edge,1.60,lo+s,.24,4.35,.32,rubber);
  for(let s=6;s<28;s+=2.7)k.bar(v(edge,level,lo+s),v(edge,level+1.05,lo+s),.047,steel);
  for(const h of [.50,1.05])k.bar(v(edge,level+h,lo+5.65),v(edge,level+h,lo+27.8),.049,steel);
  k.slab(sign*6.14,level+.045,lo+4,.17,.07,6.9,'#c7a551');
 }
 for(let z=-39;z<=40;z+=7.8){
  for(const s of [-1,1]){
   const x=s*5.05;
   k.slab(x,6.34,z,.44,4.2,.55,cream);
   for(let j=0;j<5;j++)k.slab(x,8.19+j*.17,z,.47+j*.13,.19,.55+j*.20,cream);
   k.bar(v(x,1.15,z),v(x,3.85,z),.68,'#51534a');
   k.light(x,7.18,z,.50,.30,.59);
   k.light(s*6.14,4.62,z,.15,.32,.19);
   k.slab(s*3.55,level+.023,z,2.45,.036,3.85,'#ada394');
   k.slab(s*4.72,8.50,z,1.75,.17,3.2,'#e0d9bd');
  }
 }
 const roof=(x)=>9.16+1.12*(1-(x/9.05)**2);
 // A rounded concrete head projects beyond the last roof bay.
 const nose=new T.Shape();nose.moveTo(-side,0);nose.lineTo(side,0);nose.absellipse(0,0,side,3.2,0,Math.PI,false,0);nose.closePath();
 const head=new T.Mesh(new T.ExtrudeGeometry(nose,{depth:.56,bevelEnabled:false}),new T.MeshStandardMaterial({color:deck,side:T.DoubleSide}));
 head.rotation.x=Math.PI/2;head.position.set(0,level,half-.15);k.group.add(head);
 for(let i=0;i<18;i++){
  const a=Math.PI*i/18,b=Math.PI*(i+1)/18;
  const pt=(t,y)=>v(side*Math.cos(t),y,half-.15+3.2*Math.sin(t));
  k.bar(pt(a,level+1),pt(b,level+1),.056,steel);
  k.bar(pt(a,level),pt(a,level+1),.047,steel);
  k.bar(pt(a,-.8),pt(a,level-.35),.19,rubber);
 }
 for(let z=-half;z<half;z+=3.5){
  for(let n=0;n<8;n++){
   const x=-9.05+n*18.1/8,xx=x+18.1/8;
   const a=v(x,roof(x),z),b=v(xx,roof(xx),z),c=v(x,roof(x),z+3.5),d=v(xx,roof(xx),z+3.5);
   k.panel([a,c,b,b,c,d],(n+Math.round(z/3.5))%5===0?'#829a91':'#9baa99');
   k.bar(a,b,.073,'#5c6c64');
  }
 }
 for(let j=0;j<5;j++){const x=-9.05+j*18.1/4;k.bar(v(x,roof(x),-half),v(x,roof(x),half),.089,'#667873');}
 for(const s of [-1,1]){
  k.slab(s*5.05,8.75,0,.57,.42,83,cream);
  k.slab(s*8.89,9.16,0,.18,.18,84,'#b6b8a5');
  for(let j=-36;j<41;j+=7.8)k.light(s*4.72,8.36,j,.10,.07,2.95);
 }
 k.label('中環  '+number+'  CENTRAL',5.7,.86,0,8.62,42.05);
 k.flush();
}
function ferryTerminal(world,x,z,length,number){
 const k=kit(world,x,z,2.748,'中環碼頭 '+number),w=25.1,half=length/2;
 for(const y of [4.3,8.15,12.25])k.slab(0,y,0,w,.46,length,cream);
 for(const side of [-1,1]){
  const x=side*(w/2-.72);
  for(let i=0;i<12;i++){
   const z=-half+1+i*(length-2)/11;
   k.bar(v(x,4.35,z),v(x,16.3,z),.44,cream);
   for(const y of [4.65,8.47,12.60,15.86])k.slab(x,y,z,1.20,.33,1.23,cream);
  }
  for(const h of [5.35,9.25,13.35])k.bar(v(x,h,-half),v(x,h,half),.081,green);
  for(let z=-half;z<half;z+=1.5)k.slab(side*w*.5,2.15,z,.34,4.4,.38,rubber);
  k.slab(side*(w*.5-3.7),10.15,0,.22,3.30,length*.87,number===8?'#435f6c':'#51594e');
  for(let z=-half+3;z<half-1;z+=3.7)k.slab(side*(w*.5-3.4),10.12,z,.25,3.35,.15,cream);
  k.slab(side*w*.25,17.8,0,Math.hypot(w/2+1,3.9),.36,length+1.5,green,-side*.282);
 }
 for(let j=0;j<10;j++){
  const x=(j-4.5)*2.33;
  k.slab(x,14.20,half-.97,2.23,3.23,.22,number===8?(j%4===1?'#6a7f82':'#445c66'):'#405f54');
  k.slab(x,10.15,half-.97,2.23,3.23,.22,number===8?'#426275':'#425a50');
  k.slab(x+1.15,12.14,half-.79,.11,7.8,.21,cream);
  if(j%3===1)k.light(x,12.52,half-.72,.88,.08,.11);
 }
 k.slab(0,2.08,half-.42,w,3.96,.72,'#59605a');
 for(let x=-12.1;x<=12.1;x+=1.38)k.slab(x,2.1,half+.08,.4,4.38,.38,rubber);
 const gable=[v(-w*.5,15.96,half+.09),v(w*.5,15.96,half+.09),v(0,19.67,half+.09)];k.panel(gable,cream);
 k.label(number===8?'香港海事博物館':'天星小輪',10.7,1.26,0,16.79,half+.16,0,'#aaab96','#343d3a');
 k.flush();
}
function anchorPlaza(world){
 const k=kit(world,280.53,-13.37,-.34,'海事廣場 · 船形展亭與船錨');
 for(let i=0;i<36;i++){
  const z=-12+i*.68,f=Math.sin(Math.PI*(i+.5)/36),width=2.75+6*f;
  k.slab(0,8.2+f*.5,z,width,.24,.68,'#b3b7ac');
  for(const s of [-1,1]){
   k.bar(v(s*width*.40,5.20,z),v(s*width*.50,8.16+f*.5,z),.087,'#9fabb0');
   if(i%3===0)k.slab(s*width*.40,6.13+.65*Math.sin(i*.29),z,.18,.15,.48,'#ffe0a4');
  }
 }
 k.slab(0,5.10,0,7.7,.24,22,'#a8a295');
 k.slab(0,6.75,0,1.22,3.2,13.2,'#555e65');
 k.bar(v(-5.6,5.24,8),v(-4.45,11.6,8.3),.39,'#725d50');
 for(const s of [-1,1]){k.bar(v(-5.6,5.3,8),v(-5.6+s*2.4,6.48,8),.43,'#695647');k.bar(v(-5.6+s*2.4,6.48,8),v(-5.6+s*2.0,7.58,8.18),.27,'#7e6953');}
 k.flush();
}
function terminalBuilding(world){
 const k=kit(world,215.39,-103.71,1.18,'中環碼頭連接大樓 · 鐘樓');
 for(const y of [4.9,9.4,14.35])k.slab(0,y,0,17.5,.46,125,cream);
 for(let i=-60;i<=60;i+=6){
  for(const side of [-1,1]){
   const x=side*7.9;
   k.slab(x,9.5,i,.74,9,.74,cream);
   k.slab(x,13.85,i,1.14,.53,1.14,'#bcc4b0');
   k.bar(v(x,10.5,i),v(x,10.5,i+5.94),.08,green);
   k.slab(side*5.2,11.7,i,1.1,3.2,5.2,'#51675d');
   if(i%12===0)k.light(x,12.5,i,.21,.45,.48);
  }
 }
 for(const side of [-1,1])k.slab(side*4.6,15.64,0,9.8,.35,126,green,-side*.25);
 k.slab(0,19,0,8.6,9.6,8.6,cream);k.slab(0,23.5,0,9.4,.75,9.4,'#9ba996');
 for(const [y,width] of [[24,7.8],[25,6.5],[25.8,4.8],[26.5,3.1],[26.9,1.6]])k.slab(0,y,0,width,.9,width,green);
 k.bar(v(0,27.3,0),v(0,29,0),.11,steel);
 for(let i=0;i<4;i++){
  const clock=new T.Group(),face=new T.Mesh(new T.CircleGeometry(1.62,40),new T.MeshBasicMaterial({color:'#f5e4b9'}));clock.add(face);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,tick=new T.Mesh(box,new T.MeshBasicMaterial({color:'#45524d'}));
   tick.scale.set(.089,.24,.03);tick.position.set(1.33*Math.sin(a),1.33*Math.cos(a),.03);tick.rotation.z=-a;clock.add(tick);
  }
  for(const [a,len] of [[.85,1.19],[-1.08,.90]]){
   const hand=new T.Mesh(box,new T.MeshBasicMaterial({color:'#34453c'}));hand.scale.set(.11,len,.05);hand.rotation.z=-a;hand.position.set(len*.5*Math.sin(a),len*.5*Math.cos(a),.06);clock.add(hand);
  }
  clock.rotation.y=Math.PI*i/2;clock.position.set(4.33*Math.sin(clock.rotation.y),20.2,4.33*Math.cos(clock.rotation.y));k.group.add(clock);
 }
 k.flush();
}
function promenade(world){
 const k=kit(world,309,-21,.331,'九十號碼頭 · 海濱長廊');
 k.slab(0,3.81,0,19,.8,111,'#947e6c');
 for(let i=-54;i<56;i+=4.2){
  k.slab(0,4.22,i,18.8,.03,.10,'#bda995');
  if(Math.abs(i+39)<9||Math.abs(i-39)<9)continue;
  k.bar(v(9.25,4.23,i),v(9.25,5.34,i),.064,steel);
  for(const y of [4.72,5.30])k.bar(v(9.25,y,i),v(9.25,y,i+4.2),.054,steel);
 }
 k.flush();
}
export function centralPiers(world,records){
 // Remove stock extrusions for the surveyed footprints replaced below, including shore-side canopies.
 for(const id of [95683,98226,225842,70842,122298,213352,285475,293966])records.delete(id);
 publicPier(world,337.5,-72.1,9);publicPier(world,364.8,5.35,10);
 ferryTerminal(world,196.7,-186.2,83,7);ferryTerminal(world,286.5,-147,81,8);
 terminalBuilding(world);promenade(world);anchorPlaza(world);
}

import * as T from 'three';
/** Reference-inspired twin-engine civilian helicopter; nose is local +Z. */
export function buildHelicopter(env:T.Texture){
 const root=new T.Group();root.name='Silver_teal_civil_helicopter';
 const silver=new T.MeshPhysicalMaterial({color:0xbcc5c8,metalness:.68,roughness:.28,clearcoat:1,envMap:env}),teal=new T.MeshPhysicalMaterial({color:0x086170,metalness:.5,roughness:.28,clearcoat:1,envMap:env}),black=new T.MeshStandardMaterial({color:0x161e23,metalness:.45,roughness:.4}),glass=new T.MeshPhysicalMaterial({color:0x172f3b,metalness:.28,roughness:.085,clearcoat:1,envMap:env,transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide}),seat=new T.MeshStandardMaterial({color:0x333735,roughness:.85}),yellow=new T.MeshStandardMaterial({color:0xd7b851,roughness:.5}),red=new T.MeshStandardMaterial({color:0xc53726,emissive:0xff2816,emissiveIntensity:1.2});
 const add=(g:T.BufferGeometry,m:T.Material,parent:T.Group=root)=>{const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,parent=root){const o=add(new T.BoxGeometry(w,h,d),m,parent);o.position.set(x,y,z);return o;}
 function ellipsoid(x:number,y:number,z:number,a:number,b:number,c:number,m:T.Material){const o=add(new T.SphereGeometry(1,32,20),m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;}
 function rod(points:number[][],r:number,m:T.Material,parent=root){return add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),points.length*8,r,8,false),m,parent);}
 // Cross-section loft gives the fuselage a tapered nose and slim tail transition.
 const sections=[[-2.2,.35,1.7,.42],[-1.6,.98,1.75,.95],[-.6,1.14,1.75,1.16],[.8,1.16,1.69,1.05],[1.75,1.03,1.53,.92],[2.6,.72,1.28,.65],[3.12,.035,1.15,.05]];
 const outline=new T.CatmullRomCurve3(sections.map(q=>new T.Vector3(q[1],q[2],q[0]))),radii=new T.CatmullRomCurve3(sections.map(q=>new T.Vector3(q[3],0,q[0]))),vertices:number[]=[],indices=[[],[],[]] as number[][];
 for(let j=0;j<=48;j++){const q=outline.getPoint(j/48),h=radii.getPoint(j/48).x;for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;vertices.push(Math.cos(a)*q.x,q.y+Math.sin(a)*h,q.z);}}
 for(let j=0;j<48;j++)for(let i=0;i<48;i++){const a=j*49+i,z=(vertices[a*3+2]+vertices[(a+49)*3+2])/2,angle=(i+.5)/48*Math.PI*2;const windows=z>.85&&i<24||z>-.35&&z<.78&&((angle<.93)||(angle>2.2&&angle<3.27))||z> -1.48&&z<-.6&&((angle<.75)||(angle>2.4&&angle<3.22));const material=windows?2:i>=25?1:0;indices[material].push(a,a+1,a+49,a+1,a+50,a+49);}
 const hull=new T.BufferGeometry();hull.setAttribute('position',new T.Float32BufferAttribute(vertices,3));hull.setIndex(indices.flat());hull.computeVertexNormals();let offset=0;for(let i=0;i<3;i++){hull.addGroup(offset,indices[i].length,i);offset+=indices[i].length;}const fuselage=new T.Mesh(hull,[silver,teal,glass]);fuselage.castShadow=fuselage.receiveShadow=true;root.add(fuselage);
 ellipsoid(0,1.08,2.88,.35,.20,.29,teal);
 rod([[0,2.64,.8],[0,2.51,1.65],[0,2.03,2.48],[0,1.30,2.78]],.048,silver);
 for(const sign of [-1,1]){
  rod([[sign*.96,1.22,1.7],[sign*1.08,1.98,1.38],[sign*.82,2.59,.66],[0,2.7,.65]],.055,silver);

  rod([[sign*1.16,1.31,1.12],[sign*1.18,2.45,1.12],[sign*1.13,2.48,-.27],[sign*1.14,1.31,-.27],[sign*1.16,1.31,1.12]],.025,black);

  box(sign*1.20,1.46,-.16,.04,.07,.21,black);box(sign*1.04,1.02,-.6,.12,.055,1.9,silver);
  // Skid rails turn up at the nose; two swept cross-tubes carry the fuselage.
  rod([[sign*1.37,.18,-2],[sign*1.37,.13,1.85],[sign*1.34,.24,2.35],[sign*1.28,.55,2.57]],.095,black);
  for(const z of [-1.25,1.15])rod([[sign*.73,.95,z],[sign*1.14,.58,z],[sign*1.35,.2,z+.16]],.073,black);
  ellipsoid(sign*.57,2.83,-.68,.52,.47,1.47,silver);ellipsoid(sign*.63,2.9,-1.7,.34,.29,.24,black);
  for(let i=0;i<8;i++)box(sign*.86,3.05,-.7+i*.12,.06,.23,.046,black);
  for(let i=0;i<15;i++)ellipsoid(sign*1.11,1.16,-1.1+i*.15,.016,.016,.016,black);
  box(sign*.52,1.18,1.02,.64,.2,.8,seat);const back=box(sign*.52,1.72,.62,.62,1.0,.17,seat);back.rotation.x=-.11;
 }
 const tail=add(new T.CylinderGeometry(.16,.47,4.7,24),teal);tail.position.set(0,2.07,-4.17);tail.rotation.x=-Math.PI/2-.05;
 const finShape=new T.Shape([new T.Vector2(-6.35,1.9),new T.Vector2(-6.85,2.1),new T.Vector2(-6.94,4.12),new T.Vector2(-6.35,4.01),new T.Vector2(-5.86,2.03)]);const finGeo=new T.ExtrudeGeometry(finShape,{depth:.15,bevelEnabled:true,bevelSize:.04,bevelThickness:.03,bevelSegments:2,steps:1});finGeo.rotateY(-Math.PI/2);finGeo.translate(.075,0,0);add(finGeo,teal);
 const stab=box(0,2.33,-5.39,3.05,.095,.6,teal);stab.rotation.x=.04;
 rod([[0,3.14,-.45],[0,3.72,-.45]],.11,black);ellipsoid(0,3.73,-.45,.34,.16,.34,silver);
 const rotor=new T.Group();rotor.position.set(0,3.77,-.45);root.add(rotor);
 for(let i=0;i<4;i++){const arm=new T.Group();arm.rotation.y=i*Math.PI/2;rotor.add(arm);box(0,0,.55,.13,.1,1.1,silver,arm);const blade=box(.13,.01,3.15,.29,.045,4.65,black,arm);blade.rotation.y=-.028;box(.19,.025,5.28,.3,.052,.29,yellow,arm);}
 const tailRotor=new T.Group();tailRotor.position.set(.29,2.52,-6.38);root.add(tailRotor);for(let i=0;i<4;i++){const blade=box(0,0,0,.04,1.42,.10,black,tailRotor);blade.rotation.x=i*Math.PI/2;}const axle=add(new T.CylinderGeometry(.085,.085,.36,10),silver);axle.rotation.z=Math.PI/2;axle.position.copy(tailRotor.position);
 rod([[0,2.6,2.1],[0,3.0,2.55]],.018,black);ellipsoid(0,3.5,-1.0,.07,.08,.07,red);ellipsoid(-1.5,2.38,-5.39,.08,.065,.065,red);
 const green=red.clone();green.color.set(0x64ca87);green.emissive.set(0x29ff65);ellipsoid(1.5,2.38,-5.39,.08,.065,.065,green);
 box(0,1.64,1.72,1.36,.35,.36,black);for(const x of [-.36,.34]){const display=box(x,1.80,1.56,.45,.27,.025,new T.MeshStandardMaterial({color:0x467d83,emissive:0x2b8ba3,emissiveIntensity:.65}));display.rotation.x=-.2;rod([[x,1.25,1.3],[x,1.68,1.32]],.025,black);}
 root.userData.reference='User helicopter photo: silver/teal, four-blade rotor, dark curved glazing, skid gear';
 return {root,rotor,tailRotor,setCockpit(value:boolean){glass.opacity=value?.22:.86;}};
}

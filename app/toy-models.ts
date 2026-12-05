import * as T from 'three';

export function createToyModel(kind:'rc'|'remote'|'camera'){
 const root=new T.Group();root.name='Toy_'+kind;
 const white=new T.MeshStandardMaterial({color:0xf5eee0,roughness:.56}),dark=new T.MeshStandardMaterial({color:0x182c32,roughness:.66}),mint=new T.MeshStandardMaterial({color:0x69d4bb,roughness:.4}),coral=new T.MeshStandardMaterial({color:0xf18166,roughness:.45}),glass=new T.MeshStandardMaterial({color:0x5cb5c5,metalness:.45,roughness:.13});
 const add=(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=true;root.add(mesh);return mesh;};
 const box=(w:number,h:number,d:number,m:T.Material,x=0,y=0,z=0)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
 const wheels:T.Mesh[]=[];
 if(kind==='rc'){
  box(.43,.13,.72,mint,0,.19,0);box(.31,.16,.26,dark,0,.31,-.015);box(.27,.13,.012,glass,0,.32,.124);
  box(.47,.055,.075,coral,0,.17,.36);box(.5,.025,.13,dark,0,.36,-.3);
  for(const x of [-.245,.245])for(const z of [-.23,.24]){const wheel=add(new T.CylinderGeometry(.115,.115,.075,14),dark,x,.115,z);wheel.rotation.z=Math.PI/2;wheels.push(wheel);const hub=add(new T.CylinderGeometry(.052,.052,.08,12),white,x,.115,z);hub.rotation.z=Math.PI/2;}
  for(const x of [-.13,.13])box(.072,.037,.018,white,x,.22,.37);
  add(new T.CylinderGeometry(.007,.007,.31,5),dark,.12,.52,-.13);add(new T.SphereGeometry(.018,8,6),coral,.12,.68,-.13);
  box(.09,.06,.065,dark,0,.39,.09);
 }else if(kind==='remote'){
  box(.21,.055,.14,dark,0,0,0);box(.075,.008,.046,mint,0,.032,-.025);
  for(const x of [-.065,.065]){add(new T.CylinderGeometry(.009,.009,.037,8),white,x,.04,.03);add(new T.SphereGeometry(.014,8,6),coral,x,.064,.03);}
  add(new T.CylinderGeometry(.004,.004,.17,6),dark,.08,.075,-.055);
  root.rotation.x=.9;
 }else{
  box(.19,.155,.075,white,0,.025,0);box(.19,.033,.083,mint,0,-.045,.005);
  const lens=add(new T.CylinderGeometry(.042,.045,.035,20),dark,0,.04,.052);lens.rotation.x=Math.PI/2;
  const front=add(new T.CylinderGeometry(.029,.029,.008,20),glass,0,.04,.073);front.rotation.x=Math.PI/2;
  box(.04,.024,.006,coral,.061,.079,.041);box(.03,.024,.006,dark,-.067,.08,.041);
  box(.135,.006,.006,dark,0,-.012,.041);add(new T.SphereGeometry(.012,10,7),coral,.07,.107,0);
  root.rotation.x=-.45;
 }
 return{root,wheels,dispose(){const materials=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});materials.forEach(m=>m.dispose());root.removeFromParent();}};
}

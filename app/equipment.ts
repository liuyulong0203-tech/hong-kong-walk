import * as T from 'three';
import {createToyModel} from './toy-models';
import {createWaterGun} from './water-gun-model';

export const WEAPONS = ['unarmed','watergun','bat','rc','camera','pistol'] as const;
export type Weapon = typeof WEAPONS[number];
export const WEAPON_NAMES:Record<Weapon,string> = {unarmed:'徒手',watergun:'呲水枪',bat:'棒球棒',rc:'遥控小车',camera:'拍立得',pistol:'手枪'};

/** Held equipment in metres: grip at the origin and firearms pointing along +Z. */
export function createEquipment(){
 const root=new T.Group();root.name='Player_held_equipment';
 const metal=new T.MeshStandardMaterial({color:0x647584,metalness:.72,roughness:.32}),grip=new T.MeshStandardMaterial({color:0x22262b,roughness:.85}),wood=new T.MeshStandardMaterial({color:0xcaa574,roughness:.52});
 const remote=createToyModel('remote'),instant=createToyModel('camera');root.add(remote.root,instant.root);
 const watergun=createWaterGun(),bat=new T.Group();bat.name='Held_baseball_bat';root.add(watergun.root,bat);
 const add=(parent:T.Group,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=false;parent.add(mesh);return mesh;};
 const pistol=new T.Group();pistol.name='Held_pistol';root.add(pistol);
 const gunmetal=new T.MeshStandardMaterial({color:0x303943,metalness:.78,roughness:.32}),gunframe=new T.MeshStandardMaterial({color:0x1c2228,metalness:.27,roughness:.55}),gunrubber=new T.MeshStandardMaterial({color:0x13171c,roughness:.92}),sight=new T.MeshStandardMaterial({color:0xcad8d4,roughness:.45});
 // A bevelled slide, open trigger guard and textured grip keep the silhouette
 // legible at gameplay distance without introducing a large model download.
 function pistolProfile(points:number[][],depth:number,material:T.Material,holes:number[][][]=[]){const shape=new T.Shape();for(const [i,[z,y]] of points.entries())i?shape.lineTo(z,y):shape.moveTo(z,y);shape.closePath();for(const loop of holes){const hole=new T.Path();for(const [i,[z,y]] of loop.entries())i?hole.lineTo(z,y):hole.moveTo(z,y);hole.closePath();shape.holes.push(hole);}const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:1,curveSegments:3});geometry.translate(0,0,-depth/2);geometry.rotateY(-Math.PI/2);return add(pistol,geometry,material);}
 pistolProfile([[-.045,.066],[.157,.066],[.170,.083],[.170,.111],[-.039,.111],[-.050,.097]],.034,gunmetal);
 pistolProfile([[-.047,.065],[.142,.065],[.142,.045],[.071,.045],[.057,-.009],[.018,-.019],[.003,-.064],[-.043,-.059],[-.025,.039]],.030,gunframe,[[[.025,.036],[.062,.036],[.050,.002],[.020,.002]]]);
 pistolProfile([[-.025,.034],[.007,.024],[-.005,-.058],[-.038,-.053]],.034,gunrubber);
 add(pistol,new T.BoxGeometry(.042,.009,.045),gunmetal,0,-.061,-.021);
 const barrel=add(pistol,new T.CylinderGeometry(.009,.009,.026,12),gunmetal,0,.088,.165);barrel.rotation.x=Math.PI/2;
 const bore=add(pistol,new T.CircleGeometry(.0057,12),gunrubber,0,.088,.179);
 bore.name='Pistol_muzzle_bore';
 add(pistol,new T.BoxGeometry(.010,.009,.013),gunframe,0,.117,.137);
 add(pistol,new T.BoxGeometry(.004,.004,.002),sight,0,.119,.144);
 for(const side of [-1,1]){add(pistol,new T.BoxGeometry(.006,.009,.012),gunframe,side*.011,.116,-.035);add(pistol,new T.BoxGeometry(.002,.003,.002),sight,side*.011,.118,-.042);for(let i=0;i<6;i++)add(pistol,new T.BoxGeometry(.002,.027,.0018),gunrubber,side*.019,.086,-.033+i*.006);for(let i=0;i<5;i++)add(pistol,new T.BoxGeometry(.0015,.003,.024),gunframe,side*.019,-.012-i*.008,-.014);add(pistol,new T.BoxGeometry(.003,.005,.021),gunmetal,side*.018,.049,-.009);}
 const trigger=add(pistol,new T.CapsuleGeometry(.0025,.020,2,6),gunmetal,0,.025,.033);trigger.rotation.x=-.22;
 add(pistol,new T.BoxGeometry(.002,.016,.034),gunrubber,.019,.089,.054);
 const pistolTip=new T.Object3D();pistolTip.name='Pistol_nozzle';pistolTip.position.set(0,.088,.182);pistol.add(pistolTip);
 const rings=[[.014,-.06],[.023,-.055],[.023,-.042],[.012,-.038],[.012,.11],[.016,.25],[.024,.44],[.032,.61],[.033,.73],[.031,.785],[.022,.805],[0,.811]];
 add(bat,new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),14),wood);
 add(bat,new T.CylinderGeometry(.013,.013,.14,12),grip,0,.035,0);
 for(let i=0;i<7;i++)add(bat,new T.TorusGeometry(.013,.0014,4,12),metal,0,-.025+i*.02,0).rotation.x=Math.PI/2;
 bat.rotation.x=Math.PI*.87;bat.position.set(0,.032,-.014);
 let weapon:Weapon='unarmed';
 function select(next:Weapon){weapon=next;watergun.root.visible=next==='watergun';pistol.visible=next==='pistol';bat.visible=next==='bat';remote.root.visible=next==='rc';instant.root.visible=next==='camera';root.userData.weapon=next;}
 const direction=new T.Vector3(),parentQ=new T.Quaternion(),q=new T.Quaternion(),axis=new T.Vector3(0,0,1);
 // Held copies only: world toys and pickups keep their own shadow policy.
 root.traverse(object=>{if(object instanceof T.Mesh)object.castShadow=false;});
 select('unarmed');
 return {root,select,aim(target:T.Vector3){const held=weapon==='pistol'?pistol:weapon==='watergun'?watergun.root:undefined;if(!held)return;root.updateWorldMatrix(true,false);root.getWorldPosition(direction);direction.subVectors(target,direction).normalize();root.getWorldQuaternion(parentQ).invert();q.setFromUnitVectors(axis,direction);held.quaternion.copy(parentQ).multiply(q);held.updateWorldMatrix(false,true);},nozzle(out:T.Vector3){return (weapon==='pistol'?pistolTip:watergun.tip).getWorldPosition(out);},get weapon(){return weapon;},dispose(){watergun.dispose();const materials=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});materials.forEach(m=>m.dispose());root.removeFromParent();}};
}

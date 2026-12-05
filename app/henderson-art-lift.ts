import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Photo-derived envelope; rounded continuous frames, real blades and entrance canopy. */
export function buildHendersonArtLift(glass:T.Material,floor:number){
 const root=new T.Group();root.name='Henderson_photo_art_garden_lift';root.position.set(25.8,0,28.5);
 const silver=new T.MeshStandardMaterial({name:'Henderson_lift_brushed_stainless',color:0xc1c6c8,metalness:.85,roughness:.28});
 const dark=new T.MeshStandardMaterial({name:'Henderson_lift_recess_and_joints',color:0x20282b,metalness:.5,roughness:.5});
 const stone=new T.MeshStandardMaterial({name:'Henderson_lift_stone_plinth',color:0xa7aaa4,roughness:.8});
 const canopyGlass=new T.MeshPhysicalMaterial({name:'Henderson_lift_canopy_glass',color:0x809396,metalness:.25,roughness:.15,transparent:true,opacity:.62,side:T.DoubleSide});canopyGlass.userData.preserveOptics=true;
 const add=(geo:T.BufferGeometry,m:T.Material,name:string)=>{const mesh=new T.Mesh(geo,m);mesh.name=name;mesh.castShadow=!((m as T.MeshStandardMaterial).transparent);mesh.receiveShadow=true;root.add(mesh);return mesh;};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string,r=0)=>{const mesh=add(r?new RoundedBoxGeometry(w,h,d,4,r):new T.BoxGeometry(w,h,d),m,name);mesh.position.set(x,y,z);return mesh;};
 const top=9.5,base=floor+.12,height=top-base;
 function rounded(w:number,h:number,r:number){const p=new T.Shape(),x=-w/2,y=-h/2;p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+h-r);p.quadraticCurveTo(x+w,y+h,x+w-r,y+h);p.lineTo(x+r,y+h);p.quadraticCurveTo(x,y+h,x,y+h-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);return p;}
 // A true hollow rounded frame, not a bright horizontal cage around a solid cube.
 function frame(width:number,depth:number,yaw:number){const shape=rounded(width,height,.24),hole=rounded(width-.25,height-.25,.12);shape.holes.push(new T.Path(hole.getPoints(12).reverse()));const geo=new T.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.025,bevelThickness:.025,curveSegments:12});const mesh=add(geo,silver,'Henderson_lift_continuous_rounded_frame');mesh.position.set(Math.sin(yaw)*depth/2,(top+base)/2,Math.cos(yaw)*depth/2);mesh.rotation.y=yaw;}
 for(const yaw of [0,Math.PI,Math.PI/2,-Math.PI/2])frame(2.8,2.58,yaw);
 box(0,(base+8.34)/2,0,2.53,8.34-base,2.53,glass,'Henderson_lift_reflective_glass_shaft',.10);
 box(0,floor+.18,0,2.72,.36,2.72,stone,'Henderson_lift_recessed_base',.08);
 // Thin dark pane joints retain the tall uninterrupted mirror-glass reading.
 for(const y of [1.4,4.0,6.35])for(const side of [-1,1]){box(0,y,side*1.269,2.45,.014,.009,dark,'Henderson_lift_glass_seal');box(side*1.269,y,0,.009,.014,2.45,dark,'Henderson_lift_glass_seal');}
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const panel=new T.Group();panel.rotation.y=yaw;
  const recess=box(0,8.84,1.31,2.41,1.02,.09,dark,'Henderson_lift_top_vent_recess');root.remove(recess);panel.add(recess);
  for(let i=0;i<14;i++){const blade=box(0,8.365+i*.071,1.367,2.36,.026,.11,silver,'Henderson_lift_individual_louvre_blade');blade.rotation.x=-.27;root.remove(blade);panel.add(blade);}
  root.add(panel);
 }
 box(0,9.47,0,2.64,.08,2.64,silver,'Henderson_lift_rounded_roof_cap',.035);
 // The marked entrance is the -X face looking towards the spiral stair.
 // Rotate the entire reveal/doors/call panel together, leaving no old door on
 // the adjacent street-facing glass pane.
 const doorStart=root.children.length;
 box(0,floor+1.18,1.30,1.5,2.35,.08,dark,'Henderson_lift_door_reveal',.14);
 for(const side of [-1,1])box(side*.34,floor+1.13,1.355,.66,2.19,.035,silver,'Henderson_lift_double_door_leaf',.06);
 box(0,floor+1.13,1.379,.019,2.19,.009,dark,'Henderson_lift_door_center_joint');
 box(.94,floor+1.24,1.38,.15,.36,.035,dark,'Henderson_lift_call_panel',.018);
 box(.94,floor+1.28,1.405,.055,.055,.01,silver,'Henderson_lift_call_button',.022);
 const doorRotation=new T.Matrix4().makeRotationY(-Math.PI/2);for(const part of root.children.slice(doorStart))part.applyMatrix4(doorRotation);
 const canopyY=floor+2.82;
 // A single L-shaped canopy wraps the entrance corner and projects in both
 // marked directions. Curved noses and the shared corner are real geometry.
 const canopy=new T.Shape();canopy.moveTo(-1.27,-1.15);canopy.lineTo(-1.85,-1.15);canopy.bezierCurveTo(-2.42,-1.15,-2.82,-.73,-2.82,-.18);canopy.lineTo(-2.82,1.83);canopy.bezierCurveTo(-2.82,2.47,-2.40,2.89,-1.77,2.89);canopy.lineTo(.32,2.89);canopy.bezierCurveTo(.90,2.89,1.32,2.44,1.32,1.90);canopy.lineTo(1.32,1.27);canopy.lineTo(-1.27,1.27);canopy.closePath();
 const canopyGeometry=new T.ShapeGeometry(canopy,24),position=canopyGeometry.getAttribute('position');for(let i=0;i<position.count;i++){const x=position.getX(i),z=position.getY(i);position.setXYZ(i,x,canopyY-.04*Math.max(0,-x-1.27,z-1.27),z);}canopyGeometry.computeVertexNormals();add(canopyGeometry,canopyGlass,'Henderson_lift_two_direction_curved_rain_canopy');
 const canopyPoints=canopy.getPoints(24).map(p=>new T.Vector3(p.x,canopyY-.04*Math.max(0,-p.x-1.27,p.y-1.27)-.035,p.y));
 add(new T.TubeGeometry(new T.CatmullRomCurve3(canopyPoints,false,'centripetal'),240,.05,8,false),silver,'Henderson_lift_curved_canopy_edge');
 const support=(a:T.Vector3,b:T.Vector3,name:string,r=.025)=>{const d=b.clone().sub(a),rod=add(new T.CylinderGeometry(r,r,d.length(),8),silver,name);rod.position.copy(a).addScaledVector(d,.5);rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());};
 for(const z of[-.65,.85])support(new T.Vector3(-1.28,canopyY+.38,z),new T.Vector3(-2.57,canopyY-.095,z),'Henderson_lift_canopy_diagonal_stay');
 for(const x of[-.8,.55])support(new T.Vector3(x,canopyY+.38,1.28),new T.Vector3(x,canopyY-.095,2.62),'Henderson_lift_canopy_diagonal_stay');
 root.userData.entranceFace='-X, towards the spiral stair';root.userData.canopyDirections=['-X','+Z'];
 root.userData.basis='Rounded frame and two-direction curved entrance canopy traced from user markup; dimensions estimated.';
 return root;
}

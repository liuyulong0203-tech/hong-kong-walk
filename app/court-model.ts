import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** CSDI footprint 184076. Geometry is LOCAL; apply position and yaw once at integration. */
export const COURT={id:184076,x:108.89,z:497.12,base:4.4,yaw:-Math.atan2(67.6,-19.1),width:70.25,depth:38.34,height:40};
type V=[number,number,number];
/** Photo/AMO-guided exterior, not a measured conservation model. No animation or runtime textures. */
export function buildCourt(){
 const root=new T.Group();root.name='Court_of_Final_Appeal_1912';
 const stone=new T.MeshStandardMaterial({name:'Court_warm_grey_granite',color:0xb0a99b,roughness:.9});
 const dress=new T.MeshStandardMaterial({name:'Court_dressed_granite_edges',color:0xc3b9a7,roughness:.82});
 const seam=new T.MeshStandardMaterial({name:'Court_recessed_mortar',color:0x77766f,roughness:1});
 const window=new T.MeshStandardMaterial({name:'Court_recessed_dark_timber_windows',color:0x303b3c,roughness:.44,metalness:.12});
 const roof=new T.MeshStandardMaterial({name:'Court_brown_grey_pan_and_roll_tiles',color:0x84584b,roughness:.92});
 const dome=new T.MeshStandardMaterial({name:'Court_granolithic_dome',color:0x8a795f,roughness:.84});
 const bronze=new T.MeshStandardMaterial({name:'Court_aged_bronze_crown',color:0x626747,metalness:.5,roughness:.55});
 const pavement=new T.MeshStandardMaterial({name:'Court_granite_colonnade_paving',color:0x999c92,roughness:.96});
 const bins=new Map<T.Material,T.BufferGeometry[]>(),counts:Record<string,number>={};
 function add(g:T.BufferGeometry,m:T.Material,name:string,p:V=[0,0,0],yaw=0){if(yaw)g.rotateY(yaw);g.translate(...p);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const un=g.index?g.toNonIndexed():g;if(un!==g)g.dispose();const list=bins.get(m)||[];list.push(un);bins.set(m,list);counts[name]=(counts[name]||0)+1;}
 function box(n:string,s:V,p:V,m=stone,yaw=0){add(new T.BoxGeometry(...s),m,n,p,yaw);}
 function cyl(n:string,rt:number,rb:number,h:number,p:V,m=stone,seg=16){add(new T.CylinderGeometry(rt,rb,h,seg),m,n,p);}
 function beam(n:string,a:V,b:V,r:number,m=dress){const va=new T.Vector3(...a),vb=new T.Vector3(...b),g=new T.CylinderGeometry(r,r,va.distanceTo(vb),m===seam?3:6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vb.clone().sub(va).normalize()));add(g,m,n,va.add(vb).multiplyScalar(.5).toArray() as V);}
 const W=COURT.width,D=COURT.depth,hw=W/2,hd=D/2;
 // Colonnade is physically open; the enclosed rooms sit well behind the exterior columns.
 box('Inset_courtroom_mass',[W-8,17,D-8],[0,9,0]);
 box('Granite_plinth',[W,.55,D],[0,.275,0],dress);
 box('Ground_arcade_paving',[W-.25,.10,D-.25],[0,.61,0],pavement);
 box('First_floor_verandah',[W,.42,D],[0,6.45,0],dress);
 box('Colonnade_stone_soffit',[W-.7,.28,D-.7],[0,17.46,0],stone);
 const sides=[{len:W,z:hd-.8,yaw:0},{len:W,z:hd-.8,yaw:Math.PI},{len:D,z:hw-.8,yaw:Math.PI/2},{len:D,z:hw-.8,yaw:-Math.PI/2}];
 const point=(x:number,y:number,z:number,a:number):V=>[x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a)];
 function localBox(n:string,s:V,x:number,y:number,z:number,a:number,m=stone){if(n.startsWith('Window_')||n==='Pier_course'||n==='Spandrel_course'){add(new T.PlaneGeometry(s[0],s[1]),m,n,point(x,y,z+s[2]/2,a),a);}else box(n,s,point(x,y,z,a),m,a);}
 for(const s of sides){
  const bays=s.len===W?13:6,pitch=(s.len-2.4)/bays,left=-(s.len-2.4)/2;
  // Open semicircular ground-floor arches, with individually expressed voussoirs.
  for(let i=0;i<bays;i++){
   const x=left+(i+.5)*pitch,r=(pitch-1.22)/2,spring=3.38,top=6.22;
   const sh=new T.Shape();sh.moveTo(-pitch/2,top);sh.lineTo(pitch/2,top);sh.lineTo(pitch/2,.66);sh.lineTo(r,.66);sh.lineTo(r,spring);
   for(let k=1;k<=14;k++){const a=k*Math.PI/14;sh.lineTo(Math.cos(a)*r,spring+Math.sin(a)*r);}
   sh.lineTo(-r,.66);sh.lineTo(-pitch/2,.66);sh.closePath();
   const g=new T.ExtrudeGeometry(sh,{depth:.76,bevelEnabled:false,curveSegments:1,steps:1});g.translate(x,0,s.z-.38);add(g,stone,'Open_ground_arcade',[0,0,0],s.yaw);
   for(let k=0;k<11;k++){
    const a0=k*Math.PI/11+.015,a1=(k+1)*Math.PI/11-.015,ro=r+.27,v=new T.Shape();v.moveTo(Math.cos(a0)*r,spring+Math.sin(a0)*r);v.lineTo(Math.cos(a1)*r,spring+Math.sin(a1)*r);v.lineTo(Math.cos(a1)*ro,spring+Math.sin(a1)*ro);v.lineTo(Math.cos(a0)*ro,spring+Math.sin(a0)*ro);v.closePath();const arch=new T.ExtrudeGeometry(v,{depth:.055,bevelEnabled:false,steps:1});arch.translate(x,0,s.z+.405);add(arch,dress,'Arch_granite_voussoirs',[0,0,0],s.yaw);
   }
   // Windows are on the recessed room wall behind both levels of open verandah.
   // End bays fall outside the inset room wall: keep all four corners solid.
   if(Math.abs(x)+1.38<(s.len-8)/2)for(const [bottom,springY]of [[1.3,3.75],[8.55,14.02]]){
    const rr=1.15,n=s.z-3.07,shape=new T.Shape();shape.moveTo(-rr,bottom);shape.lineTo(rr,bottom);shape.lineTo(rr,springY);shape.absarc(0,springY,rr,0,Math.PI,false);shape.lineTo(-rr,bottom);shape.closePath();
    add(new T.ShapeGeometry(shape,18),window,'Inset_arched_door_window',point(x,0,n,s.yaw),s.yaw);
    for(const off of [-rr,0,rr])localBox('Window_mullion',[.075,springY-bottom,.07],x+off,(bottom+springY)/2,n+.035,s.yaw,seam);
    for(const yy of [bottom,springY,(bottom+springY)/2])localBox('Window_crossbar',[rr*2,.075,.07],x,yy,n+.04,s.yaw,seam);
    for(let k=0;k<20;k++){const a=k*Math.PI/20,b=(k+1)*Math.PI/20;beam('Arched_window_timber_head',point(x+rr*Math.cos(a),springY+rr*Math.sin(a),n+.06,s.yaw),point(x+rr*Math.cos(b),springY+rr*Math.sin(b),n+.06,s.yaw),.06,seam);}
    for(const angle of [Math.PI/4,Math.PI/2,Math.PI*3/4])beam('Arched_window_fanlight',point(x,springY,n+.05,s.yaw),point(x+rr*Math.cos(angle),springY+rr*Math.sin(angle),n+.05,s.yaw),.026,seam);
   }
   // The five central bays are masonry with arched windows, not an open colonnade.
   const centralFront=s.yaw===0&&Math.abs(x)<pitch*2.1;
   if(centralFront){
    const wall=new T.Shape();wall.moveTo(-pitch/2,6.68);wall.lineTo(pitch/2,6.68);wall.lineTo(pitch/2,17.45);wall.lineTo(-pitch/2,17.45);wall.closePath();
    const opening=new T.Path();opening.moveTo(-1.28,8.15);opening.lineTo(-1.28,14.28);opening.absarc(0,14.28,1.28,Math.PI,0,true);opening.lineTo(1.28,8.15);opening.closePath();wall.holes.push(opening);
    const face=new T.ExtrudeGeometry(wall,{depth:.84,bevelEnabled:false,curveSegments:12});add(face,stone,'Five_bay_central_masonry_front',[x,0,s.z-.20]);
    for(const off of [-1.43,1.43])localBox('Central_window_architrave',[.19,6.35,.12],x+off,11.3,s.z+.69,0,dress);
    for(let j=0;j<16;j++){const a=j*Math.PI/16,b=(j+1)*Math.PI/16;beam('Central_arch_window_surround',[x+Math.cos(a)*1.43,14.28+Math.sin(a)*1.43,s.z+.78],[x+Math.cos(b)*1.43,14.28+Math.sin(b)*1.43,s.z+.78],.115,dress);}
    localBox('Central_window_sill',[3.05,.22,.40],x,8.07,s.z+.67,0,dress);
    localBox('Central_lower_recess',[2.45,1.0,.10],x,7.32,s.z+.66,0,seam);
   }
   // Small stone balusters between columns and again across the roof parapet.
   for(const y of [7.44,20.22]){
    if(centralFront&&y<10)continue;
    localBox('Balustrade_foot',[pitch-.18,.19,.56],x,y-.62,s.z,s.yaw,dress);
    localBox('Balustrade_cap',[pitch-.08,.20,.65],x,y+.65,s.z,s.yaw,dress);
    for(let j=1;j<=5;j++){const u=x-pitch/2+j*pitch/6,p=point(u,y,s.z,s.yaw);add(new T.LatheGeometry([new T.Vector2(.15,-.495),new T.Vector2(.205,-.25),new T.Vector2(.09,.28),new T.Vector2(.14,.495)],5),dress,'Turned_stone_baluster',p);}
   }
   // Rusticated masonry courses are low relief, not a flat black outline.
   for(let y=1.05;y<6;y+=.72){
    const empty=y<spring?r:y<spring+r?Math.sqrt(r*r-(y-spring)**2):0;
    if(empty>0){const span=pitch/2-empty;for(const sign of [-1,1])localBox('Spandrel_course',[span,.016,.79],x+sign*(empty+span/2),y,s.z,s.yaw,seam);}
    else localBox('Spandrel_course',[pitch,.016,.79],x,y,s.z,s.yaw,seam);
   }
  }
  for(let i=0;i<=bays;i++){
   // Avoid doubled columns at corners by stopping short in the short elevations.
   if(s.len===D&&(i===0||i===bays))continue;
   const x=left+i*pitch,p=point(x,0,s.z,s.yaw);
   if(s.yaw===0&&Math.abs(x)<pitch*2.5)continue;
   box('Column_pedestal',[1.48,.54,1.48],[p[0],6.98,p[2]],dress,s.yaw);
   cyl('Column_attic_base',.78,.78,.21,[p[0],7.35,p[2]],dress,16);
   cyl('Ionic_tapered_shaft',.51,.65,9.27,[p[0],12.04,p[2]],stone,20);
   cyl('Ionic_necking',.63,.57,.24,[p[0],16.80,p[2]],dress,16);
   box('Ionic_capital_abacus',[1.58,.25,1.12],[p[0],17.27,p[2]],dress,s.yaw);
   for(const side of [-1,1]){const q=point(x+side*.51,17.08,s.z+.55,s.yaw),g=new T.TorusGeometry(.235,.095,4,8);add(g,dress,'Ionic_volute',q,s.yaw);}
  }
  // Deeply layered entablature, frieze and projecting stone cornice.
  for(const [y,h,d,out]of [[17.55,.25,1.35,0],[17.96,.48,1.18,0],[18.43,.24,1.47,.08],[18.79,.47,1.40,.03],[19.15,.24,1.73,.12]] as const)localBox('Continuous_classical_cornice',[s.len,h,d],0,y,s.z+out,s.yaw,dress);
  for(let x=left+.3;x<-left;x+=1.12)localBox('Cornice_dentil',[.32,.27,.35],x,18.97,s.z+.82,s.yaw,dress);
  for(let x=left;x<=-left+.01;x+=pitch)localBox('Parapet_pier',[.73,1.45,.73],x,20.14,s.z,s.yaw,dress);
  // Ground floor granite pattern under the open walkway.
  for(let x=left;x<=-left;x+=2.2)localBox('Pavement_joint',[.024,.012,3.3],x,.668,s.z-1.3,s.yaw,seam);
  for(let z=0;z<3;z+=1.1)localBox('Pavement_joint',[s.len-.9,.012,.024],0,.669,s.z-z,s.yaw,seam);
 }
 // Paired Chinese pan-and-roll hipped roofs: eaves, diagonal hips, and tile courses.
 function hipRoof(cx:number,w:number,d:number,eave:number,rise:number){
  const a=-w/2,b=w/2,near=-d/2,far=d/2,ridge=Math.max(1,w/2-d/2*.43),v=[a,eave,near,b,eave,near,ridge,eave+rise,0,-ridge,eave+rise,0,a,eave,far,b,eave,far];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex([0,2,1,0,3,2,4,5,2,4,2,3,0,4,3,1,2,5]);g.computeVertexNormals();add(g,roof,'Chinese_hip_roof',[cx,0,0]);
  for(let j=1;j<=13;j++){const f=j/14,z=d/2*(1-f),half=w/2-(w/2-ridge)*f,y=eave+rise*f;for(const side of [-1,1])beam('Tile_course',[cx-half,y+.025,side*z],[cx+half,y+.025,side*z],.036,roof);}
  for(let x=-ridge;x<=ridge;x+=.34)for(const sign of [-1,1])beam('Pan_and_roll_tile_ribs',[cx+x,eave+.045,sign*d/2],[cx+x,eave+rise+.045,0],.045,roof);
  for(const sx of [-1,1])for(const sz of [-1,1])beam('Raised_hip_ridge',[cx+sx*w/2,eave,sz*d/2],[cx+sx*ridge,eave+rise,0],.09,dome);
  beam('Roof_ridge',[cx-ridge,eave+rise,0],[cx+ridge,eave+rise,0],.12,dome);
 }
 hipRoof(-23,23.5,D-3.3,20.7,5.55);hipRoof(23,23.5,D-3.3,20.7,5.55);
 for(const x of [-24,24])for(const z of [-9,9]){box('Granite_chimney',[1.25,2.8,1.5],[x,25.6,z]);box('Chimney_cap',[1.6,.22,1.8],[x,27.1,z],dress);}
 // Central square base, open drum colonnade and a ribbed granolithic dome.
 box('Dome_square_pedestal',[22,1.1,22],[0,21.2,0],dress);
 cyl('Dome_drum',8.75,8.75,3.45,[0,23.2,0],window,40);
 cyl('Drum_lower_cornice',9.62,9.62,.40,[0,21.85,0],dress,40);
 for(let i=0;i<24;i++){const a=i*Math.PI*2/24,x=Math.cos(a)*9.15,z=Math.sin(a)*9.15;cyl('Drum_small_columns',.19,.24,2.8,[x,23.43,z],dress,8);}
 cyl('Drum_upper_cornice',9.67,9.67,.43,[0,24.98,0],dress,40);
 const profile=[new T.Vector2(9.55,25.2),new T.Vector2(9.47,26),new T.Vector2(9.15,27.2),new T.Vector2(8.5,28.7),new T.Vector2(7.56,30.2),new T.Vector2(6.38,31.65),new T.Vector2(4.83,33),new T.Vector2(3.1,34.12),new T.Vector2(1.35,34.9)];
 add(new T.LatheGeometry(profile,48),dome,'Granolithic_curved_dome');
 for(let i=0;i<24;i++){const a=i*Math.PI/12;for(let j=0;j<profile.length-1;j++){const p=profile[j],q=profile[j+1];beam('Dome_radial_seams',[p.x*Math.sin(a),p.y+.025,p.x*Math.cos(a)],[q.x*Math.sin(a),q.y+.025,q.x*Math.cos(a)],.04,seam);}}
 for(let j=1;j<profile.length-1;j++){const p=profile[j],g=new T.TorusGeometry(p.x,.034,4,48);g.rotateX(Math.PI/2);add(g,seam,'Dome_horizontal_courses',[0,p.y,0]);}
 for(const x of [-10,10])for(const z of [-10,10]){box('Dome_corner_pinnacle_base',[1.15,1.25,1.15],[x,22.37,z],dress);cyl('Dome_corner_urn',.32,.58,1.65,[x,23.8,z],dress,10);add(new T.SphereGeometry(.4,8,5),dress,'Urn_finial',[x,24.8,z]);}
 cyl('Lantern_lower_ring',1.9,1.7,.40,[0,35.15,0],dress,16);cyl('Lantern_shadow_core',1,1,2.1,[0,36.3,0],window,12);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl('Lantern_columns',.16,.22,2.3,[Math.sin(a)*1.45,36.5,Math.cos(a)*1.45],dress,8);}
 cyl('Lantern_cornice',1.83,1.83,.33,[0,37.75,0],dress,16);cyl('Lantern_cap',.25,1.8,1,[0,38.4,0],dome,16);
 cyl('Crown_support',.14,.3,.55,[0,39.0,0],bronze,8);cyl('Tudor_crown',.45,.55,.35,[0,39.48,0],bronze,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;beam('Crown_arch',[Math.cos(a)*.48,39.55,Math.sin(a)*.48],[0,39.85,0],.065,bronze);}box('Crown_cross',[.13,.28,.10],[0,39.86,0],bronze);box('Crown_crossbar',[.36,.085,.10],[0,39.87,0],bronze);
 // Main Jackson Road portico, west-facing after the record's yaw is applied.
 const ped=new T.Shape();ped.moveTo(-13.3,19.2);ped.lineTo(13.3,19.2);ped.lineTo(0,25.1);ped.closePath();const pg=new T.ExtrudeGeometry(ped,{depth:.7,bevelEnabled:false});add(pg,stone,'Central_triangular_pediment',[0,0,hd-.26]);
 beam('Pediment_left_cornice',[-13.6,19.3,hd+.49],[0,25.4,hd+.49],.23,dress);beam('Pediment_right_cornice',[0,25.4,hd+.49],[13.6,19.3,hd+.49],.23,dress);
 // Relief cartouche and a deliberately simplified Themis figure with scales and sword.
 add(new T.SphereGeometry(1,12,8).scale(2.05,1.30,.16),dress,'Pediment_relief_cartouche',[0,21.15,hd+.55]);
 box('Themis_plinth',[1.30,.38,1.25],[0,25.62,hd+.23],dress);cyl('Themis_draped_gown',.27,.61,1.65,[0,26.62,hd+.24],dress,9);add(new T.SphereGeometry(.30,9,6),dress,'Themis_head',[0,27.8,hd+.23]);
 beam('Themis_left_arm',[-.18,27.25,hd+.24],[-.92,27.5,hd+.25],.115,dress);beam('Themis_right_arm',[.18,27.25,hd+.24],[.72,26.94,hd+.30],.115,dress);
 beam('Themis_scales_crossbar',[-1.25,27.4,hd+.25],[-.57,27.4,hd+.25],.035,bronze);for(const x of [-1.2,-.62]){beam('Scale_chain',[x,27.4,hd+.25],[x,27.02,hd+.25],.018,bronze);cyl('Scale_pan',.15,.10,.06,[x,26.98,hd+.25],bronze,8);}beam('Themis_sword',[.72,27.02,hd+.30],[.68,25.83,hd+.30],.037,bronze);
 // Flag masts at the stone parapet: no expensive cloth animation.
 for(const x of [-8,8])cyl('Flag_mast',.035,.055,7.8,[x,24.35,hd-.68],dress,6);
 // Stone treads match the walkable arcade floor in civic-access.ts.
 for(let level=1;level<=3;level++){const extra=(4-level)*.30,height=.668/4*level;box('Court_external_entrance_step',[W+extra*2,height,D+extra*2],[0,height/2,0],dress);}
 for(const [m,parts]of bins){const g=mergeGeometries(parts,false)!;for(const p of parts)p.dispose();g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
 root.userData={detailCounts:counts,sourceRecord:COURT.id,groundArcadeInset:4.0,modelHeight:40};
 return root;
}

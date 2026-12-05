import * as T from 'three';

type P=[number,number,number];
type Frame={x:number;z:number;base:number;yaw:number};
// The entrance is modelled on local +Z. Turn the complete tower and podium
// one quarter-turn towards the flyover; use this same frame for walking surfaces.
export function bocSiteYaw(rect:number[][]){
 return -Math.atan2(rect[1][1]-rect[0][1],rect[1][0]-rect[0][0])-Math.PI/2;
}
export const BOC_SITE={front:[-29,29,26.4,40],north:[-35,-26.4,-26,27]} as const;
const plazaY=(x:number,z:number)=>.008*(x-25)-.04*(z-27);
const northY=(x:number,z:number)=>-.25-.012*(z+20)+.025*(x+26);
export function bocSiteSurface(frame:Frame,width=52){
 const scale=width/52,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z;return [(dx*c-dz*s)/scale,(dx*s+dz*c)/scale];};
 function height(x:number,z:number,currentY:number){const [u,v]=local(x,z);let y:number|undefined;
  if(u>=-29&&u<=29&&v>=26.4&&v<=40)y=plazaY(u,v);
  if(u>=-35&&u<=-26.4&&v>=-26&&v<=27)y=northY(u,v);
  if(Math.abs(u)<10.6&&v>=27.4&&v<=31.4)y=-.38+Math.min(5,Math.max(0,Math.ceil((31.4-v)/.8)))*.286;
  if(Math.abs(u)<10.6&&v>=26.65&&v<27.4)y=1.05;
  return y===undefined||currentY<frame.base+y-.48?undefined:frame.base+y;
 }
 function canWalk(x:number,z:number,y:number){const [u,v]=local(x,z),h=y-frame.base;
  if(h>5||h< -2)return true;
  // Raised tree bed and its granite retaining wall; keep the adjoining path open.
  if(u>-33.9&&u< -27.1&&v> -21.8&&v<19.5&&h<2.6)return false;
  if(Math.hypot((u+30.8)/2.8,(v-27.9)/2.2)<1&&h<4.8)return false;
  return true;
 }
 return {height,canWalk};
}

export function buildBOCBase(width=52,heightScale=1){
 const root=new T.Group();root.name='BOC_reference_podium_and_site';
 const facade=new T.Group(),site=new T.Group();root.add(facade,site);
 const mat=(name:string,color:number,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({name:'BOC_'+name,color,roughness,metalness});
 const pale=mat('silver_white_cladding',0xd0d5d2,.32,.42),stone=mat('grey_granite',0x858f8f,.88),dark=mat('charcoal_stone',0x273234,.62),frame=mat('window_metal',0x47504f,.4,.4),cream=mat('ivory_inlay',0xd6d5bf,.65),joint=mat('stone_joints',0x6c7574,.95),paving=mat('forecourt_pavers',0x969c98,.95),bronze=mat('bronze_rock',0x776a43,.58,.62),soil=mat('mulch',0x343c2d,1),brass=mat('entrance_brass',0x9a885a,.37,.72);
 const glass=new T.MeshPhysicalMaterial({name:'BOC_Podium_Glass',color:0x17353d,metalness:.3,roughness:.16,clearcoat:1,envMapIntensity:1.1});
 const poolMat=new T.MeshPhysicalMaterial({name:'BOC_shallow_reflecting_water',color:0x476260,metalness:.3,roughness:.14,clearcoat:1});
 const greens=[0x244936,0x3c6040,0x607947].map(c=>mat('garden_leaf',c,.96));
 function add(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material,name:string){const o=new T.Mesh(geo,m);o.name=name;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(parent:T.Object3D,name:string,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const o=add(parent,new T.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;}
 function line(parent:T.Object3D,name:string,a:P,b:P,r:number,m:T.Material){const A=new T.Vector3(...a),B=new T.Vector3(...b),o=add(parent,new T.CylinderGeometry(r,r,A.distanceTo(B),6),m,name);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o;}
 function face(parent:T.Object3D,name:string,points:P[],m:T.Material){const ps:number[]=[],uv:number[]=[];for(let i=1;i<points.length-1;i++)for(const p of [points[0],points[i],points[i+1]]){ps.push(...p);uv.push(p[0],p[2]);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return add(parent,g,m,name);}
 function panelOutline(parent:T.Object3D,outer:number[][],depth:number,z:number,m:T.Material,name:string){const sh=new T.Shape(outer.map(p=>new T.Vector2(p[0],p[1])));const o=add(parent,new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false}),m,name);o.position.z=z;return o;}
 function frameRect(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,t:number,d:number,m:T.Material,name:string){box(parent,name,x,y-h/2,z,w,t,d,m);box(parent,name,x,y+h/2,z,w,t,d,m);for(const sign of [-1,1])box(parent,name,x+sign*w/2,y,z,t,h,d,m);}
 function graniteJoints(parent:T.Object3D,z:number,lo=0,hi=6.4,entry=false){for(let y=lo+.65;y<hi;y+=.65){for(let x=-25.5;x<25.5;x+=1.4){if(entry&&Math.abs(x)<6.8&&y<5.1)continue;box(parent,'Granite_horizontal_joint',x+.7,y,z,1.395,.014,.013,joint);box(parent,'Granite_staggered_joint',x+((Math.round(y/.65)%2)*.7),y-.325,z,.012,.64,.013,joint);}}}
 // The glazed lobby is set back from a deep, continuous four-sided structural frame.
 box(facade,'Recessed_lobby_core',0,11.1,0,49.1,9.4,49.1,glass);
 box(facade,'Podium_ground_core',0,3.15,0,49.2,6.3,49.2,dark);
 for(let f=0;f<4;f++){
  const g=new T.Group();g.name=['Cotton_Tree_side','Queensway_garden_face','Garden_Road_entry','Rear_service_face'][f];g.rotation.y=f*Math.PI/2;facade.add(g);
  const main=f===2,windows=f===1||main;
  if(main){
   // True open arched reveal in the stone wall, with recessed doors behind it.
   const outline=[[-26,0],[-6,0],[-6,2.65]];for(let i=0;i<=32;i++){const a=Math.PI-i*Math.PI/32;outline.push([6*Math.cos(a),2.65+2.35*Math.sin(a)]);}outline.push([6,0],[26,0],[26,6.45],[-26,6.45]);
   panelOutline(g,outline,1.25,-26.7,stone,'Arched_granite_entry_wall');
   box(g,'Recessed_entry_glazing',0,2.75,-25.6,11.8,4.3,.08,glass);
   for(let i=-3;i<=3;i++)box(g,'Bronze_entry_door_mullion',i*1.65,2.3,-26.0,.075,3.4,.12,brass);
   box(g,'Entry_door_transom',0,3.95,-26,11.4,.10,.12,brass);
   for(const x of [-2.4,-.9,.9,2.4])line(g,'Door_pull',[x,1.65,-26.18],[x,2.4,-26.18],.035,brass);
   const archPts:P[]=[];for(let i=0;i<=36;i++){const a=Math.PI-i*Math.PI/36;archPts.push([6.22*Math.cos(a),2.65+2.58*Math.sin(a),-26.74]);}for(let i=1;i<archPts.length;i++)line(g,'Stone_arch_moulding',archPts[i-1],archPts[i],.12,dark);
  }else box(g,'Granite_podium_wall',0,3.2,-25.95,52,6.4,1.45,stone);
  graniteJoints(g,main?-26.715:-26.69,0,6.4,main);
  for(const x of [-24.75,24.75]){
   box(g,'Full_height_corner_pier',x,13.35,-25.75,2.5,18.3,1.6,pale);
   panelOutline(g,[[x-2.15,0],[x+2.15,0],[x+2.15,2.4],[x+1.25,4.3],[x-1.25,4.3],[x-2.15,2.4]],2,-27.15,pale,'Splayed_granite_column_foot');
   for(const y of [2.4,4.3,8,12,16,20])box(g,'Corner_panel_joint',x,y,-26.565,2.45,.018,.012,joint);
  }
  box(g,'Deep_lobby_soffit',0,14.95,-25.15,47.1,.5,2.7,pale);
  box(g,'Solid_transfer_storey_cladding',0,18.75,-24.92,49,7.5,1,pale);
  for(const y of [15.35,16.0,22.15,22.5])box(g,'Horizontal_transfer_moulding',0,y,-26.12,49,.19,.48,pale);
  // Seven broad recessed square grilles, each with its own projecting stone reveal.
  for(let i=0;i<7;i++){
   const x=(i-3)*6.32;
   box(g,'Square_grille_dark_recess',x,19.04,-25.54,5.85,5.62,.12,dark);
   frameRect(g,x,19.04,-26.06,5.98,5.79,.24,.74,pale,'Square_grille_outer_frame');
   frameRect(g,x,19.04,-26.47,6.19,6.0,.055,.09,pale,'Square_grille_projecting_lip');
   frameRect(g,x,19.04,-26.16,5.51,5.32,.065,.12,stone,'Square_grille_inner_rebate');
   for(let j=0;j<13;j++)box(g,'Grille_vertical_blade',x-2.57+j*.428,19.04,-25.95,.052,5.24,.27,frame);
   for(let j=0;j<13;j++)box(g,'Grille_horizontal_blade',x,16.50+j*.425,-25.94,5.23,.045,.23,frame);
  }
  if(windows){
   // Nine tall dark bays; ivory pier inlays and diamonds are separate raised pieces.
   for(let i=0;i<9;i++){
    const x=(i-4)*4.75;
    box(g,'Deep_tall_window',x,10.12,-25.42,3.82,6.04,.12,glass);
    frameRect(g,x,10.12,-26.22,3.85,6.08,.12,.22,cream,'Tall_window_ivory_outline');
    for(const side of [-1,1])box(g,'Dark_window_jamb',x+side*2.11,10.2,-26.13,.42,7.25,.87,dark);
    panelOutline(g,[[x-1.96,6.4],[x+1.96,6.4],[x+1.96,7.17],[x-1.96,7.17]],.95,-26.46,stone,'Projecting_sloped_window_sill');
    face(g,'Bevelled_sill_top',[[x-1.96,7.17,-26.46],[x+1.96,7.17,-26.46],[x+1.96,7.64,-25.52],[x-1.96,7.64,-25.52]],pale);
   }
   for(let i=0;i<10;i++){
    const x=-21.375+i*4.75;
    box(g,'Cream_vertical_pier_inlay',x,10.45,-26.61,.38,6.18,.035,cream);
    const diamond=box(g,'Ivory_diamond_cap',x,14.05,-26.64,.44,.44,.045,cream);diamond.rotation.z=Math.PI/4;
   }
   box(g,'Dark_projecting_window_header',0,13.54,-26.12,44.15,.48,1.02,dark);
  }else{
   for(let x=-21;x<=21;x+=1.4)box(g,'Side_lobby_curtain_mullion',x,10.45,-25.51,.095,7.8,.18,frame);
   for(const y of [8.1,10.3,12.5])box(g,'Side_lobby_transom',0,y,-25.5,44,.11,.18,frame);
   if(f===0){
    box(g,'Side_entry_portal',0,2.9,-26.82,11.5,5.4,.45,dark);
    box(g,'Side_entry_doors',0,2.7,-27.08,8.6,4.7,.06,glass);
    const roof=box(g,'Sloping_side_entrance_canopy',0,5.1,-28.25,10.2,.22,4.1,pale);roof.rotation.x=-.30;
    for(let x=-4.7;x<5;x+=.8)line(g,'Canopy_glazing_rib',[x,4.58,-30.15],[x,5.75,-26.3],.045,frame);
   }
  }
 }
 // Main forecourt follows the sloping street rather than floating on a flat slab.
 const slab=face(site,'Garden_Road_sloping_forecourt',[[-29,plazaY(-29,26.4),26.4],[-29,plazaY(-29,40),40],[29,plazaY(29,40),40],[29,plazaY(29,26.4),26.4]],paving);
 slab.material.side=T.DoubleSide;
 face(site,'Queensway_sloping_promenade',[[-35,northY(-35,-26),-26],[-35,northY(-35,27),27],[-26.4,northY(-26.4,27),27],[-26.4,northY(-26.4,-26),-26]],paving);
 // Fine small-paver joints use world-space positions to retain scale on sloping surfaces.
 for(let z=26.8;z<40;z+=.48)line(site,'Forecourt_paving_course',[-29,plazaY(-29,z)+.006,z],[29,plazaY(29,z)+.006,z],.009,joint);
 for(let row=0;row<27;row++){const z=26.8+row*.48;for(let x=-28.8+(row%2)*.4;x<29;x+=.8)line(site,'Paving_cross_joint',[x,plazaY(x,z)+.006,z],[x,plazaY(x,z+.47)+.006,z+.47],.007,joint);}
 for(let i=0;i<5;i++){
  const z=31.0-i*.8,y=-.38+(i+1)*.286;
  box(site,'Entrance_walkable_step',0,(y-1)/2,z,21.2,y+1,.8,stone);
  box(site,'Step_nosing',0,y+.006,z+.37,21.2,.028,.065,pale);
 }
 box(site,'Entrance_upper_landing',0,.025,27.025,21.2,2.05,.75,stone);
 for(const x of [-10.25,10.25]){
  for(let i=0;i<3;i++){const z=30.95-i*1.55,y=-.094+i*.55;line(site,'Step_handrail_post',[x,y,z],[x,y+.94,z],.033,frame);}
  line(site,'Entry_stair_handrail',[x,.8,31.4],[x,2.08,27.5],.041,frame);
 }
 // Raised north garden, retaining wall with diamond grilles, reflecting basin and mature trees.
 box(site,'North_garden_retaining_block',-30.5,-.05,-1.1,6.4,2.05,41.3,stone);
 box(site,'Garden_dark_soil',-30.5,1.01,-1.1,5.94,.06,40.7,soil);
 box(site,'North_retaining_wall',-33.84,.42,-1.1,.33,2.92,42.0,stone);
 box(site,'Retaining_wall_cap',-33.85,1.93,-1.1,.46,.16,42.4,pale);
 for(let z=-19;z<19;z+=3.8){
  const diamond=box(site,'Retaining_wall_diamond_grille',-34.025,.52,z,.034,.49,.49,dark);diamond.rotation.x=Math.PI/4;
  for(let j=-1;j<=1;j++)line(site,'Retaining_grille_bar',[-34.052,.52+j*.11,z-.2],[-34.052,.52+j*.11,z+.2],.015,frame);
 }
 function shrub(x:number,y:number,z:number,r:number,seed:number){
  for(let i=0;i<28;i++){const a=i*2.399+seed,u=Math.sqrt((i+.5)/28),o=add(site,new T.IcosahedronGeometry(r*(.25+(i%3)*.045),1),greens[i%3],'Fine_shrub_cluster');o.position.set(x+Math.cos(a)*r*u,y+r*.36+Math.sin(i*3.1)*r*.16,z+Math.sin(a)*r*u);o.scale.y=.8;}
 }
 for(let z=-19;z<19;z+=2.4)shrub(-30.5,1.08,z,1.7,Math.round(z));
 box(site,'Shallow_pool_dark_basin',-30.8,-.16,27.9,6.2,.42,5.7,dark);
 box(site,'Reflecting_water',-30.8,.07,27.9,5.96,.025,5.45,poolMat);
 for(let i=0;i<5;i++){
  const o=add(site,new T.IcosahedronGeometry(1,0),bronze,'Faceted_bronze_scholar_rock');o.position.set(-30.8+Math.sin(i*2.8)*1.15,.85+i*.43,27.9+Math.cos(i*2.8)*.55);o.scale.set(1.4+(i%2)*.5,1.35,1.02);o.rotation.set(i*.4,i*.83,i*.32);
 }
 // Three flags stand on the north forecourt; fabric folds are actual geometry.
 function flagTexture(kind:number){const c=document.createElement('canvas');c.width=384;c.height=256;const ctx=c.getContext('2d')!;ctx.fillStyle='#bb1730';ctx.fillRect(0,0,384,256);
  const star=(x:number,y:number,r:number)=>{ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.4:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}ctx.closePath();ctx.fill();};
  if(kind===1){ctx.fillStyle='#f5d65b';star(63,60,31);for(const [x,y]of [[114,28],[139,52],[139,87],[114,111]])star(x,y,10);}
  else if(kind===0){ctx.fillStyle='#f2ede1';for(let i=0;i<5;i++){ctx.save();ctx.translate(180,128);ctx.rotate(i*Math.PI*2/5);ctx.beginPath();ctx.ellipse(0,-30,17,38,-.25,0,Math.PI*2);ctx.fill();ctx.restore();}}
  else{ctx.strokeStyle='#efcd56';ctx.lineWidth=12;ctx.beginPath();ctx.arc(185,127,56,0,Math.PI*2);ctx.stroke();ctx.strokeRect(164,104,42,42);ctx.beginPath();ctx.moveTo(185,74);ctx.lineTo(185,181);ctx.stroke();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({name:'BOC_flag_fabric',map:t,side:T.DoubleSide,roughness:.92});
 }
 for(let i=0;i<3;i++){
  const x=-34.55,z=10.5+i*4.3,y=northY(x,z);
  line(site,'Flagpole',[x,y,z],[x,19.3,z],.072,frame);
  const cap=add(site,new T.SphereGeometry(.12,10,7),pale,'Flagpole_finial');cap.position.set(x,19.4,z);
  const g=new T.PlaneGeometry(3.9,2.5,22,12),p=g.getAttribute('position');for(let j=0;j<p.count;j++){const u=p.getX(j)+1.95;p.setZ(j,Math.sin(u*2.2+p.getY(j)*.7)*u*.14);p.setY(j,p.getY(j)-u*.13);}g.computeVertexNormals();const flag=add(site,g,flagTexture(i),'Folded_flag');flag.position.set(x,17.8,z+1.95);flag.rotation.y=-Math.PI/2;
 }
 // Main bilingual identity, red round emblems and geometric lanterns.
 function identity(){const c=document.createElement('canvas');c.width=1024;c.height=320;const ctx=c.getContext('2d')!;ctx.clearRect(0,0,1024,320);ctx.fillStyle='#293536';ctx.textAlign='center';ctx.font='bold 100px sans-serif';ctx.fillText('中 銀 大 廈',512,138);ctx.font='54px Georgia';ctx.fillText('Bank of China Tower',512,233);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({name:'BOC_identity_sign',map,transparent:true,roughness:.78,side:T.DoubleSide});}
 const signMat=identity();
 for(const x of [-16.5,16.5]){
  const sign=add(site,new T.PlaneGeometry(6.8,2.1),signMat,'Bilingual_tower_identity');sign.position.set(x,2.55,26.72);
  const emblem=add(site,new T.TorusGeometry(.48,.085,8,32),mat('red_bank_emblem',0xa02538,.48,.2),'Red_bank_emblem');emblem.position.set(x,4.35,26.8);
  frameRect(site,x,4.35,26.8,.31,.35,.065,.10,emblem.material,'Bank_emblem_square');box(site,'Bank_emblem_centre',x,4.35,26.8,.065,.88,.11,emblem.material);
 }
 const lamp=mat('frosted_lantern',0xccdad2,.35);lamp.emissive.set(0xb6c8aa);lamp.emissiveIntensity=.25;
 for(const x of [-12.4,12.4]){
  const y=plazaY(x,33.2);box(site,'Entrance_lantern_pedestal',x,y+1.35,33.2,.7,2.7,.7,stone);
  box(site,'Entrance_lantern_glass',x,y+3.23,33.2,.86,1.05,.86,lamp);
  for(const dx of [-.46,.46])for(const dz of [-.46,.46])line(site,'Lantern_metal_corner',[x+dx,y+2.7,33.2+dz],[x+dx,y+3.8,33.2+dz],.03,frame);
  for(const dz of [-.46,.46]){line(site,'Lantern_diagonal',[x-.46,y+2.7,33.2+dz],[x+.46,y+3.3,33.2+dz],.03,frame);line(site,'Lantern_diagonal',[x+.46,y+2.7,33.2+dz],[x-.46,y+3.3,33.2+dz],.03,frame);}
 }
 for(const x of [-25,-20,20,25]){const y=plazaY(x,35.9);box(site,'Stone_planter',x,y+.3,35.9,1.55,.6,1.35,stone);shrub(x,y+.61,35.9,.68,Math.abs(x));}
 for(let x=-26;x<=26;x+=3.2){if(Math.abs(x)<12)continue;const y=plazaY(x,38.9);box(site,'Forecourt_bollard',x,y+.37,38.9,.24,.74,.24,dark);box(site,'Bollard_silver_cap',x,y+.76,38.9,.28,.07,.28,pale);}
 facade.scale.y=heightScale;root.scale.set(width/52,1,width/52);
 root.userData={grilleBays:28,tallWindowBays:18,flags:3,steps:5,reference:'Four user street photographs; permanent podium and exterior site, photo-estimated dimensions. Seasonal flower display excluded.'};
 return root;
}

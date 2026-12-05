import * as T from 'three';
import {palmGeometry} from './illustration-actors';

// Shared photo-calibrated foreground: palms, paving and the open public undercroft.
export const HSBC_PALMS=[-22,-11,0,11,22];
export function hsbcSiteLocal(frame:{x:number;z:number;rect:number[][]},x:number,z:number){
 const yaw=-Math.atan2(frame.rect[1][1]-frame.rect[0][1],frame.rect[1][0]-frame.rect[0][0])+Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw),dx=x-frame.x,dz=z-frame.z;
 return {x:dx*c-dz*s,z:dx*s+dz*c};
}
export function hsbcPlazaBlocked(x:number,z:number,y:number){
 if(Math.abs(x)>35.6||Math.abs(z)>32||y<-.3||y>6.2)return undefined;
 if(Math.abs(x)>18.9&&Math.abs(x)<28.7&&z> -24.1&&z<24.1)return true;
 for(const row of [-24.03,-8.0082,8.0082,24.03])for(const sign of [-1,1])for(const dx of [-2.4,2.4])for(const dz of [-2.55,2.55])if(Math.hypot(x-sign*16.8-dx,z-row-dz)<.94)return true;
 if(HSBC_PALMS.some(px=>Math.hypot(x-px,z+30.7)<.5))return true;
 if(Math.abs(Math.abs(x)-13)<1.6&&Math.abs(z+28.6)<2.15)return true;
 // Escalators occupy the centre; walking lanes remain on both sides.
 if(Math.abs(Math.abs(x)-3.4)<1.2&&z> -20.5&&z<1.5&&y<7)return true;
 return false;
}

export type HSBCParameters={height:number;depth:number;span:number;floorPitch:number;frameWidth:number};
export const hsbcDefaults:HSBCParameters={height:178.8,depth:54,span:33.6,floorPitch:3.9,frameWidth:1.12};
export const hsbcLimits={height:[170,185],depth:[50,58],span:[31,36],floorPitch:[3.7,4.05],frameWidth:[.8,1.5]} as const;
export function validateHSBC(input:unknown):HSBCParameters{if(!input||typeof input!=='object'||Object.keys(input).some(k=>!(k in hsbcDefaults)))throw Error('汇丰模型参数不正确');const p={...hsbcDefaults,...input};for(const k of Object.keys(p) as (keyof HSBCParameters)[])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<hsbcLimits[k][0]||p[k]>hsbcLimits[k][1])throw Error(`${k} 超出范围`);return p;}
type V=[number,number,number];
const v=(p:V)=>new T.Vector3(...p);

export function buildHSBC(input:HSBCParameters=hsbcDefaults){
 const p=validateHSBC(input),root=new T.Group();root.name='HSBC_Main_Building_suspended_structure';
 // Photo reference: silver-white satin aluminium, with broad metallic highlights.
 const aluminium=(name:string,color:number,roughness:number)=>new T.MeshPhysicalMaterial({name:'HSBC_Aluminium_'+name,color,metalness:.55,roughness,clearcoat:.08,clearcoatRoughness:.42,envMapIntensity:.8});
 const steel=aluminium('round_column_casings',0xd6dce0,.38),cladding=aluminium('satin_sheet_panels',0xcbd3da,.43),edgeMetal=aluminium('folded_edges',0xe0e5e8,.34),recessMetal=aluminium('recessed_soffits',0x9eabb6,.49);
 // Existing metal mullions define the window grid; retain blue-grey optics without a second painted grid.
 const glass=new T.MeshPhysicalMaterial({name:'HSBC_Architectural_Glass',color:0x718995,metalness:.18,roughness:.27,clearcoat:.26,clearcoatRoughness:.16,envMapIntensity:.85,side:T.DoubleSide});glass.userData.preserveOptics=true;glass.userData.architecturalPaneGrid=true;
 const stairGlass=new T.MeshPhysicalMaterial({color:0x7bafb0,transparent:true,opacity:.30,depthWrite:false,metalness:.05,roughness:.2,side:T.DoubleSide});
 const dark=new T.MeshStandardMaterial({color:0x293d45,metalness:.32,roughness:.46}),stone=new T.MeshStandardMaterial({color:0x969e9e,roughness:.94});
 const bronze=new T.MeshStandardMaterial({color:0x5a5346,metalness:.5,roughness:.55});
 const joint=new T.MeshStandardMaterial({name:'HSBC_panel_shadow_joints',color:0x47555e,metalness:.40,roughness:.52});
 const mullion=new T.MeshStandardMaterial({name:'HSBC_glazing_frames',color:0x566670,metalness:.7,roughness:.32});
 const mastGroup=new T.Group(),offices=new T.Group(),trusses=new T.Group(),stairs=new T.Group(),roof=new T.Group(),plaza=new T.Group();
 mastGroup.name='Eight_four_tube_masts';offices.name='North_central_south_suspended_floors';trusses.name='Five_suspension_levels';stairs.name='External_glazed_stair_towers';roof.name='Halo_sign_and_maintenance_cranes';plaza.name='Open_ground_plaza';root.add(mastGroup,offices,trusses,stairs,roof,plaza);
 function box(group:T.Group,name:string,size:V,pos:V,mat:T.Material=steel){const m=new T.Mesh(new T.BoxGeometry(...size),mat);m.position.set(...pos);m.name=name;group.add(m);return m;}
 function beam(group:T.Group,name:string,a:V,b:V,width:number,depth=width,mat:T.Material=steel){const av=v(a),bv=v(b),m=new T.Mesh(new T.BoxGeometry(width,av.distanceTo(bv),depth),mat);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());m.name=name;group.add(m);return m;}
 function cylinder(group:T.Group,name:string,x:number,z:number,y0:number,y1:number,r:number,mat:T.Material=steel){const m=new T.Mesh(new T.CylinderGeometry(r,r,y1-y0,24),mat);m.position.set(x,(y0+y1)/2,z);m.name=name;group.add(m);return m;}
 function surface(group:T.Group,name:string,corners:V[],mat:T.Material,uvScaleX:number,uvScaleY:number){const pos:number[]=[],uv:number[]=[];for(const i of [0,1,2,0,2,3]){pos.push(...corners[i]);uv.push(...(mat===glass?[(corners[i][0]+span-3.1)/1.2,corners[i][1]/(floor*scale)]:[corners[i][0]/uvScaleX,corners[i][1]/uvScaleY]));}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();const mesh=new T.Mesh(geo,mat);mesh.name=name;group.add(mesh);return mesh;}
 const floor=p.floorPitch,span=p.span/2,half=span+10.8,scale=p.height/178.8;
 const lines=[-p.depth*.445,-p.depth*.1483,p.depth*.1483,p.depth*.445];
 // North / central / south towers, matching 36 / 44 / 29 floor divisions.
 const counts=[36,44,29],towerTop=counts.map(n=>n*floor*scale),bottom=4*floor*scale;
 // Arup engineering level numbers. Their metric positions here are estimated
 // using the structural pitch; they are not as-built survey elevations.
 const suspension=[11,20,28,35,41].map(n=>n*floor*scale),trussRise=2*floor*scale;
 function trussAt(z:number,maxHeight:number,label:string){for(let index=0;index<suspension.length;index++){const y=suspension[index];if(y>maxHeight+.2)continue;const high=y+trussRise;
  const points:V[]=[[-half,y,z],[-span,high,z],[0,y,z],[span,high,z],[half,y,z]];
  for(let j=0;j<4;j++)beam(trusses,`${label}_suspension_${index+1}_${j}`,points[j],points[j+1],p.frameWidth,.95);
  beam(trusses,'Lower_chord',[-half,y,z],[half,y,z],.95,.8);
  // Twin flange edges and pinned node plates give the transfer truss real depth.
  for(let j=0;j<4;j++)for(const dz of [-.51,.51])beam(trusses,'Truss_flange_edge',[points[j][0],points[j][1],z+dz],[points[j+1][0],points[j+1][1],z+dz],.12,.10,edgeMetal);
  for(const [nx,ny] of points.map(q=>[q[0],q[1]]))for(const side of [-1,1]){
   box(trusses,'Suspension_node_plate',[1.4,1.6,.12],[nx,ny,z+side*.59],cladding);
   for(const dx of [-.44,.44])for(const dy of [-.48,.48]){const bolt=new T.Mesh(new T.CylinderGeometry(.085,.085,.18,6),edgeMetal);bolt.rotation.x=Math.PI/2;bolt.position.set(nx+dx,ny+dy,z+side*.70);bolt.name='Structural_connection_bolt';trusses.add(bolt);}
  }
  for(const x of [-span,span]){box(trusses,'Mast_connection_shoe',[5.9,1.25,1.55],[x,high,z]);beam(trusses,'Local_node_X',[x-1.6,high+.6,z],[x+1.6,high+3.4,z],.45,.4);beam(trusses,'Local_node_X',[x+1.6,high+.6,z],[x-1.6,high+3.4,z],.45,.4);}
 }}
 const mastHeights=lines.map((_,i)=>Math.max(towerTop[Math.max(0,i-1)]||0,towerTop[Math.min(2,i)]||0)+4.5);
 for(let row=0;row<4;row++)for(const sign of [-1,1]){
  const x=sign*span,z=lines[row],height=mastHeights[row];
  for(const dx of [-2.4,2.4])for(const dz of [-2.55,2.55]){cylinder(mastGroup,`Mast_${row}_${sign}_steel_tube`,x+dx,z+dz,0,height,.69);for(let y=floor*scale;y<height;y+=floor*scale)cylinder(mastGroup,'Column_casing_panel_joint',x+dx,z+dz,y-.025,y+.025,.696,joint);}
  for(let y=floor*1.6;y<height;y+=floor*scale){
   // Real open bays: horizontal connecting collars and chamfered shoulders.
   for(const dz of [-2.55,2.55]){box(mastGroup,'Mast_horizontal_collar',[5.1,.68,1.02],[x,y,z+dz]);for(const side of [-1,1])beam(mastGroup,'Mast_chamfer_connector',[x+side*2.25,y+.22,z+dz],[x+side*1.42,y+.72,z+dz],.45,.65);}
   for(const dx of [-2.4,2.4])box(mastGroup,'Mast_side_collar',[1.02,.68,5.4],[x+dx,y,z]);
  }
 }
 for(let block=0;block<3;block++){
  const z0=lines[block]+.9,z1=lines[block+1]-.9,top=towerTop[block];
  const group=new T.Group();group.name=['North_36_levels','Central_44_levels','South_29_levels'][block];offices.add(group);
  for(let level=4;level<counts[block];level++){
   const y=level*floor*scale,inGap=suspension.some(s=>y>=s-.01&&y<s+trussRise-.01);
   if(!inGap){box(group,'Suspended_floor_slab',[2*half-.8,.23,z1-z0],[0,y,z0+(z1-z0)/2],dark);
    for(const z of [z0,z1])surface(group,'Recessed_glass_curtain_wall',[[-span+2.6,y+.16,z],[span-2.6,y+.16,z],[span-2.6,y+floor*scale-.10,z],[-span+2.6,y+floor*scale-.10,z]],glass,19.2,8*floor*scale);
   }
   for(const z of [z0-.42,z1+.42]){
    // Projecting maintenance ledges and triangular outriggers, one per floor.
    beam(group,'Sunshade_front_edge',[-span+3.2,y+.15,z],[span-3.2,y+.15,z],.12,.22,edgeMetal);
    if(!inGap){box(group,'Folded_aluminium_floor_fascia',[2*span-6.4,.26,.32],[0,y-.04,z],recessMetal);box(group,'Maintenance_walkway',[2*span-6.4,.09,.68],[0,y+.05,z],cladding);}
    for(let x=-span+3.4;x<span-2;x+=2.25){beam(group,'Sunshade_bracket',[x,y-.45,z+.4],[x,y+.15,z],.07,.10);}
   }
  }
  for(const z of [z0,z1]){
   for(let x=-span+3.1;x<span-2;x+=1.2)beam(group,'Curtain_vertical_mullion',[x,bottom,z],[x,top,z],.085,.15,mullion);
   beam(group,'Central_hanger',[0,bottom,z-.16],[0,top,z-.16],.44,.42);
  }
  for(const sign of [-1,1]){
   const x=sign*(span+7);box(group,'Prefabricated_service_module',[9.7,top-bottom,z1-z0],[x,(top+bottom)/2,(z0+z1)/2],cladding);
   // Actual panel joints on all visible faces, including the broad front sheets.
   for(let y=bottom;y<top;y+=floor*scale){
    box(group,'Service_panel_joint',[.045,.05,z1-z0+.05],[sign*(span+11.86),y,(z0+z1)/2],joint);
    for(const z of [z0-.025,z1+.025])box(group,'Aluminium_front_panel_horizontal_joint',[9.72,.048,.045],[x,y,z],joint);
   }
   for(const z of [z0-.025,z1+.025]){
    for(const dx of [-4.83,-1.62,1.62,4.83])box(group,'Aluminium_front_panel_vertical_joint',[.045,top-bottom,.045],[x+dx,(top+bottom)/2,z],joint);
    for(const dx of [-4.88,4.88])box(group,'Folded_service_corner',[.13,top-bottom,.15],[x+dx,(top+bottom)/2,z],edgeMetal);
   }
   for(let z=z0+2.6;z<z1;z+=2.6)box(group,'Aluminium_side_panel_vertical_joint',[.05,top-bottom,.045],[sign*(span+11.86),(top+bottom)/2,z],joint);
  }
  box(group,'Roof_plant_deck',[2*half-1,.55,z1-z0],[0,top,(z0+z1)/2],steel);
  for(const y of suspension)if(y<top){box(group,'Recessed_plant_screen',[2*span-5,Math.min(trussRise,top-y),.3],[0,y+Math.min(trussRise,top-y)/2,(z0+z1)/2],dark);for(let sy=y+.45;sy<Math.min(top,y+trussRise);sy+=.65)box(group,'Plant_room_horizontal_louvre',[2*span-5,.11,.55],[0,sy,(z0+z1)/2],recessMetal);}
  trussAt(z0-.72,top,group.name+'_front');trussAt(z1+.72,top,group.name+'_back');
 }
 // Six exterior transparent stairs, with two actual flights and landings per
 // storey. Services stay at the edges, leaving the undercroft visibly open.
 for(let block=0;block<3;block++)for(const sign of [-1,1]){
  const x=sign*(half+5.1),z=(lines[block]+lines[block+1])/2,top=towerTop[block];
  const group=new T.Group();group.name=`Glazed_escape_stair_${block}_${sign}`;stairs.add(group);
  const glassShell=box(group,'Transparent_stair_enclosure',[3.55,top,6.3],[x,top/2,z],stairGlass);glassShell.renderOrder=2;
  for(const dx of [-1.78,1.78])for(const dz of [-3.17,3.17])beam(group,'Stair_curtain_corner',[x+dx,0,z+dz],[x+dx,top,z+dz],.105,.105);
  for(let y=0;y<top-floor*.5;y+=floor*scale){
   box(group,'Stair_full_landing',[3.35,.13,1.25],[x,y,z-2.45]);box(group,'Stair_half_landing',[3.35,.13,1.25],[x,y+floor*scale/2,z+2.45]);
   for(let j=0;j<10;j++){
    const t=j/10;box(group,'Stair_tread',[1.38,.11,.39],[x-.79,y+t*floor*scale/2,z-1.8+t*3.6]);
    box(group,'Stair_tread',[1.38,.11,.39],[x+.79,y+floor*scale/2+t*floor*scale/2,z+1.8-t*3.6]);
   }
   for(const side of [-1,1]){beam(group,'Stair_handrail',[x-1.47,y+1,z-1.8],[x-1.47,y+floor*scale/2+1,z+1.8],.042,.042);beam(group,'Stair_handrail',[x+1.47,y+floor*scale/2+1,z+1.8],[x+1.47,y+floor*scale+1,z-1.8],.042,.042);if(side===1)break;}
   for(const dz of [-3.18,3.18])box(group,'Stair_glazing_transom',[3.58,.085,.08],[x,y,z+dz]);
   for(const dx of [-1.79,1.79])box(group,'Stair_glazing_transom',[.08,.085,6.4],[x+dx,y,z]);
  }
 }
 // Rooftop oval band, open beneath; the current sign is not a dome.
 const haloY=p.height-3.7,haloShape=new T.Shape();const rx=13.5,rz=6.2;
 haloShape.absellipse(0,0,rx,rz,0,Math.PI*2,false,0);const hole=new T.Path();hole.absellipse(0,0,rx-.55,rz-.55,0,Math.PI*2,true,0);haloShape.holes.push(hole);
 const haloGeo=new T.ExtrudeGeometry(haloShape,{depth:3.7,bevelEnabled:false,curveSegments:36});haloGeo.rotateX(-Math.PI/2);const halo=new T.Mesh(haloGeo,cladding);halo.position.set(2.5,haloY,-1);halo.name='Oval_HSBC_halo';roof.add(halo);
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2;beam(roof,'Crown_aluminium_panel_joint',[2.5+Math.cos(a)*(rx+.015),haloY,-1+Math.sin(a)*(rz+.015)],[2.5+Math.cos(a)*(rx+.015),p.height,-1+Math.sin(a)*(rz+.015)],.038,.038,joint);}
 for(const x of [-7,7]){box(roof,'Roof_ventilation_plant',[4.5,2.1,5.2],[x,towerTop[1]+1.05,0],recessMetal);for(let y=towerTop[1]+.25;y<towerTop[1]+2;y+=.27)for(const z of [-2.62,2.62])box(roof,'Roof_plant_louvre',[4.5,.075,.09],[x,y,z],edgeMetal);}
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2;cylinder(roof,'Halo_support',2.5+Math.cos(a)*12.5,-1+Math.sin(a)*5.3,towerTop[1],haloY,.14);}
 const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=192;const sg=signCanvas.getContext('2d')!;sg.fillStyle='#87939c';sg.fillRect(0,0,1024,192);sg.fillStyle='#344c59';sg.font='bold 150px Georgia';sg.fillText('HSBC',60,148);
 const tri=(points:number[][])=>{sg.beginPath();sg.moveTo(...points[0] as [number,number]);points.slice(1).forEach(q=>sg.lineTo(...q as [number,number]));sg.closePath();sg.fill();};sg.fillStyle='#c82442';tri([[686,96],[747,35],[747,157]]);tri([[747,35],[869,35],[808,96]]);tri([[747,157],[869,157],[808,96]]);tri([[869,35],[930,96],[869,157]]);const signMap=new T.CanvasTexture(signCanvas);signMap.colorSpace=T.SRGBColorSpace;
 for(const z of [-7.24,5.24]){const sign=new T.Mesh(new T.PlaneGeometry(20.8,3.45),new T.MeshStandardMaterial({name:'HSBC_Aluminium_sign_face',map:signMap,roughness:.36,metalness:.72,envMapIntensity:.85,side:T.DoubleSide}));sign.position.set(2.5,haloY+1.76,z);if(z<0)sign.rotation.y=Math.PI;sign.name='HSBC_rooftop_sign';roof.add(sign);}
 function crane(x:number,z:number,y:number,rotation:number){const group=new T.Group();group.position.set(x,y,z);group.rotation.y=rotation;group.name='Permanent_roof_maintenance_crane';roof.add(group);cylinder(group,'Crane_rotating_base',0,0,0,1.8,1.5);box(group,'Crane_cab',[2.7,2.35,2.4],[0,3,0]);box(group,'Counterweight',[4,1.4,2.4],[-4,4.3,0]);for(const dz of [-.45,.45]){for(const dy of [4.05,4.95])beam(group,'Crane_lattice_chord',[-5,dy,dz],[14,dy,dz],.14,.14);for(let i=-5;i<13;i+=2){beam(group,'Crane_lattice',[i,4.05,dz],[i+2,4.95,dz],.09,.09);beam(group,'Crane_lattice',[i+2,4.05,dz],[i,4.95,dz],.09,.09);}}beam(group,'Suspended_hoist',[12.8,4.3,0],[12.8,1.2,0],.05,.05,dark);}
 crane(-span,lines[1],p.height-6.35,0);crane(span,lines[2],p.height-6.35,Math.PI);crane(-span,lines[0],mastHeights[0]-.1,Math.PI/2);crane(span,lines[3],mastHeights[3]-.1,-Math.PI/2);
 // Photo reference: a tall glazed banking hall over a shaded public undercroft.
 // Keep the glazing blue and reflective, with separate full-height metal mullions.
 const hallGlass=new T.MeshPhysicalMaterial({name:'HSBC_Architectural_Glass',color:0x416c85,metalness:.35,roughness:.09,clearcoat:.85,clearcoatRoughness:.08,envMapIntensity:1.2,side:T.DoubleSide});hallGlass.userData.preserveOptics=true;hallGlass.userData.hsbcStreetGlazing=true;
 const lobbyGlass=new T.MeshPhysicalMaterial({name:'HSBC_Architectural_Glass',color:0x294947,metalness:.18,roughness:.24,clearcoat:.4,envMapIntensity:.85,side:T.DoubleSide});lobbyGlass.userData.preserveOptics=true;
 const hallFloor=6.6,hallFront=lines[0]+.9;
 box(plaza,'Raised_banking_hall_floor',[2*span-5.2,.42,p.depth-7],[0,hallFloor-.21,0],dark);
 box(plaza,'Banking_hall_shadow_soffit',[2*span-5.4,.09,p.depth-7],[0,hallFloor-.47,0],recessMetal);
 for(const face of [-1,1]){
  const z=face*Math.abs(hallFront),paneWidth=(2*span-5.2)/18;
  for(let i=0;i<18;i++){
   const x=-span+2.6+(i+.5)*paneWidth;
   box(plaza,'Double_height_blue_glass',[paneWidth-.075,bottom-hallFloor-.2,.07],[x,(bottom+hallFloor)/2,z],hallGlass);
   box(plaza,'Banking_hall_silver_mullion',[.075,bottom-hallFloor,.19],[x-paneWidth/2,(bottom+hallFloor)/2,z+face*.08],edgeMetal);
  }
  for(const y of [hallFloor+.1,bottom-.12])box(plaza,'Banking_hall_frame_transom',[2*span-5.2,.13,.24],[0,y,z],mullion);
  box(plaza,'Recessed_mezzanine_glass',[2*span-5.4,2.25,.09],[0,5.0,z-face*3.1],lobbyGlass);
  for(let x=-span+3;x<span-2;x+=.42)box(plaza,'Fine_mezzanine_vertical_screen',[.025,1.2,.035],[x,4.1,z-face*2.9],mullion);
 }
 for(const sign of [-1,1]){
  const x=sign*(span+7);
  box(plaza,'Ground_service_aluminium_cladding',[9.7,bottom,p.depth-7],[x,bottom/2,0],cladding);
  for(const z of [-p.depth/2+3.5,p.depth/2-3.5]){
   for(let y=3;y<bottom;y+=3)box(plaza,'Ground_cladding_horizontal_joint',[9.72,.028,.025],[x,y,z+Math.sign(z)*.018],joint);
   for(const dx of [-1.62,1.62])box(plaza,'Ground_cladding_vertical_joint',[.025,bottom,.025],[x+dx,bottom/2,z+Math.sign(z)*.02],joint);
  }
 }
 // Through-plaza, escalators to the raised banking hall, and the two lions.
 box(plaza,'Plaza_paving',[2*half+16,.16,p.depth+10],[0,-.08,0],stone);
 for(let x=-half;x<=half;x+=2.2)box(plaza,'Paving_joint',[.024,.006,p.depth+8],[x,.006,0],dark);
 for(let z=-p.depth/2-4;z<=p.depth/2+4;z+=2.2)box(plaza,'Paving_joint',[2*half+6,.006,.024],[0,.008,z],dark);
 for(const sign of [-1,1]){
  const x=sign*3.4;beam(plaza,'Escalator_body',[x,.2,-20],[x,hallFloor-.3,1],1.9,.8,dark);
  for(const dx of [-1,1])beam(plaza,'Escalator_balustrade',[x+dx,.95,-20],[x+dx,hallFloor+.75,1],.12,.4,steel);
  for(let i=0;i<40;i++)box(plaza,'Escalator_tread',[1.5,.1,.54],[x,.15+i*(hallFloor-.15)/39,-20+i*21/39],steel);
  const lx=sign*13,lz=-p.depth/2-1.6;box(plaza,'Lion_stone_pedestal',[2.8,.75,3.9],[lx,.375,lz],stone);
  const body=new T.Mesh(new T.SphereGeometry(.88,14,10),bronze);body.scale.set(.82,1.22,1.15);body.position.set(lx,1.65,lz);body.name='Entrance_lion_body';plaza.add(body);
  const head=new T.Mesh(new T.IcosahedronGeometry(.66,2),bronze);head.position.set(lx,2.82,lz-.54);plaza.add(head);for(const dx of [-.45,.45])box(plaza,'Lion_foreleg',[.29,1.13,.49],[lx+dx,1.3,lz-.88],bronze);
 }
 const palmMat=new T.MeshStandardMaterial({name:'HSBC_palm_foliage_and_ringed_trunk',color:0xc1c8b7,vertexColors:true,roughness:.92,side:T.DoubleSide});
 const groundcover=new T.MeshStandardMaterial({name:'HSBC_palm_tree_pit_green',color:0x254629,roughness:1});
 HSBC_PALMS.forEach((x,i)=>{
  const palm=new T.Mesh(palmGeometry(i%3,16.5+(i%3)*1.3),palmMat);palm.name='HSBC_tall_palm_'+i;palm.position.set(x,.015,-30.7);palm.scale.set(1.35,1,1.35);palm.rotation.y=i*1.7;plaza.add(palm);
  cylinder(plaza,'Palm_low_groundcover',x,-30.7,.005,.08,.93,groundcover);
 });
 for(let x=-25;x<=25;x+=2.5){if(Math.abs(Math.abs(x)-13)<1.7)continue;cylinder(plaza,'Stainless_entrance_bollard',x,-26.1,0,1.05,.16,edgeMetal);cylinder(plaza,'Bollard_highlight_ring',x,-26.1,.9,.95,.17,steel);}
 root.userData={materialFinish:'Photo-referenced satin light-grey aluminium panels with folded edges, joints and local environment reflections',parameters:p,units:'metres',structure:'Eight four-tube masts, three suspended north-south towers, five double-height suspension levels',towerFloors:counts,mastTubeSpacing:[4.8,5.1],suspensionEngineeringLevels:[11,20,28,35,41],source:'Foster + Partners; HSBC Archives; The Arup Journal 1982/4 and 1985/4',uncertainty:'Facade, crown, cranes and ground details are photograph-calibrated; floor pitch does not establish surveyed elevations.'};
 return root;
}

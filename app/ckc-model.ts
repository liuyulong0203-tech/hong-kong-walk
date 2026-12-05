import * as T from 'three';

export type CKCParameters={height:number;width:number;cornerChamfer:number;facadeBays:number;floorPitch:number};
export const ckcDefaults:CKCParameters={height:282.8,width:47.4,cornerChamfer:1,facadeBays:28,floorPitch:4.35};
export const ckcLimits={height:[275,290],width:[46,49],cornerChamfer:[.6,1.4],facadeBays:[24,32],floorPitch:[4.1,4.55]} as const;
export function validateCKC(input:unknown):CKCParameters{if(!input||typeof input!=='object'||Object.keys(input).some(k=>!(k in ckcDefaults)))throw Error('长江集团中心参数不正确');const p={...ckcDefaults,...input};for(const k of Object.keys(p) as (keyof CKCParameters)[])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<ckcLimits[k][0]||p[k]>ckcLimits[k][1])throw Error(`${k} 超出范围`);p.facadeBays=Math.round(p.facadeBays);return p;}
type V=[number,number,number];

/** Original Cheung Kong Center: square chamfered shaft and explicit facade depth.
 * Metric service-band positions are image estimates, not surveyed floor elevations. */
export function buildCKC(input:CKCParameters=ckcDefaults){
 const p=validateCKC(input),root=new T.Group();root.name='Cheung_Kong_Center_reference_model';
 const facade=new T.Group(),frames=new T.Group(),services=new T.Group(),crown=new T.Group(),base=new T.Group();facade.name='Reflective_glass_curtain_wall';frames.name='Silver_mullions_and_recessed_spandrels';services.name='Three_mechanical_belt_zones';crown.name='Flat_roof_and_recessed_screen';base.name='Ground_lobby_and_entrance';root.add(facade,frames,services,crown,base);
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_CKC',color:0x61747b,metalness:.72,roughness:.16,clearcoat:.7,clearcoatRoughness:.12,envMapIntensity:.9,side:T.DoubleSide});
 // Silver caps and transoms provide the frame once; UVs describe their actual bays.
 glass.userData.preserveOptics=true;glass.userData.architecturalPaneGrid=true;
 const silver=new T.MeshStandardMaterial({color:0xaab7bd,metalness:.78,roughness:.25});
 const charcoal=new T.MeshStandardMaterial({color:0x23343d,metalness:.52,roughness:.43});
 const louver=new T.MeshStandardMaterial({color:0x43505a,metalness:.55,roughness:.47});
 const stone=new T.MeshStandardMaterial({color:0x8d979a,roughness:.83});
 const lobbyGlass=new T.MeshPhysicalMaterial({name:'Architectural_Glass',color:0x637e89,metalness:.4,roughness:.16,clearcoat:.8,envMapIntensity:1.3,side:T.DoubleSide});lobbyGlass.userData.preserveOptics=true;lobbyGlass.userData.architecturalPaneGrid=true;
 const half=p.width/2,c=p.cornerChamfer,ys=p.height/282.8;
 const outline:[number,number][]=[[-half+c,-half],[half-c,-half],[half,-half+c],[half,half-c],[half-c,half],[-half+c,half],[-half,half-c],[-half,-half+c]];
 const bands=[{y:97.2,h:8.2,levels:'L22–L24'},{y:184.2,h:8,levels:'L41–L43'},{y:261.8,h:8.8,levels:'L59–L61'}].map(b=>({...b,y:b.y*ys,h:b.h*ys}));
 function box(parent:T.Group,name:string,size:V,pos:V,mat:T.Material=silver){const m=new T.Mesh(new T.BoxGeometry(...size),mat);m.position.set(...pos);m.name=name;parent.add(m);return m;}
 function beam(parent:T.Group,name:string,a:V,b:V,width:number,depth:number,mat:T.Material=silver){const av=new T.Vector3(...a),bv=new T.Vector3(...b),m=new T.Mesh(new T.BoxGeometry(width,av.distanceTo(bv),depth),mat);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());m.name=name;parent.add(m);return m;}
 function panel(parent:T.Group,name:string,a:[number,number],b:[number,number],y0:number,y1:number,mat:T.Material,uLength:number){const verts=[a[0],y0,a[1],b[0],y0,b[1],b[0],y1,b[1],a[0],y1,a[1]],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));const framed=mat===glass||mat===lobbyGlass,origin=mat===glass?lobbyTop:.5,pitch=mat===glass?p.floorPitch*ys:lobbyTop-.5,v0=framed?(y0-origin)/pitch:0,v1=framed?(y1-origin)/pitch:1,u=framed?uLength*16:1;g.setAttribute('uv',new T.Float32BufferAttribute([0,v0,u,v0,u,v1,0,v1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;parent.add(m);}
 function horizontalRing(parent:T.Group,name:string,y:number,width:number,depth:number,mat:T.Material=silver,inset=0){for(let i=0;i<8;i++){const a=outline[i],b=outline[(i+1)%8],length=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/length,nz=-(b[0]-a[0])/length;beam(parent,name,[a[0]+nx*inset,y,a[1]+nz*inset],[b[0]+nx*inset,y,b[1]+nz*inset],width,depth,mat);}}
 const lobbyTop=12.9*ys,roofScreen=p.height-5.4*ys;
 for(let side=0;side<8;side++){
  const a=outline[side],b=outline[(side+1)%8],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length,bays=side%2?1:p.facadeBays;
  // Glass is inset behind silver caps, with a continuous chamfered corner.
  const inset=.12,ga:[number,number]=[a[0]-nx*inset,a[1]-nz*inset],gb:[number,number]=[b[0]-nx*inset,b[1]-nz*inset];
  const cuts=[lobbyTop,...bands.flatMap(b=>[b.y,b.y+b.h]),roofScreen];
  for(let i=0;i<cuts.length-1;i+=2)panel(facade,'Office_glass_zone_'+side+'_'+i,ga,gb,cuts[i],cuts[i+1],glass,bays/16);
  panel(base,'Double_height_lobby_glass',ga,gb,.5,lobbyTop,lobbyGlass,bays/16);
  for(let j=0;j<=bays;j++){const t=j/bays,x=a[0]+dx*t,z=a[1]+dz*t;
   beam(frames,'Continuous_silver_vertical_cap',[x+nx*.075,.5,z+nz*.075],[x+nx*.075,p.height,z+nz*.075],side%2?.18:.11,.18);
   if(side%2===0&&j%4===0)beam(base,'Lobby_structural_pier',[x,0,z],[x,lobbyTop,z],.42,.5,silver);
  }
  for(const band of bands){const ba:[number,number]=[a[0]-nx*.56,a[1]-nz*.56],bb:[number,number]=[b[0]-nx*.56,b[1]-nz*.56];panel(services,'Recessed_mechanical_dark_back_'+band.levels,ba,bb,band.y,band.y+band.h,charcoal,1);
   for(let y=band.y+.26;y<band.y+band.h-.15;y+=.34)beam(services,'Horizontal_ventilation_louver',[a[0]-nx*.38,y,a[1]-nz*.38],[b[0]-nx*.38,y,b[1]-nz*.38],.11,.3,louver);
   for(let j=0;j<=Math.max(1,Math.round(length/7.2));j++){const t=j/Math.max(1,Math.round(length/7.2));beam(services,'Mechanical_zone_structure',[a[0]+dx*t,band.y,a[1]+dz*t],[a[0]+dx*t,band.y+band.h,a[1]+dz*t],.32,.42,silver);}
  }
  panel(crown,'Dark_recessed_crown_screen',[a[0]-nx*.2,a[1]-nz*.2],[b[0]-nx*.2,b[1]-nz*.2],roofScreen,p.height-.3,charcoal,1);
  for(let y=roofScreen+.3;y<p.height-.2;y+=.28)beam(crown,'Crown_screen_louver',[a[0]-.1*nx,y,a[1]-.1*nz],[b[0]-.1*nx,y,b[1]-.1*nz],.07,.16,louver);
 }
 for(let y=lobbyTop;y<roofScreen;y+=p.floorPitch*ys){if(bands.some(b=>y>b.y-.35&&y<b.y+b.h+.35))continue;horizontalRing(frames,'Dark_recessed_floor_spandrel',y-.2,.54,.23,charcoal,-.075);horizontalRing(frames,'Silver_floor_rail',y,.115,.18,silver,.07);const transom=y+p.floorPitch*.71*ys;if(transom<roofScreen&&!bands.some(b=>transom>b.y&&transom<b.y+b.h))horizontalRing(frames,'Secondary_window_transom',transom,.065,.1,silver,.04);}
 for(const b of bands){horizontalRing(services,'Mechanical_band_lower_edge',b.y,.25,.3);horizontalRing(services,'Mechanical_band_upper_edge',b.y+b.h,.25,.3);}
 horizontalRing(crown,'Thin_flat_top_edge',p.height-.3,.24,.32);horizontalRing(crown,'Crown_base_rail',roofScreen,.24,.26);
 // Flat roof surface and equipment kept below the documented architectural tip.
 const shape=new T.Shape(outline.map(q=>new T.Vector2(q[0],-q[1]))),roofGeo=new T.ShapeGeometry(shape);roofGeo.rotateX(-Math.PI/2);const roof=new T.Mesh(roofGeo,charcoal);roof.position.y=p.height-1.7;roof.name='Flat_recessed_roof';crown.add(roof);
 box(crown,'Recessed_roof_plant',[12,.85,16],[0,p.height-1.15,2],louver);for(const x of [-13,13])box(crown,'Maintenance_track',[.22,.15,p.width-6],[x,p.height-.4,0]);
 box(base,'Entrance_stone_plinth',[p.width+1.7,.55,p.width+1.7],[0,.05,0],stone);
 for(const side of [-1,1]){const z=side*(half+.2);box(base,'Entrance_canopy',[18,.35,3.6],[0,7.9*ys,z+side*1.25]);for(const x of [-7.8,7.8])box(base,'Entrance_silver_column',[.45,7.9*ys,.55],[x,3.95*ys,z+side*2.4]);for(const x of [-4,0,4]){box(base,'Glazed_entry_doors',[3.3,4.5,.12],[x,2.8,z],lobbyGlass);for(const q of [-.8,.8])box(base,'Door_pull',[.035,1.1,.14],[x+q,2.65,z+side*.11],silver);}for(let k=0;k<4;k++)box(base,'Entry_steps',[17,.1,.65],[0,.075+k*.095,z+side*(4.5-k*.65)],stone);}
 root.userData={parameters:p,verified:{architecturalHeight:282.8,source:'https://www.skyscrapercenter.com/hong-kong/cheung-kong-centre/618/',nominalPlan:47.4,planSource:'https://doi.org/10.1016/B978-008043015-7/50088-9'},serviceBands:bands,estimated:['service belt metric elevations','floor pitch','curtain wall bay count and profiles','entrance details'],scope:'Original 1999 Cheung Kong Center; editable photo-guided exterior, not a measured BIM model'};
 root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});return root;
}

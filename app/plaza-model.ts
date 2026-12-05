import * as T from 'three';

export type PlazaParameters={height:number;bodyHeight:number;roofHeight:number;width:number;depth:number;cornerCut:number;floorPitch:number};
export const plazaDefaults:PlazaParameters={height:373.9,bodyHeight:282,roofHeight:309,width:76,depth:65.82,cornerCut:6.8,floorPitch:3.92};
export const plazaLimits={height:[369,379],bodyHeight:[274,286],roofHeight:[305,313],width:[60,78],depth:[60,84],cornerCut:[4,10],floorPitch:[3.75,4.15]} as const;
export function validatePlaza(input:unknown):PlazaParameters{if(!input||typeof input!=='object'||Object.keys(input).some(k=>!(k in plazaDefaults)))throw Error('中环广场参数不正确');const p={...plazaDefaults,...input};for(const k of Object.keys(p) as (keyof PlazaParameters)[])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<plazaLimits[k][0]||p[k]>plazaLimits[k][1])throw Error(`${k} 超出范围`);return p;}
type V=[number,number,number];type P=[number,number];
type PaneGrid={origin:P;axis:P;pitch:number;floor:number;base:number};

export function buildCentralPlaza(input:PlazaParameters=plazaDefaults){
 const p=validatePlaza(input),root=new T.Group();root.name='Central_Plaza_Hong_Kong_reference_model';
 const walls=new T.Group(),trim=new T.Group(),mechanical=new T.Group(),crown=new T.Group(),base=new T.Group();walls.name='Truncated_triangular_tower';trim.name='Gold_silver_and_ceramic_frit_facades';mechanical.name='M1_M2_M3_and_sky_lobby';crown.name='Stepped_crown_three_legs_and_mast';base.name='Green_granite_base_and_lobby';root.add(walls,trim,mechanical,crown,base);
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass',color:0x86a3a0,metalness:.64,roughness:.2,clearcoat:.52,envMapIntensity:1.08,side:T.DoubleSide});glass.userData.preserveOptics=true;glass.userData.architecturalPaneGrid=true;
 const goldGlass=glass.clone();goldGlass.color.set(0xffd481);goldGlass.roughness=.3;
 const darkGlass=glass.clone();darkGlass.color.set(0x446560);
 const gold=new T.MeshStandardMaterial({color:0xb1a368,metalness:.68,roughness:.35});
 const silver=new T.MeshStandardMaterial({color:0xbac9bd,metalness:.55,roughness:.37});
 const frit=new T.MeshStandardMaterial({color:0xb6c4a8,metalness:.18,roughness:.58,side:T.DoubleSide});
 const dark=new T.MeshStandardMaterial({color:0x2b4545,metalness:.4,roughness:.52,side:T.DoubleSide});
 const granite=new T.MeshStandardMaterial({color:0x405b54,metalness:.12,roughness:.68});
 const paving=new T.MeshStandardMaterial({color:0xb4a99a,roughness:.94});
 const yScale=p.bodyHeight/282,podium=30.48,skyBottom=193.4*yScale,skyTop=200.8*yScale;
 // A clipped near-equilateral triangular plan, kept independently adjustable from the podium.
 const vertices:P[]=[[0,-2*p.depth/3],[p.width/2,p.depth/3],[-p.width/2,p.depth/3]];
 const ring:P[]=[];for(let i=0;i<3;i++){const a=vertices[i],prev=vertices[(i+2)%3],next=vertices[(i+1)%3];for(const b of [prev,next]){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);ring.push([a[0]+(b[0]-a[0])*p.cornerCut/d,a[1]+(b[1]-a[1])*p.cornerCut/d]);}}
 function box(parent:T.Group,name:string,size:V,pos:V,mat:T.Material=silver){const m=new T.Mesh(new T.BoxGeometry(...size),mat);m.position.set(...pos);m.name=name;parent.add(m);return m;}
 function beam(parent:T.Group,name:string,a:V,b:V,r:number,mat:T.Material=silver){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av),m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),mat);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.name=name;parent.add(m);return m;}
 function poly(parent:T.Group,name:string,verts:V[],idx:number[],mat:T.Material,paneUV?:number[]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(paneUV??verts.flatMap(a=>[(a[0]+a[2])/12,a[1]/(p.floorPitch*8)]),2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;parent.add(m);return m;}
 function face(parent:T.Group,name:string,a:P,b:P,y0:number,y1:number,mat:T.Material,grid?:PaneGrid){const verts:V[]=[[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]];const uv=grid?verts.flatMap(q=>[((q[0]-grid.origin[0])*grid.axis[0]+(q[2]-grid.origin[1])*grid.axis[1])/grid.pitch,(q[1]-grid.base)/grid.floor]):mat.userData.architecturalPaneGrid?[0,0,1,0,1,1,0,1]:undefined;return poly(parent,name,verts,[0,2,1,0,3,2],mat,uv);}
 function slab(parent:T.Group,name:string,y:number,scale:number,thickness:number,mat:T.Material){const points=ring.map(a=>[a[0]*scale,a[1]*scale] as P),verts:V[]=points.flatMap(a=>[[a[0],y,a[1]],[a[0],y+thickness,a[1]]] as V[]),idx:number[]=[];for(let i=0;i<points.length;i++){const j=(i+1)%points.length;idx.push(2*i,2*i+1,2*j,2*j,2*i+1,2*j+1);}for(const t of T.ShapeUtils.triangulateShape(points.map(a=>new T.Vector2(...a)),[])){idx.push(...[...t].reverse().map(i=>2*i+1));idx.push(...t.map(i=>2*i));}return poly(parent,name,verts,idx,mat);}
 function ringBeam(parent:T.Group,name:string,y:number,scale:number,r:number,mat:T.Material){for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];beam(parent,name,[a[0]*scale,y,a[1]*scale],[b[0]*scale,y,b[1]*scale],r,mat);}}
 for(let side=0;side<6;side++){
  const a=ring[side],b=ring[(side+1)%6],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const at=(t:number,out=0):P=>[a[0]+dx*t+nx*out,a[1]+dz*t+nz*out];
  const bays=Math.max(2,Math.round(len/1.45)),paneGrid:PaneGrid={origin:a,axis:[dx/len,dz/len],pitch:len/bays,floor:p.floorPitch*yScale,base:podium+3.1};
  const broad=side%2===1;
  // Partition the curtain wall rather than layering coincident glass sheets.
  const cuts=[podium,podium+3.1,skyBottom,skyTop,p.bodyHeight-24,p.bodyHeight-14,p.bodyHeight-8,p.bodyHeight-3,p.bodyHeight];
  for(let k=0;k<cuts.length-1;k++){const lo=cuts[k],hi=cuts[k+1],mid=(lo+hi)/2;
   if(mid<podium+3.1||mid>skyBottom&&mid<skyTop||mid>p.bodyHeight-3)continue;
   const inset=!broad||mid>p.bodyHeight-8?.5:mid>p.bodyHeight-14?.4:mid>p.bodyHeight-24?.31:.2;
   face(walls,'Silver_blue_curtain_left',at(0),at(inset),lo,hi,glass,paneGrid);
   face(walls,'Silver_blue_curtain_right',at(1-inset),at(1),lo,hi,glass,paneGrid);
   if(inset<.5)face(walls,'Stepped_gold_coated_curtain',at(inset),at(1-inset),lo,hi,goldGlass,paneGrid);
  }
  if(broad){
   for(const t of [.2,.8]){const q=at(t,.13);beam(trim,'Gold_vertical_border',[q[0],podium,q[1]],[q[0],p.bodyHeight-24,q[1]],.13,gold);}
   // The pale vertical "cat scratch" inlays are not extra structural columns.
   for(const zone of [{y0:55*yScale,y1:skyBottom-13},{y0:221*yScale,y1:p.bodyHeight-15}])for(let i=-2;i<=2;i++){
    const centre=.5+i*.047,width=.008,drop=Math.abs(i)*5.5*yScale;
    face(trim,'Vertical_ceramic_frit_inlay',at(centre-width,.1),at(centre+width,.1),zone.y0+drop,zone.y1-drop,frit);
   }
  }
  for(let j=0;j<=bays;j++){const q=at(j/bays,.1);beam(trim,'Fine_vertical_glass_mullion',[q[0],podium,q[1]],[q[0],p.bodyHeight,q[1]],.048,silver);}
  for(let y=podium+3.1;y<p.bodyHeight;y+=p.floorPitch*yScale){
   if(y>skyBottom&&y<skyTop)continue;
   if(broad){const inset=y>p.bodyHeight-8?.5:y>p.bodyHeight-14?.4:y>p.bodyHeight-24?.31:.2;for(const [u,v] of [[0,inset],[1-inset,1]]){const aa=at(u,.16),bb=at(v,.16);face(trim,'Silver_horizontal_window_band',aa,bb,y-.24,y+.24,silver);}
    face(trim,'Fine_gold_window_joint',at(inset,.11),at(1-inset,.11),y-.055,y+.055,gold);
   }else face(trim,'Corner_silver_horizontal_band',at(0,.14),at(1,.14),y-.2,y+.2,silver);
  }
  for(const [y,h,name] of [[podium,3.1,'M1'],[skyBottom,skyTop-skyBottom,'M2_46F_sky_lobby'],[p.bodyHeight-3,3,'M3']] as [number,number,string][]){face(mechanical,name+'_back',at(0,.05),at(1,.05),y,y+h,dark);for(let ly=y+.25;ly<y+h;ly+=.72){const aa=at(0,.17),bb=at(1,.17);beam(mechanical,name+'_ventilation_blade',[aa[0],ly,aa[1]],[bb[0],ly,bb[1]],.09,name.startsWith('M2')?gold:silver);} }
  // Recessed double-height entrance glazing behind the green granite colonnade.
  const columns=Math.max(2,Math.round(len/8)),ba=at(.025,-1.0),bb=at(.975,-1.0);face(base,'Recessed_podium_glass',ba,bb,.8,podium,darkGlass,{...paneGrid,pitch:len/columns,floor:6.4,base:0});
  for(let i=0;i<=columns;i++){const q=at(i/columns,.15);beam(base,'Baltic_green_granite_column',[q[0],0,q[1]],[q[0],podium,q[1]],.62,granite);}
 }
 slab(base,'Ground_plinth',-.08,1.035,.36,paving);slab(base,'Podium_mechanical_coping',podium-.75,1.035,.75,granite);
 for(const y of [6.4,12.8,19.2,25.6])ringBeam(base,'Podium_floor_recess',y,.975,.16,silver);
 // The roof steps in, leaving usable terraces below the glazed triangular crown.
 const tiers=[{y:p.bodyHeight,s:1},{y:p.bodyHeight+3.8,s:.9},{y:p.bodyHeight+7,s:.77}];
 tiers.forEach((t,k)=>{slab(crown,'Crown_terrace',t.y,t.s,.52,silver);if(k<tiers.length-1)for(let i=0;i<6;i++)face(crown,'Recessed_upper_plant_glazing',[ring[i][0]*(t.s-.035),ring[i][1]*(t.s-.035)],[ring[(i+1)%6][0]*(t.s-.035),ring[(i+1)%6][1]*(t.s-.035)],t.y+.4,tiers[k+1].y,darkGlass);
  ringBeam(crown,'Terrace_guardrail',t.y+1.35,t.s-.01,.05,silver);
 });
 const pyramidY=p.bodyHeight+7.5,top:V=[0,p.roofHeight,0],scale=.73;
 for(let i=0;i<6;i++){const a=ring[i],b=ring[(i+1)%6];poly(crown,'Sloping_glass_crown',[[a[0]*scale,pyramidY,a[1]*scale],[b[0]*scale,pyramidY,b[1]*scale],top],[0,2,1],glass,[0,0,1,0,.5,12]);for(let j=1;j<12;j++){const t=j/12;beam(crown,'Sloped_roof_horizontal_joint',[a[0]*scale*(1-t),pyramidY+(p.roofHeight-pyramidY)*t,a[1]*scale*(1-t)],[b[0]*scale*(1-t),pyramidY+(p.roofHeight-pyramidY)*t,b[1]*scale*(1-t)],.055,silver);}}
 for(let i=0;i<3;i++){const a=ring[2*i],b=ring[2*i+1],q:P=[(a[0]+b[0])*.49,(a[1]+b[1])*.49],shoulder:V=[q[0],p.roofHeight-10,q[1]];beam(crown,'Golden_corner_leg',[q[0],p.bodyHeight-1,q[1]],shoulder,.48,gold);beam(crown,'Golden_tripod_crown_leg',shoulder,top,.5,gold);const roofQ:P=[q[0]*.73,q[1]*.73];beam(crown,'Golden_pyramid_hip',[roofQ[0],pyramidY,roofQ[1]],top,.23,gold);}
 // A central lower mast housing and a thin tapered pole reach the sourced tip.
 const collarTop=p.roofHeight+14.8;
 const housing=new T.Mesh(new T.CylinderGeometry(1.35,1.5,14.8,3),gold);housing.position.y=(p.roofHeight+collarTop)/2;housing.name='Central_mast_clock_housing';crown.add(housing);
 for(let i=0;i<3;i++){const angle=i*Math.PI*2/3;for(let j=0;j<4;j++){const q=new T.Mesh(new T.PlaneGeometry(.75,1.65),dark);q.position.set(Math.sin(angle)*.78,p.roofHeight+2.5+j*3.1,Math.cos(angle)*.78);q.rotation.y=angle;q.name='Mast_housing_inset_panel';crown.add(q);}}
 const mastSteel=new T.MeshStandardMaterial({color:0x496879,metalness:.55,roughness:.35});const poleH=p.height-collarTop,pole=new T.Mesh(new T.CylinderGeometry(.1,.48,poleH,12),mastSteel);pole.position.y=collarTop+poleH/2;pole.name='Tapered_steel_spire';crown.add(pole);
 for(let y=collarTop+6;y<p.height-3;y+=8){const m=new T.Mesh(new T.CylinderGeometry(.46,.46,.2,12),silver);m.position.y=y;m.name='Mast_section_collar';crown.add(m);}
 // A modest entrance porch; the surrounding official podium remains in the city.
 const south=p.depth/3;box(base,'Southern_entrance_canopy',[18,.5,5],[0,7.8,south+1.5],silver);for(const x of [-7.5,7.5])beam(base,'Entrance_green_column',[x,0,south+3],[x,7.6,south+3],.38,granite);
 root.userData={parameters:p,verified:{height:373.9,occupiedHeight:299,mastLengthFeet:213,source:'https://www.centralplaza.com.hk/wp-content/uploads/2025/07/Technical-Fitting-out-Guides-CP-MK-FRD010-Rev.8.pdf'},estimated:['body/crown subdivision elevations','roof height inferred from overall height and mast length','facade pattern dimensions','plan size and truncation','M1 M2 M3 metric levels','entrance detail'],skyLobbyFloor:46,scope:'Hong Kong Wan Chai Central Plaza; photo-and-reference exterior reconstruction, not measured BIM'};
 root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});return root;
}

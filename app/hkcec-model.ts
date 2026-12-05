import * as T from 'three';

export type HKCECParameters={height:number;width:number;depth:number;roofThickness:number;glassInset:number};
export const hkcecDefaults:HKCECParameters={height:55,width:204,depth:218,roofThickness:.8,glassInset:17};
export const hkcecLimits={height:[50,59],width:[185,220],depth:[195,235],roofThickness:[.45,1.3],glassInset:[12,23]} as const;
export function validateHKCEC(input:unknown):HKCECParameters{if(!input||typeof input!=='object'||Object.keys(input).some(k=>!(k in hkcecDefaults)))throw Error('会展模型参数不正确');const p={...hkcecDefaults,...input};for(const k of Object.keys(p) as (keyof HKCECParameters)[])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<hkcecLimits[k][0]||p[k]>hkcecLimits[k][1])throw Error(`${k} 超出范围`);return p;}
type V=[number,number,number];
type Wing={name:string;x0:number;x1:number;front:number;back:number;low:number;rise:number;sweep:number};
let roofMap:T.CanvasTexture|undefined;
function roofTexture(){if(roofMap)return roofMap;const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d')!;g.fillStyle='#aeb7bb';g.fillRect(0,0,512,512);for(let x=0;x<512;x+=32){g.fillStyle='#d0d5d7';g.fillRect(x,0,2,512);g.fillStyle='#77868d';g.fillRect(x+2,0,1,512);}for(let y=0;y<512;y+=128){g.fillStyle='#919ca1';g.fillRect(0,y,512,1);}roofMap=new T.CanvasTexture(c);roofMap.wrapS=roofMap.wrapT=T.RepeatWrapping;roofMap.colorSpace=T.SRGBColorSpace;roofMap.anisotropy=8;return roofMap;}

/** 1997 harbour extension. Height is sourced; roof control points are photo estimates. */
export function buildHKCEC(input:HKCECParameters=hkcecDefaults){
 const p=validateHKCEC(input),root=new T.Group();root.name='HKCEC_1997_harbour_extension';
 const sx=p.width/204,sz=p.depth/218,sy=p.height/55;
 const shell=new T.MeshStandardMaterial({color:0x9da9b0,map:roofTexture(),metalness:.65,roughness:.37,side:T.DoubleSide});
 const soffit=new T.MeshStandardMaterial({color:0x273940,metalness:.5,roughness:.48,side:T.DoubleSide});
 const white=new T.MeshStandardMaterial({color:0xc6cecf,metalness:.22,roughness:.48});
 const frame=new T.MeshStandardMaterial({color:0x879ca3,metalness:.64,roughness:.35});
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass',color:0x99b0b8,metalness:.58,roughness:.19,clearcoat:.45,envMapIntensity:1.1,side:T.DoubleSide});glass.userData.preserveOptics=true;glass.userData.architecturalPaneGrid=true;
 const dark=new T.MeshStandardMaterial({color:0x2a414b,roughness:.57});
 const paving=new T.MeshStandardMaterial({color:0x969e9f,roughness:.95});
 const treeMat=new T.MeshStandardMaterial({color:0x3f6555,roughness:1});
 const roofGroup=new T.Group(),facades=new T.Group(),podium=new T.Group(),link=new T.Group(),landscape=new T.Group();
 roofGroup.name='Three_overlapping_gull_wing_roof_surfaces';facades.name='Curved_harbour_glass_and_fins';podium.name='Stepped_white_podium';link.name='South_connection_approximate';landscape.name='Waterfront_terrace';root.add(roofGroup,facades,podium,link,landscape);
 const point=(a:V)=>new T.Vector3(a[0]*sx,a[1]*sy,a[2]*sz);
 function box(parent:T.Group,name:string,size:V,pos:V,mat:T.Material){const geo=new T.BoxGeometry(size[0]*sx,size[1]*sy,size[2]*sz);if(mat===glass){const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;for(let i=0;i<p.count;i++){const side=Math.abs(n.getX(i))>.5;uv.setXY(i,side?(p.getZ(i)/sz+pos[2]-104)/5:(p.getX(i)/sx+size[0]/2)/size[0],(p.getY(i)/sy+pos[1])/5);}}const m=new T.Mesh(geo,mat);m.position.copy(point(pos));m.name=name;parent.add(m);return m;}
 function beam(parent:T.Group,name:string,a:V,b:V,r:number,mat:T.Material=frame){const av=point(a),bv=point(b),d=bv.clone().sub(av),m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),6),mat);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.name=name;parent.add(m);return m;}
 function poly(parent:T.Group,name:string,verts:V[],indices:number[],mat:T.Material,paneUV?:number[]){const pos:number[]=[],uv:number[]=[];for(const a of verts){pos.push(a[0]*sx,a[1]*sy,a[2]*sz);uv.push(a[0]/24,a[2]/30);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(paneUV??uv,2));g.setIndex(indices);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;parent.add(m);return m;}
 function quad(parent:T.Group,name:string,a:V,b:V,c:V,d:V,mat:T.Material,paneColumn=0){const hasTransoms=name.endsWith('_north_glass'),paneUV=mat===glass?[paneColumn,hasTransoms?(a[1]-24)/3.1:0,paneColumn+1,hasTransoms?(b[1]-24)/3.1:0,paneColumn+1,hasTransoms?(c[1]-24)/3.1:1,paneColumn,hasTransoms?(d[1]-24)/3.1:1]:undefined;return poly(parent,name,[a,b,c,d],[0,1,2,0,2,3],mat,paneUV);}
 // The wide, high western wing is at the right when seen from the harbour.
 // Plan and section vary together, avoiding an extruded semicircular barrel.
 const wings:Wing[]=[
  {name:'Rear_east_short_wing',x0:-4,x1:101,front:-16,back:116,low:23,rise:21,sweep:-14},
  {name:'Lower_east_front_wing',x0:-11,x1:108,front:-98,back:68,low:21,rise:18,sweep:-8},
  {name:'High_west_main_wing',x0:-109,x1:27,front:-113,back:100,low:25,rise:30,sweep:17},
 ];
 function sample(w:Wing,u:number,v:number):V{
  const f=Math.pow(Math.sin(Math.PI*u),.72),envelope=1-.11*v-.16*v*v;
  return [T.MathUtils.lerp(w.x0+w.sweep*v,w.x1+w.sweep*v*.65,u),w.low+(w.rise*f)*envelope-3*v,T.MathUtils.lerp(w.front+22*Math.pow(2*u-1,2),w.back-9*Math.pow(2*u-1,2),v)];
 }
 function makeWing(w:Wing){const verts:V[]=[],under:V[]=[],idx:number[]=[],nu=52,nv=60;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=sample(w,i/nu,j/nv);verts.push(a);under.push([a[0],a[1]-p.roofThickness/sy,a[2]]);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;idx.push(a,a+nu+1,a+1,a+1,a+nu+1,a+nu+2);}
  poly(roofGroup,w.name+'_metal_skin',verts,idx,shell);poly(roofGroup,w.name+'_dark_soffit',under,idx,soffit);
  const edges=[Array.from({length:nu+1},(_,i)=>i),Array.from({length:nu+1},(_,i)=>nv*(nu+1)+i),Array.from({length:nv+1},(_,j)=>j*(nu+1)),Array.from({length:nv+1},(_,j)=>j*(nu+1)+nu)];
  for(const edge of edges)for(let i=0;i<edge.length-1;i++){const a=edge[i],b=edge[i+1];quad(roofGroup,'Closed_thin_metal_eave',verts[a],verts[b],under[b],under[a],white);}
  // Recessed vertical curved glass, terminating at the actual changing roof edge.
  const v=p.glassInset/(w.back-w.front),parts=54;
  for(let i=0;i<parts;i++){const u0=.065+.87*i/parts,u1=.065+.87*(i+1)/parts,a=sample(w,u0,v),b=sample(w,u1,v);a[1]-=p.roofThickness/sy+.22;b[1]-=p.roofThickness/sy+.22;
   quad(facades,w.name+'_north_glass',[a[0],20.9,a[2]],[b[0],20.9,b[2]],b,a,glass,i);
   beam(facades,'Fine_vertical_glass_mullion',[a[0],21,a[2]-.1],[a[0],a[1],a[2]-.1],.105);
   for(let y=24;y<Math.min(a[1],b[1]);y+=3.1)beam(facades,'Glazing_horizontal_joint',[a[0],y,a[2]-.13],[b[0],y,b[2]-.13],.065);
  }
  // Enclosed hall sides and rear; glass remains distinct from the metal shell.
  for(const u of [.067,.933])for(let j=0;j<35;j++){const a=sample(w,u,v+(1-v)*j/35),b=sample(w,u,v+(1-v)*(j+1)/35);a[1]-=1;b[1]-=1;quad(facades,'Side_glass_wall',[a[0],20.9,a[2]],[b[0],20.9,b[2]],b,a,glass,j);beam(facades,'Side_glass_fin',[a[0],21,a[2]],[a[0],a[1],a[2]],.12);}
  for(let i=0;i<32;i++){const a=sample(w,i/32,.985),b=sample(w,(i+1)/32,.985);a[1]-=1;b[1]-=1;quad(facades,'Rear_hall_enclosure',[a[0],20.9,a[2]],[b[0],20.9,b[2]],b,a,dark);}
  for(let i=1;i<9;i++){const a=sample(w,i/9,v);beam(facades,'Recessed_foyer_column',[a[0],20.8,a[2]+2],[a[0],a[1]-.9,a[2]+2],.4,white);}
 }
 wings.forEach(makeWing);
 // A rounded maritime bow in plan, with a flatter southern connection edge.
 function outline(rx:number,front:number,back:number){const a:[number,number][]=[];for(let i=0;i<=72;i++){const t=Math.PI*i/72,x=rx*Math.cos(t);a.push([x,-18-front*Math.sqrt(Math.max(0,1-Math.pow(Math.cos(t),8)))]);}a.push([-rx,back],[rx,back]);return a;}
 function slab(name:string,ring:[number,number][],y:number,h:number,mat:T.Material){const verts:V[]=[];for(const [x,z] of ring)verts.push([x,y,z],[x,y+h,z]);const indices:number[]=[];for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;indices.push(i*2,j*2,i*2+1,j*2,j*2+1,i*2+1);}const contour=ring.map(a=>new T.Vector2(...a));for(const tri of T.ShapeUtils.triangulateShape(contour,[]))indices.push(...tri.map(i=>i*2+1));return poly(podium,name,verts,indices,mat);}
 const bands=[{y:.25,rx:108,front:92,back:110},{y:5.6,rx:107,front:91,back:108},{y:10.8,rx:106,front:89,back:106},{y:16.2,rx:105,front:87,back:104},{y:21.4,rx:104,front:85,back:102}];
 bands.forEach((b,k)=>{const ring=outline(b.rx,b.front,b.back);slab('White_continuous_terrace_band',ring,b.y,k===0?.7:1.05,white);if(k===bands.length-1)return;const upper=bands[k+1],inset=outline(b.rx-2.8,b.front-2.9,b.back-1.5);
  for(let i=0;i<inset.length;i++){const a=inset[i],c=inset[(i+1)%inset.length];quad(podium,'Recessed_podium_glass',[a[0],b.y+.85,a[1]],[c[0],b.y+.85,c[1]],[c[0],upper.y,c[1]],[a[0],upper.y,a[1]],glass,i+k*80);if(i<73){beam(podium,'Podium_glass_vertical',[a[0],b.y+.8,a[1]],[a[0],upper.y,a[1]],.1);}}
 });
 // South link is a separate editable, approximate object rather than a second roof.
 box(link,'Link_glazed_hall',[72,18,95],[0,9,148],glass);box(link,'Link_low_silver_roof',[76,1.3,96],[0,18.2,148],white);
 for(let y=5;y<=15;y+=5)box(link,'Link_horizontal_slab',[74,.55,96],[0,y,148],white);
 for(let z=104;z<194;z+=5)for(const x of [-36.2,36.2])box(link,'Link_curtain_fin',[.25,17,.3],[x,9,z],frame);
 box(landscape,'Northern_entry_terrace',[217,.4,14],[0,.1,-117],paving);
 for(const x of [-45,-22,0,22,45]){box(landscape,'Recessed_glazed_entry',[8,4,.35],[x,2.5,-108],dark);box(landscape,'Entry_canopy',[11,.35,4.5],[x,4.8,-110],white);}
 for(let j=0;j<6;j++)box(landscape,'Broad_waterfront_entry_tread',[50,.15,1],[0,.025+j*.1,-128+j],white);
 const trunk=new T.MeshStandardMaterial({color:0x6c6757,roughness:1});
 for(const x of [-88,-72,-55,55,72,88]){box(landscape,'Terrace_planter',[7,.65,5],[x,.45,-117],paving);beam(landscape,'Waterfront_tree_trunk',[x,.7,-117],[x,4.5,-117],.24,trunk);for(const [dx,dy,dz] of [[0,0,0],[-1.8,-.3,.5],[1.6,-.15,-.5]]){const m=new T.Mesh(new T.IcosahedronGeometry(2.6,1),treeMat);m.scale.set(1.2,.64,1);m.position.copy(point([x+dx,5.8+dy,-117+dz]));m.name='Broadleaf_waterfront_tree';landscape.add(m);}}
 root.userData={parameters:p,verified:{height:55,mainLevels:6,source:'https://www.som.com/projects/hong-kong-convention-and-exhibition-centre/'},estimated:['roof control points and extent','glass inset and bay spacing','podium levels','south connection'],scope:'Reference-guided exterior of 1997 seaward extension; not a measured BIM model'};
 root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});return root;
}

import {buildBOCBase} from './boc-base';
import {bocGlazingShader} from './boc-glazing';
import * as T from 'three';

/** Metres above the main entrance. Roof endpoints and facade modules are
 * calibrated from the supplied elevation/axonometric, not measured BIM. */
export type BOCParameters={width:number;bodyHeight:number;tipHeight:number;braceWidth:number;glassModule:number};
export const bocDefaults:BOCParameters={width:52,bodyHeight:315,tipHeight:367.4,braceWidth:.82,glassModule:1.625};
export const bocLimits={width:[48,56],bodyHeight:[300,325],tipHeight:[350,380],braceWidth:[.5,1.2],glassModule:[.9,2]} as const;
export function validateBOC(input:unknown):BOCParameters{
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!(k in bocDefaults)))throw Error('中银大厦参数不正确');
 const p={...bocDefaults,...input};for(const k of Object.keys(p) as (keyof BOCParameters)[])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<bocLimits[k][0]||p[k]>bocLimits[k][1])throw Error(`${k} 超出范围`);
 if(p.tipHeight<=p.bodyHeight)throw Error('天线顶标高必须高于主体');return p;
}
type V=[number,number,number];
const vector=(p:V)=>new T.Vector3(...p);

export function buildBOC(input:BOCParameters=bocDefaults){
 const p=validateBOC(input),root=new T.Group(),facades=new T.Group(),roofs=new T.Group(),structure=new T.Group(),base=new T.Group(),masts=new T.Group();
 root.name='Bank_of_China_Tower_reference_reconstruction';facades.name='Four_triangular_shafts';roofs.name='Sloping_glazed_roofs';structure.name='Megaframe_and_corner_columns';base.name='Entrance_and_terraces';masts.name='Twin_masts';root.add(facades,roofs,structure,base,masts);
 const h=p.bodyHeight/315,w=p.width/2,origin:V=[0,0,0];
 const plan:V[]=[[-w,0,-w],[w,0,-w],[w,0,w],[-w,0,w]];
 // Four triangular quadrants. High vertices meet the internal ridge; the
 // outer eaves step down. These individual endpoints remain image estimates.
 const roofLevels=[{eave:76.2,peak:103.2},{eave:130,peak:157},{eave:288.3,peak:315},{eave:183.8,peak:210.8}].map(r=>({eave:r.eave*h,peak:r.peak*h}));
 const bayLevels=[22.5,76.2,130,183.8,237.6,288.3].map(y=>y*h);
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass',color:0xaac4ce,metalness:.62,roughness:.19,clearcoat:.6,clearcoatRoughness:.18,envMapIntensity:1.2,side:T.DoubleSide});
 glass.userData.bocPaneGrid=true;glass.onBeforeCompile=bocGlazingShader;glass.customProgramCacheKey=()=> 'boc-16-row-grid-v1';
 const roofGlass=glass.clone();roofGlass.color.set(0x5f7885);roofGlass.roughness=.25;roofGlass.onBeforeCompile=bocGlazingShader;roofGlass.customProgramCacheKey=glass.customProgramCacheKey;
 const silver=new T.MeshStandardMaterial({color:0xd5dbda,metalness:.55,roughness:.34});
 const mastMetal=new T.MeshStandardMaterial({color:0x85969f,metalness:.6,roughness:.38});
 const stone=new T.MeshStandardMaterial({color:0xc9c9c0,roughness:.79});
 const dark=new T.MeshStandardMaterial({color:0x1a3039,metalness:.45,roughness:.23});
 const paving=new T.MeshStandardMaterial({color:0x9b9d94,roughness:.95});
 const foliage=new T.MeshStandardMaterial({color:0x365648,roughness:.92});
 function box(target:T.Group,name:string,size:V,pos:V,material:T.Material){const o=new T.Mesh(new T.BoxGeometry(...size),material);o.position.set(...pos);o.name=name;target.add(o);return o;}
 function bar(target:T.Group,name:string,a:V,b:V,width:number,depth=width,material:T.Material=silver){
  const av=vector(a),bv=vector(b),o=new T.Mesh(new T.BoxGeometry(width,av.distanceTo(bv),depth),material);o.position.copy(av).add(bv).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());o.name=name;target.add(o);return o;
 }
 function panel(target:T.Group,name:string,points:V[],material:T.Material,axis?:T.Vector3){
  const positions:number[]=[],uv:number[]=[];const u=axis||vector(points[1]).sub(vector(points[0])).normalize();
  const roof=target===roofs;
  // The apex is halfway up an X-braced bay: 32 rows per bay, 16 per upright triangle.
  const rows=(y:number)=>{let i=0;while(i<bayLevels.length-2&&y>bayLevels[i+1])i++;return i*32+(y-bayLevels[i])/(bayLevels[i+1]-bayLevels[i])*32;};
  const clip=(poly:V[],y:number,above:boolean):V[]=>{const out:V[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a[1]>=y:a[1]<=y,ib=above?b[1]>=y:b[1]<=y;if(ia)out.push(a);if(ia!==ib){const t=(y-a[1])/(b[1]-a[1]);out.push([T.MathUtils.lerp(a[0],b[0],t),y,T.MathUtils.lerp(a[2],b[2],t)]);}}return out;};
  const low=Math.min(...points.map(p=>p[1])),high=Math.max(...points.map(p=>p[1]));
  const cuts=[low,...bayLevels.filter(y=>y>low&&y<high),high];
  const polygons=roof?[points]:cuts.slice(0,-1).map((y,i)=>clip(clip(points,y,true),cuts[i+1],false));
  for(const poly of polygons)for(let i=1;i<poly.length-1;i++)for(const pt of [poly[0],poly[i],poly[i+1]]){positions.push(...pt);uv.push((vector(pt).dot(u)+w)/p.glassModule,roof?pt[2]/p.glassModule:rows(pt[1]));}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();const mesh=new T.Mesh(geo,material);mesh.name=name;target.add(mesh);return mesh;
 }
 // Every exposed wall is bounded by its own roof. Internal shared walls only
 // begin above the lower neighbour, preventing overlapping glass surfaces.
 function wall(name:string,a:V,b:V,loA:number,loB:number,hiA:number,hiB:number,facing?:V){
  if(Math.max(hiA-loA,hiB-loB)<.01)return;
  const direction=vector(b).sub(vector(a)).normalize(),normal=new T.Vector3(direction.z,0,-direction.x),mid=vector(a).add(vector(b)).multiplyScalar(.5);
  const outward=facing?vector(facing).sub(mid):mid;if(normal.dot(outward)<0)normal.negate();
  const points:V[]=[[a[0],loA,a[2]],[b[0],loB,b[2]],[b[0],hiB,b[2]],[a[0],hiA,a[2]]];panel(facades,name,points,glass,direction);
  const offset=.23;const at=(t:number,y:number):V=>[T.MathUtils.lerp(a[0],b[0],t)+normal.x*offset,y,T.MathUtils.lerp(a[2],b[2],t)+normal.z*offset];
  function facadeBar(label:string,a:V,b:V,width:number,depth:number,material:T.Material=silver){const mesh=bar(structure,label,a,b,width,depth,material),along=vector(b).sub(vector(a)).normalize(),across=new T.Vector3().crossVectors(along,normal).normalize();mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,along,normal));return mesh;}
  // Clip diagonal segments to the sloping roof and the lower adjacent roof.
  function clipped(t0:number,y0:number,t1:number,y1:number,label:string){
   let s0=0,s1=1;const tests=[(t:number,y:number)=>y-T.MathUtils.lerp(loA,loB,t),(t:number,y:number)=>T.MathUtils.lerp(hiA,hiB,t)-y];
   for(const f of tests){const v0=f(t0,y0),v1=f(t1,y1);if(v0<0&&v1<0)return;if(v0<0)s0=Math.max(s0,-v0/(v1-v0));if(v1<0)s1=Math.min(s1,v0/(v0-v1));}
   if(s1<=s0)return;facadeBar(label,at(T.MathUtils.lerp(t0,t1,s0),T.MathUtils.lerp(y0,y1,s0)),at(T.MathUtils.lerp(t0,t1,s1),T.MathUtils.lerp(y0,y1,s1)),p.braceWidth,.27);
  }
  for(let i=0;i<bayLevels.length-1;i++){
   if(!name.includes('inner')||i%2===0)clipped(0,bayLevels[i],1,bayLevels[i+1],`${name}_diagonal_${i}A`);
   if(!name.includes('inner')||i%2!==0)clipped(1,bayLevels[i],0,bayLevels[i+1],`${name}_diagonal_${i}B`);
  }
  facadeBar(name+'_roof_edge',at(0,hiA),at(1,hiB),.72,.4);
  for(const t of [0,1])facadeBar(name+'_vertical_edge',at(t,T.MathUtils.lerp(loA,loB,t)),at(t,T.MathUtils.lerp(hiA,hiB,t)),1.06,.58);
  // Narrow ventilation bands at the visible mechanical levels; clipped by roof.
  for(const y of bayLevels.slice(1,-1))if(y-2>Math.max(loA,loB)&&y+1<Math.min(hiA,hiB)){
   const m=facadeBar(name+'_mechanical_slot',at(.40,y-1.8),at(.60,y-1.8),.92,.045,dark);m.renderOrder=1;
  }
 }
 for(let i=0;i<4;i++){
  const a=plan[i],b=plan[(i+1)%4],r=roofLevels[i];
  wall(`Shaft_${i+1}_outer`,a,b,22.5*h,22.5*h,r.eave,r.eave);
  panel(roofs,`Roof_${i+1}_inclined_glazing`,[[0,r.peak,0],[a[0],r.eave,a[2]],[b[0],r.eave,b[2]]],roofGlass,new T.Vector3(1,0,0));
  for(const corner of [a,b])bar(structure,`Roof_${i+1}_inclined_edge`,[0,r.peak,0],[corner[0],r.eave,corner[2]],.68,.4);
  // Fine ribs follow the roof plane, not a horizontal floating rectangle.
  const count=22;for(let j=1;j<count;j++){const t=j/count,end=vector(a).lerp(vector(b),t);bar(roofs,'Roof_glazing_rib',[0,r.peak+.04,0],[end.x,r.eave+.04,end.z],.045,.06,silver);}
  const previous=roofLevels[(i+3)%4];
  const prevCorner=plan[(i+3)%4];
  if(r.peak>previous.peak)wall(`Shaft_${i+1}_inner_left`,a,origin,previous.eave,previous.peak,r.eave,r.peak,[(a[0]+prevCorner[0])/3,0,(a[2]+prevCorner[2])/3]);
  else wall(`Shaft_${(i+3)%4+1}_inner_right`,origin,a,r.peak,r.eave,previous.peak,previous.eave,[(a[0]+b[0])/3,0,(a[2]+b[2])/3]);
 }
 base.add(buildBOCBase(p.width,h));
 const highest=roofLevels[2],polePositions:V[]=[[-5,highest.peak-5.2*h,5],[5,highest.peak-5.2*h,5]];
 for(let i=0;i<2;i++){
  const pos=polePositions[i],sections=[pos[1],p.bodyHeight+13,p.tipHeight-23,p.tipHeight-5,p.tipHeight];
  for(let k=0;k<sections.length-1;k++){const length=sections[k+1]-sections[k],r=[.47,.32,.20,.11][k];const rod=new T.Mesh(new T.CylinderGeometry(r*.78,r,length,10),mastMetal);rod.position.set(pos[0],sections[k]+length/2,pos[2]);rod.name=`Mast_${i+1}_taper_${k+1}`;masts.add(rod);}
  for(const y of [p.bodyHeight+2,p.bodyHeight+14,p.tipHeight-22]){const collar=new T.Mesh(new T.CylinderGeometry(.64,.64,.45,12),silver);collar.position.set(pos[0],y,pos[2]);masts.add(collar);}
 }
 const [a,b]=polePositions,y=p.bodyHeight+1,top=p.bodyHeight+13;
 bar(masts,'Mast_lower_tie',[a[0],y,5],[b[0],y,5],.28,.28);bar(masts,'Mast_upper_tie',[a[0],top,5],[b[0],top,5],.28,.28);
 bar(masts,'Mast_cross_brace',[a[0],y,5],[b[0],top,5],.26,.26);bar(masts,'Mast_cross_brace',[b[0],y,5],[a[0],top,5],.26,.26);
 root.userData={triangleVerticalDivisions:16,parameters:p,units:'metres',entranceDatum:0,verified:{planWidth:52,bodyHeight:315,tipHeight:367.4,masts:2},roofVertexHeights:roofLevels.map(r=>[r.peak,r.eave,r.eave]),braceNodeHeights:bayLevels,sources:['https://www.bochk.com/en/aboutus/corpprofile/boctower.html','https://www.pcf-p.com/projects/bank-of-china-tower/'],uncertainty:'Roof endpoints, facade modules, mast spacing and entrance details calibrated from supplied photographs/elevation; not surveyed BIM.'};
 return root;
}

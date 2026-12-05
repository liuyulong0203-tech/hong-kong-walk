import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {landscapeRegion} from './landscape-region';

export const CENOTAPH={x:93.78,z:388.36,base:4,yaw:-Math.atan2(1.5,5.1),id:123731,height:10.06};
const lawnRegion=landscapeRegion([[-20.9,-14],[20.9,-14],[20.9,14],[-20.9,14]].map(([u,v])=>[CENOTAPH.x+u*Math.cos(CENOTAPH.yaw)+v*Math.sin(CENOTAPH.yaw),CENOTAPH.z-u*Math.sin(CENOTAPH.yaw)+v*Math.cos(CENOTAPH.yaw)] as [number,number]));
export const cutCenotaphLandscape=lawnRegion.cut,inCenotaphLandscape=lawnRegion.contains;
export type CenotaphOptions={height?:number;landscape?:boolean};
type V=[number,number,number];
/** Cenotaph, Statue Square. Photo-guided details, source-survey placement.
 * Local model: do not apply placement twice. No animations or real-time lights. */
export function buildCenotaph({height=10.06,landscape=true}:CenotaphOptions={}){
 if(!Number.isFinite(height)||height<=0)throw Error('Invalid cenotaph height');
 const root=new T.Group();root.name='Hong_Kong_Cenotaph';
 const stone=new T.MeshStandardMaterial({name:'Cenotaph_warm_dressed_granite',color:0xb4b0a3,roughness:.88});
 const edge=new T.MeshStandardMaterial({name:'Cenotaph_cut_granite_edges',color:0xa7a495,roughness:.83});
 const bronze=new T.MeshStandardMaterial({name:'Cenotaph_aged_bronze_flagstaffs',color:0x554b38,metalness:.62,roughness:.54});
 const grass=new T.MeshStandardMaterial({name:'Cenotaph_trimmed_lawn',color:0x456234,roughness:1});
 const path=new T.MeshStandardMaterial({name:'Cenotaph_granite_paving',color:0x8e9088,roughness:.94});
 const materials=[stone,edge,bronze,grass,path];
 // A small neutral granite texture: no photographic lighting or per-frame shaders.
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#d9d6cc';ctx.fillRect(0,0,256,256);let seed=6283;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<11000;i++){const v=165+Math.floor(random()*72);ctx.fillStyle=`rgba(${v},${v},${v-3},${.14+random()*.14})`;ctx.fillRect(random()*256,random()*256,random()<.92?1:2,1);}
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;stone.map=tex;edge.map=tex;path.map=tex;
 }
 const bins=new Map<T.Material,T.BufferGeometry[]>(),pieces:Record<string,number>={};
 function add(g:T.BufferGeometry,m:T.Material,name:string,pos:V=[0,0,0],rotation?:V){
  if(rotation){g.rotateX(rotation[0]);g.rotateY(rotation[1]);g.rotateZ(rotation[2]);}g.translate(...pos);
  if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(m===stone||m===edge||m===path){const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i));u.setXY(i,(ax>.5?p.getZ(i):p.getX(i))*.8,(ay>.5?p.getZ(i):p.getY(i))*.8);}}
  const list=bins.get(m)||[];list.push(g);bins.set(m,list);pieces[name]=(pieces[name]||0)+1;
 }
 function box(name:string,size:V,pos:V,mat:T.Material=stone){add(new T.BoxGeometry(...size),mat,name,pos);}
 function rod(name:string,a:V,b:V,r:number,mat:T.Material=bronze){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av),g=new T.CylinderGeometry(r,r,d.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));add(g,mat,name,av.add(bv).multiplyScalar(.5).toArray() as V);}
 function tapered(name:string,y0:number,y1:number,w0:number,d0:number,w1:number,d1:number,mat:T.Material=stone){const g=new T.BoxGeometry(w0,y1-y0,d0,1,6,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=(p.getY(i)+(y1-y0)/2)/(y1-y0),bulge=.013*Math.sin(Math.PI*t);p.setX(i,p.getX(i)*((w0+(w1-w0)*t+bulge)/w0));p.setZ(i,p.getZ(i)*((d0+(d1-d0)*t+bulge)/d0));}g.computeVertexNormals();add(g,mat,name,[0,(y0+y1)/2,0]);}
 // Six broad stairs and three smaller dais steps, as described in the 1923 record.
 const rise=.1524;
 for(let i=0;i<6;i++)box('Broad_platform_step',[18.6-i*.72,rise,13.3-i*.72],[0,rise*(i+.5),0],i%2?edge:stone);
 for(let i=0;i<3;i++)box('Dais_step',[7.18-i*.6,rise,4.72-i*.6],[0,rise*(6+i+.5),0],stone);
 const dais=9*rise;
 box('Lower_plinth_moulding',[5.64,.2,2.96],[0,dais+.1,0],edge);
 tapered('Lower_plinth',dais+.2,2.73,5.34,2.76,5.18,2.64);
 box('Plinth_roll_edge',[5.39,.09,2.85],[0,2.74,0],edge);
 tapered('Plinth_sloping_shoulder',2.785,3.02,5.35,2.81,4.55,2.32);
 tapered('Entasis_shaft_lower',3.02,7.35,4.55,2.32,4.36,2.23);
 tapered('Entasis_shaft_upper',7.35,8.63,4.16,2.15,4.1,2.11);
 box('Upper_offset_cornice',[4.37,.12,2.35],[0,8.69,0],edge);
 tapered('Sarcophagus_support',8.75,8.91,4.2,2.23,4.04,2.08);
 box('Sarcophagus',[4.48,.65,2.38],[0,9.235,0]);
 box('Sarcophagus_lower_moulding',[4.62,.13,2.49],[0,8.935,0],edge);
 box('Sarcophagus_cornice',[4.72,.15,2.57],[0,9.615,0],edge);
 tapered('Sarcophagus_lid',9.69,9.86,4.58,2.41,4.24,2.08);
 // Shallow grey mortar joints across ashlar courses; widths follow the taper.
 const joint=new T.MeshStandardMaterial({name:'Cenotaph_subtle_stone_joints',color:0x88877d,roughness:1});materials.push(joint);
 for(let y=1.63,row=0;y<8.64;y+=.48,row++){
  const lower=y<2.79,shoulder=y>=2.79&&y<3.02,upper=y>=7.35;
  if(shoulder)continue;const t=T.MathUtils.clamp((y-3.02)/4.33,0,1),w=lower?5.31:upper?4.14:4.55-.19*t,d=lower?2.74:upper?2.13:2.32-.09*t;
  box('Horizontal_ashlar_joint',[w+.003,.012,.011],[0,y,d/2+.008],joint);box('Horizontal_ashlar_joint',[w+.003,.012,.011],[0,y,-d/2-.008],joint);
  box('Horizontal_ashlar_joint',[.011,.012,d+.003],[w/2+.008,y,0],joint);box('Horizontal_ashlar_joint',[.011,.012,d+.003],[-w/2-.008,y,0],joint);
  const off=row%2?.48:0;for(let x=-w/2+.62+off;x<w/2-.2;x+=1.03)for(const sign of [-1,1])box('Staggered_vertical_joint',[.010,.466,.009],[x,y+.239,sign*(d/2+.009)],joint);
  for(const side of [-1,1])box('Short_side_vertical_joint',[.009,.466,.010],[side*(w/2+.01),y+.239,row%2?.45:-.42],joint);
 }
 function wreath(center:V,rot:V,radius:number,flat=false){
  const q=new T.Quaternion().setFromEuler(new T.Euler(...rot));
  const ring=new T.TorusGeometry(radius,.058,5,32);ring.applyQuaternion(q);add(ring,edge,'Carved_wreath_ring',center);
  for(let i=0;i<32;i++)for(const side of [-1,1]){
   const a=i/32*Math.PI*2,off=radius+side*.043,pos=new T.Vector3(Math.cos(a)*off,Math.sin(a)*off,0).applyQuaternion(q).add(new T.Vector3(...center));
   const leaf=new T.SphereGeometry(1,6,4);leaf.scale(.052,.11,flat?.023:.041);leaf.rotateZ(a-Math.PI/2+side*.65);leaf.applyQuaternion(q);add(leaf,stone,'Stone_laurel_leaf',pos.toArray() as V);
  }
 }
 // Two vertical laurel reliefs and the horizontal wreath on the symbolic stone tomb.
 wreath([2.126,8.02,0],[0,Math.PI/2,0],.39);wreath([-2.126,8.02,0],[0,-Math.PI/2,0],.39);
 wreath([0,9.94,0],[-Math.PI/2,0,0],.56,true);
 for(const s of [-1,1])for(const x of [-1.28,0,1.28]){
  rod('Attached_bronze_flagstaff',[x,1.9,s*1.58],[x,6.37,s*1.76],.025);
  rod('Flagstaff_lower_bracket',[x,2.22,s*1.36],[x,2.22,s*1.60],.025);
  rod('Flagstaff_upper_bracket',[x,5.6,s*1.14],[x,5.6,s*1.73],.022);
  add(new T.TorusGeometry(.115,.019,5,14),bronze,'Flagstaff_rope_loop',[x,6.05,s*1.77]);
  add(new T.SphereGeometry(.049,6,4),bronze,'Flagstaff_finial',[x,6.42,s*1.76]);
  rod('Flagstaff_rope',[x+.04,2.0,s*1.60],[x+.04,6.2,s*1.76],.006);
 }
 // Engraved lettering is one alpha atlas, avoiding dozens of text mesh draw calls.
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d')!;ctx.fillStyle='#59594f';ctx.textAlign='center';
  ctx.font='48px Georgia';ctx.fillText('THE GLORIOUS DEAD',512,82);ctx.font='32px Georgia';ctx.fillText('1914–1918     1939–1945',512,134);
  ctx.font='48px "Microsoft JhengHei",serif';ctx.fillText('英魂不朽　浩氣長存',512,293);ctx.font='34px Georgia';ctx.fillText('MCMXIX',512,456);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const letter=new T.MeshStandardMaterial({name:'Cenotaph_engraved_inscriptions',map:tex,transparent:true,alphaTest:.15,roughness:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});materials.push(letter);
  function label(y:number,z:number,w:number,h:number,v0:number,v1:number,flip=false){const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,v0+uv.getY(i)*(v1-v0));if(flip)g.rotateY(Math.PI);add(g,letter,'Engraved_inscription',[0,y,z]);}
  label(6.98,-1.152,3.15,.57,.69,1,true);label(6.98,1.152,3.15,.57,.69,1);
  label(5.76,-1.182,3.4,.34,.35,.52,true);label(5.76,1.182,3.4,.34,.35,.52);
  label(9.27,-1.198,1.25,.29,0,.18,true);label(9.27,1.198,1.25,.29,0,.18);
 }
 if(landscape){
  // Formal lawns around the monument, proportioned from the modern aerial. Four lawns leave a cruciform approach.
  box('Formal_lawn_base_paving',[41.8,.04,28],[0,-.035,0],path);
  for(const sx of [-1,1])for(const sz of [-1,1])box('Trimmed_grass_quadrant',[17.7,.08,10.8],[sx*11.05,.035,sz*7.55],grass);
  box('East_west_granite_approach',[41.5,.06,3.9],[0,.005,0],path);box('North_south_granite_approach',[3.9,.06,27.8],[0,.005,0],path);
  // Paving courses and fine seams are geometry, remaining crisp when walking nearby.
  for(let x=-12;x<=12;x+=.8)for(const z of [-1.3,0,1.3])box('Approach_tile_joint',[.013,.007,1.27],[x,.040,z],joint);
  for(let z=-10.2;z<=10.2;z+=.8)for(const x of [-1.3,0,1.3])box('Approach_tile_joint',[1.27,.007,.013],[x,.040,z],joint);
 }
 for(const [m,geometries] of bins){const normalised=geometries.map(g=>g.index?g.toNonIndexed():g),g=mergeGeometries(normalised,false)!;for(const v of normalised)v.dispose();for(const v of geometries)v.dispose();g.computeBoundingBox();g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=m!==grass;mesh.receiveShadow=true;root.add(mesh);}
 const scale=height/10.06;root.scale.setScalar(scale);
 root.userData={...root.userData,parts:pieces,estimatedDimensions:true,placement:CENOTAPH,stepCount:9,staticBatched:true};
 return root;
}

import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildHendersonAccess} from './henderson-access';
import {buildHendersonPodium} from './henderson-podium';
import {buildHendersonGreenWall} from './henderson-green-wall';
import {buildHendersonFacadeSoffit,hendersonFacadeBottomScale} from './henderson-facade-soffit';
import {HENDERSON_GLASS_SOFFIT_Y} from './henderson-lower-lobby';
import {buildHendersonRoof,hendersonRoofEnvelope} from './henderson-roof';

/** The new floor-plan outline is traced at its image aspect ratio; 46 m width is an estimated scale. */
export const HENDERSON={height:190,width:46,depth:38.3,yaw:-1.851,base:6.5,x:291.89,z:580.49};
export function hendersonPlan(){
 const p=(x:number,y:number)=>new T.Vector3((x-603)*46/1014,0,(554.5-y)*38.3/843);
 const curve=new T.CurvePath<T.Vector3>();let last=p(136,535);
 const c=(x1:number,y1:number,x2:number,y2:number,x:number,y:number)=>{const end=p(x,y);curve.add(new T.CubicBezierCurve3(last,p(x1,y1),p(x2,y2),end));last=end;};
 // Murray Road: two shallow notches split the three broad convex facade lobes.
 c(114,432,77,317,123,229);c(160,158,222,128,281,137);c(329,137,383,159,422,169);
 c(474,141,538,134,601,135);c(660,133,727,149,780,170);
 c(835,149,889,126,948,135);c(1047,145,1106,223,1109,334);c(1110,400,1090,470,1076,532);
 // Queensway and the service side have restrained waist recesses and large rounded corners.
 c(1069,596,1112,662,1101,778);c(1097,873,1045,932,940,965);c(853,991,710,960,611,953);
 c(510,964,401,983,322,970);c(180,961,99,884,99,763);c(97,670,128,592,136,535);
 return curve;
}
const TAU=Math.PI*2;
/** A quarter ellipse turns the vertical facade into a horizontal underside, without an S-bend. */
export function hendersonLowerScale(y:number,bottomScale=.64){const v=T.MathUtils.clamp((22-y)/(22-HENDERSON_GLASS_SOFFIT_Y),0,1);return bottomScale+(1-bottomScale)*Math.sqrt(1-v*v);}
export function buildHenderson(){
 const root=new T.Group();root.name='The_Henderson_curved_petals';
 root.userData.sources=['https://www.zha.com/projects/architecture/the-henderson','https://www.thehenderson.com.hk/architecture/','User-supplied revised floor plan, traced outline at estimated 46 x 38.3 m'];
 root.userData.basis='Published height; reference-derived plan, estimated envelope, louvres, columns, landscape and lobby details. Not as-built BIM.';
 const glass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Henderson',color:0x9bb8c3,roughness:.075,metalness:.63,clearcoat:1,clearcoatRoughness:.05,side:T.DoubleSide});
 const auxiliaryGlass=glass.clone();auxiliaryGlass.name='Architectural_Glass_Henderson_Auxiliary';
 const silver=new T.MeshStandardMaterial({name:'Henderson_satin_silver',color:0xbec9cb,metalness:.82,roughness:.23,side:T.DoubleSide});
 const whiteTrim=new T.MeshStandardMaterial({name:'Henderson_pearl_white_edge_trim',color:0xe9eeeb,metalness:.38,roughness:.24,side:T.DoubleSide});
 const frame=new T.MeshStandardMaterial({name:'Henderson_dark_panel_joints',color:0x36474d,metalness:.7,roughness:.35});
 const dark=new T.MeshStandardMaterial({name:'Henderson_recessed_louvres',color:0x1c2c31,metalness:.3,roughness:.5,side:T.DoubleSide});
 const stone=new T.MeshStandardMaterial({name:'Henderson_light_granite',color:0xb9bcb4,roughness:.85});
 const lobbyGlass=new T.MeshPhysicalMaterial({name:'Architectural_Glass_Henderson_lobby',color:0xb5d1d5,metalness:.12,roughness:.11,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});lobbyGlass.userData.preserveOptics=true;
 const leaves=[0x385839,0x55733c,0x728647].map(color=>new T.MeshStandardMaterial({name:'Henderson_living_wall',color,roughness:.96}));
 const soil=new T.MeshStandardMaterial({color:0x3c4534,roughness:1});
 const warm=new T.MeshStandardMaterial({color:0xffe6b9,emissive:0xffd399,emissiveIntensity:.45,roughness:.5});
 const outline=hendersonPlan();
 const plan=(u:number)=>outline.getPointAt(((u%1)+1)%1);
 const belt=(_u:number,k:number)=>[65,119][k];
 const crown=(u:number)=>hendersonRoofEnvelope(plan(u));
 function at(u:number,y:number,offset=0){const p=plan(u),q=plan(u+.0001),t=q.clone().sub(p).normalize(),n=new T.Vector3(-t.z,0,t.x);
  const keys=[[22,1],[60,1],[65,1],[72,1],[80,.95],[110,1.03],[119,1.01],[123.5,1.01],[132,.94],[164,1.015],[190,1]];let k=0;while(k<keys.length-2&&y>keys[k+1][0])k++;
  const scale=y<22?hendersonLowerScale(y,hendersonFacadeBottomScale(p)):T.MathUtils.lerp(keys[k][1],keys[k+1][1],T.MathUtils.smoothstep(y,keys[k][0],keys[k+1][0]));
  return new T.Vector3(p.x*scale+n.x*offset,y,p.z*scale+n.z*offset);
 }
 function add(g:T.BufferGeometry,m:T.Material,name:string){const o=new T.Mesh(g,m);o.name=name;o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o;}
 function patch(u0:number,u1:number,lo:(u:number)=>number,hi:(u:number)=>number,cols:number,rows:number,m:T.Material,offset=0,name='Henderson_curved_surface'){
  const p:number[]=[],uv:number[]=[],ix:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const u=T.MathUtils.lerp(u0,u1,i/cols),y=T.MathUtils.lerp(lo(u),hi(u),j/rows),v=at(u,y,offset);p.push(v.x,v.y,v.z);uv.push(u,y/190);}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,d=a+cols+1,c=d+1;ix.push(a,b,d,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return add(g,m,name);
 }
 function tube(points:T.Vector3[],radius:number,m:T.Material,name='Henderson_trim',closed=false){if(points.length<2)return;return add(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed,'centripetal'),Math.max(8,points.length*2),radius,5,closed),m,name);}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const o=add(new T.BoxGeometry(w,h,d),m,'Henderson_detail');o.position.set(x,y,z);return o;}
 // One opaque reflective glass material across offices, lobby and the curved facade and horizontal glass ceiling.
 // Angle-spaced rings preserve the horizontal bottom tangent and vertical upper tangent.
 const lowerPoints:number[]=[],lowerUV:number[]=[],lowerIndices:number[]=[];
 // Eight angle-spaced physical transoms wrap the curved base. Their emission
 // cells must follow that angle, rather than the upper tower's 2.5 m pitch.
 for(let j=0;j<=48;j++){const theta=j/48*Math.PI/2,y=22-(22-HENDERSON_GLASS_SOFFIT_Y)*Math.cos(theta);for(let i=0;i<=240;i++){const q=at(i/240,y);lowerPoints.push(q.x,q.y,q.z);lowerUV.push(i/240,j/48*8/76);}}
 for(let j=0;j<48;j++)for(let i=0;i<240;i++){const a=j*241+i,b=a+1,d=a+241,c=d+1;lowerIndices.push(a,b,d,b,c,d);}
 const lower=new T.BufferGeometry();lower.setAttribute('position',new T.Float32BufferAttribute(lowerPoints,3));lower.setAttribute('uv',new T.Float32BufferAttribute(lowerUV,2));lower.setIndex(lowerIndices);lower.computeVertexNormals();add(lower,glass,'Henderson_continuous_reflective_glass_underbelly');
 for(let j=0;j<8;j++){const y=22-(22-HENDERSON_GLASS_SOFFIT_Y)*Math.cos(j/8*Math.PI/2);tube(Array.from({length:241},(_,i)=>at(i/240,y,.035)),.022,frame,'Henderson_curved_underbelly_transom');}
 for(let c=0;c<78;c++)tube(Array.from({length:49},(_,j)=>at(c/78,22-(22-HENDERSON_GLASS_SOFFIT_Y)*Math.cos(j/48*Math.PI/2),.04)),.021,frame,'Henderson_curved_underbelly_mullion');
 const soffit=buildHendersonFacadeSoffit(plan,glass,frame);root.add(...[...soffit.children]);
 const ranges:[(u:number)=>number,(u:number)=>number][]=[[()=>22,u=>belt(u,0)],[u=>belt(u,0)+7,u=>belt(u,1)],[u=>belt(u,1)+4.5,crown]];
 for(const [lo,hi]of ranges){patch(0,1,lo,hi,240,56,glass);
  for(let c=0;c<78;c++){const u=c/78;patch(u-.00018,u+.00018,lo,hi,1,56,frame,.11,'Henderson_vertical_mullion');}
  for(let y=17.5;y<190;y+=2.5){let start=-1;for(let i=0;i<=180;i++){const a=i/180,b=(i+1)/180,valid=i<180&&y>lo(a)+.1&&y<hi(a)-.1&&y>lo(b)+.1&&y<hi(b)-.1;if(valid&&start<0)start=i;if(!valid&&start>=0){patch(start/180,i/180,()=>y-.027,()=>y+.027,i-start,1,frame,.10,'Henderson_floor_joint');start=-1;}}}
 }
 // Perforated waistbands share the curtain-wall glass; openings retain recessed louvres.
 let openings=0;
 for(let k=0;k<2;k++){const h=k===0?7:4.5,N=64;
  for(let i=0;i<N;i++){const u0=i/N,u1=(i+1)/N,mid=(u0+u1)/2;
   for(let j=0;j<18;j++){const v0=j/18,v1=(j+1)/18;
    const half=(v:number)=>Math.pow(Math.sin(Math.PI*v),.48)*.29/N;
    for(const side of [-1,1]){const edge=side<0?u0:u1,inner0=mid+side*half(v0),inner1=mid+side*half(v1),verts=[at(edge,belt(edge,k)+v0*h,.10),at(inner0,belt(inner0,k)+v0*h,.10),at(inner1,belt(inner1,k)+v1*h,.10),at(edge,belt(edge,k)+v1*h,.10)];
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...verts[0].toArray(),...verts[1].toArray(),...verts[3].toArray(),...verts[1].toArray(),...verts[2].toArray(),...verts[3].toArray()],3));g.computeVertexNormals();add(g,glass,'Henderson_glazed_waist_panel');
    }
   }
   patch(u0,u1,u=>belt(u,k),u=>belt(u,k)+h,3,1,dark,-.55,'Henderson_opening_depth');
   for(let j=1;j<h/.34;j++){const v=j*.34/h,hw=Math.pow(Math.sin(Math.PI*v),.48)*.29/N;patch(mid-hw,mid+hw,u=>belt(u,k)+j*.34,u=>belt(u,k)+j*.34+.06,2,1,frame,-.38,'Henderson_louvre');}
   openings++;
  }
  for(const offset of [0,h])tube(Array.from({length:181},(_,i)=>at(i/180,belt(i/180,k)+offset,.18)),.16,whiteTrim,'Henderson_belt_edge');
 }
 tube(Array.from({length:241},(_,i)=>at(i/240,crown(i/240),.12)),.21,whiteTrim,'Henderson_crown_edge');
 // Bright continuous edge strips follow the facade's real plan notches and rounded corners.
 const featurePixels=[[136,535],[422,169],[780,170],[1076,532],[611,953],[123,229],[1109,334],[99,763]];
 for(const [px,py]of featurePixels){const x=(px-603)*46/1014,z=(554.5-py)*38.3/843;let u=0,best=Infinity;for(let i=0;i<1500;i++){const q=plan(i/1500),d=(q.x-x)**2+(q.z-z)**2;if(d<best){best=d;u=i/1500;}}
  for(const [lo,hi]of ranges)tube(Array.from({length:91},(_,i)=>at(u,T.MathUtils.lerp(lo(u),hi(u),i/90),.19)),.135,whiteTrim,'Henderson_vertical_petal_edge');
  tube(Array.from({length:49},(_,j)=>at(u,22-(22-HENDERSON_GLASS_SOFFIT_Y)*Math.cos(j/48*Math.PI/2),.19)),.135,whiteTrim,'Henderson_continuous_curved_petal_edge');
 }
 const roof=buildHendersonRoof(plan);root.add(...[...roof.children]);root.userData.roof=roof.userData;
 const podium=buildHendersonPodium(plan);root.add(...[...podium.children]);root.userData.podium=podium.userData;
 const livingWall=buildHendersonGreenWall((u,y,offset=0)=>{const q=plan(u).multiplyScalar(.83),t=plan(u+.0001).sub(plan(u)).normalize();q.add(new T.Vector3(-t.z,0,t.x).multiplyScalar(offset));const recess=T.MathUtils.smoothstep(-q.x,12,15.5);q.y=y*T.MathUtils.lerp(1,.31,recess);q.x-=3*T.MathUtils.smoothstep(q.x,10,15.2);return q;},silver,auxiliaryGlass);root.add(...[...livingWall.children]);root.userData.livingWall=livingWall.userData;
 const access=buildHendersonAccess({silver,frame,stone,glass:lobbyGlass,liftGlass:auxiliaryGlass,leaves,soil});root.add(...[...access.children]);root.userData.spiralSteps=access.userData.spiralSteps;
 root.userData.openings=openings;root.userData.dimensions=HENDERSON;
 root.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();
 for(const o of [...root.children]){if(!(o instanceof T.Mesh)||Array.isArray(o.material))continue;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const list=bins.get(o.material)||[];list.push(g);bins.set(o.material,list);o.geometry.dispose();root.remove(o);}
 for(const [m,list]of bins){const g=mergeGeometries(list,false);list.forEach(g=>g.dispose());if(!g)throw Error('Henderson geometry merge failed');add(g,m,m.name||'Henderson_details');}
 return root;
}

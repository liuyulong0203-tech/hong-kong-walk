import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Photo-era reconstruction. Hutchison House deliberately predates its 2019 demolition. */
export const ADMIRALTY_TOWERS={
  bankAmerica:{x:383.51,z:529.77,base:5.1,yaw:-Math.atan2(11.1,39.4),height:146,replaceIds:[123033,169951]},
  hutchison:{x:337.65,z:480.22,base:5.1,yaw:-Math.atan2(13.9,48.5),height:101,replaceIds:[317142,324055,316945,317143]},
} as const;

type Finish=T.MeshStandardMaterial;
function factory(name:string){
 const root=new T.Group();root.name=name;const bins=new Map<T.Material,T.BufferGeometry[]>();
 function material(label:string,color:number,metalness=.1,roughness=.55){return new T.MeshStandardMaterial({name:label,color,metalness,roughness});}
 function put(g:T.BufferGeometry,m:T.Material){if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}const rows=bins.get(m)||[];rows.push(g);bins.set(m,rows);}
 function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){put(new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),m);}
 // Plane normal points north (-Z); rotate by yaw for the other faces.
 function panel(w:number,h:number,x:number,y:number,z:number,m:T.Material,yaw=0){const g=new T.PlaneGeometry(w,h);g.rotateY(Math.PI+yaw);g.translate(x,y+h/2,z);put(g,m);}
 function polygon(points:readonly (readonly number[])[],h:number,m:T.Material,x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw),shape=new T.Shape();points.forEach((p,i)=>{const dx=p[0]-x,dz=p[1]-z,xx=c*dx-s*dz,zz=s*dx+c*dz;i?shape.lineTo(xx,-zz):shape.moveTo(xx,-zz);});
  const g=new T.ExtrudeGeometry(shape,{depth:h,steps:1,bevelEnabled:false});g.rotateX(-Math.PI/2);put(g,m);
 }
 function label(text:string,w:number,h:number,x:number,y:number,z:number,fg:string,bg:string,yaw=0){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(64,Math.min(512,Math.round(1024*h/w)));const ctx=canvas.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,1024,canvas.height);ctx.font=`bold ${canvas.height*.69}px Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.fillText(text,512,canvas.height*.53,986);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  const m=new T.MeshStandardMaterial({name:name+'_sign_'+text,map:texture,roughness:.7,metalness:0});panel(w,h,x,y,z,m,yaw);
 }
 function finish(metadata:Record<string,unknown>){for(const [m,geos]of bins){const g=mergeGeometries(geos,false)!;geos.forEach(v=>v.dispose());g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}root.userData={...metadata,cityBuilding:true,preservePhotoEra:true};return root;}
 return {root,material,put,box,panel,polygon,label,finish};
}

/** Local origin is the surveyed tower centre at street level. Front faces local -Z. */
export function buildBankOfAmerica(){
 const a=ADMIRALTY_TOWERS.bankAmerica,{material,box,panel,polygon,label,finish}=factory('Bank_of_America_Tower_photo_reference');
 const white=material('BOA_ivory_precast_panels',0xd7d6d0,.04,.67),stone=material('BOA_podium_taupe_stone',0x696660,.03,.78),shadow=material('BOA_window_recess',0x263637,.1,.65),metal=material('BOA_window_frames',0x8e9895,.55,.38),red=material('BOA_red_lattice_accents',0x86382f,.22,.46);
 const glass=material('BOA_Glass',0x344c55,.5,.19);glass.userData.preserveOptics=true;glass.envMapIntensity=.6;
 polygon([[367.7,480.5],[406,491.2],[402.7,502.7],[415.4,506.5],[400.7,559],[349.7,544]],15.6,stone,a.x,a.z,a.yaw);
 const w=40.9,d=31.8,start=15.6,floors=34,pitch=3.69,top=start+floors*pitch;
 // Window apertures are geometry, not painted black squares over a solid white block.
 box(w-1,top-start,d-1,0,start,0,shadow);
 function facade(width:number,cols:number,depth:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw),pos=(x:number,z:number)=>[x*c+z*s,-x*s+z*c];
  const projectBox=(ww:number,hh:number,dd:number,x:number,y:number,z:number,m:Finish)=>{const [xx,zz]=pos(x,z);if(Math.abs(s)>.5)box(dd,hh,ww,xx,y,zz,m);else box(ww,hh,dd,xx,y,zz,m);};
  const cell=width/cols,opening=cell*.54,winH=2.16;
  for(let row=0;row<floors;row++){
   const y=start+row*pitch;projectBox(width,pitch-winH,.55,0,y,-depth/2,white);
   for(let j=0;j<=cols;j++)projectBox(cell-opening,winH,.55,-width/2+j*cell,y+pitch-winH,-depth/2,white);
   for(let j=0;j<cols;j++){
    const x=-width/2+(j+.5)*cell,[xx,zz]=pos(x,-depth/2+.19);
    panel(opening,winH,xx,y+pitch-winH,zz,glass,yaw);
    projectBox(opening,.085,.15,x,y+pitch-winH,-depth/2-.08,metal);
    if(row===15||row===26){projectBox(opening,.13,.12,x,y+pitch-winH+.25,-depth/2-.13,red);projectBox(opening,.13,.12,x,y+pitch-.28,-depth/2-.13,red);projectBox(.11,winH-.5,.12,x,y+pitch-winH+.25,-depth/2-.13,red);}
   }
  }
 }
 facade(w,9,d,0);facade(w,9,d,Math.PI);facade(d,7,w,Math.PI/2);facade(d,7,w,-Math.PI/2);
 box(w+.6,.8,d+.6,0,top,0,white);box(w-3,146-top-.8,d-3,0,top+.8,0,white);
 // Street podium: dark horizontal shop ribbons and inset red patterned squares.
 const frontZ=-43.45,frontW=39.75,frontX=-8.7;
 for(const y of [1.1,5.5]){panel(frontW-1,2.6,frontX,y,frontZ-.04,glass);for(let x=frontX-frontW/2+1;x<frontX+frontW/2;x+=3.1)box(.1,2.6,.13,x,y,frontZ-.12,metal);}
 for(const x of [-25,-19,-13,1,7]){panel(3.3,2.2,x,11.2,frontZ-.06,shadow);for(const dx of [-1.3,0,1.3])box(.12,1.9,.16,x+dx,11.35,frontZ-.17,red);for(const yy of [11.4,12.3,13.2])box(2.8,.12,.16,x,yy,frontZ-.17,red);}
 label('Bank of America Tower',24,1.55,frontX,10.15,frontZ-.22,'#e2e3dd','#696660');
 label('美 國 銀 行 中 心',18,1.05,frontX,8.85,frontZ-.23,'#deded4','#696660');
 label('Bank of America Merrill Lynch',39.4,2.5,0,143.2,-d/2-.4,'#eceff7','#3c4970');
 for(const z of [-9,3,9])box(11,1.25,3,0,144.5,z,metal);
 return finish({sourceBuildingIds:a.replaceIds,heightBasis:'CTBUH 146 m / 38 floors; facade window rhythm estimated from user photograph',frontDirection:'local -Z',dimensions:{width:w,depth:d,height:a.height},approximation:'Window counts, podium signage and setbacks are reference-guided; not a survey model.'});
}

/** Original HWL Hutchison House, not the Cheung Kong Center II replacement. */
export function buildHutchisonHouse(){
 const a=ADMIRALTY_TOWERS.hutchison,{material,box,panel,polygon,label,finish}=factory('Original_HWL_Hutchison_House_photo_reference');
 const cladding=material('HWL_silver_horizontal_spandrels',0xc1cbc7,.38,.44),fins=material('HWL_podium_vertical_fins',0xc3d0d0,.48,.35),dark=material('HWL_recessed_core',0x293b3b,.08,.7),joints=material('HWL_panel_joints',0x697b7c,.25,.48);
 const glass=material('HWL_Glass',0x244443,.48,.2);glass.userData.preserveOptics=true;glass.envMapIntensity=.62;
 polygon([[313.1,496.5],[315.3,488.8],[309.5,487.2],[308.5,485.6],[315.8,460.3],[317.4,459.4],[365.9,473.3],[366.8,474.9],[357.1,509],[354.5,508.3]],15.2,dark,a.x,a.z,a.yaw);
 const w=50.4,d=30.8,z0=1.7,podium=15.2,pitch=3.88,rows=20;
 box(w-.8,rows*pitch,d-.8,0,podium,z0,dark);
 for(let row=0;row<rows;row++){
  const y=podium+row*pitch;
  box(w+1.1,1.9,d+1.1,0,y,z0,cladding);
  for(const side of [-1,1]){
   const z=z0+side*d/2;panel(w,1.98,0,y+1.9,z,glass,side<0?0:Math.PI);
   for(let x=-w/2+1.05;x<w/2;x+=2.1)box(.07,1.98,.12,x,y+1.9,z+side*.05,joints);
  }
  for(const side of [-1,1]){
   const x=side*w/2;panel(d,1.98,x,y+1.9,z0,glass,side<0?Math.PI/2:-Math.PI/2);
   for(let z=z0-d/2+1;z<z0+d/2;z+=2.05)box(.12,1.98,.07,x+side*.05,y+1.9,z,joints);
  }
 }
 const crown=podium+rows*pitch;
 box(w,7.6,d,0,crown,z0,dark);box(w+1,.6,d+1,0,100.4,z0,cladding);
 for(const side of [-1,1])for(let x=-w/2+.4;x<w/2;x+=.86)box(.18,6.5,1.25,x,crown+.5,z0+side*d/2,fins);
 for(const side of [-1,1])for(let z=z0-d/2+.4;z<z0+d/2;z+=.86)box(1.25,6.5,.18,side*w/2,crown+.5,z,fins);
 // Tall forward fins on the three-storey podium are its defining street-level feature.
 const frontZ=-14.7;
 box(w+1.7,1.1,1.8,0,4.35,frontZ,fins);
 for(let x=-w/2;x<=w/2;x+=1.18)box(.24,9.75,1.55,x,5.45,frontZ,fins);
 for(let x=-w/2+2;x<w/2;x+=5.3)box(.42,4.35,.55,x,0,frontZ+.55,joints);
 label('HUTCHISON HOUSE  和記大廈',28,1.15,0,2.7,frontZ-.8,'#d5dcd8','#243130');
 label('HWL',7,4.2,-w/2+4.6,95.7,frontZ-.8,'#703846','#e5e6df');
 // Two shallow advertising frames as in the reference, without copying third-party artwork.
 for(const [x,title,bg]of [[-13,'HARBOUR VIEW','#c1ac72'],[10.5,'HONG KONG','#587b98']] as const){box(17.8,5.3,.28,x,7.15,frontZ-1,fins);label(title,17.3,4.8,x,7.4,frontZ-1.2,'#f2f1dc',bg);}
 return finish({sourceBuildingIds:a.replaceIds,historicalPeriod:'1974–2019 original Hutchison House, HWL photo appearance',heightBasis:'CTBUH estimated 101 m from 23 floors; not a measured height',frontDirection:'local -Z',dimensions:{width:w,depth:d,height:a.height},approximation:'Old footprint fitted to current CSDI site envelope; facade proportions derived from supplied photo.'});
}

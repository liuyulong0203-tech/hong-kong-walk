import * as T from 'three';
import {PhotoGeometry,octagon,type Ring} from './photo-geometry';
import {buildLippoWing,lippoWings,LIPPO_CORE_RADIUS,LIPPO_CORE_CUT,lippoPairView} from './lippo-wings';
function palette(){return {glass:new T.MeshPhysicalMaterial({name:'Lippo_silver_blue_Photo_Glass',color:0x91aebc,metalness:.63,roughness:.12,clearcoat:.8,envMapIntensity:1.1,userData:{architecturalPaneGrid:true}}),frame:new T.MeshStandardMaterial({name:'Lippo_curtain_wall_rebates',color:0x51646d,metalness:.7,roughness:.32}),silver:new T.MeshStandardMaterial({name:'Lippo_satin_silver_columns',color:0xd5d8d4,metalness:.55,roughness:.32}),dark:new T.MeshStandardMaterial({name:'Lippo_deep_recess_and_soffit',color:0x17242c,metalness:.3,roughness:.53}),stone:new T.MeshStandardMaterial({name:'Lippo_granite_podium',color:0x9e9d97,roughness:.86}),white:new T.MeshStandardMaterial({name:'Lippo_raised_white_letters',color:0xf1eee1,roughness:.34,metalness:.35}),red:new T.MeshStandardMaterial({name:'Lippo_red_interlocking_emblem',color:0xc51a3b,roughness:.4,metalness:.25}),leaf:new T.MeshStandardMaterial({name:'Lippo_terrace_planting',color:0x3d5738,roughness:1})};}
function sign(k:PhotoGeometry,text:string,x:number,y:number,z:number,size:number,angle:number,m:T.Material){
 const width=(ch:string)=>ch==='I'?.25:ch===' '? .38:.74;let cursor=-[...text].reduce((n,c)=>n+width(c)+.13,0)/2;
 for(const ch of text){const sh=new T.Shape(),poly=(points:number[][])=>{sh.moveTo(points[0][0],points[0][1]);for(const p of points.slice(1))sh.lineTo(p[0],p[1]);sh.closePath();};
  if(ch==='L')poly([[0,0],[.68,0],[.68,.2],[.23,.2],[.23,1],[0,1]]);
  else if(ch==='I')poly([[0,0],[.23,0],[.23,1],[0,1]]);
  else if(ch==='P'||ch==='R'){sh.moveTo(0,0);sh.lineTo(.23,0);sh.lineTo(.23,.36);sh.lineTo(.42,.36);sh.bezierCurveTo(.85,.36,.85,1,.42,1);sh.lineTo(0,1);sh.closePath();const hole=new T.Path();hole.moveTo(.23,.55);hole.lineTo(.23,.81);hole.lineTo(.41,.81);hole.bezierCurveTo(.61,.81,.61,.55,.41,.55);hole.closePath();sh.holes.push(hole);if(ch==='R'){const g=new T.BoxGeometry(.23,.5,.14);g.rotateZ(.45);g.translate((cursor+.52)*size,.2*size,0);g.rotateY(angle);g.translate(x,y,z);k.put(g,m);}}
  else if(ch==='O'){sh.absellipse(.35,.5,.35,.51,0,Math.PI*2,false);const hole=new T.Path();hole.absellipse(.35,.5,.14,.31,0,Math.PI*2,true);sh.holes.push(hole);}
  else if(ch==='C')poly([[.7,.03],[.18,0],[0,.19],[0,.8],[.18,1],[.7,.97],[.7,.76],[.26,.78],[.23,.68],[.23,.3],[.26,.2],[.7,.24]]);
  else if(ch==='E')poly([[0,0],[.7,0],[.7,.2],[.23,.2],[.23,.41],[.61,.41],[.61,.61],[.23,.61],[.23,.8],[.7,.8],[.7,1],[0,1]]);
  else if(ch==='T')poly([[.26,0],[.49,0],[.49,.8],[.74,.8],[.74,1],[0,1],[0,.8],[.26,.8]]);
  else if(ch==='N')poly([[0,0],[.21,0],[.21,.65],[.5,0],[.74,0],[.74,1],[.53,1],[.53,.34],[.25,1],[0,1]]);
  if(ch!==' '){const g=new T.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:false,curveSegments:12}),pos=g.getAttribute('position');for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+.17*pos.getY(i)+cursor);g.scale(size,size,size);g.rotateY(angle);g.translate(x,y,z);k.put(g,m);}cursor+=width(ch)+.13;
 }
}
function emblem(k:PhotoGeometry,x:number,y:number,z:number,size:number,angle:number,m:T.Material){for(const off of [-.24,.24]){const sh=new T.Shape();sh.absellipse(off*size,0,.48*size,.28*size,0,Math.PI*2,false);const hole=new T.Path();hole.absellipse(off*size,0,.29*size,.13*size,0,Math.PI*2,true);sh.holes.push(hole);const g=new T.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:false,curveSegments:20});g.rotateZ(.5);g.rotateY(angle);g.translate(x,y,z);k.put(g,m);}}
export function lippoCrownFins(core:Ring,bottom:number,height:number){
 const fins:{x:number;z:number;y:number;height:number;angle:number;width:number;depth:number}[]=[];
 for(let edge=0;edge<core.length;edge++){
  const a=core[edge],b=core[(edge+1)%core.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length,count=Math.max(2,Math.ceil(length/.4));
  for(let i=0;i<count;i++){const t=(i+.5)/count;fins.push({x:a[0]+dx*t+nx*.045,z:a[1]+dz*t+nz*.045,y:bottom,height,angle:Math.atan2(-dz,dx),width:.085,depth:.20});}
 }
 return fins;
}
export function buildLippo(height=186,base=0){
 const k=new PhotoGeometry(),m=palette(),top=height-6.8,wings=lippoWings(height);
 m.glass.userData.officeWindowFinish='lippo';
 // The same office floor continues around each folded wing and its inset core.
 m.glass.userData.officeRows={base,pitch:2*1.96*(wings[0].height/37),seed:height>=180?0:128};
 m.glass.color.setHex(0x78949e);m.glass.roughness=.16;m.glass.metalness=.56;
 m.frame.color.setHex(0xb4bfbe);m.frame.roughness=.38;
 const recess=m.glass.clone();recess.name='Lippo_recessed_blue_gray_Glass';recess.color.setHex(0x425c68);recess.roughness=.21;
 // The inset octagonal core is deliberately rotated with the long diagonal
 // wings: the short axial corners receive the interlocking C-shaped returns.
 const rot=(r:Ring):Ring=>r.map(([x,z])=>[(x+z)/Math.SQRT2,(z-x)/Math.SQRT2]);
 const core=rot(octagon(LIPPO_CORE_RADIUS,LIPPO_CORE_CUT));
 for(let i=0;i<core.length;i++)k.facade(core[i],core[(i+1)%core.length],24.95,top-24.95,recess,m.frame);
 k.prism(core,24.67,.28,m.dark);
 k.prism(octagon(8.6,4),.1,24.7,m.dark);
 for(const wing of wings)buildLippoWing(k,wing,m);
 // Columns retain the existing entrance footprint and collision envelope.
 for(const x of [-13,0,13])for(const z of [-16.8,16.8]){const h=24.7;k.cylinder(x,.15,z,1.34,h,m.silver,1.4);k.cylinder(x,h,z,2.05,.35,m.dark);k.cylinder(x,h+.35,z,2.22,.5,m.silver);for(let y=4.5;y<h;y+=4.5)k.cylinder(x,y,z,1.355,.022,m.frame);}
 for(const side of [-1,1]){const r:Ring=[[side*9,-13],[side*19,-13],[side*21,-10],[side*21,10],[side*19,13],[side*9,13]];if(side<0)r.reverse();k.glazed(r,13,4.8,m.glass,m.frame,m.dark);}
 // Real vertical metal blades replace the former pale mechanical crown.
 // A recessed dark solid closes their back, while the logos remain in front.
 const crownBack=new T.MeshStandardMaterial({name:'Lippo_charcoal_crown_recess',color:0x222a2e,metalness:.55,roughness:.46});
 const crownMetal=new T.MeshStandardMaterial({name:'Lippo_dark_gray_vertical_crown_fins',color:0x586168,metalness:.78,roughness:.32});
 k.prism(core,top,height-top-1.04,crownBack);k.prism(core,top,.13,crownMetal);k.prism(core,height-1.2,.16,crownMetal);
 const crownFins=lippoCrownFins(core,top+.13,height-top-1.33);
 for(const f of crownFins){const g=new T.BoxGeometry(f.width,f.height,f.depth);g.rotateY(f.angle);g.translate(f.x,f.y+f.height/2,f.z);k.put(g,crownMetal);}
 const angles=[Math.PI/4,Math.PI*3/4,Math.PI*5/4,Math.PI*7/4];
 for(const side of [0,2]){const a=angles[side],radius=LIPPO_CORE_RADIUS+.20;sign(k,'LIPPO',Math.sin(a)*radius,top+1.15,Math.cos(a)*radius,3.75,a,m.white);}
 if(height>=180)for(const side of [1,3]){const a=angles[side],radius=LIPPO_CORE_RADIUS+.21;emblem(k,Math.sin(a)*radius,top+3.15,Math.cos(a)*radius,3.5,a,m.red);}
 for(const x of [-6,4]){k.box(x,height-4.5,0,6.2,3,8.4,m.silver);for(let z=-3.7;z<=3.7;z+=.7)k.box(x,height-1.48,z,5.8,.06,.12,m.frame);}
 k.box(-3,height-2.2,-7,4.2,2.2,3.4,m.white);k.cylinder(5.5,height-2,-6.2,.09,2,m.silver);
 const root=k.finish('Lippo_Centre_three_interlocking_C_tiers');
 root.userData={revision:'2026-10-10-both-corner-returns-and-charcoal-fins',foldedBays:wings.length,tiers:3,cornerReturns:wings.length*4,crownFins:crownFins.length,crownStyle:'Dark gray vertical metal blades over recessed charcoal backing',moduleBounds:wings.map(({stage,side,y,height,arm})=>({stage,side,bottom:y,top:y+height,arm})),plan:'Three staggered C-module levels; both ends wrap each corner with upper and lower projections',detailBasis:'User annotated tower screenshot and twin-tower photographs; proportions estimated',visualCamera:lippoPairView};
 return root;
}
export function buildLippoPodium(){const k=new PhotoGeometry(),m=palette();const outline:Ring=[[-50,-17],[-44,-25],[35,-25],[49,-15],[50,13],[41,24],[12,24],[8,21],[-12,21],[-16,24],[-43,24],[-50,17]];
 k.prism(outline,-.3,.45,m.stone);const inset=outline.map(([x,z])=>[x*.9,z*.78] as [number,number]);k.glazed(inset,.15,3.45,m.glass,m.frame,m.dark);
 for(const [y,shrink]of [[3.8,.98],[7.8,.92],[11.8,.86]]){const r=outline.map(([x,z])=>[x*shrink,z*shrink] as [number,number]);k.prism(r,y,.55,m.silver);const back=r.map(([x,z])=>[x*.95,z*.85] as [number,number]);k.glazed(back,y+.55,3.3,m.glass,m.frame,m.dark);for(let x=-40;x<=40;x+=4){k.box(x,y+.65,20*shrink,3.7,.62,1.1,m.stone);k.box(x,y+1.27,20*shrink,3.5,.42,1,m.leaf);}}
 for(let x=-42;x<=42;x+=14)for(const z of [-21,21])k.cylinder(x,.15,z,.85,11.55,m.silver);
 for(let step=0;step<6;step++)k.box(0,step*.16,26-step*.48,28,.16,.48,m.stone);
 k.box(0,3.1,22.9,28,.7,.55,m.silver);sign(k,'LIPPO CENTRE',0,3.2,23.24,.68,0,m.dark);emblem(k,-6.4,3.47,23.3,.65,0,m.red);
 const root=k.finish('Lippo_shared_terraced_podium_and_entrance');root.userData.source='Entrance and aerial photographs; estimated terraces';return root;
}
export function lippoColumnLevelBlocked(x:number,z:number,y:number){if(y<.6||y>24.9||Math.abs(x)>23.5||Math.abs(z)>23.5)return undefined;if(Math.abs(x)<8.6&&Math.abs(z)<8.6)return true;for(const xx of [-13,0,13])for(const zz of [-16.8,16.8])if(Math.hypot(x-xx,z-zz)<1.6)return true;if(y>=12.7&&y<=18&&Math.abs(x)>9&&Math.abs(z)<13)return true;return false;}

import * as T from 'three';
import {PhotoGeometry,Point,Ring} from './photo-geometry';
import {buildCKC2Forecourt,ckc2ForecourtHeight,CKC2_BOLLARDS} from './ckc2-forecourt';

/** The current Cheung Kong Center II replaces the old Hutchison model on the same surveyed site.
 * Height, entrance height and facade module: ckc2.com/en/feature-highlights.html and
 * ckc2.com/exquisite-architecture.html. Finer geometry is estimated from the supplied photograph. */
export const CKC2={x:337.65,z:480.22,base:5.1,yaw:-Math.atan2(13.9,48.5),height:198,entranceHeight:13,replaceIds:[317142,324055,316945,317143]} as const;
export const CKC2_ENTRY={left:-18.5,right:3,back:7,front:22.3,doorLeft:-13.4,doorRight:-7.4,floor:.055,landing:6.055,escalators:[-3.9,-1.9],startZ:20,endZ:9.2,steps:36,columns:[[-16,10],[-16,18],[1,10],[1,18]]} as const;
const podiumRing:Ring=[[-19.115,22.414],[-19.121,14.406],[-25.138,14.465],[-26.540,13.203],[-26.492,-13.129],[-25.202,-14.435],[25.250,-14.435],[26.556,-13.145],[26.626,22.308],[23.934,22.351]];
function material(name:string,color:number,metalness=.1,roughness=.5){return new T.MeshStandardMaterial({name:'CKC2_'+name,color,metalness,roughness,side:T.DoubleSide});}
function escalatorStep(z:number){return Math.min(CKC2_ENTRY.steps-1,Math.max(0,Math.floor((CKC2_ENTRY.startZ-z)/((CKC2_ENTRY.startZ-CKC2_ENTRY.endZ)/CKC2_ENTRY.steps))));}
export function buildCKC2(){
 const g=new PhotoGeometry(),E=CKC2_ENTRY,metal=material('stainless_vertical_fins',0xaebabe,.82,.28),dark=material('fine_dark_transoms',0x35444a,.45,.4),stone=material('entrance_pale_stone',0xd7d9d5,.04,.74),ceiling=material('perforated_canopy',0xd1d5d4,.55,.44),floor=material('lobby_floor',0xc9ceca,.08,.52),inner=material('recessed_podium_metal',0x566269,.5,.5);
 const towerGlass=material('tower_low_e_glass',0x668591,.52,.22),clear=new T.MeshPhysicalMaterial({name:'CKC2_crystal_cube_clear_glass',color:0xbddee6,metalness:.02,roughness:.07,transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide}),finGlass=new T.MeshPhysicalMaterial({name:'CKC2_structural_glass_fins',color:0xb6d5df,roughness:.12,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide});
 towerGlass.userData.architecturalPaneGrid=true;
 towerGlass.userData.officeWindowFinish='floor-bands';
 const warm=new T.MeshStandardMaterial({name:'CKC2_canopy_linear_lights',color:0xffefcb,emissive:0xffe6b0,emissiveIntensity:1.6,roughness:.5}),black=material('escalator_tread',0x414b4b,.4,.55),yellow=material('tread_edge',0xbcae78,.5,.4);
 const putBox=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>g.box(x,y,z,w,h,d,m);
 function beam(a:Point,b:Point,w:number,d:number,m:T.Material){const av=new T.Vector3(...a),bv=new T.Vector3(...b),v=bv.clone().sub(av),geo=new T.BoxGeometry(w,v.length(),d),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());geo.applyQuaternion(q);geo.translate(...av.add(bv).multiplyScalar(.5).toArray() as Point);g.put(geo,m);}
 function facade(a:number[],b:number[],bottom:number,top:number,pitch:number,glazing:T.Material){const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length,at=(u:number,y:number,offset=0):Point=>[a[0]+dx*u/length+nx*offset,y,a[1]+dz*u/length+nz*offset];
  const cols=Math.max(1,Math.round(length/2.7)),rows=Math.max(1,Math.round((top-bottom)/pitch));
  // Map one vertical UV unit to one built storey, including the shorter podium floors.
  g.quad(at(0,bottom),at(length,bottom),at(length,top),at(0,top),glazing,[[0,0],[cols,0],[cols,rows],[0,rows]]);

  for(let i=0;i<=cols;i++){const u=i*length/cols;beam(at(u,bottom,.15),at(u,top,.15),.105,.36,metal);if(i<cols)beam(at(u+length/cols/2,bottom,.035),at(u+length/cols/2,top,.035),.035,.06,dark);}
  for(let j=0;j<=rows;j++){const y=bottom+j*(top-bottom)/rows;beam(at(0,y,.055),at(length,y,.055),.095,.12,metal);if(j<rows)beam(at(0,y+1.12,.015),at(length,y+1.12,.015),.04,.055,dark);}
 }
 // A slender glazed rectangular tower; projecting metal blades give depth without opaque floor ribbons.
 const tower:Ring=[[-24.7,-13.7],[24.7,-13.7],[25.2,-13.2],[25.2,16.6],[24.7,17.1],[-24.7,17.1],[-25.2,16.6],[-25.2,-13.2]],towerBottom=15.2,roof=193.4;
 for(let i=0;i<tower.length;i++)facade(tower[i],tower[(i+1)%tower.length],towerBottom,roof,5.24,towerGlass);
 g.prism(tower,towerBottom-.28,.28,metal);g.prism(tower,roof,.28,inner);
 // Mechanical screen is recessed behind the final curtain-wall line, and stays within the published height.
 const crown:Ring=[[-24.65,-13.15],[24.65,-13.15],[24.65,16.55],[-24.65,16.55]];
 for(let i=0;i<4;i++){const a=crown[i],b=crown[(i+1)%4];facade(a,b,roof,CKC2.height,4.6,inner);const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);for(let n=0;n<len;n+=.44){const u=n/len;putBox(a[0]+dx*u,roof,a[1]+dz*u,.045,CKC2.height-roof,.07,metal);}}
 putBox(0,195,1.7,30,2.2,16,inner);
 // Keep the surveyed podium perimeter, but replace the former blank gray plinth with deep vertical glazing.
 for(let i=0;i<podiumRing.length;i++){const a=podiumRing[i],b=podiumRing[(i+1)%podiumRing.length];if(i===podiumRing.length-1)continue;facade(a,b,.06,15.05,4.9,towerGlass);}
 facade([E.right,22.35],[23.934,22.35],.06,15.05,4.9,towerGlass);
 for(let x=3.1;x<=24;x+=.9){putBox(x,.06,22.48,.085,14.99,.36,metal);for(let y=7.5;y<14.9;y+=.24)putBox(x,y,22.44,.69,.04,.12,inner);}
 g.prism(podiumRing,14.97,.23,metal);
 // The crystal cube projects toward +Z (Murray Road), not the former HWL sign elevation.
 putBox((E.left+E.right)/2,-.18,(E.back+E.front)/2,E.right-E.left,.235,E.front-E.back,floor);
 const glassQuad=(x0:number,x1:number,y0:number,y1:number,z:number)=>g.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],clear);
 glassQuad(E.left,E.doorLeft,E.floor,13,E.front);glassQuad(E.doorRight,E.right,E.floor,13,E.front);glassQuad(E.doorLeft,E.doorRight,3.45,13,E.front);
 for(const x of[E.left,E.right])g.quad([x,E.floor,E.back],[x,E.floor,E.front],[x,13,E.front],[x,13,E.back],clear);
 for(let x=E.left;x<=E.right+.01;x+=2.68){if(x<E.doorLeft||x>E.doorRight)putBox(x,.06,E.front-.12,.055,12.87,.36,finGlass);else putBox(x,3.45,E.front-.12,.055,9.48,.36,finGlass);for(let y=3.4;y<13;y+=3.2)g.cylinder(x,y,E.front+.025,.046,.055,metal);}
 for(let y=3.4;y<13;y+=3.2)putBox((E.left+E.right)/2,y,E.front,.5*(E.right-E.left)*2,.04,.055,dark);
 for(const x of[E.doorLeft,E.doorRight])putBox(x,.055,E.front,.1,3.395,.15,metal);
 putBox((E.doorLeft+E.doorRight)/2,3.4,E.front,E.doorRight-E.doorLeft,.09,.18,metal);
 // Deep canopy and its repeated warm light lines remain visible through the transparent cube.
 putBox((E.left+E.right)/2,12.75,16.05,E.right-E.left,.25,12.5,ceiling);
 for(let x=E.left+.7;x<E.right;x+=1.6){putBox(x,12.716,16.4,.065,.028,11.6,warm);for(let z=10.8;z<22;z+=.46)putBox(x+.34,12.708,z,.035,.015,.055,dark);}
 // Rear glazing and upper foyer establish depth rather than closing the entrance with a solid facade.
 glassQuad(E.left,E.right,.055,12.7,E.back);putBox(-8,5.83,8.4,21,.225,2.8,stone);
 for(const [x,z]of E.columns){g.cylinder(x,.055,z,.57,12.69,metal);for(let i=0;i<28;i++){const a=i/28*Math.PI*2;g.cylinder(x+Math.cos(a)*.568,.055,z+Math.sin(a)*.568,.016,12.69,dark);}g.cylinder(x,.055,z,.69,.13,stone);}
 for(const x of E.escalators){const tread=(E.startZ-E.endZ)/E.steps;for(let i=0;i<E.steps;i++){const y=E.floor+(i+1)*6/E.steps,z=E.startZ-(i+.5)*tread;putBox(x,E.floor,z,1.3,y-E.floor,tread+.002,black);putBox(x,y-.014,z+tread*.45,1.24,.018,.026,yellow);for(let q=-.5;q<=.5;q+=.11)putBox(x+q,y+.002,z,.014,.006,tread-.025,metal);}
  for(const edge of[-.78,.78]){const sx=x+edge;g.quad([sx,E.floor,E.startZ],[sx,E.landing,E.endZ],[sx,E.landing+1.05,E.endZ],[sx,E.floor+1.05,E.startZ],clear);beam([sx,E.floor+1.05,E.startZ],[sx,E.landing+1.05,E.endZ],.095,.12,dark);beam([sx,E.floor+.13,E.startZ],[sx,E.landing+.13,E.endZ],.13,.12,metal);}putBox(x,E.landing-.14,8.75,1.6,.14,.9,black);
 }
 // Entrance sign is independent of the glazing so it does not become an opaque billboard.
 if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=96;const ctx=canvas.getContext('2d')!;ctx.font='500 48px Arial';ctx.fillStyle='#4c565a';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('CHEUNG KONG CENTER II',512,48);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(10.2,.96),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide}));mesh.name='CKC2_entrance_name';mesh.position.set(-8,10.9,E.front+.08);g.root.add(mesh);}
 const root=g.finish('Cheung_Kong_Center_II_photo_reference');root.add(...buildCKC2Forecourt().children.slice());root.userData={sourceBuildingIds:CKC2.replaceIds,height:CKC2.height,entranceHeight:13,frontDirection:'local +Z / Murray Road',photoEstimate:true};
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(/glass/.test(m.name)){m.userData.preserveOptics=true;m.userData.photoGlazing=true;o.castShadow=false;}});return root;
}

type Frame={x:number;z:number;base:number;yaw:number};
/** World-space narrow exception for the transparent entrance. y arguments are FEET height.
 * Outside contains(), retain the city's normal building collision, including the tall tower.
 * Caller must check all replaceIds (the legacy podium also overlaps this entrance). */
export function ckc2EntrySurface(frame:Frame=CKC2){const E=CKC2_ENTRY,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z;return{x:c*dx-s*dz,z:s*dx+c*dz};};
 const contains=(x:number,z:number)=>{const p=local(x,z);return p.x>E.left+.36&&p.x<E.right-.36&&p.z>E.back+.36&&p.z<E.front+.32;};
 const floor=(x:number,z:number,currentY:number)=>{const p=local(x,z),y=currentY-frame.base;if(y>=-1&&y<2.5){const forecourt=ckc2ForecourtHeight(p.x,p.z);if(forecourt!==undefined)return frame.base+forecourt;}if(!contains(x,z)||y< -1||y>8)return undefined;let h:number=E.floor;if(p.z<9.8&&y>E.landing-.55)h=E.landing;for(const ex of E.escalators)if(Math.abs(p.x-ex)<.66&&p.z<=E.startZ&&p.z>=E.endZ)h=E.floor+(escalatorStep(p.z)+1)*6/E.steps;return frame.base+h;};
 // This predicate only vetoes the five bollards. It never grants a bypass of city road / building checks.
 const bollards=CKC2_BOLLARDS.map(b=>({...b,floor:ckc2ForecourtHeight(b.x,b.z)!}));
 const forecourtClear=(x:number,z:number,feetY:number)=>{const p=local(x,z),y=feetY-frame.base;return !bollards.some(b=>Math.hypot(p.x-b.x,p.z-b.z)<b.radius+.25&&y<b.floor+b.height&&y+1.8>b.floor);};
 return {contains,local,height:floor,forecourtClear,canWalk(x:number,z:number,feetY:number){if(!contains(x,z))return false;const p=local(x,z),y=feetY-frame.base;if(y<-.35||y>8)return false;if(p.z>E.front-.32&&(p.x<E.doorLeft+.3||p.x>E.doorRight-.3))return false;if(E.columns.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<.98))return false;for(const ex of E.escalators){const dx=Math.abs(p.x-ex);if(p.z<E.startZ+.3&&p.z>E.endZ-.3&&dx>.48&&dx<1.07)return false;}const h=floor(x,z,feetY);return h!==undefined&&Math.abs(feetY-h)<.58;}};
}

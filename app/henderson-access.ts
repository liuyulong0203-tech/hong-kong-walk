import {findVaultRail,isVaultRail,type VaultPoint,type VaultTarget} from './player-vault';
import * as T from 'three';
import {buildHendersonGarden} from './henderson-garden';
import siteBoundary from './henderson-site-boundary.json';
import {hendersonCivicDockPortal} from './henderson-civic-dock';
import {triangleHeight,type Point} from './bridge-layout';
import {buildHendersonArtLift} from './henderson-art-lift';
import {buildHendersonGallerySkin} from './henderson-gallery-skin';
import {buildHendersonGalleryRoof} from './henderson-gallery-roof';
import {buildHendersonGalleryDeck,hendersonGalleryDeckLayout} from './henderson-gallery-deck';
import {buildHendersonOppositeGallery,hendersonOppositeGalleryLayout} from './henderson-opposite-gallery';
import {buildHendersonGallerySupports,HENDERSON_GALLERY_SUPPORTS} from './henderson-gallery-supports';
import {hendersonFrontGalleryPortal,hendersonOpenFrontGalleryLayout,buildHendersonOpenFrontGallery} from './henderson-open-front-gallery';

export const HENDERSON_GARDEN_Y=-1.1;
// Photo fit to the contractor's two opposite views, not a surveyed angle.
// In a plan viewed from above (+Y), ascending follows decreasing X/Z azimuth.
export const HENDERSON_ART_STAIR={sweepDegrees:540,steps:54,direction:'counterclockwise-ascent',radius:4.25,cx:18,cz:29};
type Frame={x:number;z:number;base:number;yaw:number};
type WalkStrip={points:T.Vector3[];width:number;covered:boolean;stairs:boolean;recessed?:boolean};
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
// Access is laid out on the north-end park parcel, not the long western frontage.
export const hendersonAccessPoint=(p:T.Vector3)=>v(-p.z-4.2,p.y,p.x*.94-2.5);
const curve=(points:number[][],n:number)=>new T.CatmullRomCurve3(points.map(p=>v(p[0],p[1],p[2])),false,'centripetal').getPoints(n);
// The corridor, stair and collision all use the same local paths and deck datums.
export function hendersonAccessLayout(){
 // One gallery, between the facade and the principal columns. The left end
 // enters Fairmont at its existing surveyed portal through two round corners.
 const gallery:T.Vector3[]=[v(-47.349275684,4.816,-.095713544)];
 const append=(c:T.Curve<T.Vector3>)=>gallery.push(...c.getSpacedPoints(Math.max(2,Math.ceil(c.getLength()/.45))).slice(1));
 const line=(p:T.Vector3)=>append(new T.LineCurve3(gallery.at(-1)!,p));
 const turn=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>append(new T.CubicBezierCurve3(gallery.at(-1)!,a,b,c));
 line(v(-47,4.816,0));turn(v(-45.012,4.83,0),v(-43.4,4.85,1.612),v(-43.4,4.86,3.6));
 line(v(-43.4,4.92,8.8));turn(v(-43.4,4.94,10.899),v(-41.699,4.96,12.6),v(-39.6,4.97,12.6));
 line(v(-23,5,12.6));line(v(14,5,12.6));turn(v(22,5,12.6),v(23,5.08,14.9),v(23,5.08,21.3));
 const main:WalkStrip={points:gallery,width:4.2,covered:true,stairs:false,recessed:true};
 const link:WalkStrip={points:curve([[23,5.08,21.3],[26,4.8,21.6],[29,4.5,22.3],[30.069374158,4.376,23.01547785]],24),width:3.6,covered:true,stairs:false};
 // Keep the complete three-way stair/gallery junction level before descending
 // to the surveyed cross-street bridge. Otherwise overlapping strips form a lip.
 const linkStations=[0];for(let i=1;i<link.points.length;i++)linkStations.push(linkStations[i-1]+Math.hypot(link.points[i].x-link.points[i-1].x,link.points[i].z-link.points[i-1].z));
 link.points.forEach((p,i)=>{p.y=T.MathUtils.lerp(5.08,4.376,T.MathUtils.clamp((linkStations[i]-2.2)/(linkStations.at(-1)!-2.2),0,1));});
 const landing:WalkStrip={points:curve([[22.25,5.08,29],[22.25,5.08,26.5],[22.8,5.08,23.6],[23,5.08,21.3]],24),width:2.6,covered:false,stairs:false};
 const {steps,sweepDegrees,cx,cz,radius}=HENDERSON_ART_STAIR;
 const stair:WalkStrip={points:Array.from({length:steps*4+1},(_,i)=>{const t=i/(steps*4),a=(1-t)*T.MathUtils.degToRad(sweepDegrees);return v(cx+radius*Math.cos(a),T.MathUtils.lerp(HENDERSON_GARDEN_Y,5.08,t),cz+radius*Math.sin(a));}),width:2.6,covered:false,stairs:true};
 return [main,link,landing,stair];
}
function section(path:T.Vector3[],i:number,offset:number,height=0){const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);return v(path[i].x+dz/n*offset,path[i].y+height,path[i].z-dx/n*offset);}
function interiorJoin(strips:WalkStrip[],source:WalkStrip,p:T.Vector3){
 if(source.stairs)return false;
 for(const s of strips)if(s!==source&&!s.stairs)for(let i=1;i<s.points.length;i++){const a=s.points[i-1],b=s.points[i],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz,t=((p.x-a.x)*dx+(p.z-a.z)*dz)/d;if(t<0||t>1)continue;if(Math.abs(p.y-T.MathUtils.lerp(a.y,b.y,t))<.25&&Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t)<s.width/2+.12)return true;}return false;
}
// The two original foyer bays stay open; the removed central escalator bay is guarded.
export const hendersonGalleryPortal=(x:number)=>[-5.85,11.17].some(c=>Math.abs(x-c)<2.05);
const gardenRing=siteBoundary.ring;
function within(x:number,z:number,ring=gardenRing){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
export function hendersonAccessSurface(frame:Frame){
 const strips=hendersonAccessLayout(),triangles:Point[][]=[...siteBoundary.walkTriangles] as Point[][],guards:{a:Point;b:Point}[]=[];
 const deck=hendersonGalleryDeckLayout(strips[0],strips[1],strips[2],hendersonFrontGalleryPortal);triangles.push(...deck.triangles);guards.push(...deck.guards);
 const opposite=hendersonOppositeGalleryLayout().deck;triangles.push(...opposite.triangles);guards.push(...opposite.guards);
 const openFront=hendersonOpenFrontGalleryLayout([deck,opposite]);triangles.push(...openFront.triangles);guards.push(...openFront.guards);
 const joins=strips.flatMap(s=>[s.points[0],s.points[s.points.length-1]]);
 for(const s of strips.filter(s=>s.stairs))for(let i=1;i<s.points.length;i++){
  const a=section(s.points,i-1,-s.width/2).toArray() as Point,b=section(s.points,i-1,s.width/2).toArray() as Point,c=section(s.points,i,s.width/2).toArray() as Point,d=section(s.points,i,-s.width/2).toArray() as Point;
  triangles.push([a,b,d],[b,c,d]);
  for(const [p,q]of [[a,d],[b,c]]){const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2,mz=(p[2]+q[2])/2;
   // Open the branch portals; retain both sides along the complete helix.
   if(s.recessed&&p===b&&hendersonGalleryPortal(mx))continue;
   if(!s.stairs&&joins.some(j=>Math.abs(j.y-my)<.2&&Math.hypot(j.x-mx,j.z-mz)<2.4))continue;
   if(interiorJoin(strips,s,v(mx,my,mz)))continue;
   guards.push({a:p,b:q});
  }
 }
 const floorCells=new Map<string,Point[][]>();
 for(const t of triangles)for(let x=Math.floor(Math.min(...t.map(p=>p[0]))/4);x<=Math.floor(Math.max(...t.map(p=>p[0]))/4);x++)for(let z=Math.floor(Math.min(...t.map(p=>p[2]))/4);z<=Math.floor(Math.max(...t.map(p=>p[2]))/4);z++){const key=x+'_'+z,list=floorCells.get(key)||[];list.push(t);floorCells.set(key,list);}
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),xx=dx*c-dz*s,zz=dx*s+dz*c;return[(zz+2.5)/.94,-xx-4.2];};
 function height(x:number,z:number,currentY:number){const [xx,zz]=local(x,z);if(xx< -51||xx>42||zz< -43||zz>55)return;let best=within(xx,zz)?HENDERSON_GARDEN_Y:undefined;
  for(const t of floorCells.get(Math.floor(xx/4)+'_'+Math.floor(zz/4))||[]){const y=triangleHeight(xx,zz,t[0],t[1],t[2]);if(y!==undefined&&currentY-frame.base>=y-.45&&(best===undefined||y>best))best=y;}
  return best===undefined?undefined:best+frame.base;
 }
 const worldPoint=(p:Point):Point=>{const xx=-p[2]-4.2,zz=p[0]*.94-2.5,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);return [frame.x+xx*c+zz*s,frame.base+p[1],frame.z-xx*s+zz*c];};
 const worldGuards=guards.map(g=>({a:worldPoint(g.a),b:worldPoint(g.b),height:1.35}));
 function vaultTarget(p:VaultPoint,dx:number,dz:number){return findVaultRail(worldGuards,p,dx,dz);}
 function canWalk(x:number,z:number,y:number,vault?:VaultTarget){const [xx,zz]=local(x,z),yy=y-frame.base;if(xx< -51||xx>40||zz< -43||zz>54)return true;
  // The lift is a visual structure, with a solid shaft; it is not an interactive elevator.
  if(Math.abs(xx-25.8)<1.5&&Math.abs(zz-28.5)<1.5&&yy>HENDERSON_GARDEN_Y&&yy<9.55)return false;
  if(Math.hypot(xx-24.4,zz-23.8)<1&&yy<HENDERSON_GARDEN_Y+5.55)return false;
  if(yy<4.35&&HENDERSON_GALLERY_SUPPORTS.some(p=>Math.abs(xx-p.x)<.90&&Math.abs(zz-p.z)<.70))return false;
  for(let i=0;i<guards.length;i++){const {a,b}=guards[i];if(isVaultRail(worldGuards[i].a,worldGuards[i].b,vault))continue;const dx=b[0]-a[0],dz=b[2]-a[2],t=T.MathUtils.clamp(((xx-a[0])*dx+(zz-a[2])*dz)/(dx*dx+dz*dz),0,1),h=T.MathUtils.lerp(a[1],b[1],t);if(yy>h-.05&&yy<h+2.3&&Math.hypot(xx-a[0]-t*dx,zz-a[2]-t*dz)<.26)return false;}
  return true;
 }
 function onRoad(x:number,z:number){const [xx,zz]=local(x,z);if(xx< -40||xx>34||zz< -13||zz>59)return false;return siteBoundary.roadPolygons.some(r=>within(xx,zz,r[0])&&!r.slice(1).some(h=>within(xx,zz,h)));}
 return {height,canWalk,vaultTarget,onRoad};
}

export function buildHendersonAccess(materials:{silver:T.Material;frame:T.Material;stone:T.Material;glass:T.Material;liftGlass:T.Material;leaves:T.Material[];soil:T.Material}){
 const root=new T.Group();root.name='Henderson_public_garden_and_metal_walkway';
 const {silver,frame,stone,glass,liftGlass,leaves,soil}=materials;
 const mirror=new T.MeshPhysicalMaterial({name:'Henderson_Podium_gallery_mirror',color:0xaab6bb,metalness:1,roughness:.08,side:T.DoubleSide});const warm=new T.MeshStandardMaterial({name:'Henderson_Podium_gallery_lights',color:0xffeccb,emissive:0xffd79f,emissiveIntensity:1.3});
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=m!==glass;o.receiveShadow=true;root.add(o);return o;};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,name:string)=>{const o=add(new T.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;};
 function tube(points:T.Vector3[],r:number,m:T.Material,name:string){return add(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(4,points.length*2),r,6,false),m,name);}
 function sweep(points:T.Vector3[],profile:number[][],m:T.Material,name:string,profileHeight?:(i:number,j:number)=>number){const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<points.length;i++)for(let j=0;j<profile.length;j++){positions.push(...section(points,i,profile[j][0],profileHeight?profileHeight(i,j):profile[j][1]).toArray());uv.push(i/(points.length-1),j/(profile.length-1));}
  const n=profile.length;for(let i=0;i<points.length-1;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+1,c=a+n,d=c+1;indices.push(a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return add(g,m,name);
 }
 const strips=hendersonAccessLayout();
 const mainDeck=hendersonGalleryDeckLayout(strips[0],strips[1],strips[2],hendersonFrontGalleryPortal);
 const deck=buildHendersonGalleryDeck(mainDeck,silver,frame,stone,glass);root.add(...[...deck.children]);
 const openFront=buildHendersonOpenFrontGallery(hendersonOpenFrontGalleryLayout([mainDeck,hendersonOppositeGalleryLayout().deck]),silver,stone,glass);root.add(...[...openFront.children]);
 for(const s of strips){const w=s.width/2;
  const portals=strips.flatMap(q=>[q.points[0],q.points[q.points.length-1]]);
  const isPortal=(p:T.Vector3,side:number)=>(s.recessed&&hendersonCivicDockPortal(p))||(s.recessed&&side===1&&hendersonGalleryPortal(p.x))||!s.stairs&&portals.some(j=>Math.abs(j.y-p.y)<.2&&Math.hypot(j.x-p.x,j.z-p.z)<2.4)||interiorJoin(strips,s,p);
  // Rounded metal belly and raised edge roll continuously around the curved route.
  const belly=[[-w,.48],[-w-.09,.3],[-w-.12,-.05],[-w-.02,-.4],[-w+.22,-.64],[-w+.6,-.76],[0,-.79],[w-.6,-.76],[w-.22,-.64],[w+.02,-.4],[w+.12,-.05],[w+.09,.3],[w,.48]];
  if(s.stairs)sweep(s.points,belly,silver,'Henderson_brushed_metal_wrap',(i,j)=>{const [off,h]=belly[j];return h>-.03&&isPortal(section(s.points,i,off),Math.sign(off))?-.03:h;});
  if(s.stairs){const count=HENDERSON_ART_STAIR.steps;for(let i=0;i<count;i++){const b=s.points[(i+1)*4],left=section(s.points,i*4,-w+.09),right=section(s.points,i*4,w-.09),endLeft=section(s.points,(i+1)*4,-w+.09),endRight=section(s.points,(i+1)*4,w-.09);
    const tread=[left.clone().setY(b.y+.025),right.clone().setY(b.y+.025),endLeft.clone().setY(b.y+.025),endRight.clone().setY(b.y+.025)],geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(tread.flatMap(p=>p.toArray()),3));geo.setIndex([0,2,1,1,2,3]);geo.computeVertexNormals();add(geo,stone,'Henderson_spiral_stair_tread');
    const verts=[left.clone(),right.clone(),right.clone().setY(b.y+.025),left.clone().setY(b.y+.025)],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts.flatMap(p=>p.toArray()),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();add(g,stone,'Henderson_spiral_stair_riser');
    tube([tread[0].clone().add(v(0,.004,0)),tread[1].clone().add(v(0,.004,0))],.012,frame,'Henderson_stair_tread_nosing');
  }}
  if(s.stairs)for(const side of [-1,1]){let run:T.Vector3[]=[];const flush=()=>{if(run.length>1){sweep(run,[[side*(w-.06),.49],[side*(w-.06),1.35]],glass,'Henderson_glass_balustrade');tube(run.map((_,i)=>section(run,i,side*(w-.06),1.35)),.04,silver,'Henderson_continuous_handrail');}run=[];};
   for(let i=0;i<s.points.length-1;i++){const a=section(s.points,i,side*w),b=section(s.points,i+1,side*w),mid=a.add(b).multiplyScalar(.5),open=isPortal(mid,side);if(open)flush();else{if(!run.length)run.push(s.points[i]);run.push(s.points[i+1]);}}flush();
  }
  // Panel joints follow the true curved surface, avoiding a stack of straight boxes.
  if(s.stairs)for(let i=0;i<s.points.length;i+=8){tube(belly.map(p=>section(s.points,i,p[0],(p[1]>-.03&&isPortal(section(s.points,i,p[0]),Math.sign(p[0]))?-.03:p[1])+.008)),.009,frame,'Henderson_metal_panel_seam');}
  if(s.stairs){for(const off of [-w+.5,w-.5])tube(s.points.map((_,i)=>section(s.points,i,off,-.71)),.009,frame,'Henderson_spiral_longitudinal_panel_joint');
   for(const side of [-1,1])for(let i=0;i<s.points.length;i+=12){const at=section(s.points,i,side*(w-.06),.58);box(at.x,at.y,at.z,.07,.055,.10,silver,'Henderson_glass_balustrade_clamp');}
  }
  if(s.covered){
   for(const side of s.recessed?[-1]:[-1,1]){const skin=buildHendersonGallerySkin(s.points,s.width,side,silver,frame,p=>isPortal(p,side),s.recessed?[-23,-7,13.5]:[]);root.add(...[...skin.children]);}
   if(s.recessed)for(let i=7;i<s.points.length-7;i+=16){const p=section(s.points,i,0,2.885);box(p.x,p.y,p.z,.55,.035,.09,warm,'Henderson_recessed_gallery_downlight');}
  }
 }
 const roof=buildHendersonGalleryRoof(strips[0],strips[1],silver,mirror,frame);root.add(...[...roof.children]);
 const opposite=buildHendersonOppositeGallery(silver,frame,stone,glass,mirror);root.add(...[...opposite.children]);
 const supports=buildHendersonGallerySupports(silver,frame);root.add(...[...supports.children]);
 // Upright glazed lift tower next to the upper landing, and its column.
 const floor=HENDERSON_GARDEN_Y;
 root.add(buildHendersonArtLift(liftGlass,floor));
 const column=add(new T.CylinderGeometry(.75,.75,5.38,40),silver,'Henderson_link_support');column.position.set(24.4,floor+2.69,23.8);
 for(const y of [floor+1.8,floor+3.6]){const joint=add(new T.TorusGeometry(.752,.007,4,40),frame,'Henderson_column_panel_joint');joint.rotation.x=Math.PI/2;joint.position.set(24.4,y,23.8);}
 const garden=buildHendersonGarden(gardenRing,floor,silver);root.add(...[...garden.children]);
 const placement=new T.Matrix4().makeRotationY(-Math.PI/2).multiply(new T.Matrix4().makeScale(.94,1,1));placement.setPosition(-4.2,0,-2.5);
 for(const child of root.children)child.applyMatrix4(placement);
 root.userData.spiralSteps=HENDERSON_ART_STAIR.steps;root.userData.spiralSweepDegrees=HENDERSON_ART_STAIR.sweepDegrees;root.userData.spiralDirection=HENDERSON_ART_STAIR.direction;
 root.userData.accessBasis='Photo fit: approx. 540-degree counterclockwise ascent from above, rounded lift, louvres and lower canopy. Not an as-built survey.';
 return root;
}




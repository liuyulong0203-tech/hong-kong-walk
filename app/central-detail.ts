import {bocSpiralStair} from './boc-spiral-stair';
import {findVaultRail,isVaultRail,type VaultPoint,type VaultTarget} from './player-vault';
import {bocForkGuardClip} from './bridge-boundaries';
import {inCentralBusiness} from './central-activity';
import {createFlyoverWalls} from './flyover-wall-contact';
import {bridgeLayout,triangleHeight,type Point} from './bridge-layout';
import * as T from 'three';
import {clipMurrayStairGuard} from './chater-murray';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {terrainHeight, type Building, type Environment} from './city-model';
import type {StreetscapeData} from './streetscape';
import type {ActivityData} from './city-life';
import type {StreetLampPlacement} from './street-lamp-lighting';
import {createHKShopAssets,HK_SHOP_CATALOG} from './hk-shop-signs';
import {createHKFacadeAssets,HK_FACADE_CATALOG,hkFacadeVariant,metricFacadeGrid} from './hk-facades';
import {decorateHKFootprint,hkFacadeLayout} from './hk-facade-geometry';
import {createCommercialPaving,type CommercialPavingOptions} from './commercial-paving';
import {planPedestrianRailings} from './pedestrian-railing-layout';
import {createPedestrianRailings} from './pedestrian-railings';
import type {JunctionAssetsData} from './junction-assets';

type P=[number,number,number];
export type Bridge={kind:'footbridge'|'flyover';width:number;p:number[][];length:number;source:Record<string,unknown>};
export type CentralDetailData={radius:number;center:[number,number];bridges:Bridge[];walks?:ActivityData['walks'];sources:string[];limitations:string[]};
export const CENTRAL_STOPS=[['exchange','交易广场 · 天桥与巴士'],['desvoeux','德辅道中 · 电车街'],['queens','皇后大道中 · 商业街'],['statue','皇后像广场 · 银行街区'],['bocroad','中银大厦 · 立交坡道'],['bocbase','中银大厦 · 入口与前坪']] as const;
const viewpoints:Record<string,{p:P;target:P}>={bocbase:{p:[183.55, 37, 606.59],target:[227.63, 18, 671.07]},bocroad:{p:[301,22,633],target:[312,10,662]},exchange:{p:[-140,8,282],target:[-145,9,174]},desvoeux:{p:[-355,7,116],target:[-272,12,222]},queens:{p:[-425,7,217],target:[-343,16,313]},statue:{p:[45,7,449],target:[85,35,575]}};

export function inCentral(x:number,z:number){return Math.hypot(x+2.31,z-11.22)<=3000;}
export function pointInRing(x:number,z:number,r:number[][]){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function projection(x:number,z:number,a:number[],b:number[]){const dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz,t=l2?T.MathUtils.clamp(((x-a[0])*dx+(z-a[2])*dz)/l2,0,1):0;return {t,x:a[0]+dx*t,z:a[2]+dz*t,d:Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t),length:Math.sqrt(l2),dx,dz};}

/** Geometry stays in the original map coordinates. All estimated detail is named as such. */
export function createCentralDetail(data:CentralDetailData,e:Environment,street:StreetscapeData,activity:ActivityData,reflection?:T.Texture,pavingOptions:CommercialPavingOptions&{junctions?:JunctionAssetsData}={}){
 const root=new T.Group();root.name='Central_3km_street_detail';root.userData.reference=data.sources;root.userData.limitations=data.limitations;
 const ground=(x:number,z:number)=>terrainHeight(e,x,z);
 const commercialPaving=createCommercialPaving(e,{...pavingOptions,ground});root.add(commercialPaving.root);
 let pedestrianRailings:ReturnType<typeof createPedestrianRailings>|undefined,railingLayout:ReturnType<typeof planPedestrianRailings>|undefined;
 const materials:T.MeshStandardMaterial[]=[],textures:T.Texture[]=[];
 const shopsAtlas=createHKShopAssets(),shopKinds=new Set<number>();
 const shopSamples:{building:number;type:number;position:P;outward:[number,number]}[]=[];
 function mat(name:string,color:number,roughness=.75,metalness=0){const m=new T.MeshStandardMaterial({name,color,roughness,metalness,side:T.DoubleSide});if(metalness>.2){m.envMap=reflection||null;m.envMapIntensity=.55;}materials.push(m);return m;}
 const stone=mat('Granite_cladding',0xb0b3ae,.84),concrete=mat('Bridge_concrete',0x959e9b,.92),metal=mat('Anodised_aluminium',0xb5c0c0,.37,.65),dark=mat('Dark_window_reveals',0x25343c,.54,.18),glass=mat('Recessed_shop_glass',0x476b78,.18,.6),wood=mat('Seat_timber',0x856e4b,.82),red=mat('Painted_kerbside_bin',0xbe532e,.62,.13),yellow=mat('Hong_Kong_yellow_paint',0xebc13f,.77),white=mat('Worn_white_paint',0xd6d9cc,.87),soil=mat('Planter_soil',0x514c3c,.95),leaf=mat('Street_planter_green',0x3c643f,.98),roof=mat('Bituminous_roof',0x5b6262,.92);
 const awning=mat('Burgundy_canvas_awning',0x6b302b,.92),brass=mat('Entry_brushed_brass',0x8e7850,.42,.65),warm=mat('Warm_entry_diffuser',0xf3dcac,.65);
 warm.emissive.set(0xffba70);warm.emissiveIntensity=.65;
 const signs=new Map<string,T.MeshStandardMaterial>();
 function sign(text:string,sub:string,bg='#21443f'){
  const key=text+sub+bg;if(signs.has(key))return signs.get(key)!;
  const m=mat('Sign_'+text,0xf2efdb,.68);
  if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=768;c.height=192;const ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,768,192);ctx.fillStyle='#f4eedc';ctx.textAlign='center';ctx.font='bold 58px "Microsoft JhengHei",sans-serif';ctx.fillText(text,384,91,710);ctx.font='27px Arial';ctx.fillText(sub,384,149,710);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;m.map=t;textures.push(t);}
  m.emissive.set(0xffdfb3);m.emissiveMap=m.map;m.emissiveIntensity=.12;signs.set(key,m);return m;
 }
 const facadeAssets=createHKFacadeAssets(reflection);
 // A material/cell accumulator gives street-detail LOD without thousands of scene nodes.
 type Bin={p:number[];uv:number[];facadeTiles:number[];material:T.Material;near:boolean;x:number;z:number;ranges:{id:number;start:number;count:number}[]};let buildingId:number|undefined;let facadeTile=0;
 const bins=new Map<string,Bin>(),chunks:{o:T.Object3D;x:number;z:number;near:boolean}[]=[];let dirty=false;
 const counts={buildings:0,facadeFaces:0,entrances:0,shopfronts:0,projectingSigns:0,verticalSigns:0,bridgeLightSegments:0,bridgeLightMetres:0,foundations:0,roofDetails:0,busShelters:0,bins:0,benches:0,lamps:0,planters:0,bridgeSegments:0,bridgeColumns:0,drains:0};
 const lampPlacements:StreetLampPlacement[]=[];
 const occupied=new Map<string,{x:number;z:number;r:number}[]>();
 function reserve(x:number,z:number,r:number){const cx=Math.floor(x/8),cz=Math.floor(z/8),span=Math.ceil((r+18)/8);for(let i=cx-span;i<=cx+span;i++)for(let j=cz-span;j<=cz+span;j++)for(const q of occupied.get(i+'_'+j)||[])if(Math.hypot(x-q.x,z-q.z)<r+q.r)return false;const key=cx+'_'+cz,list=occupied.get(key)||[];list.push({x,z,r});occupied.set(key,list);return true;}
 const buildingCells=new Map<string,Building[]>();
 function ingest(rows:Building[]){commercialPaving.ingest(rows);for(const b of rows){if(!inCentral(b.x,b.z))continue;for(const polygon of b.r){const ring=polygon[0];let minx=Infinity,minz=Infinity,maxx=-Infinity,maxz=-Infinity;for(const p of ring){minx=Math.min(minx,p[0]);maxx=Math.max(maxx,p[0]);minz=Math.min(minz,p[1]);maxz=Math.max(maxz,p[1]);}for(let x=Math.floor(minx/30);x<=Math.floor(maxx/30);x++)for(let z=Math.floor(minz/30);z<=Math.floor(maxz/30);z++){const key=x+'_'+z,list=buildingCells.get(key)||[];if(!list.includes(b))list.push(b);buildingCells.set(key,list);}}}}
 function blocked(x:number,z:number,y:number,except?:number){return (buildingCells.get(Math.floor(x/30)+'_'+Math.floor(z/30))||[]).some(b=>b.id!==except&&y>b.b-.25&&y<b.b+b.h&&b.r.some(p=>pointInRing(x,z,p[0])&&!p.slice(1).some(r=>pointInRing(x,z,r))));}
 function face(a:P,b:P,c:P,d:P,m:T.Material,near=false,uv=[0,0,1,1]){const x=(a[0]+c[0])*.5,z=(a[2]+c[2])*.5,cellSize=near?125:500,cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize),key=[m.uuid,cx,cz,near,buildingId===undefined?'context':'building'].join('/');let bin=bins.get(key);if(!bin){bin={p:[],uv:[],facadeTiles:[],material:m,near,x:(cx+.5)*cellSize,z:(cz+.5)*cellSize,ranges:[]};bins.set(key,bin);}if(buildingId!==undefined){const start=bin.p.length/3,last=bin.ranges[bin.ranges.length-1];if(last?.id===buildingId)last.count+=6;else bin.ranges.push({id:buildingId,start,count:6});}bin.p.push(...a,...b,...d,...b,...c,...d);if(m.userData.hkFacadeAtlas)for(let k=0;k<6;k++)bin.facadeTiles.push(facadeTile);const [u0,v0,u1,v1]=uv;bin.uv.push(u0,v0,u1,v0,u0,v1,u1,v0,u1,v1,u0,v1);dirty=true;}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,yaw=0,near=true){const co=Math.cos(yaw),si=Math.sin(yaw),p=(a:number,b:number,c:number):P=>[x+a*co+c*si,y+b,z-a*si+c*co],xx=w/2,yy=h/2,zz=d/2;face(p(-xx,-yy,zz),p(xx,-yy,zz),p(xx,yy,zz),p(-xx,yy,zz),m,near);face(p(xx,-yy,-zz),p(-xx,-yy,-zz),p(-xx,yy,-zz),p(xx,yy,-zz),m,near);face(p(-xx,-yy,-zz),p(-xx,-yy,zz),p(-xx,yy,zz),p(-xx,yy,-zz),m,near);face(p(xx,-yy,zz),p(xx,-yy,-zz),p(xx,yy,-zz),p(xx,yy,zz),m,near);face(p(-xx,yy,zz),p(xx,yy,zz),p(xx,yy,-zz),p(-xx,yy,-zz),m,near);face(p(-xx,-yy,-zz),p(xx,-yy,-zz),p(xx,-yy,zz),p(-xx,-yy,zz),m,near);}
 function beam(a:P,b:P,w:number,d:number,m:T.Material,near=false){const direction=new T.Vector3(...b).sub(new T.Vector3(...a)),length=direction.length();if(length<.001)return;const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()),center=new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5);const geo=new T.BoxGeometry(w,length,d);geo.applyQuaternion(q);geo.translate(center.x,center.y,center.z);const p=geo.getAttribute('position');for(let i=0;i<24;i+=4){const points=Array.from({length:4},(_,j)=>[p.getX(i+j),p.getY(i+j),p.getZ(i+j)] as P);face(points[0],points[2],points[3],points[1],m,near);}geo.dispose();}
 type Segment={a:number[];b:number[];width:number;name:string};const roads:Segment[]=[],roadCells=new Map<string,Segment[]>();
 for(const road of e.roads as (Environment['roads'][number]&{width?:number;name?:string})[])for(let i=1;i<road.p.length;i++){const a=road.p[i-1],b=road.p[i];if(!inCentral(a[0],a[2])&&!inCentral(b[0],b[2]))continue;const s={a,b,width:road.width||6,name:road.name||''};roads.push(s);for(let x=Math.floor((Math.min(a[0],b[0])-40)/40);x<=Math.floor((Math.max(a[0],b[0])+40)/40);x++)for(let z=Math.floor((Math.min(a[2],b[2])-40)/40);z<=Math.floor((Math.max(a[2],b[2])+40)/40);z++){const key=x+'_'+z,list=roadCells.get(key)||[];list.push(s);roadCells.set(key,list);}}
 function nearestRoad(x:number,z:number){let distance=Infinity,best:Segment|undefined;for(const r of roadCells.get(Math.floor(x/40)+'_'+Math.floor(z/40))||[]){const p=projection(x,z,r.a,r.b);if(p.d<distance){distance=p.d;best=r;}}return {road:best,distance};}
 function sidewalk(x:number,z:number){const r=nearestRoad(x,z);return r.road&&r.distance>r.road.width*.5+.25&&r.distance<r.road.width*.5+4.5&&!blocked(x,z,ground(x,z)+1)&&e.land.some(p=>pointInRing(x,z,p[0])&&!p.slice(1).some(h=>pointInRing(x,z,h)));}
 function styleFootprint(b:Building,geometry:T.BufferGeometry,polygonIndex:number){return decorateHKFootprint(b,geometry,(building,length,mid,normal)=>{const road=nearestRoad(mid[0]+normal[0],mid[1]+normal[1]),gy=ground(mid[0]+normal[0]*.3,mid[1]+normal[1]*.3)+.17;return hkFacadeLayout(building,length,ground(building.x,building.z),gy,inCentral(building.x,building.z)&&road.road?road.distance:Infinity);},polygonIndex);}
 function style(b:Building):'glass'|'stone'|'old'{return hkFacadeVariant(b).street?(b.h>45?'stone':'old'):'glass';}
 function addBuildings(rows:Building[]){
  for(const b of rows){if(!inCentral(b.x,b.z)||b.kind||b.modelled)continue;buildingId=b.id;counts.buildings++;const s=style(b),finish=hkFacadeVariant(b),m=facadeAssets.facadeMaterial,grade=ground(b.x,b.z),low=b.b-grade<8,top=b.b+b.h,floor=s==='glass'?3.8:3.3;let entryDone=false;
   for(const polygon of b.r)for(let ringIndex=0;ringIndex<polygon.length;ringIndex++){const source=polygon[ringIndex];if(source.length<3)continue;const r=source.length>1&&source[0][0]===source[source.length-1][0]&&source[0][1]===source[source.length-1][1]?source:source.concat([source[0]]),signed=r.reduce((n,p,i)=>{const q=r[(i+1)%r.length];return n+p[0]*q[1]-q[0]*p[1];},0)*(ringIndex===0?1:-1);for(let i=1;i<r.length;i++){
    const a=r[i-1],b2=r[i],len=Math.hypot(b2[0]-a[0],b2[1]-a[1]);if(len<.015)continue;const ux=(b2[0]-a[0])/len,uz=(b2[1]-a[1])/len,nx=(signed>0?uz:-uz),nz=(signed>0?-ux:ux),yaw=Math.atan2(nx,nz),midX=(a[0]+b2[0])/2,midZ=(a[1]+b2[1])/2;
    const at=(u:number,y:number,out=.035):P=>[a[0]+u*ux+nx*out,y,a[1]+u*uz+nz*out];
    if(blocked(midX+nx*.35,midZ+nz*.35,b.b+b.h*.65,b.id))continue;
    const road=nearestRoad(midX+nx,midZ+nz),gy=ground(midX+nx*.3,midZ+nz*.3)+.17;
    const relief=low&&b.h>=6&&len>=1.55&&!!road.road&&road.distance<=24&&gy>=b.b-5&&gy<=b.b+7;
    const floorOrigin=relief?Math.max(b.b+4.5,gy+3.7):b.b;
    const grid=metricFacadeGrid(len,b.b,top,floor,s==='glass'?2.8:3.1,floorOrigin);
    const bayCount=grid.columns,bay=grid.bay,reliefBottom=Math.max(b.b,gy),reliefTop=relief?Math.min(grid.fullTop,floorOrigin+4*floor):b.b;
    const wallFace=(bottom:number,ceiling:number,material:T.Material,solid=false,verticalUV?:[number,number])=>{
     if(ceiling-bottom<.005)return;facadeTile=finish.tile+(solid?16:0);
     const left=signed>0?len:0,right=signed>0?0:len;
     face(at(left,bottom),at(right,bottom),at(right,ceiling),at(left,ceiling),material,false,[0,verticalUV?.[0]??(bottom-floorOrigin)/(floor*4),len/(bay*2),verticalUV?.[1]??(ceiling-floorOrigin)/(floor*4)]);counts.facadeFaces++;
    };
    // One coordinate system drives texture bays, real aluminium frames and
    // nighttime windows. Never put the former wall-wide grid behind the relief.
    if(relief){
     wallFace(b.b,reliefBottom,m,true);
     wallFace(reliefBottom,Math.min(floorOrigin,reliefTop),facadeAssets.frameFillMaterial,false,[-.25,0]);
     wallFace(Math.max(reliefBottom,floorOrigin),reliefTop,facadeAssets.frameFillMaterial);
     wallFace(reliefTop,grid.fullTop,m,!grid.columns);
    }else wallFace(b.b,grid.fullTop,m,!grid.columns);
    wallFace(grid.fullTop,top,m,true);
    if(low){const pieces=Math.ceil(len/5);let skirt=false;for(let j=0;j<pieces;j++){const u=j*len/pieces,v=(j+1)*len/pieces,p=at(u,b.b),q=at(v,b.b),ya=ground(p[0],p[2])-.12,yb=ground(q[0],q[2])-.12;if(Math.min(ya,yb)<b.b){face([p[0],Math.min(ya,b.b),p[2]],[q[0],Math.min(yb,b.b),q[2]],q,p,concrete);skirt=true;}}if(skirt)counts.foundations++;}
    if(b.h>5){beam(at(0,top+.2,.06),at(len,top+.2,.06),.4,.24,stone,false);counts.roofDetails++;}
    // Relief is reserved for the lower floors visible during walking.
    if(!relief||!road.road)continue;
    // Facade mullions belong to the upper storeys. Determine their lower end
    // after placing the frontage, because shop floors follow sloping streets.
    let upperFrameBottom=floorOrigin;
    for(let y=floorOrigin;y<=reliefTop+.001;y+=floor)beam(at(0,y,.12),at(len,y,.12),.16,.32,s==='glass'?metal:stone,true);
    if(s==='old')for(let j=0;j<Math.min(bayCount,6);j++)for(let y=gy+5.6;y<Math.min(top-1,gy+16);y+=floor*2){const p=at((j+.6)*bay,y,.35);box(p[0],p[1],p[2],.72,.48,.55,stone,yaw);for(let k=0;k<4;k++){const q=at((j+.6)*bay,y-.16+k*.105,.64);box(q[0],q[1],q[2],.60,.023,.02,dark,yaw);}}
    // Shallow retail shells share two atlases. The surveyed footprint remains
    // intact: shelves, menus and shutters are painted inside each recessed bay.
    const roadPoint=projection(midX,midZ,road.road.a,road.road.b);
    const retailDistrict=inCentralBusiness(midX,midZ)||(midX<250&&midX> -2850&&midZ> -250&&midZ<1050);
    if(retailDistrict&&len>5.8&&road.distance<22&&(roadPoint.x-midX)*nx+(roadPoint.z-midZ)*nz>1){
     const bays=Math.min(16,Math.floor((len-.5)/4.6)),pitch=(len-.5)/Math.max(1,bays);let placed=0;
     const quad=(u:number,w:number,low:number,high:number,out:number,m:T.Material,uv:number[])=>{
      const left=u+(signed>0?1:-1)*w/2,right=u+(signed>0?-1:1)*w/2;
      face(at(left,low,out),at(right,low,out),at(right,high,out),at(left,high,out),m,true,uv);
     };
     for(let j=0;j<bays;j++){
      const u=.25+(j+.5)*pitch,w=Math.min(4.6,pitch-.18),edge=at(u,gy,.7),floorY=ground(edge[0],edge[2])+.17;
      const curb=nearestRoad(edge[0],edge[2]);
      if(!curb.road||curb.distance<curb.road.width*.5+.8||curb.distance>curb.road.width*.5+12||blocked(edge[0],edge[2],floorY+1.5,b.id)||Math.abs(floorY-gy)>1.8||floorY+4.2>top-.3)continue;
      const aGround=at(u-w/2,gy,.7),bGround=at(u+w/2,gy,.7);
      if(Math.abs(ground(aGround[0],aGround[2])-ground(bGround[0],bGround[2]))>.42)continue;
      const type=(Math.abs(b.id)*7+i*3+j*9)%HK_SHOP_CATALOG.length,signHeight=w/3.44;
      upperFrameBottom=Math.max(upperFrameBottom,floorY+3.12+signHeight+.04);
      quad(u,w-.16,floorY+.08,floorY+2.98,.13,shopsAtlas.frontMaterial,shopsAtlas.frontUV(type));
      // Actual jamb/soffit depth gives parallax without modelling every product.
      for(const v of [u-w/2,u+w/2]){const q=at(v,floorY+1.55,.32);box(...q,.12,3.1,.45,dark,yaw);}
      const canopy=at(u,floorY+3.04,.36);box(...canopy,w,.08,.64,dark,yaw);
      const backing=at(u,floorY+3.12+signHeight/2,.25);box(...backing,w+.06,signHeight+.06,.35,dark,yaw);
      quad(u,w,floorY+3.12,floorY+3.12+signHeight,.435,shopsAtlas.signMaterial,shopsAtlas.signUV(type));
      // Alternate projecting and vertical lightboxes above pedestrian headroom.
      if((j+Math.abs(b.id))%2===0&&top>floorY+7.7){
       const vertical=(j+Math.abs(b.id))%4===0,sw=vertical?.76:1.7,sh=vertical?2.45:.75;
       const su=u-w*.38,lo=Math.min(floorY+4.5+(j%3)*.47,top-sh-.25),out=.38,tip=out+sw;
       const center=at(su,lo+sh/2,(out+tip)/2);box(...center,sw,sh,.13,dark,yaw+Math.PI/2);
       for(const side of [-1,1]){const v=su+side*.071;
        const p0=at(v,lo,out+.025),p1=at(v,lo,tip-.025),p2=at(v,lo+sh,tip-.025),p3=at(v,lo+sh,out+.025);
        if(side*(signed>0?1:-1)>0)face(p0,p1,p2,p3,shopsAtlas.signMaterial,true,shopsAtlas.signUV(type,vertical));
        else face(p1,p0,p3,p2,shopsAtlas.signMaterial,true,shopsAtlas.signUV(type,vertical));
       }
       for(const yy of [lo+.12,lo+sh-.12])beam(at(su,yy,.02),at(su,yy,tip-.06),.035,.035,dark,true);
       counts.projectingSigns++;if(vertical)counts.verticalSigns++;
      }
      const paveA=at(Math.max(0,u-pitch/2),floorY,0),paveB=at(Math.min(len,u+pitch/2),floorY,0);
      commercialPaving.addFront({buildingId:b.id,a:[paveA[0],paveA[2]],b:[paveB[0],paveB[2]],outward:[nx,nz]});
      shopKinds.add(type);if(shopSamples.length<200)shopSamples.push({building:b.id,type,position:at(u,floorY,0),outward:[nx,nz]});placed++;counts.shopfronts++;
     }
     if(placed)entryDone=true;
    }
    if(!entryDone&&len>5&&road.distance<22&&sidewalk(midX+nx*1.25,midZ+nz*1.25)){
     const width=Math.min(5.6,len*.52),entry=at(len/2,gy+1.5,.13);box(entry[0],entry[1],entry[2],width,3,.28,dark,yaw);const door=at(len/2,gy+1.43,.29);box(door[0],door[1],door[2],width-.32,2.7,.055,glass,yaw);
     for(const u of [len/2-width/2,len/2,len/2+width/2]){const p=at(u,gy+1.5,.33);box(p[0],p[1],p[2],.09,3,.15,metal,yaw);}
     for(const u of [len/2-.17,len/2+.17]){const p=at(u,gy+1.23,.46);box(p[0],p[1],p[2],.045,.55,.08,metal,yaw);}
     const canopy=at(len/2,gy+3.3,.85);box(canopy[0],canopy[1],canopy[2],width+.8,.16,1.75,metal,yaw);const name=b.n||'商場入口';face(at(len/2-width/2,gy+3.5,.38),at(len/2+width/2,gy+3.5,.38),at(len/2+width/2,gy+4.05,.38),at(len/2-width/2,gy+4.05,.38),sign(name,b.en||'ARCADE'),true);
     // Low threshold conforms to local paving, never an elevated floating doorway.
     // Restrained street-level relief: canopy ribs, warm soffit, shop display and stone jambs.
     const soffit=at(len/2,gy+3.19,.85);box(...soffit,width*.72,.025,.22,warm,yaw);
     for(const u of [len/2-width/2-.18,len/2+width/2+.18]){const jamb=at(u,gy+1.5,.24);box(...jamb,.20,3,.36,s==='old'?stone:brass,yaw);}
     if(s==='old'){
      face(at(len/2-width/2-.2,gy+3.48,.40),at(len/2+width/2+.2,gy+3.48,.40),at(len/2+width/2+.2,gy+3.15,1.65),at(len/2-width/2-.2,gy+3.15,1.65),awning,true);
      for(let u=len/2-width/2;u<=len/2+width/2;u+=1.1)beam(at(u,gy+3.43,.42),at(u,gy+3.11,1.62),.025,.03,metal,true);
     }
     const step=at(len/2,gy+.025,.55);box(step[0],step[1],step[2],width+.2,.05,.85,stone,yaw);counts.entrances++;entryDone=true;
    }
    // Keep the shop's own perimeter jambs/door frame; never run a decorative
    // upper-facade bar through the independent ground-floor display or sign.
    if(reliefTop>upperFrameBottom+.001)for(let j=0;j<=bayCount;j++){const p=at(j*bay,(upperFrameBottom+reliefTop)/2,.11);box(p[0],p[1],p[2],.13,reliefTop-upperFrameBottom,.22,metal,yaw);}
   }}
  }
  buildingId=undefined;
 }
 function bench(x:number,z:number,yaw:number){const y=ground(x,z)+.15;for(const dx of [-.65,.65]){box(x+Math.cos(yaw)*dx,y+.22,z-Math.sin(yaw)*dx,.09,.44,.48,dark,yaw);}for(let k=0;k<5;k++){const dz=-.22+k*.105;box(x+Math.sin(yaw)*dz,y+.47,z+Math.cos(yaw)*dz,1.8,.065,.085,wood,yaw);}for(let k=0;k<3;k++){const dz=-.25;box(x+Math.sin(yaw)*dz,y+.69+k*.11,z+Math.cos(yaw)*dz,1.8,.09,.055,wood,yaw);}counts.benches++;}
 function bin(x:number,z:number,yaw:number){const y=ground(x,z)+.15;box(x,y+.48,z,.5,.94,.5,red,yaw);box(x,y+.9,z,.53,.10,.53,dark,yaw);box(x,y+.7,z+Math.cos(yaw)*.257,.29,.14,.025,dark,yaw);counts.bins++;}
 function lamp(x:number,z:number,yaw:number){const y=ground(x,z)+.15,dx=Math.sin(yaw),dz=Math.cos(yaw);box(x,y+3.2,z,.11,6.4,.11,dark,0,false);beam([x,y+6.25,z],[x+dx*1.7,y+6.5,z+dz*1.7],.08,.09,metal);box(x+dx*1.6,y+6.46,z+dz*1.6,.48,.12,1.05,metal,yaw,false);box(x+dx*1.6,y+6.39,z+dz*1.6,.37,.025,.88,white,yaw,false);lampPlacements.push({x:x+dx*1.6,y:y+6.372,z:z+dz*1.6,yaw,groundY:y});counts.lamps++;}
 function planter(x:number,z:number,yaw:number){const y=ground(x,z)+.15;box(x,y+.29,z,1.9,.58,.72,concrete,yaw);box(x,y+.59,z,1.7,.04,.55,soil,yaw);for(let i=0;i<5;i++){const d=-.7+i*.35;box(x+Math.cos(yaw)*d,y+.78,z-Math.sin(yaw)*d,.32,.38,.46,leaf,yaw);}counts.planters++;}
 function shelter(x:number,z:number,yaw:number,name:string){const y=ground(x,z)+.15,at=(u:number,h:number,v:number):P=>{const k=name==='遮打花園'?.64:1;return[x+u*k*Math.cos(yaw)+v*Math.sin(yaw),y+h,z-u*k*Math.sin(yaw)+v*Math.cos(yaw)];};for(const dx of [-2.65,2.65]){const p=at(dx,1.45,-.65);box(...p,.09,2.9,.09,metal,yaw);}const top=at(0,2.9,0);box(...top,name==='遮打花園'?3.95:6.1,.14,name==='遮打花園'?1.5:1.9,metal,yaw);const back=at(0,1.7,-.69);box(...back,name==='遮打花園'?3.7:5.8,1.65,.04,glass,yaw);face(at(-2.7,2.41,-.65),at(2.7,2.41,-.65),at(2.7,2.75,-.65),at(-2.7,2.75,-.65),sign(name||'巴士站','BUS STOP'),true);const p=at(0,.0,-.25);bench(p[0],p[2],yaw);const board=at(2.35,1.65,-.6);box(...board,.5,.8,.06,white,yaw);counts.busShelters++;}
 function bocBusShelters(){
  const x=296.583,z=657.277,yaw=-.7044,y=ground(x,z)+.15,co=Math.cos(yaw),si=Math.sin(yaw);
  const at=(u:number,h:number,v=0):P=>[x+u*co+v*si,y+h,z-u*si+v*co];
  const part=(u:number,h:number,v:number,w:number,ht:number,d:number,m:T.Material)=>box(...at(u,h,v),w,ht,d,m,yaw,false);
  const satin=mat('BOC_bus_stop_satin_stainless',0x939b98,.38,.72),panel=mat('BOC_bus_canopy_translucent_panel',0xb7b5a5,.64,.25);
  reserve(x,z,14);
  function poster(index:number){
   const m=mat('BOC_bus_advertising_lightbox_'+index,0xffffff,.48);
   if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=576;const c=canvas.getContext('2d')!;
    const palettes=[['#263957','#899daa'],['#40513b','#a2b487'],['#785c51','#c3bbaa'],['#375f64','#a9c5c0']];const [a,b]=palettes[index%4];
    const g=c.createLinearGradient(0,0,384,576);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,384,576);
    c.fillStyle='#d3d3b8';c.beginPath();c.arc(280,150,65,0,7);c.fill();for(let i=0;i<13;i++){c.fillStyle=i%2?'#20393c':'#536a67';c.fillRect(i*32,260-(i*37%120),26,200+(i*37%120));}
    c.fillStyle='#f0eee2';c.font='bold 43px sans-serif';c.fillText(['城市印象','綠意生活','漫遊香港','海港時光'][index%4],20,490);c.font='20px sans-serif';c.fillText('HONG KONG · CENTRAL',20,532);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;m.map=t;m.emissiveMap=t;m.emissive.set(0xffffff);m.emissiveIntensity=.18;textures.push(t);
   }return m;
  }
  // Two independent shallow cantilever canopies, as in the supplied roadside photo.
  for(const [center,width] of [[-4.2,5.8],[3.5,8.0]]){
   const left=center-width/2,right=center+width/2;
   for(let u=left+.2;u<right;u+=2.6){
    part(u,1.45,-.62,.085,2.9,.085,satin);
    beam(at(u,2.55,-.62),at(u,3.07,1.14),.055,.055,satin);
    beam(at(u,2.95,-.96),at(u,3.07,1.14),.075,.065,satin);
   }
   face(at(left,2.95,-1.04),at(right,2.95,-1.04),at(right,3.08,1.2),at(left,3.08,1.2),panel);
   beam(at(left,3.08,1.2),at(right,3.08,1.2),.15,.12,satin);
   beam(at(left,2.95,-1.04),at(right,2.95,-1.04),.12,.12,satin);
   for(let u=left;u<=right+.01;u+=width/4)beam(at(u,2.95,-1.04),at(u,3.08,1.2),.05,.065,satin);
   for(let i=0;i<(width>7?3:2);i++){
    const u=left+1.15+i*1.72;part(u,1.52,-.68,1.58,2.12,.13,satin);part(u,1.53,-.595,1.42,1.93,.035,poster(i+(width>7?1:0)));
    // A second face keeps the lightbox legible from both sides of the island.
    part(u,1.53,-.77,1.42,1.93,.025,poster(i));
   }
   part(right-.48,1.28,-.69,.68,1.94,.22,satin);part(right-.48,1.84,-.565,.43,.26,.022,dark);
   part(center,.47,.28,width-1.1,.065,.34,satin);for(const u of [left+.8,right-.8])part(u,.24,.28,.07,.48,.26,satin);
   counts.busShelters++;
  }
  for(let i=0;i<5;i++){
   const u=8.5+i*.55;part(u,1.8,.52,.045,3.6,.045,satin);part(u,3.31,.52,.42,.59,.09,yellow);part(u,3.33,.578,.34,.16,.016,white);
   part(u,1.98,.52,.37,.9,.07,i%2?red:yellow);part(u,2,.565,.28,.71,.015,white);
   for(let k=0;k<6;k++)part(u,1.73+k*.09,.578,.22,.016,.012,dark);
  }
 }

 function furniture(){
  // Place signs/shelters near existing stop references; skip narrow or occupied pavements.
  bocBusShelters();
  for(const stop of street.stops){const [x,,z,yaw]=stop;
   if(Math.hypot(x-139,z-581)<14){reserve(x,z,8);shelter(x,z,yaw,'遮打花園');continue;}
if(Math.hypot(x-296.583,z-657.277)<8)continue;if(!inCentral(x,z))continue;const valid=sidewalk(x,z);if(valid&&reserve(x,z,18)){const clear=[-2.8,0,2.8].every(d=>sidewalk(x+d*Math.cos(yaw),z-d*Math.sin(yaw)));if(clear)shelter(x,z,yaw,'巴士站');}}
  let index=0;
  for(const route of activity.walks){let dist=0;for(let i=1;i<route.p.length;i++){const a=route.p[i-1],b=route.p[i],p=projection(a[0],a[2],a,b);dist+=p.length;if(dist<19)continue;dist=0;const x=b[0],z=b[2];if(!inCentral(x,z))continue;const near=nearestRoad(x,z);if(!near.road)continue;const hit=projection(x,z,near.road.a,near.road.b),dx=(x-hit.x)/(hit.d||1),dz=(z-hit.z)/(hit.d||1),yaw=Math.atan2(-dx,-dz),fx=x+dx*.7,fz=z+dz*.7;
   if(!sidewalk(fx,fz)||!reserve(fx,fz,2.8))continue;if(Math.abs(ground(fx+1,fz)-ground(fx-1,fz))>.35)continue;
   if(index%4===0)bench(fx,fz,yaw);else if(index%4===1)bin(fx,fz,yaw);else if(index%4===2)lamp(fx,fz,yaw);else planter(fx,fz,yaw);index++;
   const drainX=x-dx*.32,drainZ=z-dz*.32,gy=ground(drainX,drainZ)+.173;box(drainX,gy,drainZ,.38,.018,.65,dark,yaw);for(let j=0;j<5;j++){const off=-.24+j*.12;box(drainX+Math.sin(yaw)*off,gy+.012,drainZ+Math.cos(yaw)*off,.36,.016,.02,metal,yaw);}counts.drains++;
  }}
  // Furniture used to supply only one lamp in every four stops, often leaving
  // entire Central blocks dark. Sample the actual walking strips at regular
  // distances, then validate the kerb and terrain before adding a fixture.
  // Existing lamps and all existing benches/bins/shelters are retained.
  const lampCells=new Map<string,{x:number;z:number}[]>(),cellSize=28;
  const indexLamp=(x:number,z:number)=>{const key=Math.floor(x/cellSize)+'/'+Math.floor(z/cellSize),list=lampCells.get(key)||[];list.push({x,z});lampCells.set(key,list);};
  for(const p of lampPlacements)indexLamp(p.x-Math.sin(p.yaw)*1.6,p.z-Math.cos(p.yaw)*1.6);
  const closeLamp=(x:number,z:number)=>{const cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize);for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)for(const p of lampCells.get(i+'/'+j)||[])if(Math.hypot(x-p.x,z-p.z)<24)return true;return false;};
  const overheadCells=new Map<string,{a:number[];b:number[];width:number}[]>(),treeCells=new Map<string,number[][]>();
  for(const tree of street.trees){const key=Math.floor(tree[0]/cellSize)+'/'+Math.floor(tree[2]/cellSize),list=treeCells.get(key)||[];list.push(tree.slice(0,3) as number[]);treeCells.set(key,list);}
  for(const bridge of data.bridges)for(let i=1;i<bridge.p.length;i++){
   const a=bridge.p[i-1],b=bridge.p[i];if(!inCentralBusiness(a[0],a[2])&&!inCentralBusiness(b[0],b[2]))continue;
   const pad=bridge.width/2+2,segment={a,b,width:bridge.width};
   for(let x=Math.floor((Math.min(a[0],b[0])-pad)/cellSize);x<=Math.floor((Math.max(a[0],b[0])+pad)/cellSize);x++)for(let z=Math.floor((Math.min(a[2],b[2])-pad)/cellSize);z<=Math.floor((Math.max(a[2],b[2])+pad)/cellSize);z++){const key=x+'/'+z,list=overheadCells.get(key)||[];list.push(segment);overheadCells.set(key,list);}
  }
  const poleClear=(x:number,z:number,nx:number,nz:number)=>{
   const cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize);
   for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)for(const tree of treeCells.get(i+'/'+j)||[])if(Math.hypot(x-tree[0],z-tree[2])<1.6)return false;
   const y=ground(x,z);
   for(const [px,pz] of [[x,z],[x-nx*1.6,z-nz*1.6]])for(const s of overheadCells.get(Math.floor(px/cellSize)+'/'+Math.floor(pz/cellSize))||[]){const p=projection(px,pz,s.a,s.b),deck=T.MathUtils.lerp(s.a[1],s.b[1],p.t);if(p.d<s.width/2+.35&&deck>y+.25&&deck<y+7)return false;}
   return true;
  };
  for(const route of activity.walks){let next=14;for(let i=1;i<route.p.length;i++){
   const a=route.p[i-1],b=route.p[i],length=Math.hypot(b[0]-a[0],b[2]-a[2]);if(length<.001)continue;
   for(;next<=length;next+=28){
    const t=next/length,x=T.MathUtils.lerp(a[0],b[0],t),z=T.MathUtils.lerp(a[2],b[2],t);
    if(!inCentralBusiness(x,z)||Math.abs(T.MathUtils.lerp(a[1],b[1],t)-ground(x,z))>1.8)continue;
    const near=nearestRoad(x,z);if(!near.road)continue;
    const hit=projection(x,z,near.road.a,near.road.b),dx=(x-hit.x)/(hit.d||1),dz=(z-hit.z)/(hit.d||1),fx=x+dx*.7,fz=z+dz*.7;
    if(closeLamp(fx,fz)||!sidewalk(fx,fz)||Math.abs(ground(fx+1,fz)-ground(fx-1,fz))>.35||Math.abs(ground(fx,fz+1)-ground(fx,fz-1))>.35)continue;
    if(!poleClear(fx,fz,dx,dz)||!reserve(fx,fz,.65))continue;
    lamp(fx,fz,Math.atan2(-dx,-dz));indexLamp(fx,fz);
   }
   next-=length;
  }}
  // The activity walks are a sparse pedestrian itinerary, not a complete street
  // survey: they omit the Henderson / BOC frontage entirely. Fill these gaps
  // from validated road-edge pavements, keeping the same 24 m fixture spacing.
  for(const road of e.roads as (Environment['roads'][number]&{width?:number})[]){
   if(!road.p.some(p=>inCentralBusiness(p[0],p[2])))continue;
   let next=10;
   for(let i=1;i<road.p.length;i++){
    const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.001)continue;
    for(;next<=length;next+=28){
     const t=next/length,x=a[0]+dx*t,z=a[2]+dz*t,roadY=T.MathUtils.lerp(a[1],b[1],t);
     if(!inCentralBusiness(x,z)||Math.abs(roadY-ground(x,z))>1.8)continue;
     for(const side of [-1,1]){
      const nx=-dz/length*side,nz=dx/length*side,offset=(road.width||6)/2+1.45,fx=x+nx*offset,fz=z+nz*offset;
      if(closeLamp(fx,fz)||!sidewalk(fx,fz)||Math.abs(ground(fx,fz)-roadY)>1.8)continue;
      if(Math.abs(ground(fx+1,fz)-ground(fx-1,fz))>.35||Math.abs(ground(fx,fz+1)-ground(fx,fz-1))>.35||!poleClear(fx,fz,nx,nz)||!reserve(fx,fz,.65))continue;
      lamp(fx,fz,Math.atan2(-nx,-nz));indexLamp(fx,fz);
     }
    }
    next-=length;
   }
  }
 }
 const supports:{x:number;z:number;lo:number;hi:number;r:number}[]=[];
 const bridgeSupportCells=new Map<string,typeof supports>();
 function indexBridgeSupports(){
  bridgeSupportCells.clear();
  for(const support of supports){
   // Register the complete collision circle, including the existing .28 m clearance.
   const reach=support.r+.28;
   for(let x=Math.floor((support.x-reach)/20);x<=Math.floor((support.x+reach)/20);x++)
    for(let z=Math.floor((support.z-reach)/20);z<=Math.floor((support.z+reach)/20);z++){
     const key=x+'_'+z,list=bridgeSupportCells.get(key)||[];
     list.push(support);bridgeSupportCells.set(key,list);
    }
  }
 }
 const bridgeSegments:{bridge:Bridge;a:number[];b:number[]}[]=[],bridgeCells=new Map<string,typeof bridgeSegments>();
 const bridgeDeck=mat('Bridge_surface_deck',0xb4b6b1,.91),bridgeRoad=mat('Bridge_surface_asphalt',0x454b4e,.94),bridgeCanopy=mat('Bridge_surface_canopy',0xb9c3c6,.38,.4);
 const bridgeLight=mat('Central_bridge_warm_white_LED',0xffecd1,.62);
 bridgeLight.emissive.set(0xffdfad);bridgeLight.emissiveIntensity=.02;bridgeLight.userData.nightLighting=false;
 let nightFactor=0;
 function updateNight(value:number){nightFactor=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;bridgeLight.emissiveIntensity=.02+nightFactor*2.1;shopsAtlas.updateNight(nightFactor);}
 const murrayFascia=mat('Murray_covered_bridge_fascia',0x737977,.86);
 const linkFrame=mat('Chater_link_bronze_louvres',0x514c40,.4,.65),linkGlass=mat('Chater_link_reflective_glass',0x72939a,.16,.72),linkCladding=mat('Chater_link_silver_cladding',0xbec9cb,.23,.82),linkPanelJoint=mat('Chater_link_metal_panel_seam',0x36474d,.35,.7);
 // Match the Henderson art stair's satin silver and its environment response.
 // Keep the cladding closed behind the narrow, inset-looking panel joints.
 linkCladding.envMapIntensity=1;linkPanelJoint.envMapIntensity=1;
 const claddingJointPoints=new Set<string>();
 // Enclosures follow the same shared boundary as decks, including the trimmed
 // junction landings. Offsetting each segment independently leaves corner gaps.
 function enclosedSide(a:P,b:P){
  const lift=(p:P,h:number):P=>[p[0],p[1]+h,p[2]];
  face(lift(a,.18),lift(b,.18),lift(b,2.68),lift(a,2.68),linkGlass);
  face(lift(a,-.48),lift(b,-.48),lift(b,.18),lift(a,.18),linkCladding);
  face(lift(a,2.68),lift(b,2.68),lift(b,3.05),lift(a,3.05),linkCladding);
  for(const h of [.32,.5,.68,1,1.35,1.7,2.05,2.38,2.55])beam(lift(a,h),lift(b,h),.075,.055,linkFrame);
  const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/3.8));
  for(let i=0;i<=count;i++){const p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/count)) as P;beam(lift(p,.18),lift(p,2.72),.09,.09,linkCladding);}
  const panels=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/1.8));
  for(let i=0;i<=panels;i++){
   const p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/panels)) as P,key=p.map(v=>Math.round(v*1000)).join('/');
   if(claddingJointPoints.has(key))continue;claddingJointPoints.add(key);
   // A 16 mm dark joint penetrates the skin by 8 mm: no open slot or
   // coplanar decal, and no projection into the pedestrian passage.
   beam(lift(p,-.478),lift(p,.178),.016,.016,linkPanelJoint);
   beam(lift(p,2.682),lift(p,3.048),.016,.016,linkPanelJoint);
  }
 }
 const glassRail=new T.MeshPhysicalMaterial({name:'Bridge_glass_balustrade',color:0xb4d8df,metalness:.08,roughness:.12,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide,clearcoat:1,envMap:reflection,envMapIntensity:.8});materials.push(glassRail);
 type FloorTriangle={a:P;b:P;c:P;kind:Bridge['kind']};
 const floorCells=new Map<string,FloorTriangle[]>(),rampCeilingCells=new Map<string,FloorTriangle[]>(),guardCells=new Map<string,{a:P;b:P;height:number}[]>();
 function cellsFor(points:P[],pad:number,add:(key:string)=>void){const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);for(let x=Math.floor((Math.min(...xs)-pad)/20);x<=Math.floor((Math.max(...xs)+pad)/20);x++)for(let z=Math.floor((Math.min(...zs)-pad)/20);z<=Math.floor((Math.max(...zs)+pad)/20);z++)add(x+'_'+z);}
 function floorTriangle(a:P,b:P,c:P,kind:Bridge['kind'],rampCeiling=false){const item={a,b,c,kind};cellsFor([a,b,c],0,key=>{floorCells.set(key,[...(floorCells.get(key)||[]),item]);if(rampCeiling)rampCeilingCells.set(key,[...(rampCeilingCells.get(key)||[]),item]);});}
 let stairGuardClip=(a:P,b:P):[P,P][]=>[[a,b]];
 let hendersonGuardClip=(a:P,b:P):[P,P][]=>[[a,b]];
 const flyoverWalls=createFlyoverWalls();
 let flyoverGuardClip=(a:P,b:P):[P,P][]=>[[a,b]];
 function guard(start:P,end:P,foot:boolean,picket=false,collisionOnly=false){
  let spans:[P,P][]=picket?stairGuardClip(start,end):foot?[[start,end]]:flyoverGuardClip(start,end);
  if(foot)spans=spans.flatMap(([a,b])=>hendersonGuardClip(a,b));
  if(foot)spans=spans.flatMap(([a,b])=>clipMurrayStairGuard(a,b));
  // Clear the stair portal through the existing bridge's side rail, including collision.
  if(foot&&!picket&&Math.hypot(start[0]-322,start[2]-669.21558)<10){
   const n=Math.max(1,Math.ceil(Math.hypot(end[0]-start[0],end[2]-start[2])/.12)),at=(t:number)=>start.map((v,i)=>v+(end[i]-v)*t) as P;spans=[];let begin:number|undefined;
   for(let i=0;i<n;i++){const q=at((i+.5)/n),dx=q[0]-322,dz=q[2]-669.21558,u=dx*(-.668)+dz*(-.744),v=dx*.744-dz*.668;
    const opening=u>-.2&&u<3&&Math.abs(v)<1.2&&Math.abs(q[1]-13.592)<.4;
    if(!opening&&begin===undefined)begin=i/n;if(opening&&begin!==undefined){spans.push([at(begin),at(i/n)]);begin=undefined;}
   }if(begin!==undefined)spans.push([at(begin),end]);
  }
  if(foot&&!picket&&Math.hypot(start[0]-240.5,start[2]-606.04)<12){
   const clipped:[P,P][]=[];
   for(const [a,b] of spans){const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.1));let begin:number|undefined;const at=(t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as P;
    for(let i=0;i<n;i++){const p=at((i+.5)/n),open=Math.abs(p[1]-11.636)<.35&&Math.abs(p[0]-240.5)<1.25&&p[2]>600.6&&p[2]<606.1;if(!open&&begin===undefined)begin=i/n;if(open&&begin!==undefined){clipped.push([at(begin),at(i/n)]);begin=undefined;}}
    if(begin!==undefined)clipped.push([at(begin),b]);
   }spans=clipped;
  }
  for(const [a,b] of spans){
  const lift=(p:P,y:number):P=>[p[0],p[1]+y,p[2]];
  if(!foot)flyoverWalls.add(a,b);
  const item={a,b,height:foot?(picket?1.1:1.3):.92};cellsFor([a,b],.5,key=>guardCells.set(key,[...(guardCells.get(key)||[]),item]));
  // Two thin strips sit on both exposed faces of the fascia, just below the
  // deck. Existing perimeter clipping also trims lights at ramp junctions.
  // A single shared emissive material adds no lamps or shadow-render passes.
  if(!picket){
   const len=Math.hypot(b[0]-a[0],b[2]-a[2]);
   if(len>.01){const nx=(b[2]-a[2])/len,nz=-(b[0]-a[0])/len;
    for(const side of [-1,1]){
     const aa:P=[a[0]+nx*.035*side,a[1]-.20,a[2]+nz*.035*side],bb:P=[b[0]+nx*.035*side,b[1]-.20,b[2]+nz*.035*side];
     face(aa,bb,[bb[0],bb[1]+.11,bb[2]],[aa[0],aa[1]+.11,aa[2]],bridgeLight);
    }
    counts.bridgeLightSegments++;counts.bridgeLightMetres+=len;
   }
  }
  if(collisionOnly)continue;
  if(foot&&picket){beam(lift(a,1.1),lift(b,1.1),.065,.065,metal);beam(lift(a,.12),lift(b,.12),.06,.06,metal);const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.15));for(let i=0;i<=n;i++){const p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/n)) as P;beam(lift(p,.12),lift(p,1.1),.027,.027,metal);}}
  else if(foot){face(lift(a,.12),lift(b,.12),lift(b,1.3),lift(a,1.3),glassRail);beam(lift(a,.10),lift(b,.10),.09,.09,metal);beam(lift(a,1.3),lift(b,1.3),.055,.065,metal);for(const p of [a,b])beam(lift(p,.1),lift(p,1.3),.045,.045,metal,true);}
  else{beam(lift(a,.45),lift(b,.45),.62,.28,concrete);beam(lift(a,.87),lift(b,.87),.08,.09,metal);}
 }}
 function bridgeStructure(){
  // Photo-based Garden Road bridge access: glazed upper enclosure, open ground
  // portal and real stepped flights. Internal circulation is estimated from the photo.
  // Align the pavilion with the main flight and leave its upper return open.
  const ga:P=[197.85,5.764,628.582],gb:P=[190.667,9.72,634.63],glen=Math.hypot(gb[0]-ga[0],gb[2]-ga[2]),gx=(gb[0]-ga[0])/glen,gz=(gb[2]-ga[2])/glen;
  const gat=(u:number,h:number,v:number):P=>[ga[0]+gx*u+gz*v,h,ga[2]+gz*u-gx*v],top=14.54,bottom=8.88;
  const pg=new T.MeshPhysicalMaterial({name:'Garden_Road_blue_glass_enclosure',color:0x7f9fae,metalness:.35,roughness:.14,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide,envMap:reflection,envMapIntensity:1,clearcoat:.85});materials.push(pg);
  const steel=mat('Garden_Road_satin_metal_cladding',0xc3c9ca,.32,.7),charcoal=mat('Garden_Road_horizontal_frame',0x29363b,.4,.6);
  for(const side of [-1,1]){
   // The 3.6 m upper return crosses the + side near u=glen. End all
   // side members before its full width, with clearance for the end post.
   // The open rear end completes the outlet; the roof keeps its original span.
   const sideEnd=side===1?glen-(3.6/2+.7):glen+1;
   for(const u of [-1,sideEnd])beam(gat(u,5.76,side*2.85),gat(u,top+.3,side*2.85),.38,.46,steel);
   for(let h=bottom;h<top;h+=1.08){const end=Math.min(top,h+1.04);face(gat(-1,h,side*2.82),gat(sideEnd,h,side*2.82),gat(sideEnd,end,side*2.82),gat(-1,end,side*2.82),pg);beam(gat(-1,h,side*2.95),gat(sideEnd,h,side*2.95),.09,.13,charcoal);}
   for(let u=1;u<sideEnd-.3;u+=2.5)beam(gat(u,bottom,side*2.83),gat(u,top,side*2.83),.055,.06,steel);
   beam(gat(-1,bottom-.15,side*2.85),gat(sideEnd,bottom-.15,side*2.85),.22,.38,steel);
   if(side===1)beam(gat(sideEnd,top+.05,2.85),gat(glen+1,top+.05,2.85),.18,.22,steel);
  }
  for(let u=-1;u<glen+1;u+=2.5){const end=Math.min(glen+1,u+2.46);face(gat(u,top,-2.85),gat(end,top,-2.85),gat(end,top,2.85),gat(u,top,2.85),pg);beam(gat(u,top+.05,-3),gat(u,top+.05,3),.13,.16,charcoal);}
  for(const u of [-1,glen+1])beam(gat(u,top,-2.9),gat(u,top,2.9),.23,.24,steel);

  // The half-turn platform rests on a concrete blade between the two flights.
  if(data.bridges.some(b=>b.source.referenceStair)){
   const x=322-.668*10.6+.744*1.4,z=669.21558-.744*10.6-.668*1.4,lo=ground(x,z),hi=9.11;
   box(x,(lo+hi)/2,z,1.65,Math.max(.1,hi-lo),.34,concrete,Math.atan2(.744,-.668),false);
  }
  // Replace the flat loop at the south-side bridge landing with the photographed helix.
  const spiral=bocSpiralStair(ground),spiralTop=spiral.top,steps=spiral.steps,low=spiral.bottom[1],halfWidth=spiral.halfWidth;
  const stairMat=mat('Photo_spiral_dark_concrete',0x626967,.88),stairWhite=mat('Photo_spiral_white_soffit',0xe6e7e3,.66),railMat=mat('Photo_spiral_silver_handrails',0xd0d7d9,.3,.72);
  const point=spiral.point;
  for(let i=0;i<steps;i++){
   const t=i/steps,u=(i+1)/steps,dy=(spiralTop[1]-low)/steps;
   const a=point(t,-halfWidth),b=point(t,halfWidth),c=point(u,halfWidth),d=point(u,-halfWidth);
   floorTriangle(a,b,d,'footbridge');floorTriangle(b,c,d,'footbridge');
   face(point(t,-halfWidth,dy),point(t,halfWidth,dy),c,d,stairMat);face(a,b,point(t,halfWidth,dy),point(t,-halfWidth,dy),stairMat);
   face(point(t,-halfWidth,-.28),point(u,-halfWidth,-.28),point(u,halfWidth,-.28),point(t,halfWidth,-.28),stairWhite);
   for(const side of [-1,1]){
    const x=point(t,side*halfWidth),z=point(u,side*halfWidth);face(point(t,side*halfWidth,-.28),point(u,side*halfWidth,-.28),z,x,stairWhite);
    const rail={a:x,b:z,height:1.1};cellsFor([x,z],.5,key=>guardCells.set(key,[...(guardCells.get(key)||[]),rail]));
    face(point(t,side*halfWidth,.07),point(u,side*halfWidth,.07),point(u,side*halfWidth,1.08),point(t,side*halfWidth,1.08),glassRail);
    beam(point(t,side*halfWidth,1.1),point(u,side*halfWidth,1.1),.04,.04,railMat);
    if(i%3===0)beam(point(t,side*halfWidth,.04),point(t,side*halfWidth,.18),.07,.065,railMat);
   }
  }
  // The final tangent approaches the deck at right angles, followed by a level landing.
  const la:P=[spiralTop[0]-halfWidth,spiralTop[1],spiralTop[2]],lb:P=[spiralTop[0]+halfWidth,spiralTop[1],spiralTop[2]],lc:P=[lb[0],lb[1],606.04],ld:P=[la[0],la[1],606.04];
  floorTriangle(la,lb,ld,'footbridge');floorTriangle(lb,lc,ld,'footbridge');face(la,lb,lc,ld,stairMat);
  face([la[0],la[1]-.28,la[2]],[ld[0],ld[1]-.28,ld[2]],[lc[0],lc[1]-.28,lc[2]],[lb[0],lb[1]-.28,lb[2]],stairWhite);
  for(const x of [la[0],lb[0]]){face([x,spiralTop[1]+.07,600.8],[x,spiralTop[1]+.07,603.9],[x,spiralTop[1]+1.08,603.9],[x,spiralTop[1]+1.08,600.8],glassRail);beam([x,spiralTop[1]+1.1,600.8],[x,spiralTop[1]+1.1,603.9],.04,.04,railMat);const a:P=[x,spiralTop[1],600.8],b:P=[x,spiralTop[1],603.9],rail={a,b,height:1.1};cellsFor([a,b],.5,key=>guardCells.set(key,[...(guardCells.get(key)||[]),rail]));}
  const spiralBridges=data.bridges.filter(b=>!(b.source.subclass==='steps'&&b.p.some(p=>Math.hypot(p[0]-235.424,p[2]-604.39)<.1)));
  const layout=bridgeLayout(spiralBridges);flyoverGuardClip=bocForkGuardClip(layout);stairGuardClip=bocForkGuardClip(layout,"footbridge",[322,669.21558]);
  if(spiralBridges.some(b=>b.source.hendersonCivicLink))hendersonGuardClip=bocForkGuardClip(layout,'footbridge',[339.306,573.601]);
  // bridgeLayout owns the shared sections used by drawing, drive surfaces and
  // perimeter clipping, including where two separately stored ramps meet.
  const stations=new Map<Bridge,number>();
  for(const edge of layout.edges){const bridge=edge.bridge,a=edge.start.center,b=edge.end.center,dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length,w=bridge.width/2,foot=bridge.kind==='footbridge',steps=bridge.source.subclass==='steps',murray=Boolean(bridge.source.photoMurray);if(length<.01)continue;
   const station=stations.get(bridge)??0,fullLength=Math.hypot(edge.b.p[0]-edge.a.p[0],edge.b.p[2]-edge.a.p[2]);stations.set(bridge,station+fullLength);
   const na=[(edge.start.right[0]-edge.start.left[0])/bridge.width,(edge.start.right[2]-edge.start.left[2])/bridge.width,(edge.start.right[1]-edge.start.left[1])/bridge.width],nb=[(edge.end.left[0]-edge.end.right[0])/bridge.width,(edge.end.left[2]-edge.end.right[2])/bridge.width,(edge.end.left[1]-edge.end.right[1])/bridge.width];
   const count=bridge.source.referenceStair?1:Math.max(1,Math.ceil(length/4)),at=(p:number[],off:number,dy=0):P=>{const t=na&&nb?T.MathUtils.clamp(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(length*length),0,1):0,vx=na&&nb?T.MathUtils.lerp(na[0],nb[0],t):nx,vz=na&&nb?T.MathUtils.lerp(na[1],nb[1],t):nz;return[p[0]+vx*off,p[1]+dy+T.MathUtils.lerp(na[2],nb[2],t)*off,p[2]+vz*off];};
   for(let j=0;j<count;j++){const aa=a.map((v,k)=>T.MathUtils.lerp(v,b[k],j/count)) as P,bb=a.map((v,k)=>T.MathUtils.lerp(v,b[k],(j+1)/count)) as P,mx=(aa[0]+bb[0])/2,mz=(aa[2]+bb[2])/2;
    const spaced=(interval:number)=>Math.floor((station+j/count*fullLength)/interval)!==Math.floor((station+(j+1)/count*fullLength)/interval);
    const corners=[at(aa,-w),at(aa,w),at(bb,w),at(bb,-w)];floorTriangle(corners[0],corners[1],corners[3],bridge.kind,Boolean(bridge.source.fenwickGraded||bridge.source.gardenRoadExtended||bridge.source.bocLippoRefined||bridge.source.hendersonCivicClearance));floorTriangle(corners[1],corners[2],corners[3],bridge.kind,Boolean(bridge.source.fenwickGraded||bridge.source.gardenRoadExtended||bridge.source.bocLippoRefined||bridge.source.hendersonCivicClearance));
    const item={bridge,a:aa,b:bb};bridgeSegments.push(item);cellsFor(corners,0,key=>bridgeCells.set(key,[...(bridgeCells.get(key)||[]),item]));
    if(!steps)face(...corners as [P,P,P,P],foot?bridgeDeck:bridgeRoad);
    else{const n=Number(bridge.source.stepCount)||Math.max(1,Math.ceil(Math.abs(bb[1]-aa[1])/.16));for(let k=0;k<n;k++){const p0=aa.map((v,i)=>T.MathUtils.lerp(v,bb[i],k/n)) as P,p1=aa.map((v,i)=>T.MathUtils.lerp(v,bb[i],(k+1)/n)) as P,lo=Math.min(p0[1],p1[1]),hi=Math.max(p0[1],p1[1]);const low=p0[1]<p1[1]?p0:p1;face(at(p0,-w,hi-p0[1]),at(p0,w,hi-p0[1]),at(p1,w,hi-p1[1]),at(p1,-w,hi-p1[1]),bridgeDeck);if(hi-lo>.001)face(at(low,-w,lo-low[1]),at(low,w,lo-low[1]),at(low,w,hi-low[1]),at(low,-w,hi-low[1]),bridgeDeck);}}
    face(at(aa,-w,-.45),at(bb,-w,-.45),at(bb,w,-.45),at(aa,w,-.45),concrete);
    for(const side of [-1,1]){const x=at(aa,side*w),y=at(bb,side*w);if(!bridge.source.photoEnclosed)face(at(aa,side*w,-.45),at(bb,side*w,-.45),y,x,concrete);guard(x,y,foot,Boolean(bridge.source.referenceStair)||murray,Boolean(bridge.source.photoEnclosed));}
    if(foot&&!bridge.source.photoEnclosed&&(murray||!steps&&!bridge.source.openStair)){face(at(aa,-w-.08,2.85),at(aa,w+.08,2.85),at(bb,w+.08,2.85),at(bb,-w-.08,2.85),bridgeCanopy);if(j%2===0)for(const side of [-1,1])beam(at(aa,side*w,.05),at(aa,side*w,2.85),.07,.07,metal);
     if(murray){face(at(aa,-w-.08,2.66),at(bb,-w-.08,2.66),at(bb,w+.08,2.66),at(aa,w+.08,2.66),murrayFascia);for(const side of [-1,1]){face(at(aa,side*(w+.08),2.66),at(bb,side*(w+.08),2.66),at(bb,side*(w+.08),2.85),at(aa,side*(w+.08),2.85),murrayFascia);face(at(aa,side*w,-.45),at(bb,side*w,-.45),at(bb,side*w,.05),at(aa,side*w,.05),murrayFascia);beam(at(bb,side*w,.05),at(bb,side*w,2.67),.075,.075,metal);}}
    }
    if(bridge.source.photoEnclosed){
     for(const side of [-1,1])enclosedSide(at(aa,side*w),at(bb,side*w));
     face(at(aa,-w,3.05),at(aa,w,3.05),at(bb,w,3.05),at(bb,-w,3.05),linkCladding);
     face(at(aa,-w,2.87),at(bb,-w,2.87),at(bb,w,2.87),at(aa,w,2.87),linkCladding);
    }
    if(!foot&&(bridge.source.smoothGrade?Math.floor((station+j/count*fullLength)/4)%2===0:j%2===0))beam(at(aa,0,.03),at(bb,0,.03),.016,.13,white,true);
    if(!foot&&(bridge.source.smoothGrade?spaced(28):j%7===0)&&Math.hypot(mx-233.96,mz-678.06)<190){const q=at(aa,w-.15);beam(q,[q[0],q[1]+7,q[2]],.11,.11,metal);beam([q[0],q[1]+7,q[2]],[q[0]-nx*1.8,q[1]+7.2,q[2]-nz*1.8],.10,.10,metal);box(q[0]-nx*1.7,q[1]+7.15,q[2]-nz*1.7,.55,.15,1.1,white,Math.atan2(dx,dz));}
    if(!foot&&Math.hypot(mx-233.96,mz-678.06)<190){for(const side of [-1,1]){beam(at(aa,side*(w-.42),.03),at(bb,side*(w-.42),.03),.022,.09,white,true);const pa=at(aa,side*w),pb=at(bb,side*w),ga=ground(pa[0],pa[2]),gb=ground(pb[0],pb[2]);if(Math.max(pa[1]-ga,pb[1]-gb)<3.2)face([pa[0],ga,pa[2]],[pb[0],gb,pb[2]],pb,pa,concrete);if((bridge.source.smoothGrade?spaced(12):j%3===0)){const q=at(aa,side*(w-.5),.035);box(q[0],q[1],q[2],.3,.025,.55,dark,Math.atan2(dx,dz),true);}}}
    if(bridge.source.smoothGrade?spaced(22):j%Math.max(1,Math.round((foot?13:22)/(length/count)))===0){const gy=ground(mx,mz),high=(aa[1]+bb[1])/2-.45,nr=nearestRoad(mx,mz);if(high-gy>1&&!blocked(mx,mz,gy+1)&&(!nr.road||nr.distance>nr.road.width/2+.5)){box(mx,(high+gy)/2,mz,foot?.4:.85,high-gy,foot?.4:.85,concrete,0,false);supports.push({x:mx,z:mz,lo:gy,hi:high,r:foot?.26:.55});counts.bridgeColumns++;}}
    counts.bridgeSegments++;
   }
  }
  // Each junction is one shared landing. Approach strips end exactly on its portals.
  for(const j of layout.junctions){const foot=j.kind==='footbridge',lift=(p:P,y:number):P=>[p[0],p[1]+y,p[2]];
   if(j.continuous)continue;
   for(let i=0;i<j.ring.length;i++){const a=j.ring[i],b=j.ring[(i+1)%j.ring.length],c=j.center;
    face(c,a,b,b,foot?bridgeDeck:bridgeRoad);floorTriangle(c,a,b,j.kind);
    face(lift(c,-.45),lift(b,-.45),lift(a,-.45),lift(a,-.45),concrete);
    if(foot&&j.covered){const roofY=j.enclosed?3.05:2.85;face(lift(c,roofY),lift(a,roofY),lift(b,roofY),lift(b,roofY),j.enclosed?linkCladding:bridgeCanopy);if(j.enclosed)face(lift(c,2.87),lift(b,2.87),lift(a,2.87),lift(a,2.87),linkCladding);}
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],open=j.portals.some(p=>projection(mid[0],mid[2],p.left,p.right).d<.025);
    if(!open&&!j.smooth){if(!j.enclosed)face(lift(a,-.45),lift(b,-.45),b,a,concrete);guard(a,b,foot,j.picket,j.enclosed);if(j.enclosed)enclosedSide(a,b);}
   }
  }
  // Finish both open ends with side jambs and a header. They seal the exposed
  // louvre/glass edges without putting a panel through the circulation portal.
  for(const bridge of spiralBridges.filter(b=>b.source.photoEnclosed))for(const end of [0,bridge.p.length-1]){
   const p=bridge.p[end],q=bridge.p[end===0?1:end-1],dx=q[0]-p[0],dz=q[2]-p[2],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length,w=bridge.width/2,at=(side:number,h:number):P=>[p[0]+nx*w*side,p[1]+h,p[2]+nz*w*side];
   const lift=(p:P,h:number):P=>[p[0],p[1]+h,p[2]];let left=at(-1,0),right=at(1,0);
   const facade=bridge.source.photoTerminalFacade as number[][]|undefined;
   if(end===bridge.p.length-1&&facade?.length===2){
    // The surveyed tail stops short of the AIA facade. Project each edge onto
    // that actual wall line; a square extension would still leave a wedge.
    const [a,b]=facade,du=b[0]-a[0],dv=b[1]-a[1],fx=-dx/length,fz=-dz/length,den=fx*dv-fz*du;
    const dock=(v:P):P=>{const t=((a[0]-v[0])*dv-(a[1]-v[2])*du)/den;return[v[0]+fx*t,v[1],v[2]+fz*t];};
    const L=dock(left),R=dock(right);
    if(Math.abs(den)>1e-6&&Math.max(Math.hypot(L[0]-left[0],L[2]-left[2]),Math.hypot(R[0]-right[0],R[2]-right[2]))<1.5){
     face(left,right,R,L,bridgeDeck);floorTriangle(left,right,L,'footbridge');floorTriangle(right,R,L,'footbridge');
     face(lift(left,-.45),lift(L,-.45),lift(R,-.45),lift(right,-.45),concrete);
     enclosedSide(left,L);enclosedSide(R,right);guard(left,L,true,false,true);guard(R,right,true,false,true);
     face(lift(left,3.05),lift(right,3.05),lift(R,3.05),lift(L,3.05),linkCladding);
     face(lift(left,2.87),lift(L,2.87),lift(R,2.87),lift(right,2.87),linkCladding);
     left=L;right=R;
    }
   }
   for(const side of [left,right])beam(lift(side,-.48),lift(side,3.05),.11,.11,linkCladding);
   beam(lift(left,2.79),lift(right,2.79),.12,.12,linkCladding);
  }
 }
 function bridgeHeight(x:number,z:number,currentY:number,kind?:Bridge['kind']){let result:number|undefined;for(const t of floorCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){if(kind&&t.kind!==kind)continue;const y=triangleHeight(x,z,t.a,t.b,t.c);if(y!==undefined&&currentY>=y-.55&&(result===undefined||y>result))result=y;}return result;}
 // Return an actual reachable deck, including level landings. Unlike transportHeight,
 // absence is undefined, not the previous height or an extrapolated centreline.
 function drivableHeight(x:number,z:number,currentY:number){let result:number|undefined,best=1.2;
  for(const t of floorCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){if(t.kind!=='flyover')continue;const y=triangleHeight(x,z,t.a,t.b,t.c);if(y===undefined)continue;const h=y+.03,d=Math.abs(h-currentY);if(d<best){best=d;result=h;}}
  return result;
 }
 // A bus may approach from a different street even when the ramp's seed route
 // excludes buses. Route planning and vehicle bodies must share this real slab
 // clearance; cars can still use the 2.95 m underpass, and the deck stays open.
 function vehicleHeadroomClear(x:number,z:number,y:number,height:number){
  for(const t of rampCeilingCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){const deck=triangleHeight(x,z,t.a,t.b,t.c);if(deck!==undefined&&y<deck-.1&&y+height+.08>deck-.45)return false;}return true;
 }
 // A jumping car can reach ordinary footbridges as well as the repaired road
 // ramps. Use every drawn bridge floor for air clearance without changing the
 // established grounded-traffic clearance policy above.
 function allBridgeHeadroomClear(x:number,z:number,y:number,height:number){
  for(const t of floorCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){const deck=triangleHeight(x,z,t.a,t.b,t.c);if(deck!==undefined&&y<deck-.1&&y+height+.08>deck-.45)return false;}return true;
 }
 function transportHeight(x:number,z:number,base:number,forward?:T.Vector3){const surface=bridgeHeight(x,z,base,'flyover');if(surface!==undefined)return surface+.03;let best=Infinity,result=base;for(const s of bridgeCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){if(s.bridge.kind!=='flyover')continue;const p=projection(x,z,s.a,s.b);if(forward&&Math.abs((forward.x*p.dx+forward.z*p.dz)/(p.length||1))<.88)continue;if(p.d<s.bridge.width*.45&&p.d<best){best=p.d;result=T.MathUtils.lerp(s.a[1],s.b[1],p.t)+.03;}}return result;}
 function canWalk(x:number,z:number,y:number,vault?:VaultTarget){for(const g of guardCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]){if(isVaultRail(g.a,g.b,vault))continue;const p=projection(x,z,g.a,g.b),h=T.MathUtils.lerp(g.a[1],g.b[1],p.t);if(p.d<.24&&y>h-.05&&y<h+2.3)return false;}return !(bridgeSupportCells.get(Math.floor(x/20)+'_'+Math.floor(z/20))||[]).some(s=>y>s.lo&&y<s.hi&&Math.hypot(x-s.x,z-s.z)<s.r+.28);}
 function vaultTarget(p:VaultPoint,dx:number,dz:number){
  const rails=new Set<{a:P;b:P;height:number}>();cellsFor([[p.x,p.y,p.z]],2,key=>{for(const g of guardCells.get(key)||[])rails.add(g);});return findVaultRail(rails,p,dx,dz);
 }
 function flush(){if(!dirty)return;for(const b of bins.values()){if(!b.p.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));if(b.facadeTiles.length)g.setAttribute('hkFacadeTile',new T.Float32BufferAttribute(b.facadeTiles,1));g.computeVertexNormals();g.computeBoundingSphere();const mesh=new T.Mesh(g,b.material);if(b.ranges.length){const ids=new Float32Array(b.p.length/3);for(const r of b.ranges)ids.fill(r.id,r.start,r.start+r.count);g.setAttribute('architectureId',new T.Float32BufferAttribute(ids,1));mesh.userData.buildingRanges=b.ranges;}mesh.name=b.near?'Central_street_relief_LOD':'Central_facades_and_bridges';mesh.receiveShadow=!b.material.name.startsWith('Bridge_surface_')&&b.material!==glassRail&&b.material!==bridgeLight;mesh.castShadow=!b.material.userData.hkFacadeAtlas&&!b.material.name.startsWith('Central_facade_')&&b.material!==glassRail&&b.material!==bridgeLight&&b.material!==shopsAtlas.signMaterial;root.add(mesh);chunks.push({o:mesh,x:b.x,z:b.z,near:b.near});}bins.clear();dirty=false;}
 type Cell={root:T.Group;sphere:T.Sphere;x:number;z:number;ground:number;near:T.Object3D[];facades:T.Object3D[];context:boolean};
 const cells:Cell[]=[],frustum=new T.Frustum(),viewProjection=new T.Matrix4(),padded=new T.Sphere(),lastView=new T.Vector3();let last=0,exporting=false,renderView:T.Camera|undefined;
 function update(camera:T.Vector3,force=false,renderCamera?:T.Camera,driving=false,illustration=false){
  commercialPaving.update(camera,exporting);
  pedestrianRailings?.update(camera,exporting);
  lastView.copy(camera);if(renderCamera)renderView=renderCamera;
  if(!cells.length){if(!force&&performance.now()-last<180)return;last=performance.now();flush();for(const chunk of chunks)chunk.o.visible=!chunk.near||Math.hypot(camera.x-chunk.x,camera.z-chunk.z)<330&&camera.y-ground(chunk.x,chunk.z)<180;return;}
  if(renderView){renderView.updateMatrixWorld();frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(renderView.projectionMatrix,renderView.matrixWorldInverse),renderView.coordinateSystem,renderView.reversedDepth);}
  const orthographic=renderView instanceof T.OrthographicCamera,projectionScale=renderView instanceof T.PerspectiveCamera?Math.max(.25,renderView.projectionMatrix.elements[5]/2.2460367739):1;
  for(const cell of cells){
   const distance=(camera.x-cell.x)**2+(camera.z-cell.z)**2;
   // Whole street blocks are skipped before the renderer visits their facade/detail meshes.
   // Nearby blocks remain available to the sun's local shadow map, even behind the camera.
   padded.copy(cell.sphere);padded.radius+=25;
   cell.root.visible=exporting||(!driving||distance<(900+cell.sphere.radius)**2)&&(!renderView||(camera.x-cell.sphere.center.x)**2+(camera.z-cell.sphere.center.z)**2<(180+cell.sphere.radius)**2||frustum.intersectsSphere(padded));
   if(!cell.root.visible)continue;
   const range=driving?150:330,near=exporting||(illustration&&renderCamera instanceof T.OrthographicCamera?renderCamera.zoom>2.2:distance<range*range&&camera.y-cell.ground<180);
   // These meshes are extra textured skins and roof/ground relief over the
   // complete official building solids, which retain their windows and night
   // shader. Keep the skins for street inspection, not kilometre-high views.
   // Use the nearest block edge and lens scale so approaching or zooming into
   // a building restores its original detail before it fills the view.
   const facadeRange=cell.facades[0]?.visible?1050:950,facadeHeight=cell.facades[0]?.visible?380:340;
   const facade=exporting||orthographic||(Math.max(0,Math.sqrt(distance)-cell.sphere.radius)<facadeRange*projectionScale&&camera.y-cell.ground<facadeHeight*projectionScale);
   for(const o of cell.near)o.visible=near;
   for(const o of cell.facades)o.visible=facade;
   if(!cell.context&&!(near&&cell.near.length)&&!(facade&&cell.facades.length))cell.root.visible=false;
  }
 }
 function finish(){
  commercialPaving.finish();
  furniture();bridgeStructure();indexBridgeSupports();flush();
  if(!pedestrianRailings&&pavingOptions.roadLayers&&pavingOptions.junctions){
   railingLayout=planPedestrianRailings({environment:e,layers:pavingOptions.roadLayers,street,junctions:pavingOptions.junctions,ground,blocked:(x,y,z)=>blocked(x,z,y)||Boolean(pavingOptions.flyoverClearance?.overlaps(x,y-.54,z,.1,1.08)),approaches:data.bridges.filter(b=>b.kind==='footbridge')});
   pedestrianRailings=createPedestrianRailings(railingLayout.placements,reflection);root.add(pedestrianRailings.root);
   // Use the same placed sections for collision and the existing vault action.
   // Openings remain open in both geometry and gameplay.
   for(const {a,b}of railingLayout.placements){const rail={a,b,height:1.07};cellsFor([a,b],.5,key=>{let list=guardCells.get(key);if(!list)guardCells.set(key,list=[]);list.push(rail);});}
  }
  // Loading flushes can split a cell/material into many meshes. Consolidate once after loading.
  const groups=new Map<string,typeof chunks>();for(const c of chunks){const key=c.x+'/'+c.z;let list=groups.get(key);if(!list){list=[];groups.set(key,list);}list.push(c);}
  chunks.length=0;
  for(const list of groups.values()){
   const group=new T.Group();group.name='Central_street_block';root.add(group);
   const byMaterial=new Map<string,typeof list>(),bounds=new T.Box3(),near:T.Object3D[]=[],facades:T.Object3D[]=[];let context=false;
   for(const c of list){const mesh=c.o as T.Mesh,key=(mesh.material as T.Material).uuid+'/'+c.near+'/'+Boolean(mesh.userData.buildingRanges);let bin=byMaterial.get(key);if(!bin){bin=[];byMaterial.set(key,bin);}bin.push(c);}
   for(const bin of byMaterial.values()){
    const first=bin[0],mesh=first.o as T.Mesh;
    if(bin.length>1){let offset=0;const ranges:{id:number;start:number;count:number}[]=[];const geometries=bin.map(c=>{const m=c.o as T.Mesh;for(const r of m.userData.buildingRanges||[])ranges.push({...r,start:r.start+offset});offset+=m.geometry.getAttribute('position').count;return m.geometry;});mesh.geometry=mergeGeometries(geometries,false)!;if(ranges.length)mesh.userData.buildingRanges=ranges;for(const g of geometries)g.dispose();for(const c of bin.slice(1))root.remove(c.o);}
    mesh.geometry.computeBoundingBox();bounds.union(mesh.geometry.boundingBox!);group.add(mesh);chunks.push(first);if(first.near)near.push(mesh);else if(mesh.userData.buildingRanges?.length)facades.push(mesh);else context=true;
   }
   const {x,z}=list[0];cells.push({root:group,sphere:bounds.getBoundingSphere(new T.Sphere()),x,z,ground:ground(x,z),near,facades,context});
  }
 }
 function setExporting(value:boolean){exporting=value;update(lastView,true);}
 function refreshBuildingBounds(meshes:T.Mesh[]){const changed=new Set(meshes);for(const cell of cells){if(!cell.root.children.some(o=>changed.has(o as T.Mesh)))continue;const box=new T.Box3();for(const o of cell.root.children)if(o instanceof T.Mesh){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox!);}box.getBoundingSphere(cell.sphere);cell.x=cell.sphere.center.x;cell.z=cell.sphere.center.z;}}
 return {root,flyoverSlide:flyoverWalls.slide,commercialPaving,ingest,addBuildings,styleFootprint,facadeMaterial:facadeAssets.facadeMaterial,finish,update,updateNight,setExporting,refreshBuildingBounds,lampPlacements:lampPlacements as readonly StreetLampPlacement[],ground:(x:number,z:number,y:number)=>bridgeHeight(x,z,y)??commercialPaving.height(x,z,y)??ground(x,z)+.15,canWalk,vaultTarget,transportHeight,drivableHeight,vehicleHeadroomClear,allBridgeHeadroomClear,stats:()=>({...counts,commercialPaving:commercialPaving.stats(),pedestrianRailings:{...railingLayout?.stats,...pedestrianRailings?.stats()},radius:3000,chunks:chunks.length,facadeTypes:HK_FACADE_CATALOG.length,facadeCatalog:HK_FACADE_CATALOG.map(f=>f.name),facadeAtlasCount:1,facadeMaterials:2,shopTypes:shopKinds.size,shopCatalog:HK_SHOP_CATALOG.map(s=>s.name),shopSamples,nightFactor,bridgeLighting:{colour:'warm-white',temperature:3000,lights:0,extraPasses:0}}),viewpoint(id:string){const p=viewpoints[id];return p?{position:new T.Vector3(...p.p),target:new T.Vector3(...p.target)}:undefined;},dispose(){pedestrianRailings?.dispose();commercialPaving.dispose();facadeAssets.dispose();shopsAtlas.dispose();textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}};
}

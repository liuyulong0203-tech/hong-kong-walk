import * as T from 'three';
import {CHATER_ENTRANCE} from './chater-entrance';
import {PhotoGeometry,type Point} from './photo-geometry';
import type {CentralDetailData} from './central-detail';

const C=Math.cos(.278),S=Math.sin(.278);
let streetBottom=4.8;
const local=(p:number[])=>[(p[0]-206)*C+(p[2]-535)*S,p[1],-(p[0]-206)*S+(p[2]-535)*C];
const world=(u:number,y:number,v:number):Point=>[206+u*C-v*S,y,535+u*S+v*C];
export const MURRAY_STAIR={flights:3,stepsPerFlight:12,tread:.3,landing:1.8,topLanding:2.2,totalSteps:36};
// Shifted 3.8 m toward the user's yellow outline; the outer edge stays off asphalt.
export const MURRAY_STREET_U=54.6;
const STREET_HALF=1.7,STREET_LEFT=MURRAY_STREET_U-STREET_HALF,STREET_RIGHT=MURRAY_STREET_U+STREET_HALF;
function streetLink(u:number,v:number,reference:number){const t=T.MathUtils.clamp((u-49)/(MURRAY_STREET_U-49),0,1);return u>=49&&u<=STREET_RIGHT&&Math.abs(v-(-13.28+t*.98))<1.7&&reference>9.6?10.67+t*.1:undefined;}
// This stair straddles the park boundary; both sides must use this same surface
// instead of falling back to the obsolete generic building collision outside it.
export function murrayStreetHeight(x:number,z:number,reference:number){
 if(x<255||x>272||z<519||z>542)return;
 const [u,,v]=local([x,0,z]);
 const link=streetLink(u,v,reference);if(link!==undefined)return link;
 if(u<STREET_LEFT||u>STREET_RIGHT||v< -29||v> -12.3)return;
 let y=10.77,run=Math.max(0,-12.3-v-2.2);
 for(let i=0;i<3;i++){y-=Math.min(1,run/3.6)*(10.77-streetBottom)/3;run=Math.max(0,run-5.4);}
 return reference>y-1.1?y:undefined;
}
export function murrayStreetClear(x:number,z:number,y:number){
 const h=murrayStreetHeight(x,z,y-.85);
 if(h===undefined)return undefined;
 const [u,,v]=local([x,0,z]);
 return !((u<STREET_LEFT+.18||u>STREET_RIGHT-.18)&&v< -14.5&&y<h+1.3);
}
export const MURRAY_LONG_STAIR={topV:-3,flights:3,stepsPerFlight:12,tread:.34,landing:1.8,top:10.67,bottom:5.65,totalSteps:36};
const L=MURRAY_LONG_STAIR,flightRun=L.stepsPerFlight*L.tread;
export function murrayDeck(v:number){
 if(v<L.topV)return T.MathUtils.lerp(CHATER_ENTRANCE.deck,10.67,T.MathUtils.clamp((v+37.6)/13.3,0,1));
 let run=v-L.topV,steps=0;
 for(let i=0;i<L.flights;i++){if(run<=flightRun)return L.top-(steps+Math.min(L.stepsPerFlight,Math.floor(Math.max(0,run)/L.tread)))*(L.top-L.bottom)/L.totalSteps;steps+=L.stepsPerFlight;run-=flightRun;if(i<L.flights-1){if(run<L.landing)return L.top-steps*(L.top-L.bottom)/L.totalSteps;run-=L.landing;}}
 return L.bottom;
}
const stairProfile=[{v:L.topV,y:L.top}];
for(let i=0;i<L.flights;i++){const last=stairProfile.at(-1)!;stairProfile.push({v:last.v+flightRun,y:L.top-(i+1)*(L.top-L.bottom)/L.flights});if(i<L.flights-1)stairProfile.push({v:stairProfile.at(-1)!.v+L.landing,y:stairProfile.at(-1)!.y});}
const smoothDeck=(v:number)=>{if(v<L.topV)return murrayDeck(v);for(let i=1;i<stairProfile.length;i++){const a=stairProfile[i-1],b=stairProfile[i];if(v<=b.v)return T.MathUtils.lerp(a.y,b.y,(v-a.v)/(b.v-a.v));}return L.bottom;};

/** Replace the two overlapping generic bridge tails at this reconstructed park. */
export function configureChaterBridges(data:CentralDetailData,ground:(x:number,z:number)=>number){
 const near=(p:number[],u:number,v:number)=>{const a=local(p);return Math.hypot(a[0]-u,a[2]-v)<.25;};
 const bridges=data.bridges.filter(b=>!(near(b.p[0],43.92,-35.86)||near(b.p[0],46.04,-28.46)));
 const sourceEnd=data.bridges.find(b=>near(b.p[0],83.33,39.8))?.p.at(-1)?.slice();
 for(const b of bridges){
  if(near(b.p[0],83.33,39.8)){
   b.p=b.p.slice(0,4);b.p.push(world(MURRAY_STREET_U,10.77,-12.3),world(49,10.67,-13.28));
   b.source={...b.source,photoMurray:true};
  }
  if(b.source.subclass==='steps'&&near(b.p[0],57.62,-14.04)){
   const u=MURRAY_STREET_U,v=-12.3,top=10.77,basePoint=world(u,0,v-16.6),bottom=ground(basePoint[0],basePoint[2])+.045;
   streetBottom=bottom;const rise=(top-bottom)/3;let station=2.2,level=top;
   b.p=[world(u,top,v),world(u,top,v-2.2)];
   for(let i=0;i<3;i++){station+=3.6;level-=rise;b.p.push(world(u,level,v-station));if(i<2){station+=1.8;b.p.push(world(u,level,v-station));}}
   b.source={...b.source,photoMurray:true,referenceStair:true,stepCount:12,estimatedTotalSteps:36};b.width=3.4;
   b.length=16.6;
  }
 }
 // Restore the Chater Road connection removed when replacing the garden tails.
 const end=sourceEnd;
 if(end){const start=world(45,CHATER_ENTRANCE.deck,-41.6),landing=local(end),points=[start,world(45,CHATER_ENTRANCE.deck-.22,-43),world(45.2,(CHATER_ENTRANCE.deck+end[1])/2,-56),world(landing[0],end[1],landing[2])];bridges.push({kind:'footbridge',width:4.8,p:points,length:32,source:{subclass:'footway',photoEnclosed:true,photoTerminalFacade:[[273.1,477.8],[235.4,467.1]],estimatedFromUserReference:true}});}
 data.bridges=bridges;
}

/** Remove only the obsolete cross-rail through the top landing, including its collision. */
export function clipMurrayStairGuard(a:Point,b:Point):[Point,Point][]{
 const la=local(a),lb=local(b);if(Math.min(la[0],lb[0])>STREET_RIGHT||Math.max(la[0],lb[0])<STREET_LEFT||Math.min(la[2],lb[2])> -11.5||Math.max(la[2],lb[2])< -14.7)return [[a,b]];
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.06)),at=(t:number)=>a.map((v,i)=>T.MathUtils.lerp(v,b[i],t)) as Point,spans:[Point,Point][]=[];let start:number|undefined;
 for(let i=0;i<n;i++){const p=local(at((i+.5)/n)),open=Math.abs(p[0]-MURRAY_STREET_U)<1.5&&p[2]> -14.7&&p[2]< -11.5&&Math.abs(p[1]-10.77)<.2;if(!open&&start===undefined)start=i/n;if(open&&start!==undefined){spans.push([at(start),at(i/n)]);start=undefined;}}
 if(start!==undefined)spans.push([at(start),b]);return spans;
}

type Shrub=(u:number,v:number,w?:number,h?:number,d?:number,red?:boolean,y?:number)=>void;
type Tree=(u:number,v:number,kind:'fanPalm'|'royalPalm'|'banyan',scale?:number,tall?:number,y?:number)=>void;
export function buildMurrayColonnade(g:PhotoGeometry,shrub:Shrub,tree:Tree){
 const fascia=new T.MeshStandardMaterial({name:'Chater_Murray_charcoal_fascia',color:0x737977,roughness:.86,side:T.DoubleSide});
 const deck=new T.MeshStandardMaterial({name:'Chater_Murray_stone_deck',color:0xb0b2a8,roughness:.95});
 const roof=new T.MeshStandardMaterial({name:'Chater_Murray_canopy_panels',color:0x989f98,roughness:.63});
 const rail=new T.MeshStandardMaterial({name:'Chater_Murray_pale_pickets',color:0xc5cec5,roughness:.46,metalness:.38});
 const masonry=new T.MeshStandardMaterial({name:'Chater_Murray_rubble_stone',color:0x807765,roughness:1,side:T.DoubleSide});
 const joints=new T.MeshStandardMaterial({name:'Chater_Murray_masonry_joints',color:0x484e41,roughness:1});
 const soil=new T.MeshStandardMaterial({name:'Chater_Murray_understory_soil',color:0x494e32,roughness:1});
 const guards:[Point,Point][]=[];
 function beam(a:Point,b:Point,r:number,m:T.Material){const d=new T.Vector3(...b).sub(new T.Vector3(...a)),matrix=new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(1,1,1));g.put(new T.CylinderGeometry(r,r,d.length(),8),m,matrix);}
 function guard(a:Point,b:Point){guards.push([a,b]);const lift=(p:Point,h:number):Point=>[p[0],p[1]+h,p[2]];beam(lift(a,1.08),lift(b,1.08),.027,rail);beam(lift(a,.13),lift(b,.13),.025,rail);const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.17);for(let i=0;i<=n;i++){const p=a.map((x,k)=>T.MathUtils.lerp(x,b[k],i/n)) as Point;beam(lift(p,.13),lift(p,1.08),.013,rail);}}
 // The enclosure ends on the north deck's outside edge, while this gallery
 // starts at its inside edge. A shared, tapered roof closes the four-metre
 // junction between them without a wall or post across the walking opening.
 // The stainless prefix also opts into the garden's environment reflection.
 const junctionRoof=new T.MeshStandardMaterial({name:'Chater_stainless_link_north_junction_roof',color:0xbec9cb,roughness:.23,metalness:.82,side:T.DoubleSide});
 const metalJoint=new T.MeshStandardMaterial({name:'Chater_stainless_link_north_panel_seam',color:0x36474d,roughness:.35,metalness:.7});
 const top=CHATER_ENTRANCE.deck,roofA:Point=[42.6,top+3.05,-41.6],roofB:Point=[47.4,top+3.05,-41.6],roofC:Point=[49.3,top+2.85,-37.6],roofD:Point=[42.8,top+2.85,-37.6],lower=(p:Point):Point=>[p[0],p[1]-.18,p[2]];
 g.quad(roofA,roofD,roofC,roofB,junctionRoof);
 g.quad(lower(roofA),lower(roofB),lower(roofC),lower(roofD),junctionRoof);
 for(const [a,b]of [[roofA,roofD],[roofC,roofB]]){
  g.quad(lower(a),a,b,lower(b),junctionRoof);
  const panels=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/1.8);
  for(let i=1;i<panels;i++){const p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/panels)) as Point;beam([p[0],p[1]-.178,p[2]],[p[0],p[1]-.002,p[2]],.008,metalJoint);}
 }
 // A narrow threshold/collar covers the slab and fascia tolerances. Its top
 // sits 6 mm proud, so the adjoining surfaces cannot produce z-fighting.
 g.box(45,top-.49,-41.54,4.8,.496,.12,deck);
 for(const u of [42.55,47.45])g.box(u,top-.49,-41.57,.1,.49,.18,junctionRoof);
 const breaks=[-37.6,-24.3,-17,-15.5,-11.1,...stairProfile.map(p=>p.v),27,35,41];
 for(let i=1;i<breaks.length;i++){
  const a=breaks[i-1],b=breaks[i],ya=smoothDeck(a),yb=smoothDeck(b),stairGap=a>=-17&&b<=-3,left=stairGap?46:43;
  if(a>=L.topV&&Math.abs(ya-yb)>.01){
   for(let step=0;step<L.stepsPerFlight;step++){const v=a+step*L.tread,V=v+L.tread,y=ya-step*(ya-yb)/L.stepsPerFlight,Y=y-(ya-yb)/L.stepsPerFlight;g.quad([left,y,v],[left,y,V],[49,y,V],[49,y,v],deck);g.quad([left,y,V],[left,Y,V],[49,Y,V],[49,y,V],fascia);}
  }else g.quad([left,ya,a],[left,yb,b],[49,yb,b],[49,ya,a],deck);
  g.quad([left,ya-.4,a],[49,ya-.4,a],[49,yb-.4,b],[left,yb-.4,b],fascia);
  for(const u of [left,49])g.quad([u,ya-.4,a],[u,yb-.4,b],[u,yb,b],[u,ya,a],fascia);
  // A continuous roof also shades the garden-side flight below its opening.
  g.quad([42.8,ya+2.85,a],[42.8,yb+2.85,b],[49.3,yb+2.85,b],[49.3,ya+2.85,a],roof);
  g.quad([42.8,ya+2.67,a],[49.3,ya+2.67,a],[49.3,yb+2.67,b],[42.8,yb+2.67,b],fascia);
  for(const u of [42.8,49.3])g.quad([u,ya+2.67,a],[u,yb+2.67,b],[u,yb+2.85,b],[u,ya+2.85,a],fascia);
  guard([left,ya,a],[left,yb,b]);
  if(!(a>=-15.5&&b<=-11.1))guard([49,ya,a],[49,yb,b]);
 }
 // Roof posts, tiled round concrete columns and exposed soffit cross beams.
 const columns=[-32,-22,2,14,27,39];
 for(let v=-36;v<41;v+=5.8)for(const u of [43.1,48.9]){if(u>48&&v>-16&&v<-10)continue;beam([u,murrayDeck(v),v],[u,murrayDeck(v)+2.7,v],.048,rail);beam([43,murrayDeck(v)+2.67,v],[49,murrayDeck(v)+2.67,v],.045,rail);}
 for(const v of columns){const top=murrayDeck(v)-.4;if(top<=5.65)continue;g.cylinder(47.5,5.65,v,.55,top-5.65,deck);for(let y=5.9;y<top;y+=.28){const seam=new T.TorusGeometry(.551,.006,3,24);seam.rotateX(-Math.PI/2);seam.translate(47.5,y,v);g.put(seam,joints);}}
 // Existing garden stair is retained as a proper opening in the new deck.
 const steps=32,rise=(10.67-5.65)/steps,run=14/steps;
 for(let i=0;i<steps;i++){const v=-17+i*run,y=5.65+(i+1)*rise;g.quad([43.1,y,v],[43.1,y,v+run],[45.8,y,v+run],[45.8,y,v],deck);g.quad([43.1,y-rise,v],[43.1,y,v],[45.8,y,v],[45.8,y-rise,v],fascia);}
 for(const u of [43.05,45.85])guard([u,5.65,-17],[u,10.67,-3]);
 // The low end is an open, ground-level pedestrian exit.
 // Low battered, block-jointed retaining wall along the street.
 // Planting stays outside the new descending flight.
 for(const [a,b]of [[-10.5,39.85]])g.box(50.1,5.65,(a+b)/2,1.1,.4,b-a,soil);
 for(let v=-10.5;v<39.85;v+=1.1){const end=Math.min(39.85,v+1.1);if(v>-30&&v<-10.5)continue;g.quad([51,5.25,v],[50.6,6.36,v],[50.6,6.36,end],[51,5.25,end],masonry);g.quad([50.35,6.39,v],[50.35,6.39,end],[50.7,6.39,end],[50.7,6.39,v],deck);for(let y=5.55;y<6.35;y+=.27){const u=51-(y-5.25)/1.11*.4;g.quad([u+.007,y,v],[u+.007,y+.015,v],[u+.007,y+.015,end],[u+.007,y,end],joints);}g.quad([51.005,5.25,v],[50.605,6.36,v],[50.605,6.36,v+.015],[51.005,5.25,v+.015],joints);}
 for(let v=-9.8;v<39;v+=1.35)for(const u of [46.5,48,49.7]){if(u<49.4||v>-30&&v<-10.5)continue;shrub(u,v,.72,.48+(Math.round(v)%3)*.045,.8,false,6.4);}
 for(const v of [23,36])tree(50.1,v,'royalPalm',.72,4,6.4);
 function height(u:number,v:number,reference:number){
  // Match the surveyed cross-street bridge at the park boundary.
  const link=streetLink(u,v,reference);if(link!==undefined)return link;
  if(u>=STREET_LEFT&&u<=STREET_RIGHT&&v>=-28.9&&v<=-12.3){const station=-12.3-v;let y=10.77,run=Math.max(0,station-2.2);const bottom=streetBottom;for(let i=0;i<3;i++){const fraction=Math.min(1,run/3.6);y-=fraction*(10.77-bottom)/3;run=Math.max(0,run-5.4);}if(reference>y-1.1)return y;}
  if(u<43||u>49||v< -37.6||v>41)return;
  if(u<46&&v>=-17&&v<-3){const y=5.65+Math.ceil((v+17)/14*steps)*rise;if(reference>y-1.1)return y;return;}
  const y=murrayDeck(v);if(reference>y-1.1)return y;
 }
 function blocked(u:number,v:number,y:number){
  if(v< -38||v>41.4||u<42.6||u>51.3)return false;
  if(y<7.6&&u>49.35&&u<51&&v>-36.85&&v<39.85&&!(v>-30&&v<-10.5))return true;
  if(columns.some(z=>Math.hypot(u-47.5,v-z)<.82)&&y<murrayDeck(v)-.4)return true;
  for(const[a,b]of guards){const dx=b[0]-a[0],dv=b[2]-a[2],f=T.MathUtils.clamp(((u-a[0])*dx+(v-a[2])*dv)/(dx*dx+dv*dv),0,1),h=T.MathUtils.lerp(a[1],b[1],f);if(y>h+.08&&y<h+1.3&&Math.hypot(u-a[0]-dx*f,v-a[2]-dv*f)<.18)return true;}
  return false;
 }
 return{height,blocked,stats:{coveredLength:78.6,roundColumns:columns.length,gardenStairSteps:steps,streetStair:MURRAY_STAIR,longStair:MURRAY_LONG_STAIR}};
}

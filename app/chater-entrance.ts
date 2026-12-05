import * as T from 'three';
import {planRegion} from './chater-site-plan';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

// Chater Road frontage, in the garden's local metre frame. Photo-proportioned,
// not surveyed: a broad shallow flight below a planted concrete pedestrian deck.
export const CHATER_ENTRANCE={left:-65,right:-27.5,toe:-45.9,landing:-40.8,steps:12,street:4.035,garden:5.65,deck:12.25};
const E=CHATER_ENTRANCE;
export const entranceFootprint=planRegion([[E.left,-48],[E.right,-48],[E.right,E.landing],[E.left,E.landing]]);
export const cutEntranceFloor=entranceFootprint.cut;
export function entranceGround(u:number,v:number){
 if(u>=E.left&&u<=E.right&&v>=-48&&v<=E.landing){
  const level=Math.max(0,Math.min(E.steps,Math.floor((v-E.toe)/(E.landing-E.toe)*E.steps)+1));
  return E.street+(E.garden-E.street)*level/E.steps;
 }
 return undefined;
}
type Materials={stone:T.Material;coping:T.Material;steel:T.Material;rail:T.Material;soil:T.Material;grass:T.Material};
type Shrub=(u:number,v:number,w?:number,h?:number,d?:number,red?:boolean,y?:number)=>void;
type Tree=(u:number,v:number,kind:'fanPalm'|'royalPalm'|'banyan',scale?:number,tall?:number,y?:number)=>void;
export function buildChaterEntrance(g:PhotoGeometry,m:Materials,shrub:Shrub,tree:Tree){
 const stone=new T.MeshStandardMaterial({name:'Chater_entrance_silver_granite',color:0xa6a69c,roughness:.93});
 const riser=new T.MeshStandardMaterial({name:'Chater_entrance_shadowed_risers',color:0x777971,roughness:.95});
 const joint=new T.MeshStandardMaterial({name:'Chater_entrance_stone_joints',color:0x686b66,roughness:1});
 const tactile=new T.MeshStandardMaterial({name:'Chater_entrance_ochre_tactile',color:0xc1a367,roughness:.95});
 const lamp=new T.MeshStandardMaterial({name:'Chater_entrance_opal_lamp',color:0xd9dfc5,roughness:.5});
 const magenta=new T.MeshStandardMaterial({name:'Chater_wayfinding_magenta',color:0x9c3464,roughness:.6});
 const blue=new T.MeshStandardMaterial({name:'Chater_wayfinding_blue',color:0x254e79,roughness:.6});
 const dark=new T.MeshStandardMaterial({name:'Chater_entrance_dark_metal',color:0x293b38,roughness:.65,metalness:.35});
 const columns:number[]=[];const guardSegments:[Point,Point][]=[];
 function beam(a:Point,b:Point,r:number,mat:T.Material){const direction=new T.Vector3(...b).sub(new T.Vector3(...a));const matrix=new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(direction,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize()),new T.Vector3(1,1,1));g.put(new T.CylinderGeometry(r,r,direction.length(),6),mat,matrix);}
 function guard(a:Point,b:Point,mat=m.steel,height=1.04,pickets=false){guardSegments.push([a,b]);beam([a[0],a[1]+height,a[2]],[b[0],b[1]+height,b[2]],.035,mat);const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/(pickets?.18:2.3));for(let i=0;i<=n;i++){const p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/n)) as Point;beam(p,[p[0],p[1]+height,p[2]],pickets?.015:.027,mat);}}
 const run=(E.landing-E.toe)/E.steps,rise=(E.garden-E.street)/E.steps,width=E.right-E.left;
 // Separate tread and riser faces: no ramp or slab is left covering the stair.
 for(let i=0;i<E.steps;i++){
  const v=E.toe+i*run,y=E.street+(i+1)*rise;
  g.quad([E.left,y,v],[E.left,y,v+run],[E.right,y,v+run],[E.right,y,v],stone);
  g.quad([E.left,y-rise,v],[E.left,y,v],[E.right,y,v],[E.right,y-rise,v],riser);
  g.box((E.left+E.right)/2,y+.004,v+.065,width,.007,.025,joint);
  for(let u=E.left+1.25+(i%2)*.625;u<E.right;u+=1.25)g.box(u,y+.005,v+run/2,.009,.008,run-.035,joint);
 }
 g.box((E.left+E.right)/2,E.street-.22,(E.toe-48)/2,width,.22,E.toe+48,m.stone);
 for(const u of [E.left,E.right])for(let i=0;i<E.steps;i++){const v=E.toe+i*run,y=E.street+(i+1)*rise;g.quad([u,E.street-.2,v],[u,y,v],[u,y,v+run],[u,E.street-.2,v+run],riser);}
 // Tactile warning bands at the foot and head of the wide flight.
 for(const [v,y]of [[-46.24,E.street],[-40.45,E.garden]]){
  g.box((E.left+E.right)/2,y+.012,v,width,.018,.47,tactile);
  for(let u=E.left+.09;u<E.right;u+=.16)g.box(u,y+.031,v,.045,.014,.35,tactile);
 }
 for(const u of [E.left+.36,E.right-.36])guard([u,E.street+.12,E.toe-.15],[u,E.garden,E.landing+.75]);
 // L-shaped elevated link: opaque granite fascia, a shaded colonnade below,
 // and a narrow return alongside the existing glass viewing-walk staircase.
 const deckRing:Ring=[[-70,-41.6],[49,-41.6],[49,-37.6],[-70,-37.6]];
 g.prism(deckRing,E.deck-.45,.45,m.stone);
 for(const [a,b]of [[-70,42.5],[47.5,49]])g.box((a+b)/2,E.deck-.34,-41.52,b-a,1.2,.22,stone);
 for(const [a,b]of [[-70,42.5],[47.5,49]])g.box((a+b)/2,E.deck+.84,-41.52,b-a,.08,.34,m.coping);
 guardSegments.push([[-70,E.deck,-41.52],[42.5,E.deck,-41.52]],[[47.5,E.deck,-41.52],[49,E.deck,-41.52]]);
 for(let u=-70;u<49;u+=2.15)if(u<42.5||u>47.5)g.box(u,E.deck-.31,-41.645,.018,1.16,.012,joint);
 g.box(-10.5,E.deck-.445,-40.9,119,.035,.10,dark);
 for(let u=-66;u<45;u+=11.9){
  columns.push(u);g.cylinder(u,E.garden,-38.15,.22,E.deck-.45-E.garden,m.stone);
  // Fluted stainless jackets visible in the supplied street-level photograph.
  for(let j=0;j<12;j++){const angle=j/12*Math.PI*2;g.cylinder(u+Math.cos(angle)*.215,E.garden+.08,-38.15+Math.sin(angle)*.215,.018,E.deck-.55-E.garden,m.steel);}
  g.box(u,E.deck-.58,-39.55,.25,.13,3.8,m.stone);
 }
 guard([-70,E.deck,-37.72],[43,E.deck,-37.72],m.rail,1.05,true);
 // West portal continues into the perimeter gallery; keep it open.
 guard([49,E.deck,-41.6],[49,E.deck,-37.6],m.rail,1.05,true);
 // Recessed link visible between the two roadside service shafts.
 g.box(-13.74,E.deck-.45,-43.12,4.02,.45,3.3,m.stone);
 guard([-15.75,E.deck,-44.72],[-11.73,E.deck,-44.72],m.rail,1.05,true);
 // Greenery spilling over the planted parapet, leaving a clear walking strip.
 for(let u=-68;u<43;u+=2.7){g.box(u,E.deck,-38.16,2.5,.36,.73,m.stone);shrub(u,-38.16,1.2,.38,.49,false,E.deck+.36);}
 // Low pedestrian street fence with a broad opening opposite the stair.
 for(const [a,b]of [[-65,-51],[-45,-34],[-29,-27.5]])guard([a,E.street,-47.72],[b,E.street,-47.72],dark,1.04,true);
 // Twin-globe garden light and the magenta/blue Central wayfinding blades.
 const signU=-64.1,signV=-46.92,signY=E.street;
 g.cylinder(signU,signY,signV,.055,4.0,dark);
 for(const side of [-1,1]){beam([signU,signY+3.6,signV],[signU+side*.42,signY+3.83,signV],.035,dark);const sphere=new T.SphereGeometry(.19,12,8);sphere.translate(signU+side*.42,signY+3.94,signV);g.put(sphere,lamp);}
 g.box(signU,signY+2.53,signV,1.32,.3,.09,magenta);g.box(signU-.16,signY+2.1,signV,1.18,.3,.09,blue);g.box(signU+.06,signY+1.68,signV,1.1,.28,.09,blue);
 g.box(signU,signY+.2,signV,.43,.86,.13,magenta);
 // Direction arrows are geometry; no extra canvas textures or animation work.
 for(const y of [signY+2.67,signY+2.25,signY+1.82]){g.box(signU-.24,y,signV-.051,.38,.022,.015,m.coping);beam([signU-.44,y,signV-.065],[signU-.32,y+.1,signV-.065],.015,m.coping);beam([signU-.44,y,signV-.065],[signU-.32,y-.1,signV-.065],.015,m.coping);}
 function onDeck(u:number,v:number){return u>=-15.75&&u<=-11.73&&v>=-44.72&&v<=-41.6||u>=-70&&u<=49&&v>=-41.6&&v<=-37.6;}
 function height(u:number,v:number,reference:number){if(onDeck(u,v)&&reference>E.deck-.55)return E.deck;return entranceGround(u,v);}
 function blocked(u:number,v:number,y:number){
  if(v>1||v< -48||u< -75||u>51)return false;
  if(onDeck(u,v)&&y>E.deck-.45&&y<E.deck+.03)return true;
  if(y>E.garden&&y<E.deck-.45&&columns.some(x=>Math.hypot(x-u,v+38.15)<.49))return true;
  if(Math.hypot(u-signU,v-signV)<.38&&y<signY+3.2)return true;
  for(const [a,b]of guardSegments){const dx=b[0]-a[0],dz=b[2]-a[2],f=T.MathUtils.clamp(((u-a[0])*dx+(v-a[2])*dz)/(dx*dx+dz*dz),0,1),h=T.MathUtils.lerp(a[1],b[1],f);if(y>h+.08&&y<h+1.27&&Math.hypot(u-a[0]-dx*f,v-a[2]-dz*f)<.17)return true;}
  return false;
 }
 return{height,blocked,onDeck,stats:{steps:E.steps,stairWidth:width,colonnadeColumns:columns.length,deckHeight:E.deck,estimatedDimensions:true}};
}

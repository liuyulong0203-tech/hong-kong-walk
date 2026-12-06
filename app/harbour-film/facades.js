import * as T from 'three';
import lightIndex from './light-index.json';
import {baseLightUniforms,baseLightShader} from './podium.js';
import {roomUniforms,roomShader} from './glazing.js';
import {suiteLighting} from './waterfront.js';
import {lobbyTop,lobbySill} from './lobby.js';
import {bankEntryShader,bankEntryMaterial,addBankEntryFixtures} from './bank.js';
import {officeBounds} from './office.js';
const color=new T.Color(), normal=new T.Vector3(), point=new T.Vector3(), instance=new T.Matrix4(), transform=new T.Matrix4();
function shopTexture(){
 const cv=document.createElement('canvas');cv.width=1536;cv.height=256;const ctx=cv.getContext('2d');
 const tenants=[['海港茶室','HARBOUR TEA ROOM','#166957','#ffdfa4'],['明記冰室','MING KEE CAFE','#9c332e','#ffead0'],['東方唱片','ORIENT RECORDS','#203f60','#86dee4'],['花  店','FLORIST','#853b52','#ffccd1'],['金  行','GOLDSMITH','#693331','#ffdf83'],['南方書局','SOUTH BOOKS','#164d51','#ffe1b2']];
 tenants.forEach(([cn,en,bg,ink],i)=>{const x=256*i;ctx.fillStyle='#171c24';ctx.fillRect(x,0,256,256);
 const light=ctx.createLinearGradient(0,70,0,238);light.addColorStop(0,'#fff1ca');light.addColorStop(.25,'#b69a73');light.addColorStop(.7,'#514e4e');light.addColorStop(1,'#8f7260');ctx.fillStyle=light;ctx.fillRect(x+4,76,248,165);
 for(let k=0;k<27;k++){let xx=x+8+(k*59)%231,yy=116+Math.floor(k/9)*34;ctx.fillStyle=['#a75746','#f0c682','#56655e','#e8c7a2','#7c423a'][k%5];ctx.fillRect(xx,yy,6+k%9,8+k%13);}
 for(let k=0;k<3;k++){ctx.fillStyle='#4b4240';ctx.fillRect(x+5,137+33*k,246,4);}
 for(let k=0;k<5;k++){ctx.fillStyle='#232c31';ctx.fillRect(x+k*62,73,4,174);}
 ctx.fillStyle=bg;ctx.fillRect(x+2,7,252,65);ctx.strokeStyle=ink;ctx.strokeRect(x+5,10,246,58);ctx.fillStyle=ink;ctx.textAlign='center';ctx.font='bold 36px PingFang TC,sans-serif';ctx.fillText(cn,x+128,47,236);ctx.font='bold 12px Helvetica';ctx.fillText(en,x+128,63);
 });const tex=new T.CanvasTexture(cv);tex.wrapS=T.RepeatWrapping;tex.anisotropy=8;return tex;
}
// A negative surface id keeps planted materials out of architectural glass and stone lighting.
const gardenSurface=-2;
const gardenMaterial=/^(?:Garden_(?:individual_leaves|dense_inner_foliage|fern_leaflets|flower_petals|textured_branches|dark_mulch)|Henderson_(?:dense_living_leaves|dense_green_backing|court_fine_leaf|living_wall$|ground_planting_soil|garden_soil))/i;
const photoLayout=lightIndex;
const photoLight=await new T.TextureLoader().loadAsync('/film-materials/window-radiance.png');
photoLight.flipY=false;photoLight.generateMipmaps=false;
photoLight.minFilter=T.LinearFilter;photoLight.magFilter=T.LinearFilter;
export function surface(){
 return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{...baseLightUniforms,...roomUniforms,photoLight:{value:photoLight},focusDepth:{value:750},shopAtlas:{value:shopTexture()}},vertexShader:`
 attribute vec3 lightUV;varying float coastalOffice;varying vec2 lightAddress;attribute float glazing;attribute float blockSeed;varying float roomSeed; varying vec3 pos,norm,tint;varying float pane;
 void main(){lightAddress=lightUV.xy;coastalOffice=lightUV.z;pos=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;tint=color;pane=glazing;roomSeed=blockSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec3 pos,norm,tint;varying float pane;
 varying float coastalOffice;varying float roomSeed;varying vec2 lightAddress;uniform sampler2D photoLight;
 ${baseLightShader}

 ${roomShader}
 ${suiteLighting}
 uniform float focusDepth; uniform sampler2D shopAtlas;float hash(vec2 p){return fract(sin(dot(mod(p,1597.),vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec3 n=normalize(norm);float light=.35+.55*abs(dot(n,normalize(vec3(-.36,.75,-.64))));
 vec3 c=tint*light;
 if(roomSeed<0. && abs(pane-1.)<.02 && pos.y<=${lobbyTop} && pos.y>${lobbySill})discard;
 if(abs(n.y)<.79)c+=vec3(.009,.016,.026)*(.5+.5*sin(pos.y*.047));
 if(pane>.2&&pane<1.5&&abs(n.y)<.8){
 vec2 facade=abs(n.x)>abs(n.z)?vec2(0.,1.):vec2(1.,0.);
 vec3 view=normalize(cameraPosition-pos);
 vec2 cell=vec2(dot(pos.xz,facade)*.198,pos.y*.305);
 if(roomSeed<0.){
  vec3 p=pos; if(${officeBounds})discard;
  vec2 radial=normalize(pos.xz-vec2(291.89,580.49));
  facade=vec2(-radial.y,radial.x);
  cell.x=(atan(radial.y,radial.x)*.1591549431+.5)*32.;
 }
 c+=windowLight(cell,roomSeed,vec2(dot(view.xz,facade),view.y),pos,n);
 if(roomSeed>=0.&&!(pos.x>1280.&&pos.x<1570.&&pos.z<413.)&&pane>.9&&pos.y>3.5&&pos.y<8.8&&length(cameraPosition-pos)<350.){float along=(abs(n.x)>abs(n.z)?pos.z:pos.x);vec2 uv=vec2(along/49.,clamp((pos.y-3.5)/5.3,0.,1.));vec3 retail=texture2D(shopAtlas,uv).rgb; c=mix(c,pow(retail,vec3(2.0))*.98,.90);}
 }else if(pane>7.5){
  float redTruss=smoothstep(41.,75.,pos.y)*(.44+.56*smoothstep(-.18,.7,n.z));
  c=mix(vec3(.21,.26,.30),vec3(.73,.109,.075)*redTruss+vec3(.17,.072,.046),1.-daylight);
 }else if(pane>6.5){
  vec3 eye=normalize(cameraPosition-pos),r=reflect(-eye,n);
  float grazing=pow(1.-clamp(abs(dot(eye,n)),0.,1.),3.);
  float along=abs(n.x)>abs(n.z)?pos.z:pos.x;
  vec2 bay=vec2(along/2.05,(pos.y-5.55)/3.12),dist=min(fract(bay),1.-fract(bay));
  vec2 aa=clamp(fwidth(bay),.001,.12);
  vec2 clear=smoothstep(vec2(.015,.012)-aa,vec2(.015,.012)+aa,dist);
  float paneLight=.93+.12*roomHash(floor(bay));
  vec3 sky=daylightGlazing(pos,n,.5,max(aa.x,aa.y),glassTime);
  float skyline=smoothstep(-.11,.26,r.y+.055*cos(14.*r.x)+.035*sin(11.*r.z));
  float strip=pow(max(0.,dot(r,normalize(vec3(.31,.04,-.95)))),38.);
  c=(vec3(.070,.074,.076)+sky*daylight*.20+
     (vec3(.027,.032,.037)*skyline+vec3(.048,.039,.030)*strip)*(1.-daylight))*
     paneLight*(.82+.55*grazing);
  c=mix(vec3(.014,.016,.018),c,clear.x*clear.y);
 }else if(pane>3.5&&abs(n.y)<.82){
 float side=abs(n.x)>abs(n.z)?pos.z:pos.x;vec2 cell=vec2(side/2.32,pos.y/3.48),aa=max(fwidth(cell),.004);vec2 f=fract(cell);vec2 grid=smoothstep(vec2(.045,.115)-aa,vec2(.045,.115)+aa,min(f,1.-f));
 float band=1.-smoothstep(.04-aa.y,.11+aa.y,min(f.y,1.-f.y));
 vec3 eye=normalize(cameraPosition-pos);
 c=windowLight(vec2(cell.x*.5,cell.y),roomSeed,vec2(abs(n.x)>abs(n.z)?eye.z:eye.x,eye.y),pos,n);
 if(pane<4.5)c+=band*vec3(.19,.22,.235);else if(pane<5.5)c+=(1.-grid.x)*vec3(.22,.19,.15);else c+=vec3(.043,.064,.075)*step(.75,fract(cell.y/7.));
 }else if(pane>2.5){float u=(abs(n.x)>abs(n.z)?pos.z:pos.x); float bay=.6+.4*cos(u*1.8);float panel=fract(u*.48);float storey=fract(pos.y*.30);
 float edge=smoothstep(.025,.12,min(panel,1.-panel))*smoothstep(.025,.12,min(storey,1.-storey));
 vec3 lobby=mix(vec3(.09,.095,.088),vec3(.68,.39,.16),.35+.65*hash(vec2(floor(u*.48),floor(pos.y*.30))));
 c=mix(vec3(.09,.11,.13),lobby,edge)*(.55+.45*bay); }else if(pane>1.5){c=tint*(1.55+.28*light);}
 float evening=1.-smoothstep(.12,.92,daylight);
 // The bank's dark curtain wall and roof read as continuous triangular planes.
 if(abs(roomSeed-4094.)<.1 && pane<1.5){
  c*=mix(vec3(1.),vec3(.31,.36,.40),evening);
 }
 if(abs(roomSeed-4094.)<.1 && pane>1.5 && pane<2.5){
  // The diagonals provide the night's outline against the quieter glass.
  c=mix(c,tint*vec3(1.30,1.23,1.11),evening);
 }
 if(roomSeed<0. && abs(pane-1.7)<.05){
  // Catch individual folds at different heights, with slow movement at the transoms.
  float crease=atan(pos.z-580.49,pos.x-291.89);
  float run=.5+.5*cos(pos.y*.052+crease*2.0+glassTime*.14);
  float transom=pow(.5+.5*cos(pos.y*1.57),8.);
  float glow=.14+.49*smoothstep(.63,.96,run)+.075*transom*run;
  vec3 fold=mix(vec3(.16,.37,.69),vec3(.58,.81,1.0),smoothstep(20.,188.,pos.y));
  c=mix(c,fold*glow,evening);
 }
 // Reconstruct only the emitted illumination. The 3D curtain wall, rooms, parallax,
 // rain and reflections retain their own geometry and motion in both projections.
 bool ifc=abs(roomSeed-4096.)<.1,jardine=abs(roomSeed-4097.)<.1;
 bool glass=((pane>.2&&pane<1.5)||(pane>3.5&&pane<6.5)||ifc||jardine)&&abs(n.y)<.85;
 if(lightAddress.x>0. && glass && evening>0. && (roomSeed>=0. || pos.y>19.)){
  vec4 field=texture2D(photoLight,lightAddress/vec2(textureSize(photoLight,0)));
  float occ=field.a;
  float brilliance=max(field.r,max(field.g,field.b));
  vec3 chroma=max(vec3(.025),field.rgb/max(brilliance,.025));
  vec3 lamp=pow(chroma,vec3(2.95))*pow(brilliance,1.85)*1.70;
  vec2 bay=vec2((abs(n.x)>abs(n.z)?pos.z:pos.x)*.27,pos.y*.265);
  vec2 id=floor(bay),uv=fract(bay);
  float floorKey=roomHash(vec2(id.y,roomSeed*.21));
  float suite=roomHash(vec2(floor(id.x/3.),id.y)+roomSeed);
  float individual=roomHash(id+vec2(roomSeed*.097,27.41));
  float key=mix(suite,individual,.55)+.14*(floorKey-.5);
  // Spread the triangular sum back over [0,1] to retain photographed occupancy.
  key=clamp(key,0.,1.);key=key<.5?2.*key*key:1.-2.*(1.-key)*(1.-key);
  occ*=.87;
  float illuminated=smoothstep(1.-occ-.045,1.-occ+.045,key);
  vec2 aa=clamp(fwidth(bay)*.44,vec2(.001),vec2(.22));
  vec2 grid=smoothstep(vec2(.025,.065)-aa,vec2(.025,.065)+aa,min(uv,1.-uv));
  float room=mix(.24,1.15,smoothstep(.018,.48,dot(c,vec3(.22,.70,.08))));
  float micro=.59+.41*roomHash(id+roomSeed*.17);
  float far=smoothstep(.56,2.5,max(fwidth(bay.x),fwidth(bay.y)));
  float fitout=.40+.60*roomHash(vec2(id.x*1.73,roomSeed*.33+id.y));
  float ceiling=.48+.52*smoothstep(.35,.78,uv.y);
  float emission=mix(illuminated*grid.x*grid.y*micro*fitout*ceiling*(.57+.43*room),occ*.42,far);
  float neon=max(field.r,max(field.g,field.b))-min(field.r,min(field.g,field.b));
  emission+=.36*smoothstep(.35,.72,neon)*occ*max(1.-grid.y,.24);
  vec3 unlit=mix(vec3(.004,.006,.012),vec3(.019,.030,.048),.4+.4*abs(n.z));
  vec3 measured=unlit+lamp*emission;
  if(ifc || abs(roomSeed-4095.)<.1){
   float offices=smoothstep(1.-field.a-(ifc?.073:.15),1.-field.a+.06,key);
   float openBay=mix(.23,.97,grid.x*grid.y);
   emission=mix(offices*openBay*(.50+.50*micro)*(.74+.26*ceiling),field.a*.91,far);
   measured=unlit+lamp*emission*(ifc?.86:1.10);
  }
  if(jardine){
   vec2 hole=(fract(bay*vec2(.72,1.))-.5)*vec2(1.35,1.);
   float aperture=smoothstep(.12,.24+aa.y,length(hole));
   measured=mix(vec3(.016,.032,.041),unlit+lamp*mix(.17,.66,occ),aperture);
  }
  if(abs(roomSeed-4094.)<.1)measured=mix(c,unlit+lamp*emission*.22,.18);
  if(abs(roomSeed-4095.)<.1)measured=unlit+mix(lamp,vec3(1.18,.76,.39)*dot(lamp,vec3(.24,.67,.09)),.55)*emission*1.10;
  if(roomSeed<0.)measured=c; // Maintain the individually lit blue curved glass and occupied office.
  c=mix(c,measured,evening);
 }
 if(ifc && pos.y>393.){float k=smoothstep(393.,407.,pos.y);float rib=.5+.5*cos(atan(pos.z-11.22,pos.x+2.31)*48.);
  c=mix(c,vec3(1.30,.75,.27)*(.31+.73*rib)+vec3(.27,.23,.16)*k,evening*k);}
 if(abs(roomSeed-4095.)<.1 && pane<.2 && abs(n.y)<.9){
  float facingRoom=roomHash(vec2(floor(pos.y*.255),317.4));
  vec3 framework=vec3(.053,.040,.032)+vec3(.10,.074,.048)*facingRoom;
  c=mix(c,framework,evening);
 }
 float facing=.48+.5*max(0.,dot(n,normalize(vec3(-.60,.48,.69))));
 if(pane==${gardenSurface}.){
  float leafLight=.70+.50*abs(dot(n,normalize(vec3(-.60,.68,.42))));
  c=tint*mix(.22+.22*light,leafLight,daylight);
 }else if(pane<.2 || (pane>1.5 && pane<2.5)){
  vec3 stone=(vec3(.15,.18,.20)+tint*.65)*facing;
  c=mix(c,stone,daylight*.88);
  c+=afterglow*vec3(.24,.109,.050)*facing;
 }
 c*=1.-daylight*.55*(1.-facing);
 // Match the reference's lit-window exposure while holding the boundary of a lit bay.
 // A linear-light shoulder reduces the peaks without lifting any unoccupied windows.
 if(lightAddress.x>0. && (ifc||abs(roomSeed-4095.)<.1||jardine) && glass){
  float L=dot(c,vec3(.2126,.7152,.0722));
  float shoulder=jardine?.74:.57;
  float mapped=min(L,.145)+max(0.,L-.145)*shoulder;
  c*=mix(1.,mapped/max(.0001,L),evening);
 }
 // From the ridge, the south-facing windows in the near district are visible between the harbour landmarks.
 float ridgeView=mix(smoothstep(1300.,2700.,cameraPosition.z)*smoothstep(250.,440.,cameraPosition.y),.88,peakLight);
 if(ridgeView>.001 && abs(n.y)<.8 && pane>.2 && pane<1.5 && lightAddress.x<=0.){
  float along=abs(n.x)>abs(n.z)?pos.z:pos.x;
  vec2 bay=vec2(along*.21,pos.y*.255),suite=floor(bay*vec2(.5,1.));
  float live=smoothstep(.69,.85,roomHash(suite+roomSeed));
  float warm=roomHash(vec2(roomSeed,suite.y));
  c+=ridgeView*live*mix(vec3(.055,.12,.18),vec3(.40,.21,.073),warm)*(.4+.6*smoothstep(.04,.28,fract(bay.y)));
 }
 if(ridgeView>.001 && abs(pos.x-95.)<55. && abs(pos.z+1991.)<56. && pos.y>45. && abs(n.y)<.8){
  float bay=(abs(n.x)>abs(n.z)?pos.z:pos.x)*.20,floorId=floor(pos.y*.258);
  float on=smoothstep(.56,.87,roomHash(vec2(floor(bay),floorId)));
  c+=ridgeView*(vec3(.045,.077,.12)+vec3(.22,.27,.38)*on*(.35+.65*smoothstep(.16,.45,fract(pos.y*.258))));
 }
 if(pos.x>1415. && pos.x<1520. && pos.z>530. && pos.z<650. && abs(roomSeed-217.)<.01){
  vec2 delta=pos.xz-vec2(1465.77,593.35);
  float angle=atan(delta.y,delta.x);
  float panel=fract(angle*.477465+.24)-.5;
  float bundle=1.-smoothstep(.091,.106,abs(panel));
  float stripes=.18+.82*smoothstep(-.40,.28,cos(panel*156.));
  float levels=smoothstep(65.,73.,pos.y)*(1.-smoothstep(172.,178.,pos.y))+smoothstep(192.,198.,pos.y)*(1.-smoothstep(272.,283.,pos.y));
  c=c*.54+vec3(2.00,.88,.095)*bundle*stripes*levels;
  if(pos.y>302. && pos.y<333. && abs(n.y)<.76)c+=vec3(.21,.16,.077)*smoothstep(.55,.92,fract(pos.y*.17));
  if(pos.y>338.)c+=pos.y<344.?vec3(.92,.018,.024):vec3(.55,.60,.76)*(.38+.62*smoothstep(.25,.56,fract(pos.y*.21)));
 }
 if((pane>=4.&&pane<=6.) && pos.x>1150.&&pos.x<1835.&&pos.z>410.&&pos.z<720.&&abs(n.y)<.8){
  vec2 bay=vec2((abs(n.x)>abs(n.z)?pos.z:pos.x)*.20,pos.y*.25);
  float suite=roomHash(vec2(floor(bay.x*.32),floor(bay.y))+roomSeed);
  float light=smoothstep(.71,.90,suite)*smoothstep(.06,.27,fract(bay.y));
  vec2 window=fract(bay),edge=min(window,1.-window);
  float aperture=smoothstep(.012,.14,edge.x)*smoothstep(.055,.22,edge.y);
  float key=roomHash(floor(bay)+roomSeed*.13);
  vec3 unlit=vec3(.014,.021,.038)*(.76+.32*key);
  c=unlit+c*.14+mix(vec3(.30,.36,.45),vec3(.72,.39,.18),suite)*light*aperture*(.22+.78*key);
 }
 if(ridgeView>.001 && abs(n.y)<.8 && pane>.2 && pane<1.5 && roomSeed>=0. && roomSeed<4094. && pos.z>600.){
  vec2 bay=vec2((abs(n.x)>abs(n.z)?pos.z:pos.x)*.245,pos.y*.29);
  float floorKey=roomHash(vec2(roomSeed,floor(bay.y)));
  float k=roomHash(floor(bay)+roomSeed*.14),on=smoothstep(.81,.97,.90*k+.10*floorKey);
  vec2 f=fract(bay);float open=smoothstep(.012,.19,min(f.x,1.-f.x))*smoothstep(.05,.22,min(f.y,1.-f.y));
  vec3 windowTone=mix(vec3(.30,.43,.64),vec3(.99,.53,.20),smoothstep(.19,.73,roomHash(vec2(roomSeed,floor(bay.x*.3)))));
  c=mix(c,vec3(.013,.020,.032)+c*.15+windowTone*on*open,ridgeView);
 }
 if(pos.x>1550. && pos.x<1850. && pos.z>439. && pos.z<630. && pane>=4. && pane<=6.){
  // Local accents at Great Eagle and Harbour Centre, on the occupied skyline only.
  bool eagle=abs(roomSeed-2670.)<.01, harbourCentre=abs(roomSeed-2669.)<.01;
  if((eagle||harbourCentre) && pos.y>106. && abs(n.y)<.8){
   float along=abs(n.x)>abs(n.z)?pos.z:pos.x,strip=abs(fract(along*.21+.5)-.5);
   float fluting=1.-smoothstep(.045,.11+min(.13,fwidth(along)*.06),strip);
   float zone=smoothstep(107.,120.,pos.y);
   c+=zone*fluting*(eagle?vec3(.085,.13,1.12):vec3(.055,.80,.91));
  }
 }
 if(ifc && pos.y<393.)c*=1.-ridgeView*.54;
 if(roomSeed<0. && pos.y<36.){
  vec3 irradiance=podiumIrradiance(pos)*(1.-daylight);
  float surfaceResponse=(.27+.73*abs(n.y))*(abs(pane-7.)<.05?.47:1.);
  if(pane==${gardenSurface}.)c+=tint*irradiance*(1.4+light);
  else c+=irradiance*surfaceResponse;
  if(pane>8.5&&pane<9.5)c=mix(vec3(1.31,.86,.46),vec3(.24,.25,.25)*light,daylight);
  if(pane>10.5&&pane<11.5){
   float y=pos.y,along=abs(n.x)>abs(n.z)?pos.z:pos.x;
   float trim=1.-smoothstep(.018,.095,abs(y-14.65));
   float highlight=.5+.5*cos(along*3.2+normalize(cameraPosition-pos).x);
   c=vec3(.030,.040,.045)+irradiance*.17+mix(vec3(.33,.255,.15),vec3(.11,.13,.14),daylight)*(trim+.15*highlight*smoothstep(8.,14.4,y));
  }
  if(pane>.2&&pane<1.5&&pos.y<32.){
   vec3 view=normalize(cameraPosition-pos),ray=reflect(-view,n);
   float lower=(1.-smoothstep(22.,32.,pos.y))*(.34+.66*smoothstep(-.70,.05,-n.y));
   float ribbon=pow(.5+.5*cos(ray.x*8.+ray.z*4.+pos.y*.18),4.);
   c+=lower*ribbon*(mix(vec3(.13,.085,.038),vec3(.064,.084,.10),daylight)+irradiance*.50);
  }
  if(pane>9.5&&pane<10.5){
   vec3 eye=normalize(cameraPosition-pos);
   float along=dot(pos.xz,vec2(n.z,-n.x)),grazing=pow(1.-abs(dot(eye,n)),2.);
   float bay=fract(along/2.28),joint=smoothstep(.012,.055,min(bay,1.-bay));
   float back=along-1.4*dot(eye,vec3(n.z,0.,-n.x));
   float recess=.5+.5*cos(back*.72);
   float upper=smoothstep(10.1,17.5,pos.y);
   vec3 interior=vec3(.23,.112,.039)*(.38+.62*recess)+vec3(.64,.37,.135)*upper*(.54+.46*recess);
   vec3 dayGlass=hendersonLowerDayGlass(pos,n,fwidth(along)*.25,glassTime);
   interior=mix(interior,dayGlass*(.86+.12*recess+.12*grazing),daylight);
   float mullion=smoothstep(.012,.085,min(fract(along/4.56),1.-fract(along/4.56)));
   float transom=.80+.20*smoothstep(.025,.13,abs(fract((pos.y-5.8)/3.45+.5)-.5));
   c=vec3(.031,.042,.048)+joint*mullion*transom*(interior+irradiance*.49)+grazing*vec3(.035,.055,.073);
  }
 }
 if(roomSeed<0. && pos.y<32.1){
  if(abs(pane-12.)<.1){
   vec2 q=pos.xz-vec2(291.89,580.49);
   float graze=.55+.35*cos(q.x*.27-q.y*.22)+.10*cos(pos.y*.81);
   c=mix(vec3(.28,.15,.072),vec3(.84,.55,.27),graze);
   c=mix(c,vec3(.26,.27,.27)*(.55+.45*graze),daylight);
  }
  if(abs(pane-13.)<.1)c=mix(vec3(1.15,.78,.38),vec3(.25,.26,.26)*light,daylight);
  if(abs(pane-1.7)<.05 && pos.y<=${lobbyTop})c=mix(vec3(.42,.29,.16),vec3(.24,.27,.29)*light,daylight);
 }
 if(glass && evening>0.){
  if(coastalOffice>.5)c+=evening*occupiedOffices(pos,n,roomSeed,false);
  if(abs(roomSeed-4095.)<.1){
   float lower=1.-smoothstep(129.,190.,pos.y);
   c+=evening*lower*occupiedOffices(pos,n,roomSeed,true);
  }
 }
 if(roomSeed<0. && abs(pane-14.)<.1){
  // The recessed backing is visible through the existing petal-shaped openings.
  float gold=smoothstep(116.,122.,pos.y)*(1.-smoothstep(133.,138.,pos.y));
  float wash=.72+.28*cos((pos.y-126.)*.64);
  c=mix(vec3(.013,.022,.031),vec3(.93,.49,.105)*wash,gold);
 }
 if(roomSeed<0. && abs(pane-15.)<.1)c=vec3(.44,.47,.49);
 if(roomSeed<0. && ((abs(pane-1.)<.02 && pos.y<=${lobbySill}) || abs(pane-16.)<.1)){
  // The dark apron is drawn in the opaque pass and occludes the ceiling and piers behind it.
  vec3 reflected=reflect(normalize(pos-cameraPosition),n);
  float sky=smoothstep(-.18,.38,reflected.y);
  float street=pow(max(0.,cos(reflected.x*9.+reflected.z*4.)),10.)*(1.-sky);
  float curveLight=.5+.5*dot(n,normalize(vec3(-.32,-.66,.68)));
  c=mix(vec3(.105,.119,.136),vec3(.154,.177,.203),.58*sky+.42*curveLight)
    +vec3(.027,.025,.021)*street;
  vec3 dayPanel=hendersonLowerDayGlass(pos,n,.12,glassTime);
  c=mix(c,dayPanel*(.72+.18*curveLight+.10*sky),daylight);
 }
 if(abs(roomSeed-4094.)<.1 && abs(pane-1.)<.02 && abs(n.y)<.36 && pos.y>24.){
  // Long occupied suites create staggered cream-coloured rows behind the white frame.
  float along=dot(pos.xz,vec2(n.z,-n.x));
  float storey=pos.y/4.05, floorId=floor(storey), fy=fract(storey);
  float a=clamp(fwidth(storey)*.42,.004,.14);
  float floorKey=roomHash(vec2(floorId,77.));
  float mask=smoothstep(.44,.67,floorKey);
  float band=smoothstep(.35-a,.43+a,fy)*(1.-smoothstep(.70-a,.77+a,fy));
  float suite=.5+.5*cos(along*.15+floorKey*28.+.42*sin(along*.25));
  float run=smoothstep(.12,.39,suite);
  float mull=fract(along/1.625), paneClear=smoothstep(.018,.087,min(mull,1.-mull));
  float deskLight=.44+.56*roomHash(vec2(floor(along/2.8),floorId));
  float em=mask*band*run*mix(.16,1.,paneClear)*deskLight;
  em=mix(em,.066,smoothstep(.49,1.8,fwidth(storey)));
  c+=evening*vec3(.69,.61,.46)*em;
 }
 ${bankEntryShader}
 vec3 photoAir=c;
 float depth=length(cameraPosition-pos);float back=smoothstep(focusDepth+12.,focusDepth+630.,depth);float highlights=smoothstep(.16,.68,max(c.r,max(c.g,c.b)));c=mix(c,vec3(.009,.023,.048),back*(.66-.45*highlights)*eveningAir);c=mix(c,vec3(.017,.044,.078),eveningAir*(1.-exp(-depth*.00019)));
 // The captured radiance already includes the atmosphere between the shore and the camera.
 if(lightAddress.x>0.)c=mix(c,photoAir,evening*.91);
 c=mix(c,vec3(.57,.67,.73),daylight*eveningAir*(1.-exp(-depth*.00016)));
 c=mix(c,vec3(.52,.32,.30),afterglow*eveningAir*(1.-exp(-depth*.00030)));
 if(peakLight>0.){vec3 streetColor=c;
 if(abs(n.y)<.88 && glass){
  float side=abs(n.x)>abs(n.z)?pos.z:pos.x;
  vec2 bay=vec2(side*.37,pos.y*.275);vec2 edge=abs(fract(bay)-.5);vec2 aa=clamp(fwidth(bay),.03,.5);
  vec2 open=1.-smoothstep(vec2(.26,.22)-aa*.4,vec2(.26,.22)+aa*.4,edge);
  float suite=roomHash(vec2(floor(bay.x*.28)+roomSeed,floor(bay.y)));
  float lit=smoothstep(.61,.87,suite)*(.18+.82*open.y)*(.53+.47*open.x);
  if((ifc && pos.y<393.) || abs(roomSeed-4095.)<.1){
   vec3 color=ifc?vec3(.86,.77,.54):vec3(.9,.61,.3);
   c=mix(c,vec3(.012,.019,.022)+color*lit,.91);
  }else if(roomSeed>=0. && !ifc && !jardine && abs(roomSeed-4094.)>.1 && pos.z>100.){
   c=c*vec3(.70,.50,.33)+vec3(.28,.16,.056)*lit*(.2+.8*roomHash(vec2(roomSeed,14.)));
  }
 }
 c=mix(streetColor,c,peakLight);}
 gl_FragColor=vec4(c,1.);}`});
}
function buffers(){return {p:[],n:[],c:[],g:[],s:[],uv:[],layout:null,coastal:0,seed:0};}
function vertex(b,p,n,c,g){b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);b.c.push(c.r,c.g,c.b);b.g.push(g);b.s.push(b.seed);
 const l=b.layout;
 if(l){const [tile,start,span,base,h]=l;
  const cut=v=>Math.max(0,Math.min(1,v));
  b.uv.push((tile%32)*12+.5+11*cut((-.70*p.x-.714*p.z-start)/span),
   Math.floor(tile/32)*84+.5+83*cut((p.y-base)/h),b.coastal);
 }else b.uv.push(-1,-1,b.coastal);}
function finish(b,mat){const g=new T.BufferGeometry();for(const [a,n,s] of [['p','position',3],['n','normal',3],['c','color',3],['g','glazing',1],['s','blockSeed',1],['uv','lightUV',3]])g.setAttribute(n,new T.Float32BufferAttribute(b[a],s));return new T.Mesh(g,mat);}
function nightMaterial(name,src,kind){
 const col=src.color??new T.Color(.4,.4,.4), tag=name.toLowerCase();
 if(kind==='henderson' && gardenMaterial.test(src.name))return [col,gardenSurface];
 if(kind==='boc'){
  const entry=bankEntryMaterial(tag);
  if(entry)return [col,entry];
 }
 if(kind==='plaza'){
  if(/curtain|sloping_glass|upper_plant_glazing/.test(tag))return [new T.Color('#394e60'),5];
  if(/mast|pinnacle|beacon|pyramid_hip|tripod_crown_leg|steel_spire/.test(tag))return [new T.Color('#d9bb84'),2];
  if(/silver|ceramic|mullion|gold/.test(tag))return [new T.Color(/gold/.test(tag)?'#b19267':'#657a89'),0];
  if(/glass/.test(tag))return [new T.Color('#374a55'),5];
 }
 if(kind==='icc'&&(src.metalness||0)>.25)return [new T.Color('#435974'),1];
 if(kind==='ckc'&&/mullion|parapet|mechanical/.test(tag))return [new T.Color('#8daebf'),0];
 if(kind==='ckc'&&/architectural_glass/.test(tag))return [new T.Color('#406078'),1];
 if(kind==='boc'&&/diagonal|megaframe|mast|corner_column|_(vertical|roof|inclined)_edge/.test(tag))return [new T.Color('#d3e5ec'),2];
 if(kind==='hsbc'&&/truss/.test(tag))return [new T.Color('#c9a8a2'),8];
 if(kind==='hsbc'&&/round_column_casings|folded_edges|truss/.test(tag))return [new T.Color('#bbcbd6'),0];
 if(kind==='ckc'&&/belt|crown|parapet/.test(tag))return [new T.Color('#b8cbd3'),0];
 // The podium glass belongs to the landmark itself, including the external lift.
 if(kind==='henderson'&&/podium_warm_linear_lights/.test(tag))return [new T.Color('#ffe0aa'),13];
 if(kind==='henderson'&&/lobby_(upper_walkable_stone|curved_silver_soffit)|podium_(champagne_curved_walls|warm_stone|ivory_soffit|satin_metal|mirror_panels)/.test(tag))return [new T.Color('#cba67f'),12];
 if(kind==='henderson'&&/recessed_yellow_light|gallery_lights|ground_champagne_light|forecourt_warm_wayfinding/.test(tag))return [new T.Color('#ffdcab'),9];
 if(kind==='henderson'&&/lift_reflective_glass_shaft/.test(tag))return [new T.Color('#4a5154'),11];
 if(kind==='henderson'&&/ground_entry_green_glass/.test(tag))return [new T.Color('#515657'),10];
 if(kind==='henderson'&&/^(architectural_glass_henderson_(lobby|auxiliary)|henderson_lift_reflective_glass_shaft|henderson_ground_entry_green_glass)( |$)/.test(tag))return [new T.Color('#515657'),7];
 if(kind==='henderson'&&/facade_glass_return_to_ground_curtain/.test(tag))return [new T.Color('#233044'),16];
 if(kind==='henderson'&&/recessed_louvres/.test(tag))return [new T.Color('#4c4435'),14];
 if(kind==='henderson'&&/roof_pearl_glazing_grid/.test(tag))return [new T.Color('#b0bac3'),15];
 if(kind==='henderson'&&/pearl_white|edge_trim/.test(tag))return [new T.Color('#acdae1'),1.7];
 if(kind==='henderson'&&/architectural_glass/.test(tag))return [new T.Color('#456471'),1];
 if(kind==='wheel'&&/rim|ring|light|led|capsule|gondola|spoke/.test(tag))return [new T.Color(/capsule|gondola/.test(tag)?'#fff0c7':/spoke/.test(tag)?'#f1c5b7':'#ffa873'),2];
 if(kind==='hkcec'&&/metal_eave|terrace_band/.test(tag))return [new T.Color('#ffe0a1'),2];
 if(kind==='hkcec'&&/glass|glazed/.test(tag)&&!/fin|joint|vertical/.test(tag))return [new T.Color('#947557'),3];
 if(kind==='hkcec'&&/metal_skin|roof|shell|canopy|fascia/.test(tag))return [new T.Color('#a5bbc5'),0];
 if(kind==='ifc'&&/crown|spire/.test(tag))return [new T.Color('#9cafbb'),1.6];
 if(/glass|glaz|curtain|window|facade_panel/.test(tag))return [new T.Color('#25435a'),1];
 if(/neon|led_|light_strip|illuminated|crown_light/.test(tag))return [new T.Color('#f5dcaa'),2];
 const roof=kind==='hkcec'&&/roof|shell|rib/.test(tag);
 return [col.clone().lerp(new T.Color(roof?'#94a6b8':'#667a89'),roof?.5:.32).multiplyScalar(roof?.64:.45),0];
}
function bakeLandmarkPart(original,record,mat){
 const b=buffers(),bounds=new T.Box3(),nm=new T.Matrix3();
 b.layout=photoLayout[record.id];
 b.seed=record.kind==='ifc'?4096:record.kind==='jardine'?4097:record.kind==='henderson'?-1:record.kind==='boc'?4094:record.kind==='ckc'?4095:record.id%4093;
 original.traverse(o=>{
  if(!o.isMesh)return;
  const geo=o.geometry,attr=geo.attributes,ix=geo.index;
  for(let inst=0;inst<(o.isInstancedMesh?o.count:1);inst++){
   transform.copy(o.matrixWorld);
   if(o.isInstancedMesh){o.getMatrixAt(inst,instance);transform.multiply(instance);}
   nm.getNormalMatrix(transform);
   const groups=Array.isArray(o.material)?geo.groups:[{start:0,count:ix?ix.count:attr.position.count,materialIndex:0}];
   for(const group of groups){
    const src=Array.isArray(o.material)?o.material[group.materialIndex]:o.material;
    const [col,glazing]=nightMaterial(o.name+' '+src.name,src,record.kind);
    const leafColors=glazing===gardenSurface && src.vertexColors && attr.color;
    for(let i=group.start;i<group.start+group.count;i++){
     const k=ix?ix.getX(i):i;
     point.fromBufferAttribute(attr.position,k).applyMatrix4(transform);
     if(attr.normal)normal.fromBufferAttribute(attr.normal,k).applyNormalMatrix(nm);else normal.set(0,1,0);
     bounds.expandByPoint(point);
     const albedo=leafColors?color.fromBufferAttribute(leafColors,k).multiply(col):col;
     vertex(b,point,normal,albedo,glazing);
    }
   }
  }
 });
 const mesh=finish(b,mat);mesh.name=record.en;mesh.userData.bounds=bounds;return mesh;
}
export function filmLandmark(original,record,mat){
 if(record.kind==='wheel')original.rotation.y=-33*Math.PI/180;
 if(record.kind==='boc')addBankEntryFixtures(original);
 original.updateMatrixWorld(true);
 if(record.kind!=='wheel')return bakeLandmarkPart(original,record,mat);

 // The city renderer bakes landmarks in world space. Keep moving assemblies separate.
 const wheel=new T.Group(), center=new T.Vector3(), axis=new T.Vector3(0,0,1);
 original.getObjectByName('main-horizontal-axle').getWorldPosition(center);
 axis.transformDirection(original.matrixWorld);
 const cabins=[];
 let rim;
 for(const part of original.children){
  if(part.name==='upright-red-gondolas'){
   for(const cabin of part.children){
    const mesh=bakeLandmarkPart(cabin,record,mat);
    const offset=new T.Vector3();
    cabin.getObjectByName('gondola-bearing-sleeve').getWorldPosition(offset).sub(center);
    cabins.push({mesh,offset});wheel.add(mesh);
   }
  }else{
   const mesh=bakeLandmarkPart(part,record,mat);
   wheel.add(mesh);
   if(part.name==='double-plane-white-steel-wheel')rim=mesh;
  }
 }
 wheel.name=record.en;
 wheel.userData.setTime=seconds=>{
  rim.quaternion.setFromAxisAngle(axis,seconds*Math.PI/120);
  rim.position.copy(center).applyQuaternion(rim.quaternion).negate().add(center);
  for(const {mesh,offset} of cabins){
   mesh.position.copy(offset).applyQuaternion(rim.quaternion).sub(offset);
  }
 };
 return wheel;
}

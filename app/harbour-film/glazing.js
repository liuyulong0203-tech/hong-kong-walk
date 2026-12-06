import {hendersonStoreyShader} from './office.js';
import {skyUniforms,skyDeclarations} from './light.js';
import {dayGlassUniforms,dayGlassShader} from './day-glass.js';
import * as T from 'three';

// Each layer is a complete room. A texture array keeps the smaller mip levels of neighbouring rooms separate.
const styles=['room-0','room-1','room-2','room-3','room-4'];
async function loadRooms(){
 const images=await Promise.all(styles.map(async name=>{
  const response=await fetch('/film-materials/'+name+'.png');
  if(!response.ok)throw new Error('无法载入玻璃贴图 '+name);
  return createImageBitmap(await response.blob());
 }));
 const {width,height}=images[0],bytes=new Uint8Array(width*height*4*images.length);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 for(const [index,image] of images.entries()){
  if(image.width!==width||image.height!==height)throw new Error('窗户贴图尺寸不一致');
  ctx.drawImage(image,0,0);bytes.set(ctx.getImageData(0,0,width,height).data,index*width*height*4);image.close();
 }
 const tex=new T.DataArrayTexture(bytes,width,height,images.length);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
 return tex;
}
export const glassClock={value:0};
export const roomUniforms={...skyUniforms,...dayGlassUniforms,rooms:{value:await loadRooms()},glassTime:glassClock};
export const roomShader=skyDeclarations+dayGlassShader+hendersonStoreyShader+`
uniform highp sampler2DArray rooms;
uniform float glassTime;
float roomHash(vec2 p){
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));h+=dot(h,h.yzx+19.19);return fract((h.x+h.y)*h.z);
}
float frameBar(float distance,float width,float aa){return 1.-smoothstep(width-aa,width+aa,distance);}
vec3 windowLight(vec2 bay,float seed,vec2 viewSlope,vec3 wp,vec3 normal){
 bool bank=abs(seed-4094.)<.1,cheungKong=abs(seed-4095.)<.1,henderson=seed<0.;
 if(cheungKong)seed=2555.;
 if(bank)seed=1094.; // Preserve the original daytime bays.
 float evening=1.-smoothstep(.12,.92,daylight);
 vec2 id=floor(bay),uv=fract(bay);
 vec2 dx=dFdx(bay),dy=dFdy(bay),aa=max(fwidth(bay)*.52,vec2(.002));
 float footprint=max(aa.x,aa.y)*2.;
 vec2 key=id+vec2(seed,seed*.37);
 float group=roomHash(floor(id/vec2(4.,2.))+vec2(seed));
 float variation=roomHash(key+13.7),phase=roomHash(key+3.5);
 float layer=floor(5.*roomHash(key+floor(group*4.)));
 vec2 inner=clamp(uv+.075*clamp(viewSlope,vec2(-1.),vec2(1.)),.006,.994);
 if(variation>.5)inner.x=1.-inner.x;
 vec2 orient=vec2(variation>.5?-1.:1.,-1.);
 vec3 room=textureGrad(rooms,vec3(inner.x,1.-inner.y,layer),dx*orient,dy*orient).rgb;
 room=pow(room,vec3(2.15));
 // Occasionally a person passes behind a pane. Phase, direction and pace belong to the room.
 float cycle=fract(glassTime*(.027+.015*group)+phase),px=-.18+1.36*cycle;
 float head=length((inner-vec2(px,.45))*vec2(1.6,1.));
 float body=length((inner-vec2(px,.225))*vec2(1.35,.48));
 float silhouette=max(1.-smoothstep(.047,.063+aa.y,head),1.-smoothstep(.087,.11+aa.y,body));
 room*=1.-.69*silhouette*step(.76,variation)*(1.-step(3.5,layer));
 float occupied=smoothstep(.31,.36,roomHash(key+31.)+.10*(group-.5));
 // A few adjacent desks belong to one tenanted office. Keep unoccupied storeys dark.
 float suite=roomHash(floor(id/vec2(4.,1.))+vec2(seed+9.37,seed*.13));
 float building=roomHash(vec2(seed+.04,54.3));
 float threshold=bank?.945:henderson?.84:mix(.70,.88,building);
 if(cheungKong)threshold=.65;
 float work=smoothstep(threshold-.018,threshold+.018,suite)*smoothstep(.09,.30,phase);
 float activeFloor=roomHash(vec2(id.y,seed*.17));
 // Ordinary offices close by building and by storey. Use the same tenancy pattern
 // in close-ups and distant views so that zooming out cannot relight an empty tower.
 bool background=!bank&&!cheungKong&&!henderson;
 float tenantLevel=smoothstep(.40,.91,building);
 float floorChance=.025+.40*tenantLevel;
 float openStorey=smoothstep(1.-floorChance-.025,1.-floorChance+.025,activeFloor);
 float tenantSuite=smoothstep(.23,.65,suite);
 if(background)work=openStorey*tenantSuite*(.55+.45*phase);
 if(cheungKong)work=smoothstep(.52,.77,activeFloor)*smoothstep(.16,.54,suite);
 occupied=mix(occupied,work,evening);
 vec3 tint=mix(vec3(.85,.96,1.12),vec3(1.12,.95,.78),group);
 vec3 radiance=room*tint*mix(.065,.90+.28*phase,occupied);
 if(cheungKong || bank){
  vec3 warmWhite=cheungKong?vec3(1.37,.86,.39):vec3(1.32,.82,.36);
  radiance=mix(radiance,warmWhite*dot(radiance,vec3(.213,.715,.072)),evening);
 }
 vec3 reflection=mix(vec3(.014,.035,.066),vec3(.050,.092,.135),.5+.5*cos(bay.x*.16+bay.y*.11+viewSlope.x*.85+glassTime*.048));
 float band=frameBar(abs(fract(uv.x*.65+uv.y*.22+viewSlope.x*.15+phase+glassTime*.017)-.63),.045,.05+aa.x);
 reflection+=vec3(.027,.042,.057)*band;
 float natural=clamp(daylight+.35*afterglow,0.,1.);
 float nightLamp=1.-smoothstep(.12+phase*.28,.47+phase*.40,natural);
 radiance*=mix(.15,1.26+.23*phase,nightLamp)*mix(1.,mix(.10,bank?.70:.88,occupied),evening);
 float facing=.54+.26*cos(viewSlope.x*2.+seed*.22)+.14*sin(bay.y*.17+.9*sin(bay.x*.19));

 reflection*=1.-evening*(bank?.71:.44);
 reflection+=afterglow*(1.-evening*.46)*mix(vec3(.081,.071,.11),vec3(.54,.24,.12),facing*facing);
 float mid=mix(.36,.64,variation),post=frameBar(abs(uv.x-mid),.016,aa.x);
 float transom=frameBar(abs(uv.y-mix(.20,.76,step(.55,phase))),.014,aa.y)*step(.25,variation);
 float rim=max(frameBar(min(uv.x,1.-uv.x),.034,aa.x),frameBar(min(uv.y,1.-uv.y),.075,aa.y));
 vec3 c=mix(radiance+reflection,vec3(.016,.031,.048)+reflection*.19,max(rim,max(post,transom)));
 // Below a few pixels per bay, keep broad floor-to-floor variation and remove moving subpixel detail.
 float distant=smoothstep(.22,1.0,footprint);
 float district=roomHash(vec2(seed,3.74));
 vec3 officeLight=mix(vec3(.62,.82,1.08),vec3(1.20,.77,.39),smoothstep(.36,.70,district));
 float litFloor=smoothstep(.32,.81,group);
 float blockLod=1.-smoothstep(1.,3.5,footprint);
 if(cheungKong || bank)officeLight=mix(officeLight,vec3(1.32,.81,.35),evening);
 float farLight=mix(.22+.26*district,.048+.72*litFloor,blockLod);
 float softSuite=roomHash(floor(id/vec2(5.,3.))+vec2(seed+19.1));
 float offices=smoothstep(threshold-.08,threshold+.07,softSuite);
 float filtered=mix(.018+.060*building,.012+offices*(bank?.32:.49),blockLod);
 if(background){
  // Blend toward expected emitted flux when a pixel spans multiple storeys.
  float occupiedLod=mix(openStorey*tenantSuite,floorChance*.55,smoothstep(.65,2.4,footprint));
  filtered=.006+occupiedLod*mix(.16,.38,tenantLevel);
 }
 if(cheungKong)filtered=mix(.075,.014+.39*activeFloor*offices,blockLod);
 farLight=mix(farLight,filtered,evening);
 vec3 farGlass=mix(vec3(.018,.034,.059)+officeLight*farLight,vec3(.117,.129,.148)*(.8+.4*group),daylight);
 vec3 colour=mix(c,farGlass+afterglow*vec3(.19,.083,.048),distant);
 if(bank){
  // A turned pane catches a few neighbouring office floors in the dark mirror.
  float side=wp.x*.72+wp.z*.69,angle=normal.x*.66-normal.z*.75;
  float floorY=wp.y*.247;
  float row=roomHash(vec2(floor(floorY),17.));
  float openFloor=smoothstep(.73,.92,row);
  float strip=1.-smoothstep(.10,.26+min(.16,fwidth(floorY)),abs(fract(floorY)-.52));
  float horizontal=smoothstep(.07,.58,.52+.48*cos(side*.052+row*31.));
  vec3 reflected=mix(vec3(.49,.28,.092),vec3(.81,.50,.20),row);
  colour+=evening*reflected*openFloor*strip*horizontal*(.48+.52*abs(angle));
  float lattice=max(frameBar(min(uv.x,1.-uv.x),.015,aa.x),frameBar(min(uv.y,1.-uv.y),.024,aa.y));
  colour+=evening*vec3(.023,.029,.035)*lattice*(1.-distant)*(.3+.7*max(0.,angle));
 }
 if(cheungKong){
  float floorLip=frameBar(min(uv.y,1.-uv.y),.049,aa.y);
  colour+=evening*vec3(.21,.126,.057)*activeFloor*floorLip*(1.-distant);
 }
 if(henderson && wp.y>19.){
  // One open-plan office occupies a floor. Glass joints interrupt the view,
  // but neither the tenant nor the colour temperature changes at each pane.
  float azimuth=atan(wp.z-580.49,wp.x-291.89);
  float height=hendersonFloorHeight(wp);
  float storey=hendersonStorey(height);
  float floorId=floor(storey),fy=fract(storey),fyAA=clamp(fwidth(storey)*.5,.002,.14);
  float face=clamp(.5+.5*dot(normal.xz,vec2(-.72,-.60)),0.,1.);
  vec3 coating=mix(vec3(.005,.013,.031),vec3(.027,.063,.102),face);
  float lit=smoothstep(.045,.24,roomHash(vec2(floorId,51.9)));
  float service=smoothstep(66.,70.,height)*(1.-smoothstep(77.,80.,height));
  float topPlant=smoothstep(181.,187.,height);
  float opening=smoothstep(.09-fyAA,.15+fyAA,fy)*(1.-smoothstep(.70-fyAA,.78+fyAA,fy));
  float panel=fract((azimuth/6.2831853+.5)*78.);
  float panelAA=clamp(fwidth(azimuth)*6.21,.002,.18);
  float glazing=smoothstep(.012-panelAA,.041+panelAA,min(panel,1.-panel));
  float warmth=.08+.22*roomHash(vec2(floorId,36.))+.27*(1.-smoothstep(32.,59.,height));
  vec3 officeWhite=mix(vec3(.84,.88,.87),vec3(.97,.67,.41),warmth);
  float ceiling=smoothstep(.40,.65,fy);
  float fitout=dot(room,vec3(.22,.70,.08));
  // The shared ceiling stays luminous behind desks, partitions and reflections.
  float along=cos(azimuth);
  float section=.5+.5*cos(azimuth*4.+.75*sin(azimuth*3.)+floorId*.39);
  float deskLine=1.-smoothstep(.24,.43,fy);
  float furnishings=smoothstep(.09,.58,fitout);
  float depth=(.39+.34*ceiling+.24*furnishings-.14*deskLine*(1.-furnishings))
             *(.67+.33*section)*(.66+.34*roomHash(vec2(floorId,72.)));
  depth*=.90+.10*along;
  float openPlan=lit*(1.-.96*service)*(1.-.88*topPlant);
  float emission=openPlan*opening*glazing*depth;
  // Once a pixel spans several storeys, use their average emitting area.
  float unresolved=smoothstep(.40,1.6,fwidth(storey));
  emission=mix(emission,.29*(1.-service)*(1.-topPlant),unresolved);
  vec3 frontage=coating*(.66+.42*face)+officeWhite*emission*.80;
  colour=mix(colour,frontage,evening);
 }
 if(daylight>.0001){
  float glazing=mix(1.-.66*max(rim,max(post,transom)),.89,distant);
  colour+=daylight*glazing*daylightGlazing(wp,normal,variation,footprint,glassTime);
 }
 return colour;
}
`;

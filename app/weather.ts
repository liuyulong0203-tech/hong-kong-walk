import * as T from 'three';
import {roadWeatherUniforms} from './central-road-materials';
import {climateAt,makeClimateDurations} from './climate-cycle';
import {updateHeroineLighting} from './heroine-lighting';
import {createGameClock} from './game-clock';
import {atmosphereAt} from './weather-atmosphere';
export {climateAt} from './climate-cycle';
export function createWeather(scene:T.Scene,renderer:T.WebGLRenderer,camera:T.Camera,sun:T.DirectionalLight,host:HTMLElement){
 let enabled=true,grip=1,seconds=0,lastTime=performance.now();const clock=createGameClock({hour:13,now:lastTime});const durations=makeClimateDurations();const shadowDirection=new T.Vector3(),direction=new T.Vector3(),lightDirection=new T.Vector3();
 const ambient=scene.children.find(o=>o instanceof T.HemisphereLight) as T.HemisphereLight;
 const palette={white:new T.Color(0xffffff),ground:new T.Color(0x547b79),day:new T.Color(0xb9d4e0),rain:new T.Color(0x81939e),violet:new T.Color(0xa18aba),bounce:new T.Color(0x75698b),mist:new T.Color(0xb8c7cf),eveningFog:new T.Color(0x9f8fb2),clear:new T.Color(),fog:new T.Color()};
 const uniform={dusk:{value:0},duskTint:{value:0},morningMist:{value:0},time:{value:0},cloud:{value:.22},light:{value:1},sunDirection:{value:new T.Vector3()},wind:{value:.2}};
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:uniform,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 dir;uniform float time,cloud,light,wind,dusk,duskTint,morningMist;uniform vec3 sunDirection;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 float fbm(vec2 p){float n=0.,a=.52;mat2 turn=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){n+=a*noise(p);p=turn*p*2.07+17.1;a*=.48;}return n;}
 void main(){
  vec3 d=normalize(dir);float h=max(0.,d.y),horizon=exp(-h*4.5),alignment=max(0.,dot(d,sunDirection));
  vec3 day=mix(vec3(.095,.28,.55),vec3(.64,.76,.84),horizon);
  vec3 sunset=mix(vec3(.19,.225,.34),vec3(.79,.43,.28),horizon);
  sunset+=vec3(.34,.18,.055)*pow(alignment,8.)*horizon;
  vec3 color=mix(vec3(.018,.028,.055),mix(day,sunset,dusk),light);
  // Violet upper sky fades into a peach horizon; this lingers into blue hour.
  vec3 violet=mix(vec3(.18,.095,.32),vec3(.70,.39,.45),horizon);
  violet=mix(violet,vec3(.96,.58,.39),pow(horizon,4.)*.48);
  color=mix(color,violet,duskTint*(.24+.48*light));
  color=mix(color,vec3(.62,.70,.75),morningMist*horizon*.32*light);
  // Low clouds have large soft volumes, eroded edges, and a warm sun-facing rim.
  vec2 p=d.xz/(h+.24)*2.3+vec2(time*.0015,time*.0005);
  float mass=fbm(p+vec2(fbm(p*.5),0.)),detail=fbm(p*3.7);
  float density=mass*.82+detail*.18;
  float threshold=mix(.66,.29,cloud);
  float cover=smoothstep(threshold-.05,threshold+.13,density)*smoothstep(.015,.13,h);
  float rim=clamp((fbm(p+normalize(sunDirection.xz+vec2(.001))*.13)-mass)*7.+.42,0.,1.);
  vec3 shade=mix(vec3(.36,.43,.52),vec3(.25,.235,.29),dusk);
  vec3 lit=mix(vec3(.91,.94,.97),vec3(1.,.64,.39),dusk);
  shade=mix(shade,vec3(.33,.24,.45),duskTint*.65);
  lit=mix(lit,vec3(.96,.66,.72),duskTint*.36);
  vec3 cloudColor=mix(shade,lit,clamp(rim*.65+pow(alignment,3.)*.38,0.,1.));
  cloudColor=mix(vec3(.045,.055,.08),cloudColor,light);
  color=mix(color,cloudColor,cover*.93);
  // Thin high cloud streaks are a separate layer, not repeated solid cloud blobs.
  float cirrus=smoothstep(.53,.76,fbm(p*vec2(.75,5.)+47.))*smoothstep(.18,.5,h)*.2;
  color=mix(color,mix(vec3(.73,.82,.92),vec3(.81,.60,.52),dusk),cirrus*light);
  float glow=pow(alignment,32.)*.3+pow(alignment,240.)*.55;
  float disc=smoothstep(.99983,.99996,alignment);
  color+=vec3(1.,.52,.19)*(glow+disc*3.)*light*(1.-cover*.9);
  float night=1.-light;
  vec2 stars=floor(d.xz/(abs(d.y)+.35)*420.);
  float star=step(.9987,hash(stars))*pow(max(0.,1.-length(fract(d.xz/(abs(d.y)+.35)*420.)-.5)*2.),7.);
  float moon=max(0.,dot(d,-sunDirection));
  color+=vec3(.63,.75,.94)*(star*.55+smoothstep(.99968,.99988,moon)*.8+pow(moon,160.)*.035)*night*smoothstep(.02,.16,h)*(1.-cover*.92);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`});
 const sky=new T.Mesh(new T.SphereGeometry(18000,32,16),material);sky.name='Weather_sky';sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
 const positions=new Float32Array(1600*6),seeds=Array.from({length:1600},()=>[Math.random()*120-60,Math.random()*65,Math.random()*120-60]);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));const rainMaterial=new T.LineBasicMaterial({color:0xb9cedb,transparent:true,opacity:0,depthWrite:false});const rain=new T.LineSegments(geometry,rainMaterial);rain.frustumCulled=false;scene.add(rain);
 const snowPositions=new Float32Array(800*3),snowGeometry=new T.BufferGeometry();snowGeometry.setAttribute('position',new T.BufferAttribute(snowPositions,3));
 const snowMaterial=new T.PointsMaterial({color:0xf5f6ff,size:.18,transparent:true,opacity:0,depthWrite:false});
 snowMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.22,.5,length(gl_PointCoord-vec2(.5)));\n#include <opaque_fragment>');};
 const snow=new T.Points(snowGeometry,snowMaterial);snow.name='Weather_snow';snow.frustumCulled=false;scene.add(snow);rain.name='Weather_rain';
 const badge=document.createElement('div');badge.className='weather-clock glass';badge.style.cssText='position:absolute;top:110px;left:50%;transform:translateX(-50%);padding:7px 14px;border-radius:20px;font-size:14px;pointer-events:none;z-index:5;color:white;background:#122934b8';host.appendChild(badge);

 function snapshot(){const c=climateAt(seconds,durations),time=clock.snapshot();const weatherName=['晴天','晴天','阴天','雨天','乌云大风','晴天'][c.index];return {...c,...time,...atmosphereAt(time.hour,c.rain),name:(time.nightFactor>.5?'夜间 · ':'')+weatherName};}
 function setHour(hour:number){clock.setHour(hour,performance.now());shadowDirection.set(0,0,0);}
 return {
 skipHours(hours:number){clock.skipHours(hours,performance.now());shadowDirection.set(0,0,0);},
 setClockPaused(value:boolean){clock.setPaused(value,performance.now());lastTime=performance.now();},
 get grip(){return grip;},get nightFactor(){return clock.snapshot().nightFactor;},snapshot,
 reset(){seconds=0;clock.setHour(13,performance.now());lastTime=performance.now();},
 setHour,setDusk(value:boolean){seconds=durations.slice(0,value?5:1).reduce((a,b)=>a+b,0)+12;setHour(value?17.5:13);lastTime=performance.now();},
 setEnabled(value:boolean){enabled=value;lastTime=performance.now();clock.rebase(lastTime);badge.hidden=!value;if(!value){rain.visible=snow.visible=sky.visible=false;grip=1;roadWeatherUniforms.roadRain.value=roadWeatherUniforms.roadSnow.value=0;}else{sky.visible=true;shadowDirection.set(0,0,0);}},
 update(){const now=performance.now(),dt=Math.max(0,Math.min((now-lastTime)/1000,1));lastTime=now;if(!enabled)return;const clockState=clock.advance(now);if(!clockState.paused)seconds+=dt;const c=snapshot();
 grip=1-c.rain*.38-c.snow*.65;roadWeatherUniforms.roadRain.value=c.rain;roadWeatherUniforms.roadSnow.value=c.snow;
 const angle=(c.hour-6)/24*Math.PI*2,elevation=Math.sin(angle),day=T.MathUtils.smoothstep(elevation,-.15,.22),warm=(1-T.MathUtils.smoothstep(Math.abs(elevation),.03,.3))*day;
 uniform.dusk.value=warm;uniform.time.value=seconds*(1+c.wind*5);uniform.cloud.value=c.cloud;uniform.light.value=day*(1-(c.index===4?.48:c.index===2?.13:0));direction.set(Math.cos(angle),elevation,-.3).normalize();uniform.sunDirection.value.copy(direction);sky.position.copy(camera.position);
 uniform.duskTint.value=c.duskTint;uniform.morningMist.value=c.morningMist;
 // Reuse the sun as a soft moon key after sunset; no extra shadow lights.
 lightDirection.copy(direction);if(elevation<0)lightDirection.negate();sun.position.copy(sun.target.position).addScaledVector(lightDirection,630);
 sun.intensity=Math.max(0,elevation)*3.2*(1-c.cloud*.65)+c.nightFactor*.30;
 sun.color.setRGB(1,.97-warm*.30,.96-warm*.48);if(c.nightFactor>.5)sun.color.set(0xa9c3ee);
 // A city never becomes unlit countryside: keep paving and pedestrians readable
 // between lamps, without adding dynamic lights or changing the daytime budget.
 if(ambient){ambient.color.set(0xa9bfdf).lerp(palette.white,day).lerp(palette.violet,c.duskTint*.32);ambient.groundColor.set(0x42516a).lerp(palette.ground,day).lerp(palette.bounce,c.duskTint*.34);ambient.intensity=.48+(1-day)*.46+day*1.5*(1-c.cloud*.55);}
 palette.clear.set(0x091427).lerp(palette.day,day).lerp(palette.eveningFog,c.duskTint*.22);renderer.setClearColor(palette.clear);
 if(scene.fog instanceof T.Fog){palette.fog.copy(palette.day).lerp(palette.rain,c.rain).lerp(palette.eveningFog,c.duskTint*.62).lerp(palette.mist,c.morningMist*.72);scene.fog.color.set(0x10203b).lerp(palette.fog,day).lerp(palette.eveningFog,c.duskTint*(1-day)*.16);scene.fog.far=c.fogFar;scene.fog.near=c.fogNear;}
 if(shadowDirection.distanceToSquared(lightDirection)>.000004){sun.shadow.needsUpdate=true;shadowDirection.copy(lightDirection);}

 rain.visible=c.rain>.01;rainMaterial.opacity=c.rain*.4;rain.position.copy(camera.position);if(rain.visible){for(let i=0;i<seeds.length;i++){const [x,y,z]=seeds[i],h=((y-seconds*26)%65+65)%65-15;positions.set([x+c.wind*h*.3,h,z,x+c.wind*(h+1.3)*.3,h+1.3,z],i*6);}geometry.attributes.position.needsUpdate=true;}snow.visible=c.snow>.01;snowMaterial.opacity=c.snow*.85;snow.position.copy(camera.position);if(snow.visible){for(let i=0;i<800;i++){const [x,y,z]=seeds[i],h=((y-seconds*2.5)%65+65)%65-15;snowPositions.set([x+Math.sin(seconds*.6+i)*1.6,h,z+Math.cos(seconds*.4+i)*.7],i*3);}snowGeometry.attributes.position.needsUpdate=true;}
 updateHeroineLighting(elevation,c.cloud);
 const label=c.time+' · '+c.name+(c.rain>.2?' · 路滑':'');if(badge.textContent!==label)badge.textContent=label;},dispose(){badge.remove();scene.remove(sky,rain,snow);snowGeometry.dispose();snowMaterial.dispose();sky.geometry.dispose();material.dispose();geometry.dispose();rainMaterial.dispose();}};
}

